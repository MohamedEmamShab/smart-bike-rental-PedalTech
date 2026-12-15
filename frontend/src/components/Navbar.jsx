import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// [address, label, icon drawn as an SVG path on a 24x24 grid]
const RIDER_LINKS = [
  ['/stations', 'Stations', 'M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z'],
  ['/ride', 'Ride', 'M5.500 20a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM18.500 20a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM5.500 16.500 9 9h6l3.500 7.500M9 9l3 7.500H5.500M12 16.500 15 9l-1-3h2.500M7.500 7h3'],
  ['/history', 'History', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.500 2'],
  ['/report', 'Report', 'M12 3.500 2.500 20h19L12 3.500ZM12 10v4.500M12 17.300v.2'],
  ['/profile', 'Profile', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20.500c.8-3.700 4-5.500 8-5.500s7.200 1.800 8 5.500'],
];
const ADMIN_LINKS = [
  ['/admin/stats', 'Statistics', 'M4 20h16M6.500 20v-7M12 20V5M17.500 20v-10'],
  ['/admin/stations', 'Stations', RIDER_LINKS[0][2]],
  ['/admin/bikes', 'Bikes', RIDER_LINKS[1][2]],
  ['/admin/reports', 'Reports', RIDER_LINKS[3][2]],
];

// Bottom bar on phones, side bar on wide screens (see .navbar in app.css).
export default function Navbar() {
  const { user } = useAuth();
  const links = user.role === 'admin' ? ADMIN_LINKS : RIDER_LINKS;
  return (
    <nav className="navbar" aria-label="Main">
      {links.map(([to, label, icon]) => (
        <NavLink key={to} to={to}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
