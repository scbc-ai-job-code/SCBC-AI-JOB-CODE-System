import { STATUS } from '../constants.js';

const count = (apps, ...statuses) => apps.filter((a) => statuses.includes(a.status)).length;

export default function KpiCards({ apps }) {
  const cards = [
    { label: 'Total CRG Applications', value: apps.length, tone: 'primary' },
    { label: 'Pending Verification', value: count(apps, STATUS.PENDING), tone: 'warning' },
    { label: 'Correction Required', value: count(apps, STATUS.CORRECTION), tone: 'danger' },
    { label: 'Ready / Submitted to eROC', value: count(apps, STATUS.READY, STATUS.SUBMITTED), tone: 'info' },
    { label: 'Pending BO Submission', value: count(apps, STATUS.PENDING_BO), tone: 'secondary' },
    { label: 'Completed', value: count(apps, STATUS.COMPLETED), tone: 'success' },
  ];
  return (
    <div className="row g-3 mb-4">
      {cards.map((c) => (
        <div className="col-6 col-md-4 col-xl-2" key={c.label}>
          <div className={`card h-100 border-${c.tone}`}>
            <div className="card-body">
              <div className="text-muted small">{c.label}</div>
              <div className={`display-6 text-${c.tone}`}>{c.value}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
