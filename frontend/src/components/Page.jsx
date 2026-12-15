import { useAuth } from '../context/AuthContext.jsx';

// The frame every logged-in page uses: gold title bar, log out button, content.
export default function Page({ title, children }) {
  const { logout } = useAuth();
  return (
    <div className="page">
      <title>{`${title} | Smart Bike Rental`}</title>
      <header className="page-header">
        <h1>{title}</h1>
        <button type="button" className="header-btn" onClick={logout}>Log out</button>
      </header>
      <main className="page-body">{children}</main>
    </div>
  );
}
