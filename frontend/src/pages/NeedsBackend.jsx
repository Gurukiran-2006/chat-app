import { Card, PageHeader } from "../components/ui";

function Needs({ title, subtitle, found, needed }) {
  return (
    <div className="page">
      <PageHeader title={title} subtitle={subtitle}>
        <span className="badge flag"><i />Backend support needed</span>
      </PageHeader>
      <div className="two-col">
        <Card title="What the backend does today"><p>{found}</p></Card>
        <Card title="What it needs before this page can show real data">
          <ul className="plain">{needed.map((n) => <li key={n}>{n}</li>)}</ul>
        </Card>
      </div>
    </div>
  );
}

export const OutputScanner = () => (
  <Needs
    title="Output Scanner"
    subtitle="Safe, redacted and blocked replies"
    found="Every model reply goes through the output scanner before it is released, and blocked replies return an OUTPUT_BLOCKED error to the chat. The scan result (status, risk, categories) is not saved, so there is no history to chart."
    needed={[
      "An OutputScan model that stores status, risk and categories only. Never the reply text.",
      "A call in messageController.js that records it right after scanOutput().",
      "Admin endpoints such as GET /admin/output/summary and /admin/output/scans.",
    ]}
  />
);

export const RedTeam = () => (
  <Needs
    title="Red Team"
    subtitle="Evaluation results for the detection pipeline"
    found="The red-team harness lives in the input-guard service. Express does not expose it, and the browser must never call the FastAPI service directly."
    needed={[
      "Confirm how the harness reports results, for example a JSON file written by a CLI run.",
      "An admin endpoint such as GET /admin/redteam/latest in Express that serves that report.",
      "Then this page can show accuracy, precision, recall, F1, the confusion matrix and missed attacks.",
    ]}
  />
);
