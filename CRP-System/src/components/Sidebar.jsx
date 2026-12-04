import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";

const SIDEBAR_SECTIONS = [
  { key: "dashboard", label: "Dashboard", route: "dashboard" },
  { key: "company", label: "Company Registration", route: "register", step: "company" },
  { key: "directors", label: "Directors", route: "register", step: "directors" },
  { key: "stakeholders", label: "Stakeholders", route: "register", step: "stakeholders" },
  { key: "secretary", label: "Company Secretary", route: "register", step: "secretary" },
  {
    key: "beneficial-ownership",
    label: "Beneficial Ownership",
    route: "register",
    step: "beneficial-ownership",
  },
  {
    key: "registered-office",
    label: "Registered Office",
    route: "register",
    step: "registered-office",
  },
  { key: "documents", label: "Document Upload", route: "register", step: "documents" },
  { key: "review", label: "Review & Submit", route: "review" },
];

export default function Sidebar({ activeItem, onSelectSection }) {
  const { id } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const currentKey = (() => {
    if (activeItem) return activeItem;
    if (location.pathname.startsWith("/review")) return "review";
    if (location.pathname.startsWith("/register")) {
      return searchParams.get("step") || "company";
    }
    return "dashboard";
  })();

  function getTargetPath(item) {
    if (item.route === "dashboard") return "/dashboard";
    if (!id) return null;
    if (item.route === "review") return `/review/${id}`;
    return `/register/${id}?step=${item.step}`;
  }

  return (
    <aside className="sidebar">
      <div className="side-title">Registration Sections</div>
      <nav aria-label="Portal navigation">
        {SIDEBAR_SECTIONS.map((item) => {
          const isActive = currentKey === item.key;
          const target = getTargetPath(item);

          if (!target) {
            return (
              <a
                key={item.key}
                href="#select-registration"
                className={isActive ? "active" : undefined}
                aria-disabled="true"
                onClick={(e) => e.preventDefault()}
              >
                {item.label}
              </a>
            );
          }

          return (
            <Link
              key={item.key}
              to={target}
              className={isActive ? "active" : undefined}
              onClick={() => {
                if (onSelectSection) onSelectSection(item.key);
              }}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <p className="sidebar-note">
        Complete each section before proceeding to Review &amp; Submit.
      </p>
    </aside>
  );
}
