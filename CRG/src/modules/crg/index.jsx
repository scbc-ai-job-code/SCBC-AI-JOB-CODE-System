import { Navigate, Route, Routes } from 'react-router-dom';
import RoleGuard from './components/RoleGuard.jsx';
import { CRG_BASE, MODULE_CODE, ROLES } from './constants.js';
import CRGDashboard from './pages/CRGDashboard.jsx';
import CRGDocuments from './pages/CRGDocuments.jsx';
import CRGForm from './pages/CRGForm.jsx';
import CRGPayments from './pages/CRGPayments.jsx';
import CRGReports from './pages/CRGReports.jsx';
import CRGViewVerify from './pages/CRGViewVerify.jsx';

const both = [ROLES.STAFF, ROLES.ADMIN];

// Mount once in your router:  <Route path="/crg/*" element={<CRGRoutes />} />   (inside your <MainLayout> route)
export function CRGRoutes() {
  return (
    <Routes>
      <Route index element={<RoleGuard roles={both}><CRGDashboard preset="dashboard" /></RoleGuard>} />
      <Route path="applications" element={<RoleGuard roles={both}><CRGDashboard preset="all" /></RoleGuard>} />
      <Route path="pending-verification" element={<RoleGuard roles={both}><CRGDashboard preset="pending" /></RoleGuard>} />
      <Route path="corrections" element={<RoleGuard roles={both}><CRGDashboard preset="corrections" /></RoleGuard>} />
      <Route path="eroc-submission" element={<RoleGuard roles={both}><CRGDashboard preset="eroc" /></RoleGuard>} />
      <Route path="bo-submission" element={<RoleGuard roles={both}><CRGDashboard preset="bo" /></RoleGuard>} />
      <Route path="documents" element={<RoleGuard roles={both}><CRGDocuments /></RoleGuard>} />
      <Route path="payments" element={<RoleGuard roles={both}><CRGPayments /></RoleGuard>} />
      <Route path="reports" element={<RoleGuard roles={both}><CRGReports /></RoleGuard>} />
      <Route path="new" element={<RoleGuard roles={[ROLES.STAFF]}><CRGForm /></RoleGuard>} />
      <Route path=":id/edit" element={<RoleGuard roles={[ROLES.STAFF]}><CRGForm /></RoleGuard>} />
      <Route path=":id" element={<RoleGuard roles={both}><CRGViewVerify /></RoleGuard>} />
      <Route path="*" element={<Navigate to={CRG_BASE} replace />} />
    </Routes>
  );
}

// Add this item to the Unified 35-Module Portal sidebar config.
export const crgNavItem = { code: MODULE_CODE, label: 'Company Limited by Guarantee', path: CRG_BASE, roles: both };

// Complete CRG section navigation items for portal sub-navigation or standalone preview.
export const crgSubNavItems = [
  { label: 'Dashboard', path: CRG_BASE, roles: both },
  { label: 'All Applications', path: `${CRG_BASE}/applications`, roles: both },
  { label: 'Pending Verification', path: `${CRG_BASE}/pending-verification`, roles: both },
  { label: 'Corrections', path: `${CRG_BASE}/corrections`, roles: both },
  { label: 'eROC Submission', path: `${CRG_BASE}/eroc-submission`, roles: both },
  { label: 'BO Submission', path: `${CRG_BASE}/bo-submission`, roles: both },
  { label: 'Documents', path: `${CRG_BASE}/documents`, roles: both },
  { label: 'Payments', path: `${CRG_BASE}/payments`, roles: both },
  { label: 'Reports', path: `${CRG_BASE}/reports`, roles: both },
];
