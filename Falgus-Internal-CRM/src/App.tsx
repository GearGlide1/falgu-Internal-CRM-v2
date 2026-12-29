import React, { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { SessionProvider, useSession } from './lib/session';
import Login from './screens/Login';
import Home from './screens/Home';
import OrderDetail from './screens/OrderDetail';
import Orders from './screens/Orders';
import NewOrder from './screens/NewOrder';
import Farmers from './screens/Farmers';
import AddFarmer from './screens/AddFarmer';
import FarmerDetail from './screens/FarmerDetail';
import Search from './screens/Search';
import WhatsAppPreview from './screens/WhatsAppPreview';
import GatePass from './screens/GatePass';
import PublicGate from './screens/PublicGate';
import Scan from './screens/Scan';
import ActivityLog from './screens/Activity';
import Users from './screens/Users';
import SettingsScreen from './screens/Settings';
import Profile from './screens/Profile';
import { Skel } from './components/ui';

const AdminDashboard = React.lazy(() => import('./screens/AdminDashboard'));
const ComponentPreview = React.lazy(() => import('./screens/ComponentPreview'));

// A route a role may not use sends that role home instead of showing a screen that names the
// capability, so nothing in the app hints that the route exists.
function OnlyFor({ team, children }: { team: 'sales' | 'ops' | 'admin' | Array<'sales' | 'ops' | 'admin'>; children: React.ReactNode }) {
  const { user } = useSession();
  const allowed = Array.isArray(team) ? team : [team];
  if (user && !allowed.includes(user.team)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/gate" element={<PublicGate />} />
        <Route path="/gate/:token" element={<PublicGate />} />
        <Route path="/" element={<Home />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/new" element={<OnlyFor team="sales"><NewOrder /></OnlyFor>} />
        <Route path="/orders/:id" element={<OrderDetail />} />
        <Route path="/orders/:id/whatsapp" element={<WhatsAppPreview />} />
        <Route path="/farmers" element={<Farmers />} />
        <Route path="/farmers/new" element={<OnlyFor team="sales"><AddFarmer /></OnlyFor>} />
        <Route path="/farmers/:id" element={<FarmerDetail />} />
        <Route path="/search" element={<Search />} />
        <Route path="/pass/:token" element={<GatePass />} />
        <Route path="/scan" element={<OnlyFor team="ops"><Scan /></OnlyFor>} />
        <Route path="/activity" element={<OnlyFor team={["ops", "admin"]}><ActivityLog /></OnlyFor>} />
        <Route path="/users" element={<OnlyFor team="admin"><Users /></OnlyFor>} />
        <Route path="/settings" element={<OnlyFor team="admin"><SettingsScreen /></OnlyFor>} />
        <Route path="/reports" element={
          <Suspense fallback={<main className="wrap"><Skel rows={4} hero /></main>}>
            <OnlyFor team="admin"><AdminDashboard mode="reports" /></OnlyFor>
          </Suspense>
        } />
        <Route path="/me" element={<Profile />} />
        <Route path="/preview" element={
          <Suspense fallback={<main className="wrap"><Skel rows={4} hero /></main>}>
            <ComponentPreview />
          </Suspense>
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SessionProvider>
  );
}
