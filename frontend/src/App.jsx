import React, { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';

import { AuthProvider, useAuth, homeFor } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { MetaProvider } from './context/MetaContext';
import { EventProvider, useEventContext } from './context/EventContext';
import { EventDetailsModal } from './components/EventDetailsModal';
import { Toast } from './components/Toast';
import { ThemeProvider, ThemeSwitcher } from './theme/ThemeProvider';
import EsIntro, { shouldPlayIntro } from './components/ui/EsIntro';
import EsMark, { PoweredBy } from './components/EsMark';

// Route-level code splitting: the cinematic landing, auth and each portal load on demand
const Landing = lazy(() => import('./pages/public/Landing'));
const EventPage = lazy(() => import('./pages/public/EventPage'));
const StripeReturn = lazy(() => import('./pages/public/StripeReturn'));
const NotFound = lazy(() => import('./pages/public/NotFound'));
const EventSite = lazy(() => import('./site/EventSite'));
const LoginPage = lazy(() => import('./components/auth/LoginPage'));
const SignUpPage = lazy(() => import('./components/auth/SignUpPage'));
const CheckoutModal = lazy(() => import('./components/CheckoutModal'));

const AttendeePortal = lazy(() => import('./portal/portals').then((m) => ({ default: m.AttendeePortal })));
const OrganizerPortal = lazy(() => import('./portal/portals').then((m) => ({ default: m.OrganizerPortal })));
const AdminPortal = lazy(() => import('./portal/portals').then((m) => ({ default: m.AdminPortal })));

const AttendeeHome = lazy(() => import('./pages/attendee/AttendeeHome'));
const MyTickets = lazy(() => import('./pages/attendee/MyTickets'));
const SavedEvents = lazy(() => import('./pages/attendee/SavedEvents'));
const Payments = lazy(() => import('./pages/attendee/Payments'));
const NotificationsPage = lazy(() => import('./pages/shared/NotificationsPage'));
const ProfilePage = lazy(() => import('./pages/shared/ProfilePage'));

const OrgDashboard = lazy(() => import('./pages/organizer/OrgDashboard'));
const OrgEvents = lazy(() => import('./pages/organizer/OrgEvents'));
const EventEditor = lazy(() => import('./pages/organizer/EventEditor'));
const EventWorkspace = lazy(() => import('./pages/organizer/EventWorkspace'));
const OrgPayments = lazy(() => import('./pages/organizer/OrgPayments'));
const OrgPayouts = lazy(() => import('./pages/organizer/OrgPayouts'));

const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'));
const AdminEvents = lazy(() => import('./pages/admin/AdminEvents'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminPayments = lazy(() => import('./pages/admin/AdminPayments'));
const AdminPayouts = lazy(() => import('./pages/admin/AdminPayouts'));
const AdminBroadcast = lazy(() => import('./pages/admin/AdminBroadcast'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));

function Boot() {
  return (
    <div className="auth-loading">
      <div className="flex flex-col items-center gap-4">
        <EsMark size={64} className="animate-pulse" />
        <span className="text-[12px] tracking-[0.2em] uppercase">Loading the stage…</span>
        <PoweredBy style={{ marginTop: 8, fontSize: 11 }} />
      </div>
    </div>
  );
}

/** Route guard: requires sign-in, and optionally one of `roles` */
function RequireAuth({ roles, children }) {
  const { isAuthenticated, loading, role } = useAuth();
  const location = useLocation();
  if (loading) return <Boot />;
  if (!isAuthenticated) {
    const portal = roles?.includes('admin') && roles.length === 1 ? 'admin' : roles?.includes('organizer') ? 'organizer' : 'attendee';
    return <Navigate to={`/login?portal=${portal}&next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  if (roles && !roles.includes(role)) return <Navigate to={homeFor(role)} replace />;
  return children;
}

function AppHome() {
  const { isAuthenticated, role, loading } = useAuth();
  if (loading) return <Boot />;
  return <Navigate to={isAuthenticated ? homeFor(role) : '/login'} replace />;
}

function GlobalOverlays() {
  const { checkoutEvent, setCheckoutEvent, onCheckoutComplete } = useEventContext();
  return (
    <>
      <EventDetailsModal />
      {checkoutEvent && (
        <Suspense fallback={null}>
          <CheckoutModal event={checkoutEvent} onClose={() => setCheckoutEvent(null)} onComplete={onCheckoutComplete} />
        </Suspense>
      )}
      <Toast />
    </>
  );
}

function AppRoutes() {
  return (
    <Suspense fallback={<Boot />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/events/:id" element={<EventPage />} />
        <Route path="/e/:slug" element={<EventSite />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/checkout/return" element={<RequireAuth><StripeReturn /></RequireAuth>} />
        <Route path="/app" element={<AppHome />} />

        <Route path="/me" element={<RequireAuth><AttendeePortal /></RequireAuth>}>
          <Route index element={<AttendeeHome />} />
          <Route path="tickets" element={<MyTickets />} />
          <Route path="saved" element={<SavedEvents />} />
          <Route path="payments" element={<Payments />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route path="/organizer" element={<RequireAuth roles={['organizer', 'admin']}><OrganizerPortal /></RequireAuth>}>
          <Route index element={<OrgDashboard />} />
          <Route path="events" element={<OrgEvents />} />
          <Route path="events/new" element={<EventEditor />} />
          <Route path="events/:id" element={<EventWorkspace />} />
          <Route path="events/:id/edit" element={<EventEditor />} />
          <Route path="payments" element={<OrgPayments />} />
          <Route path="payouts" element={<OrgPayouts />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route path="/admin" element={<RequireAuth roles={['admin']}><AdminPortal /></RequireAuth>}>
          <Route index element={<AdminOverview />} />
          <Route path="events" element={<AdminEvents />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="payouts" element={<AdminPayouts />} />
          <Route path="broadcast" element={<AdminBroadcast />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
      <GlobalOverlays />
    </Suspense>
  );
}

export function App() {
  // Opening animation plays on the first page load of each browser session
  const [intro, setIntro] = useState(shouldPlayIntro);
  return (
    <BrowserRouter>
      {intro && <EsIntro onDone={() => setIntro(false)} />}
      <ThemeProvider>
      <ToastProvider>
        <MetaProvider>
          <AuthProvider>
            <EventProvider>
              <AppRoutes />
            </EventProvider>
          </AuthProvider>
        </MetaProvider>
      </ToastProvider>
      <ThemeSwitcher />
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;