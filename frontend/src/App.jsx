import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { auth } from "./api.js";
import { useToast } from "./ui.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Readiness from "./pages/Readiness.jsx";
import Events from "./pages/Events.jsx";
import Bookings from "./pages/Bookings.jsx";
import Waitlist from "./pages/Waitlist.jsx";
import Places from "./pages/Places.jsx";
import Installations from "./pages/Installations.jsx";
import Announcements from "./pages/Announcements.jsx";
import Notifications from "./pages/Notifications.jsx";
import PassTemplate from "./pages/PassTemplate.jsx";
import PassUpload from "./pages/PassUpload.jsx";
import IssuedPasses from "./pages/IssuedPasses.jsx";
import Clubs from "./pages/Clubs.jsx";
import Moderation from "./pages/Moderation.jsx";
import Tasks from "./pages/Tasks.jsx";
import PrReps from "./pages/PrReps.jsx";
import Users from "./pages/Users.jsx";
import Settings from "./pages/Settings.jsx";

const NAV = [
  { group: "Overview", items: [
    { to: "/", label: "Dashboard", element: <Dashboard /> },
    { to: "/readiness", label: "App Store readiness", element: <Readiness /> },
  ] },
  { group: "Festival", items: [
    { to: "/events", label: "Events", element: <Events /> },
    { to: "/bookings", label: "Bookings & tickets", element: <Bookings /> },
    { to: "/waitlist", label: "Waitlist", element: <Waitlist /> },
    { to: "/places", label: "Places", element: <Places /> },
    { to: "/installations", label: "Map installations", element: <Installations /> },
    { to: "/announcements", label: "Announcements", element: <Announcements /> },
    { to: "/notifications", label: "Push notifications", element: <Notifications /> },
  ] },
  { group: "Day passes", items: [
    { to: "/passes/day/template", label: "Day pass template", element: <PassTemplate key="day" passType="day" /> },
    { to: "/passes/day/upload", label: "Upload day passes (CSV)", element: <PassUpload key="day" passType="day" /> },
    { to: "/passes/day/issued", label: "Issued day passes", element: <IssuedPasses key="day" passType="day" /> },
  ] },
  { group: "Accommodation passes", items: [
    { to: "/passes/accommodation/template", label: "Accommodation pass template", element: <PassTemplate key="stay" passType="accommodation" /> },
    { to: "/passes/accommodation/upload", label: "Upload accommodation passes (CSV)", element: <PassUpload key="stay" passType="accommodation" /> },
    { to: "/passes/accommodation/issued", label: "Issued accommodation passes", element: <IssuedPasses key="stay" passType="accommodation" /> },
  ] },
  { group: "Community", items: [
    { to: "/clubs", label: "Clubs", element: <Clubs /> },
    { to: "/moderation", label: "Moderation & reports", element: <Moderation /> },
    { to: "/tasks", label: "Tasks & submissions", element: <Tasks /> },
    { to: "/pr", label: "PR representatives", element: <PrReps /> },
  ] },
  { group: "People & system", items: [
    { to: "/users", label: "Users", element: <Users /> },
    { to: "/settings", label: "App settings", element: <Settings /> },
  ] },
];

export default function App() {
  const toast = useToast();
  const [session, setSession] = useState(undefined);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    auth.session().then(setSession).catch(() => setSession(null));
    const ended = () => {
      setSession((current) => {
        if (current) toast.error("Your session ended. Sign in again.");
        return null;
      });
    };
    window.addEventListener("admin-session-ended", ended);
    return () => window.removeEventListener("admin-session-ended", ended);
  }, [toast]);

  if (session === undefined) return <div className="center muted">Loading…</div>;
  if (!session) return <Login onSignedIn={setSession} />;

  const logout = async () => {
    await auth.logout().catch(() => {});
    setSession(null);
  };

  return (
    <div className={`shell ${menuOpen ? "menu-open" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">MI</span>
          <div>
            <strong>Mood Indigo</strong>
            <span className="muted small">Admin panel</span>
          </div>
        </div>
        <nav onClick={() => setMenuOpen(false)}>
          {NAV.map((section) => (
            <div key={section.group} className="nav-group">
              <div className="nav-title">{section.group}</div>
              {section.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === "/"} className={({ isActive }) => `nav-link ${isActive ? "nav-active" : ""}`}>
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="muted small">Signed in as {session.username}</span>
          <button className="btn btn-small" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main className="content">
        <button className="btn menu-toggle" onClick={() => setMenuOpen((v) => !v)} aria-label="Menu">☰ Menu</button>
        <Routes>
          {NAV.flatMap((s) => s.items).map((item) => (
            <Route key={item.to} path={item.to} element={item.element} />
          ))}
          {/* Links from before passes were split by type. */}
          <Route path="/passes/template" element={<Navigate to="/passes/day/template" replace />} />
          {/* The old Aadhaar registration pages now go to the CSV upload. */}
          <Route path="/passes/registrations" element={<Navigate to="/passes/day/upload" replace />} />
          <Route path="/passes/day/registrations" element={<Navigate to="/passes/day/upload" replace />} />
          <Route path="/passes/accommodation/registrations" element={<Navigate to="/passes/accommodation/upload" replace />} />
          <Route path="/passes/issued" element={<Navigate to="/passes/day/issued" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
