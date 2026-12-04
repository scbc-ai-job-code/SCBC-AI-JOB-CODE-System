import { useNavigate, useParams } from 'react-router-dom';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import CustomerForm from '../components/CustomerForm';
import { ErrorNote, Loading, PageHeader } from '../components/ui';

export default function CustomerFormPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, loading, error } = useAsync(() => (id ? api('getCustomer', { id }) : Promise.resolve(null)), [id]);
  return (
    <div className="page" style={{ maxWidth: 980 }}>
      <PageHeader title={id ? 'Edit customer' : 'Register customer'} sub="TIN is mandatory; duplicates are rejected by the server" />
      <ErrorNote error={error} />
      {id && loading ? <Loading /> : (!id || data) && <CustomerForm key={id || 'new'} id={id} initial={data?.customer} onSaved={(c) => nav(`/customers/${c.id}`)} />}
    </div>
  );
}
