import jobs from '../data/jobCodes.json';

export default function Home({ user }) {
  const divisions = [...new Set(jobs.map((j) => j.division))];
  const go = (to) => (user ? `#/${to}` : '#/login');
  return (
    <div className="wrap">
      <section className="hero">
        <div>
          <p className="eyebrow">Internal staff portal</p>
          <h1>SCBC <em>Job Code</em> System</h1>
          <p>Job codes, SOPs, client details and company registration in one place. For authorised SCBC staff only.</p>
          <a className="btn gold" href={go('jobs')}>{user ? 'Open job codes' : 'Staff Log in'}</a>
        </div>
        <ol className="card steps">
          <li>Log in</li><li>Add client details</li><li>Select the job code</li><li>Follow the SOP</li>
        </ol>
      </section>

      <section className="grid">
        <a className="card" href={go('jobs')}><h3>Job codes and SOPs</h3><p>{jobs.length} codes with the procedure for each.</p></a>
        <a className="card" href={go('clients')}><h3>Client management</h3><p>Add and update client details and assign job codes.</p></a>
        <a className="card" href={go('crp')}><h3>Company registration</h3><p>Prepare and track company registration applications.</p></a>
      </section>

      <section className="grid">
        {divisions.map((d) => (
          <div className="card" key={d}><h3>{d}</h3><p>{jobs.filter((j) => j.division === d).length} job codes</p></div>
        ))}
      </section>

      <section className="card">
        <h2>About this system</h2>
        <p>Staff record client work against a job code and follow the matching SOP. Administrators manage staff accounts and SOP files.</p>
        <p className="muted">Need an account or forgot your password? Contact your administrator.</p>
      </section>
    </div>
  );
}
