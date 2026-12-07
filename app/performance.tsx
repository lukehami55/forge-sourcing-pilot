import type { Performance } from "../lib/partner-performance";

const attributes = [
  ["quality", "Quality"], ["delivery", "On-time delivery"], ["communication", "Communication"],
  ["response", "Quote response"], ["inspection", "Inspection"],
] as const;

export function PartnerScores({ scores }: { scores: Performance }) {
  return <details className="partner-scores"><summary>Sample performance</summary>
    <dl>{attributes.map(([key, label]) => {
      const score = scores[key];
      const bars = score === null ? 0 : Math.round(score / 10) / 2;
      return <div key={key}><dt>{label}</dt><dd>
        <span className="score-track" aria-hidden="true">{[0, 1, 2, 3, 4].map(index =>
          <i key={index}><i style={{ width: Math.max(0, Math.min(1, bars - index)) * 100 + "%" }} /></i>)}</span>
        <span>{score === null ? "Insufficient data" : score + "%"}</span>
      </dd></div>;
    })}</dl>
  </details>;
}
