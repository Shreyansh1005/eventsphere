import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Compass, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, Panel, EmptyState, useAsync, Skeleton } from '../../portal/ui';
import { money } from '../../lib/format';

export default function SavedEvents() {
  const { updateUser } = useAuth();
  const { data, loading, setData } = useAsync(() => api.get('/me/bookmarks'), []);
  const remove = async (id) => {
    const res = await api.post(`/me/bookmarks/${id}`);
    updateUser({ bookmarks: res.data.bookmarks });
    setData((d) => d.filter((e) => e.id !== id));
  };
  return (
    <>
      <PageHeader eyebrow="Wishlist" title="Saved events" subtitle="Events you bookmarked from the site." />
      {loading && !data ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-72" />)}</div>
      ) : !data?.length ? (
        <Panel><EmptyState icon={Bookmark} title="No saved events" action={<Link to="/#event-grid-section" className="ps-btn ps-btn-gold"><Compass /> Browse events</Link>}>Tap the bookmark on any event to keep it here.</EmptyState></Panel>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 ps-stagger">
          {data.map((e) => (
            <div key={e.id} className="ps-panel overflow-hidden group">
              <Link to={`/events/${e.id}`}>
                <div className="h-40 bg-cover bg-center transition-transform duration-500 group-hover:scale-[1.03]" style={{ backgroundImage: `url('${e.image}')` }} />
              </Link>
              <div className="p-4">
                <div className="ps-eyebrow !text-[9.5px]">{e.category} · {e.displayDate}</div>
                <Link to={`/events/${e.id}`} className="block font-bold text-[15px] mt-1.5 line-clamp-1 hover:underline">{e.title}</Link>
                <div className="ps-muted text-[12.5px] mt-1 line-clamp-1">{e.venue}, {e.location}</div>
                <div className="flex items-center justify-between mt-4">
                  <span className="font-bold" style={{ color: 'var(--ps-gold-hi)' }}>{e.isFree ? 'Free' : `From ${money(e.price, e.currency)}`}</span>
                  <div className="flex gap-2">
                    <button className="ps-btn ps-btn-sm ps-btn-ghost" onClick={() => remove(e.id)} aria-label="Remove"><Trash2 /></button>
                    <Link to={`/events/${e.id}?checkout=1`} className="ps-btn ps-btn-sm ps-btn-gold">Get tickets</Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
