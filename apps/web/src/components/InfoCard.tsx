import type { InfoCard } from '../lib/action-types';

// Read-only information from a connected university, laid out like on the university's own site:
// one row per item, the label above and the key value (a date) in bold.
export default function InfoCardView({ card }: { card: InfoCard }) {
  return (
    <section className="card info" aria-label={card.title}>
      <div className="action__head">
        <strong>{card.title}</strong>
        <span className="badge badge--red">{card.university} · via MCP</span>
      </div>
      <ul className="info__rows">
        {card.rows.map((row) => (
          <li key={row.label}>
            <span>{row.label}</span>
            <strong>{row.value}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
