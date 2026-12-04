import { Link } from 'react-router-dom';
export default function NotFound() {
  return <div className="page text-center" style={{ paddingTop: 90 }}><div style={{ fontSize: 64, color: 'var(--gold)', fontWeight: 700 }}>404</div><p className="text-secondary">That page doesn’t exist.</p><Link to="/" className="btn btn-accent">Back to dashboard</Link></div>;
}
