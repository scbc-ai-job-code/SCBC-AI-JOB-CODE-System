import { money } from '../utils/format';

export default function CalcPanels({ calc }) {
  if (!calc) return null;
  const t = calc.totals;
  const label = t.position === 'payable' ? 'VAT PAYABLE' : t.position === 'credit' ? 'VAT CREDIT / REFUND POSITION' : 'NO NET VAT PAYABLE';
  return (
    <>
      <div className="cp">
        <div><small>Total taxable sales</small><b>{money(t.totalTaxableSales)}</b></div>
        <div><small>Output VAT</small><b>{money(t.outputVat)}</b></div>
        <div><small>Eligible input VAT</small><b>{money(t.eligibleInputVat)}</b></div>
        <div><small>Total adjustments</small><b>{money(t.totalAdjustments)}</b></div>
        <div style={{ background: '#1c2b3f' }}><small style={{ color: 'var(--gold)' }}>Net VAT position</small><b>{money(t.netVat)}</b></div>
      </div>
      <div className={`result ${t.position}`}>
        <div><div className="lbl">{label}</div><small className="text-secondary">Calculated by the server from the entries · read-only</small></div>
        <div className="amt">{money(Math.abs(t.netVat))}</div>
      </div>
      {t.position === 'credit' && <div className="issue warn mt-2">A credit position is not a guaranteed refund — verify the treatment with the IRD rules.</div>}
      <div className="panel mt-3"><div className="ph">Calculation breakdown</div>
        <table className="bd w-100"><tbody>
          {calc.breakdown.map((b, i) => <tr key={i} className={b.strong ? 'strong' : b.memo ? 'memo' : ''}><td>{b.label}</td><td className="text-end num">{money(b.value)}</td></tr>)}
        </tbody></table>
      </div>
      {calc.issues.length > 0 && <div className="mt-3">{calc.issues.map((i, k) => <div key={k} className={`issue ${i.severity}`}>{i.severity === 'error' ? '⛔ ' : '⚠ '}{i.message}</div>)}</div>}
      {calc.needsAdminReview && <div className="issue warn">Flagged: this filing contains treatments that need administrator verification before approval.</div>}
      <div className="text-secondary mt-2" style={{ fontSize: 11 }}>Preparation aid only — not an officially approved IRD calculator and does not file returns with the IRD. Verify rules at ird.gov.lk.</div>
    </>
  );
}
