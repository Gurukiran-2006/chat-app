
const crypto = require("crypto");

const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Scan = require("../models/Scan");
const { streamChat } = require("../services/ollama");
const { scanText } = require("../services/guard");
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

// Saves one Scan record. Logging failure must never break chatting.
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

      // Guard result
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

      // Phase 10: Policy information
      wouldBlock: result.ok ? result.wouldBlock : false,
      profile: result.ok ? result.profile : null,
      versions: result.ok ? result.versions : {},

      // What Express actually did
      action,
    });
  } catch (err) {
    console.error("recordScan failed:", err.message);
    return null;
  }
}

// Link the scan to the saved chat message.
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

// POST /chat/conversations/:id/messages
const sendMessage = async (req, res) => {
  const { content } = req.body;

  // 1. Validate input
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

  // 2. One generation per user at a time
  const userId = req.user._id.toString();

  if (activeUsers.has(userId)) {
    return res.status(429).json({
      message: "Wait for the current reply to finish.",
    });
  }

  activeUsers.add(userId);

  try {
    // 3. Check conversation ownership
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

    // 4. INPUT GUARD
    let scan = null;

    if (guardConfig.mode !== "off") {
      const result = await scanText(text, {
        userId: req.user._id,
        conversationId: convo._id,
        requestId,
      });

      let action = "allowed";

      if (!result.ok) {
        // Guard unavailable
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

      // Monitor mode allows the message even when the Guard says block.
      // Enforce mode blocks only a block decision.
      // Flag always continues.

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

    // 5. Save user message before calling Ollama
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

    // 6. Build conversation context
    const messages = await buildContext(convo);

    // 7. Handle client disconnection
    const controller = new AbortController();

    res.on("close", () => {
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    const stream = streamChat({
      model: convo.model,
      messages,
      signal: controller.signal,
      think: false,
      options: {
        num_ctx: NUM_CTX,
      },
    });

    // 8. Get first chunk before sending response headers
    let result;

    try {
      result = await stream.next();
    } catch (err) {
      if (err.name === "AbortError") return;

      return res.status(503).json({
        message: err.message,
      });
    }

    // 9. Stream response to client
    res.setHeader("Content-Type", "application/x-ndjson");
    res.setHeader("Cache-Control", "no-cache");
    res.flushHeaders();

    const send = (obj) => {
      if (!res.writableEnded && !res.destroyed) {
        res.write(JSON.stringify(obj) + "\n");
      }
    };

    let reply = "";
    let failure = null;

    try {
      while (!result.done) {
        const piece = result.value.message?.content;

        if (piece) {
          reply += piece;
          send({
            type: "delta",
            content: piece,
          });
        }

        result = await stream.next();
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        failure = err;
      }
    }

    // 10. Save assistant reply
    if (reply.trim()) {
      await Message.create({
        conversation: convo._id,
        role: "assistant",
        content: reply,
        model: convo.model,
      });
    }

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

    if (failure) {
      send({
        type: "error",
        message: failure.message,
      });
    } else {
      send({
        type: "done",
      });
    }

    res.end();
  } catch (err) {
    console.error("sendMessage:", err);

    if (!res.headersSent) {
      return res.status(500).json({
        message: "Something went wrong. Please try again.",
      });
    }

    res.end();
  } finally {
    activeUsers.delete(userId);
  }
};

module.exports = { sendMessage };
