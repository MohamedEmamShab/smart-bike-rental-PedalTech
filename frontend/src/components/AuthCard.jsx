// The centred card with the logo, shared by the login and register pages.
export default function AuthCard({ title, children }) {
  return (
    <main className="auth">
      <title>{`${title} | Smart Bike Rental`}</title>
      <div className="auth-card">
        <img className="auth-logo" src="/favicon.svg" alt="" width="72" height="72" />
        <p className="auth-brand">Smart Bike Rental</p>
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}
