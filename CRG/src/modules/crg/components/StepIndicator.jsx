import { STEPS } from '../constants.js';

export default function StepIndicator({ current, completed = [], allowJumpAll = false, onSelect }) {
  const pct = Math.round((current / STEPS.length) * 100);
  return (
    <div className="mb-4">
      <div className="progress mb-3" style={{ height: 6 }}><div className="progress-bar" style={{ width: `${pct}%` }} /></div>
      <ul className="nav nav-pills flex-nowrap overflow-auto">
        {STEPS.map((s) => {
          const reachable = allowJumpAll || s.n <= current || completed.includes(s.n);
          return (
            <li className="nav-item" key={s.n}>
              <button type="button" className={`nav-link${s.n === current ? ' active' : ''}${completed.includes(s.n) && s.n !== current ? ' text-success' : ''}`}
                disabled={!reachable} onClick={() => onSelect?.(s.n)}>
                {s.n}. {s.title}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
