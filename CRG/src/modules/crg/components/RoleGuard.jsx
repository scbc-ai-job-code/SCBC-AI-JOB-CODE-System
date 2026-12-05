
import { useAuth } from "../../../context/AuthContext.jsx";
import useCRGUser from "../hooks/useCRGUser.js";

const standaloneStaff = {
  uid: "crg-local-staff",
  name: "Staff",
  email: "staff@scbc.local",
  role: "staff",
};

export default function RoleGuard({ roles, children }) {
  const { loading } = useAuth();
  const authenticatedUser = useCRGUser();

  if (loading) {
    return (
      <div className="text-center p-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-2">Loading CRG Workspace...</p>
      </div>
    );
  }

  const user = authenticatedUser || standaloneStaff;

  if (!roles.includes(user.role)) {
    return (
      <div className="alert alert-danger m-3">
        Access denied. This page is not available for your role.
      </div>
    );
  }

  return children;
}
