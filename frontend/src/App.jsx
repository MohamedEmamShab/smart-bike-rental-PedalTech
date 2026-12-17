import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, homePath, useAuth } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Navbar from './components/Navbar.jsx';
import OfflineBanner from './components/OfflineBanner.jsx';
import InstallButton from './components/InstallButton.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Stations from './pages/Stations.jsx';
import Bikes from './pages/Bikes.jsx';
import Unlock from './pages/Unlock.jsx';
import Ride from './pages/Ride.jsx';
import History from './pages/History.jsx';
import Profile from './pages/Profile.jsx';
import Report from './pages/Report.jsx';
import AdminStations from './pages/admin/AdminStations.jsx';
import AdminBikes from './pages/admin/AdminBikes.jsx';
import AdminReports from './pages/admin/AdminReports.jsx';
import AdminStats from './pages/admin/AdminStats.jsx';

// Pages for logged-in users: the page itself (Outlet) plus the navigation bar.
function Shell() {
  return (
    <div className="shell">
      <Outlet />
      <Navbar />
    </div>
  );
}

// "/" and unknown addresses: the user's own home page, or login.
function Home() {
  const { user } = useAuth();
  return <Navigate to={user ? homePath(user) : '/login'} replace />;
}

// Every page is already connected here, so owners only edit their own page file.
export function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Any logged-in user */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Shell />}>
          <Route path="/stations" element={<Stations />} />
          <Route path="/bikes" element={<Bikes />} />
          <Route path="/unlock/:bikeId" element={<Unlock />} />
          <Route path="/ride" element={<Ride />} />
          <Route path="/history" element={<History />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/report" element={<Report />} />
        </Route>
      </Route>

      {/* Admin only */}
      <Route element={<ProtectedRoute role="admin" />}>
        <Route element={<Shell />}>
          <Route path="/admin" element={<Navigate to="/admin/stats" replace />} />
          <Route path="/admin/stations" element={<AdminStations />} />
          <Route path="/admin/bikes" element={<AdminBikes />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="/admin/stats" element={<AdminStats />} />
        </Route>
      </Route>

      <Route path="*" element={<Home />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <OfflineBanner />
        <InstallButton />
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
