import Topbar from "./Topbar.jsx";
import Sidebar from "./Sidebar.jsx";

export default function Layout({ children, activeItem, onSelectSection }) {
  return (
    <>
      <Topbar />
      <div className="portal">
        <Sidebar activeItem={activeItem} onSelectSection={onSelectSection} />
        <main className="main">{children}</main>
      </div>
    </>
  );
}
