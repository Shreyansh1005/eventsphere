import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { initialEvents } from '../data/mockEvents';
import { api } from '../api/client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const EventContext = createContext(null);

const LOCAL_BOOKMARKS = 'eventsphere_bookmarks';
const readLocal = () => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_BOOKMARKS) || '[]');
  } catch {
    return [];
  }
};

/**
 * Public-site state: the event catalogue, filters, saved events, the event modal and checkout.
 * Events come from the API; the bundled mock events are only used when the server is unreachable.
 */
export const EventProvider = ({ children }) => {
  const navigate = useNavigate();
  const { isAuthenticated, user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [apiOnline, setApiOnline] = useState(true);
  const [rsvps, setRsvps] = useState([]); // publicIds the user holds tickets for
  const [localBookmarks, setLocalBookmarks] = useState(readLocal);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedLocation, setSelectedLocation] = useState('Anywhere');
  const [selectedDate, setSelectedDate] = useState('Any Date');

  const [activeModalEvent, setActiveModalEvent] = useState(null);
  const [checkoutEvent, setCheckoutEvent] = useState(null);

  const loadEvents = useCallback(async () => {
    try {
      const list = await api.get('/events');
      setEvents(list);
      setApiOnline(true);
    } catch (err) {
      console.warn('API offline — showing sample events:', err.message);
      setEvents(initialEvents);
      setApiOnline(false);
    } finally {
      setEventsLoading(false);
    }
  }, []);

  const refreshMine = useCallback(async () => {
    if (!isAuthenticated) {
      setRsvps([]);
      return;
    }
    try {
      const orders = await api.get('/me/tickets');
      setRsvps([...new Set(orders.filter((o) => o.status === 'confirmed').map((o) => o.event?.publicId))]);
    } catch {
      /* ignore */
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);
  useEffect(() => {
    refreshMine();
  }, [refreshMine]);

  const bookmarks = isAuthenticated ? user?.bookmarks || [] : localBookmarks;

  const toggleBookmark = useCallback(
    async (eventId) => {
      const was = bookmarks.includes(eventId);
      if (!isAuthenticated) {
        const next = was ? localBookmarks.filter((b) => b !== eventId) : [...localBookmarks, eventId];
        setLocalBookmarks(next);
        try {
          localStorage.setItem(LOCAL_BOOKMARKS, JSON.stringify(next));
        } catch {
          /* storage unavailable */
        }
      } else {
        try {
          const res = await api.post(`/me/bookmarks/${eventId}`);
          updateUser({ bookmarks: res.data.bookmarks });
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
      }
      showToast(was ? 'Removed from saved events' : 'Saved to your list', was ? 'info' : 'success');
    },
    [bookmarks, isAuthenticated, localBookmarks, updateUser, showToast]
  );

  /** "RSVP" / "Get tickets" — opens checkout, or asks the visitor to sign in first */
  const openCheckout = useCallback(
    (eventOrId, opts = {}) => {
      const event = typeof eventOrId === 'string' ? events.find((e) => e.id === eventOrId) : eventOrId;
      if (!event) return;
      if (!apiOnline) {
        showToast('Ticketing needs the EventSphere server. Start the backend to book.', 'info');
        return;
      }
      if (!isAuthenticated) {
        showToast('Sign in to book tickets', 'info');
        navigate(`/login?next=${encodeURIComponent(opts.returnTo || `/events/${event.id}?checkout=1`)}`);
        return;
      }
      setActiveModalEvent(null);
      setCheckoutEvent(event);
    },
    [events, apiOnline, isAuthenticated, navigate, showToast]
  );

  const toggleRsvp = useCallback(
    (eventId) => {
      if (rsvps.includes(eventId)) {
        navigate('/me/tickets');
        return;
      }
      openCheckout(eventId);
    },
    [rsvps, navigate, openCheckout]
  );

  const onCheckoutComplete = useCallback(
    (reg) => {
      refreshMine();
      loadEvents();
      if (reg) setRsvps((r) => [...new Set([...r, reg.eventPublicId])]);
    },
    [refreshMine, loadEvents]
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      const matchesQuery =
        !q || [evt.title, evt.category, evt.tagline, evt.location, evt.organizer?.name].some((v) => (v || '').toLowerCase().includes(q));
      const matchesCategory = selectedCategory === 'All' || evt.category === selectedCategory;
      const loc = (evt.location || '').toLowerCase();
      const matchesLocation =
        selectedLocation === 'Anywhere' ||
        (selectedLocation === 'Online' ? loc.includes('online') || evt.mode === 'online' : loc.includes(selectedLocation.toLowerCase().split(',')[0]));
      let matchesDate = true;
      if (selectedDate !== 'Any Date' && evt.startDate) {
        const days = (new Date(evt.startDate).getTime() - Date.now()) / 864e5;
        if (selectedDate === 'This Week') matchesDate = days >= -1 && days <= 7;
        if (selectedDate === 'This Month') matchesDate = days >= -1 && days <= 31;
        if (selectedDate === 'Upcoming') matchesDate = days >= -1;
      }
      return matchesQuery && matchesCategory && matchesLocation && matchesDate;
    });
  }, [events, searchQuery, selectedCategory, selectedLocation, selectedDate]);

  const value = {
    events,
    eventsLoading,
    filteredEvents,
    rsvps,
    bookmarks,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    selectedLocation,
    setSelectedLocation,
    selectedDate,
    setSelectedDate,
    activeModalEvent,
    setActiveModalEvent,
    checkoutEvent,
    setCheckoutEvent,
    openCheckout,
    onCheckoutComplete,
    showToast,
    toggleBookmark,
    toggleRsvp,
    apiOnline,
    reloadEvents: loadEvents,
    // v1 compatibility: "Create" and "Tickets" now route into the portals
    setIsCreateModalOpen: (open) => open && navigate(isAuthenticated ? '/organizer/events/new' : '/signup?portal=organizer'),
    setIsTicketsDrawerOpen: (open) => open && navigate(isAuthenticated ? '/me/tickets' : '/login'),
  };

  return <EventContext.Provider value={value}>{children}</EventContext.Provider>;
};

export const useEventContext = () => useContext(EventContext);