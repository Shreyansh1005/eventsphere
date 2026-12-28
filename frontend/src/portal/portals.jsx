import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Ticket, CreditCard, Bookmark, Bell, UserCircle, CalendarPlus, CalendarDays, Wallet,
  Users, ShieldCheck, Megaphone, Settings, Receipt, Compass, BarChart3,
} from 'lucide-react';
import { DashboardLayout } from './DashboardLayout';

export function AttendeePortal() {
  const navigate = useNavigate();
  return (
    <DashboardLayout
      portal="Attendee"
      basePath="/me"
      searchPlaceholder="Search events to attend…"
      onSearch={(q) => navigate(`/?q=${encodeURIComponent(q || '')}#event-grid-section`)}
      cta={
        <Link to="/#event-grid-section" className="ps-btn ps-btn-gold w-full">
          <Compass /> Discover events
        </Link>
      }
      nav={[
        { section: 'My space', items: [
          { to: '/me', end: true, label: 'Overview', icon: LayoutDashboard },
          { to: '/me/tickets', label: 'My tickets', icon: Ticket },
          { to: '/me/saved', label: 'Saved events', icon: Bookmark },
          { to: '/me/payments', label: 'Payments', icon: CreditCard },
        ] },
        { section: 'Account', items: [
          { to: '/me/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
          { to: '/me/profile', label: 'Profile', icon: UserCircle },
        ] },
      ]}
    />
  );
}

export function OrganizerPortal() {
  const navigate = useNavigate();
  return (
    <DashboardLayout
      portal="Organizer studio"
      basePath="/organizer"
      searchPlaceholder="Search your events…"
      onSearch={(q) => navigate(`/organizer/events?q=${encodeURIComponent(q || '')}`)}
      cta={
        <Link to="/organizer/events/new" className="ps-btn ps-btn-gold w-full">
          <CalendarPlus /> Create event
        </Link>
      }
      nav={[
        { section: 'Studio', items: [
          { to: '/organizer', end: true, label: 'Dashboard', icon: LayoutDashboard },
          { to: '/organizer/events', label: 'Events', icon: CalendarDays },
          { to: '/organizer/payments', label: 'Orders & payments', icon: Receipt },
          { to: '/organizer/payouts', label: 'Payouts', icon: Wallet },
        ] },
        { section: 'Account', items: [
          { to: '/organizer/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
          { to: '/organizer/profile', label: 'Organizer profile', icon: UserCircle },
        ] },
      ]}
    />
  );
}

export function AdminPortal() {
  const navigate = useNavigate();
  return (
    <DashboardLayout
      portal="Admin console"
      basePath="/admin"
      searchPlaceholder="Search users by name or email…"
      onSearch={(q) => navigate(`/admin/users?q=${encodeURIComponent(q || '')}`)}
      nav={[
        { section: 'Platform', items: [
          { to: '/admin', end: true, label: 'Overview', icon: BarChart3 },
          { to: '/admin/events', label: 'Events', icon: CalendarDays },
          { to: '/admin/users', label: 'Users', icon: Users },
        ] },
        { section: 'Money', items: [
          { to: '/admin/payments', label: 'Payments', icon: CreditCard },
          { to: '/admin/payouts', label: 'Payouts', icon: Wallet },
        ] },
        { section: 'Engage', items: [
          { to: '/admin/broadcast', label: 'Notify users', icon: Megaphone },
          { to: '/admin/notifications', label: 'My notifications', icon: Bell, badge: 'notifications' },
        ] },
        { section: 'System', items: [
          { to: '/admin/settings', label: 'Platform settings', icon: Settings },
          { to: '/admin/profile', label: 'Profile', icon: ShieldCheck },
        ] },
      ]}
    />
  );
}
