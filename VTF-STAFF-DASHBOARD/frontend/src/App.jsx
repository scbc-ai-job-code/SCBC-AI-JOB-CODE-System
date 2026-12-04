import { Route, Routes } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import CustomerFormPage from './pages/CustomerFormPage';
import CustomerProfile from './pages/CustomerProfile';
import FilingsList from './pages/FilingsList';
import PendingFilings from './pages/PendingFilings';
import FilingWizard from './pages/FilingWizard';
import FilingDetail from './pages/FilingDetail';
import Documents from './pages/Documents';
import Reports from './pages/Reports';
import Staff from './pages/Staff';
import Notifications from './pages/Notifications';
import AuditLogs from './pages/AuditLogs';
import Settings from './pages/Settings';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="customers" element={<Customers />} />
        <Route path="customers/new" element={<CustomerFormPage />} />
        <Route path="customers/:id" element={<CustomerProfile />} />
        <Route path="customers/:id/edit" element={<CustomerFormPage />} />
        <Route path="filings" element={<FilingsList mode="all" />} />
        <Route path="filings/pending" element={<PendingFilings />} />
        <Route path="filings/completed" element={<FilingsList mode="completed" />} />
        <Route path="filings/history" element={<FilingsList mode="history" />} />
        <Route path="filings/new" element={<FilingWizard />} />
        <Route path="filings/:id/edit" element={<FilingWizard />} />
        <Route path="filings/:id" element={<FilingDetail />} />
        <Route path="filings/:id/summary" element={<FilingDetail />} />
        <Route path="filings/:id/review" element={<FilingDetail />} />
        <Route path="documents" element={<Documents />} />
        <Route path="reports" element={<Reports />} />
        <Route path="staff" element={<Staff />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="audit" element={<AuditLogs />} />
        <Route path="settings" element={<Settings />} />
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
