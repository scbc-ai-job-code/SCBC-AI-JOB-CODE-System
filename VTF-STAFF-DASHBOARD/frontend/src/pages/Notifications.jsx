import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { Empty, ErrorNote, Field, Loading, PageHeader } from '../components/ui';
import { fmtDateTime } from '../utils/format';

export default function Notifications() {
  const { refreshUnread, toast } = useApp();
  const { data, loading, error, reload } = useAsync(() => api('listNotifications'), []);
  const [ann, setAnn] = useState({ title: '', message: '' }); const [err, setErr] = useState(''); const [open, setOpen] = useState(false);
  const mark = async (p) => { setErr(''); try { await api('markRead', p); reload(); refreshUnread(); } catch (x) { setErr(x.message); } };
  const post = async (e) => { e.preventDefault(); setErr(''); try { await api('announce', ann); toast('Announcement posted'); setAnn({ title: '', message: '' }); setOpen(false); reload(); refreshUnread(); } catch (x) { setErr(x.message); } };
  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <PageHeader title="Notifications" sub="Deadlines, reviews, corrections, completions and announcements">
        <button className="btn btn-ghost btn-sm" onClick={() => setOpen(!open)}>Post announcement</button><button className="btn btn-ghost btn-sm" onClick={() => mark({ all: true })}>Mark all read</button></PageHeader>
      {open && <form className="panel mb-3" onSubmit={post}><div className="pb row g-2"><Field label="Title" col="col-md-4"><input className="form-control" value={ann.title} onChange={(e) => setAnn({ ...ann, title: e.target.value })} /></Field><Field label="Message" col="col-md-6"><input className="form-control" value={ann.message} onChange={(e) => setAnn({ ...ann, message: e.target.value })} /></Field><div className="col-md-2 d-flex align-items-end"><button className="btn btn-accent w-100">Post</button></div></div></form>}
      <ErrorNote error={error || err} />
      {loading && !data ? <Loading /> : !data?.notifications.length ? <div className="panel"><Empty>No notifications.</Empty></div> : data.notifications.map((n) => (
        <div key={n.id} className={`panel mb-2 ${n.read ? '' : 'unread'}`}><div className="pb d-flex justify-content-between gap-3">
          <div><b>{n.title}</b> <span className="sbadge s-muted ms-1">{n.type}</span><div className="text-secondary">{n.message}</div><small className="text-secondary">{fmtDateTime(n.createdAt)}</small></div>
          <div className="d-flex gap-2 align-items-start">{n.link && <Link className="btn btn-ghost btn-sm" to={n.link}>Open</Link>}<button className="btn btn-ghost btn-sm" onClick={() => mark({ id: n.id, read: !n.read })}>{n.read ? 'Mark unread' : 'Mark read'}</button></div></div></div>))}
    </div>
  );
}
