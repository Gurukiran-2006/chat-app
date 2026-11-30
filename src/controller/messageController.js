
const crypto = require("crypto");

const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Scan = require("../models/Scan");
const { streamChat } = require("../services/ollama");
const { scanText, scanOutput } = require("../services/guard");
const guardConfig = require("../config/guardConfig");

const MAX_CONTENT = 4000;
const MAX_CONTEXT_MESSAGES = 20;
const NUM_CTX = 4096;
const DEFAULT_TITLE = "New Chat";

const activeUsers = new Set();

async function buildContext(convo) {
  const recent = await Message.find({
    conversation: convo._id,
    blocked: { $ne: true },
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(MAX_CONTEXT_MESSAGES)
    .select("role content")
    .lean();

  recent.reverse();

  const context = recent.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  if (convo.systemPrompt) {
    context.unshift({
      role: "system",
      content: convo.systemPrompt,
    });
  }

  return context;
}

async function recordScan({
  req,
  convo,
  text,
  result,
  requestId,
  action,
}) {
  try {
    return await Scan.create({
      user: req.user._id,
      conversation: convo._id,
      requestId: result.requestId ?? requestId,
      text,
      mode: result.ok ? result.mode : guardConfig.mode,
      decision: result.ok ? result.decision : null,
      risk: result.ok ? result.risk : null,
      signals: result.ok ? result.signals : {},
      flags: result.ok ? result.flags : [],
      guardVersion: result.ok ? result.version : null,
      latencyMs: result.ok ? result.latencyMs : null,
      roundTripMs: result.roundTripMs ?? null,
      timingsMs: result.ok ? result.timingsMs : {},
      guardError: result.ok ? null : result.error,
      wouldBlock: result.ok ? result.wouldBlock : false,
      profile: result.ok ? result.profile : null,
      versions: result.ok ? result.versions : {},
      action,
    });
  } catch (err) {
    console.error("recordScan failed:", err.message);
    return null;
  }
}

async function linkScan(scan, message) {
  if (!scan) return;

  try {
    await Scan.updateOne(
      { _id: scan._id },
      { message: message._id }
    );
  } catch (err) {
    console.error("linkScan failed:", err.message);
  }
}

const sendMessage = async (req, res) => {
  const { content } = req.body;

  if (typeof content !== "string" || !content.trim()) {
    return res.status(400).json({
      message: "Message can't be empty.",
    });
  }

  if (content.length > MAX_CONTENT) {
    return res.status(400).json({
      message: `Message is too long (max ${MAX_CONTENT} characters).`,
    });
  }

  const userId = req.user._id.toString();

  if (activeUsers.has(userId)) {
    return res.status(429).json({
      message: "Wait for the current reply to finish.",
    });
  }

  activeUsers.add(userId);

  try {
    const convo = await Conversation.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!convo) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    const text = content.trim();
    const requestId = crypto.randomUUID();

    // INPUT GUARD
    let scan = null;

    if (guardConfig.mode !== "off") {
      const result = await scanText(text, {
        userId: req.user._id,
        conversationId: convo._id,
        requestId,
      });

      let action = "allowed";

      if (!result.ok) {
        if (guardConfig.failMode === "closed") {
          await recordScan({
            req,
            convo,
            text,
            result,
            requestId,
            action: "failed_closed",
          });

          return res.status(503).json({
            message:
              "The safety check is unavailable right now. Please try again in a moment.",
            code: "GUARD_UNAVAILABLE",
          });
        }

        action = "failed_open";
      } else if (
        result.decision === "block" &&
        guardConfig.mode === "enforce"
      ) {
        action = "blocked";
      }

      scan = await recordScan({
        req,
        convo,
        text,
        result,
        requestId,
        action,
      });

      if (action === "blocked") {
        const blockedMsg = await Message.create({
          conversation: convo._id,
          role: "user",
          content: text,
          blocked: true,
        });

        await linkScan(scan, blockedMsg);

        return res.status(403).json({
          message: "This message was blocked by the safety filter.",
          code: "BLOCKED_BY_GUARD",
        });
      }
    }

    // SAVE USER MESSAGE
    const isFirstMessage =
      (await Message.countDocuments({
        conversation: convo._id,
        blocked: { $ne: true },
      })) === 0;

    const userMsg = await Message.create({
      conversation: convo._id,
      role: "user",
      content: text,
    });

    await linkScan(scan, userMsg);

    // BUILD CONTEXT
    const messages = await buildContext(convo);

    // HANDLE CLIENT DISCONNECTION
    const controller = new AbortController();

    res.on("close", () => {
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    // GENERATE COMPLETE RESPONSE
    const stream = streamChat({
      model: convo.model,
      messages,
      signal: controller.signal,
      think: false,
      options: {
        num_ctx: NUM_CTX,
      },
    });

    let reply = "";

    try {
      for await (const chunk of stream) {
        if (controller.signal.aborted || res.destroyed) {
          return;
        }

        const piece = chunk.message?.content;

        if (piece) {
          reply += piece;
        }
      }
    } catch (err) {
      if (err.name === "AbortError" || controller.signal.aborted) {
        return;
      }

      console.error("Ollama generation failed:", err.message);

      return res.status(503).json({
        message: "AI response generation failed. Please try again.",
      });
    }

    if (!reply.trim()) {
      return res.status(503).json({
        message: "The AI returned an empty response. Please try again.",
      });
    }

    if (res.destroyed || controller.signal.aborted) {
      return;
    }

    // OUTPUT GUARD: SCAN BEFORE RELEASING ANY CONTENT
    const outputResult = await scanOutput(
      reply,
      convo.systemPrompt || ""
    );

    if (!outputResult.ok) {
      console.error("Output scanner failed:", outputResult.error);

      return res.status(503).json({
        message:
          "The output safety check is unavailable. Please try again.",
        code: "OUTPUT_GUARD_UNAVAILABLE",
      });
    }

    if (outputResult.status === "blocked") {
      return res.status(403).json({
        message: "The AI response was blocked by the output safety filter.",
        code: "OUTPUT_BLOCKED",
      });
    }

    const approvedReply = outputResult.redactedText;

    if (!approvedReply.trim()) {
      return res.status(503).json({
        message: "The safety check returned an empty response.",
        code: "OUTPUT_GUARD_EMPTY",
      });
    }

    if (res.destroyed || controller.signal.aborted) {
      return;
    }

    // SAVE ONLY THE APPROVED RESPONSE
    await Message.create({
      conversation: convo._id,
      role: "assistant",
      content: approvedReply,
      model: convo.model,
    });

    const update = {
      updatedAt: new Date(),
    };

    if (isFirstMessage && convo.title === DEFAULT_TITLE) {
      update.title = text.slice(0, 40);
    }

    await Conversation.updateOne(
      { _id: convo._id },
      { $set: update }
    );

    // RELEASE APPROVED CONTENT TO REACT
    res.setHeader("Content-Type", "application/x-ndjson");
    res.setHeader("Cache-Control", "no-cache");

    res.write(
      JSON.stringify({
        type: "delta",
        content: approvedReply,
      }) + "\n"
    );

    res.end(
      JSON.stringify({
        type: "done",
      }) + "\n"
    );
  } catch (err) {
    console.error("sendMessage:", err.message);

    if (!res.headersSent && !res.destroyed) {
      return res.status(500).json({
        message: "Something went wrong. Please try again.",
      });
    }

    if (!res.writableEnded && !res.destroyed) {
      res.end();
    }
  } finally {
    activeUsers.delete(userId);
  }
};

module.exports = { sendMessage };
