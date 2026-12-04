import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Building2, ClipboardList, FilePlus2, History, Timer, UserPlus } from 'lucide-react';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { ErrorNote, Loading, PageHeader, StatusBadge, Empty } from '../components/ui';
import { MONTHS, fmtDate, money, prevMonthYM } from '../utils/format';

export default function Dashboard() {
  const [p, setP] = useState(prevMonthYM());
  const nav = useNavigate();
  const { data, loading, error, reload } = useAsync(() => api('dashboard', p), [p.year, p.month]);
  const s = data?.stats;
  const pct = (n) => (s?.total ? Math.round((n / s.total) * 100) : 0);
  const years = [p.year - 2, p.year - 1, p.year, p.year + 1];
  const L = (to, label, val, cls = '') => <Link to={to} className={cls}><small>{label}</small><b>{val ?? '–'}</b></Link>;
  return (
    <div className="page">
      <PageHeader title="Filing operations" sub={`Taxable periods ending in ${MONTHS[p.month - 1]} ${p.year}`}>
        <select className="form-select form-select-sm" value={p.month} onChange={(e) => setP({ ...p, month: +e.target.value })}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        <select className="form-select form-select-sm" value={p.year} onChange={(e) => setP({ ...p, year: +e.target.value })}>{years.map((y) => <option key={y}>{y}</option>)}</select>
        <button className="btn btn-ghost btn-sm" onClick={reload}>Refresh</button>
      </PageHeader>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="ledger mb-3">
            {L('/customers', 'Total customers', s.totalCustomers)}
            {L('/customers?vatStatus=registered', 'VAT registered', s.registeredCustomers)}
            {L('/filings/pending', 'Current period filings', s.total, 'gold')}
            {L('/filings/completed', 'Completed', s.completed)}
            {L('/filings/pending', 'Pending', s.pending)}
            {L('/filings?status=draft', 'Draft / in progress', s.draft)}
            {L('/filings?group=review', 'Under review / correction', s.review)}
            {L('/filings/pending', 'Overdue', s.overdue, s.overdue ? 'warn' : '')}
          </div>
          <div className="dgrid">
            <div className="d-flex flex-column gap-3">
              <div className="panel"><div className="ph">Filing overview · selected period</div>
                <div className="pb">
                  <div className="d-flex justify-content-between mb-2"><span><b className="fs-4 num">{pct(s.completed)}%</b> <span className="text-secondary">completed</span></span>
                    <span className="text-secondary num">{pct(s.pending)}% pending · {s.draft} draft · {s.review} review · {s.notStarted} not started</span></div>
                  <div className="seg"><i style={{ width: `${pct(s.completed)}%`, background: 'var(--green)' }} /><i style={{ width: `${pct(s.review)}%`, background: 'var(--teal)' }} /><i style={{ width: `${pct(s.draft)}%`, background: 'var(--amber)' }} /><i style={{ width: `${pct(s.notStarted)}%`, background: '#334155' }} /></div>
                </div></div>
              <div className="panel"><div className="ph">Monthly filing progress · {p.year}</div>
                <div className="pb" style={{ height: 250 }}>
                  <ResponsiveContainer><BarChart data={data.monthly} barGap={2}>
                    <CartesianGrid stroke="#26364d" vertical={false} /><XAxis dataKey="month" stroke="#94A3B8" fontSize={11} /><YAxis allowDecimals={false} stroke="#94A3B8" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#0B101B', border: '1px solid #26364d' }} cursor={{ fill: 'rgba(255,255,255,.04)' }} /><Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="total" name="Filings" fill="#F2B705" radius={0} /><Bar dataKey="completed" name="Completed" fill="#14B8A6" radius={0} />
                  </BarChart></ResponsiveContainer>
                </div></div>
            </div>
            <div className="d-flex flex-column gap-3">
              <div className="panel"><div className="ph">Upcoming deadlines</div>
                {!data.pending.length ? <Empty>Nothing pending for this period.</Empty> : data.pending.slice(0, 7).map((i) => (
                  <Link key={i.customerId + i.periodKey} to={i.filingId ? `/filings/${i.filingId}` : `/filings/new?customerId=${i.customerId}&periodType=${i.periodType}&year=${i.year}&period=${i.period}`} className={`dl text-reset ${i.daysRemaining < 0 ? 'late' : i.daysRemaining <= 7 ? 'soon' : ''}`}>
                    <div className="d"><b className="num">{Math.abs(i.daysRemaining)}</b><small>{i.daysRemaining < 0 ? 'DAYS LATE' : 'DAYS LEFT'}</small></div>
                    <div className="flex-grow-1"><div>{i.name}</div><small className="text-secondary">{i.periodLabel} · due {fmtDate(i.dueDate)}</small></div><StatusBadge status={i.status} />
                  </Link>))}
              </div>
              <div className="panel qa"><div className="ph">Quick actions</div>
                <Link to="/customers/new"><UserPlus size={15} />Register new customer</Link><Link to="/filings/new"><FilePlus2 size={15} />Create new VAT filing</Link>
                <Link to="/customers"><Building2 size={15} />View all customers</Link><Link to="/filings/pending"><Timer size={15} />View pending filings</Link><Link to="/filings/history"><History size={15} />View filing history</Link>
              </div>
            </div>
          </div>
          <div className="dgrid2 mt-3">
            <div className="panel"><div className="ph">Pending customers · {MONTHS[p.month - 1]} {p.year}</div>
              {!data.pending.length ? <Empty>All registered customers are complete for this period 🎉</Empty> : (
                <div className="tscroll"><table className="dt"><thead><tr><th>Customer</th><th>Status</th><th></th></tr></thead><tbody>
                  {data.pending.slice(0, 10).map((i) => (<tr key={i.customerId + i.periodKey}><td>{i.name}<div className="text-secondary" style={{ fontSize: 11 }}>{i.tin} · {i.periodLabel}</div></td><td><StatusBadge status={i.status} /></td>
                    <td className="r">{i.filingId ? <Link className="btn btn-ghost btn-sm" to={`/filings/${i.filingId}`}>Open</Link> : <Link className="btn btn-teal btn-sm" to={`/filings/new?customerId=${i.customerId}&periodType=${i.periodType}&year=${i.year}&period=${i.period}`}>Start</Link>}</td></tr>))}
                </tbody></table></div>)}
            </div>
            <div className="panel"><div className="ph">Recent filing activity <Link to="/filings" className="text-decoration-none" style={{ letterSpacing: 0 }}>view all</Link></div>
              {!data.recent.length ? <Empty>No filings yet. Create the first one.</Empty> : (
                <div className="tscroll"><table className="dt"><thead><tr><th>Customer / ref</th><th>Period</th><th className="r">Net VAT</th><th>Status</th><th>Staff · updated</th></tr></thead><tbody>
                  {data.recent.map((f) => (<tr key={f.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/filings/${f.id}`)}><td>{f.customerName}<div className="text-secondary" style={{ fontSize: 11 }}>{f.tin} · {f.reference}</div></td>
                    <td>{f.periodLabel}</td><td className="r num">{money(f.totals?.netVat)}</td><td><StatusBadge status={f.status} /></td><td>{f.updatedByName}<div className="text-secondary" style={{ fontSize: 11 }}>{fmtDate(f.updatedAt)}</div></td></tr>))}
                </tbody></table></div>)}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
