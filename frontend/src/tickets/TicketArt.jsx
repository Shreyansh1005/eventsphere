import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CalendarDays, MapPin, User, Hash, Building2 } from 'lucide-react';
import { money } from '../lib/format';
import { mergeDesign } from './designDefaults';
import './tickets.css';

const initials = (s = '') => s.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 4).toUpperCase();

/**
 * One ticket, drawn in the organizer's chosen layout.
 * Used in the ticket designer preview, checkout, the event website and the attendee wallet.
 *
 * @param event      event (title, displayDate, time, venue, location, mode, image, currency, organizer, ticketDesign)
 * @param design     optional design override (the designer passes its unsaved draft)
 * @param tier       ticket type ({ name, price, color })
 * @param holderName ticket holder
 * @param code       ticket code (QR). Leave empty for previews.
 */
export function TicketArt({ event, design: designOverride, tier, holderName, code, orderNumber, checkedIn, size = 'md', className = '' }) {
  const d = mergeDesign(designOverride || event?.ticketDesign);
  const accent = tier?.color || d.accent;
  const title = d.headline || event?.title || 'Your event';
  const logo = d.logoText || initials(event?.organizer?.name || event?.title || 'ES');
  const when = [event?.displayDate, event?.time].filter(Boolean).join(' · ') || 'Date to be announced';
  const where = event?.mode === 'online' ? 'Online event' : [event?.venue, event?.location].filter(Boolean).join(', ') || 'Venue to be announced';
  const price = tier ? (tier.price ? money(tier.price, tier.currency || event?.currency) : 'Free') : '';
  const bgImage = d.background === 'image' ? d.backgroundImage || event?.image : '';
  const qrValue = code || 'EVENTSPHERE-PREVIEW';

  const style = {
    '--tk-accent': accent,
    '--tk-accent2': d.accent2,
    ...(bgImage ? { '--tk-image': `url("${bgImage}")` } : {}),
  };

  const cls = [
    'tk',
    `tk--${d.layout}`,
    `tk--${d.theme}`,
    `tk-bg--${d.background}`,
    `tk-pat--${d.pattern}`,
    d.corners === 'sharp' ? 'tk--sharp' : '',
    size === 'sm' ? 'tk--sm' : '',
    className,
  ].join(' ');

  const details = (
    <div className="tk-details">
      {d.show.date && <div className="tk-row"><CalendarDays /><span>{when}</span></div>}
      {d.show.venue && <div className="tk-row"><MapPin /><span>{where}</span></div>}
      {d.show.organizer && event?.organizer?.name && <div className="tk-row"><Building2 /><span>{event.organizer.name}</span></div>}
    </div>
  );
  const holder = d.show.holder && (
    <div className="tk-holder">
      <span className="tk-label"><User /> Holder</span>
      <b>{holderName || 'Guest name'}</b>
    </div>
  );
  const meta = (
    <div className="tk-meta">
      {d.show.price && price && <span className="tk-price">{price}</span>}
      {d.show.orderNumber && <span className="tk-order"><Hash />{orderNumber || 'ORD-2026-XXXXXX'}</span>}
    </div>
  );
  const qr = (qrSize) => (
    <div className="tk-qr">
      <QRCodeSVG value={qrValue} size={qrSize} bgColor="#ffffff" fgColor="#0b0b0f" level="M" />
    </div>
  );
  const codeLine = <div className="tk-code">{code || 'TKT-PREVIEW'}</div>;
  const tierName = tier?.name || 'General Admission';
  const qs = size === 'sm' ? 0.72 : 1;

  let body;
  if (d.layout === 'stub') {
    body = (
      <>
        <div className="tk-side"><span>{tierName}</span></div>
        <div className="tk-main">
          <div className="tk-top"><span className="tk-logo">{logo}</span><span className="tk-tier">{tierName}</span></div>
          <h3 className="tk-title">{title}</h3>
          {details}
          <div className="tk-foot">{holder}{meta}</div>
        </div>
        <div className="tk-stub">{qr(Math.round(74 * qs))}{codeLine}</div>
      </>
    );
  } else if (d.layout === 'pass') {
    body = (
      <>
        <div className="tk-hole" />
        <div className="tk-pass-head"><span className="tk-logo">{logo}</span><span className="tk-label">Event pass</span></div>
        <h3 className="tk-title">{title}</h3>
        <div className="tk-pass-name">{d.show.holder ? holderName || 'Guest name' : tierName}</div>
        {details}
        <div className="tk-pass-qr">{qr(Math.round(96 * qs))}{codeLine}</div>
        <div className="tk-band"><span>{tierName}</span>{d.show.price && price && <span>{price}</span>}</div>
      </>
    );
  } else if (d.layout === 'minimal') {
    body = (
      <>
        <div className="tk-main">
          <div className="tk-top"><span className="tk-tier">{tierName}</span><span className="tk-logo">{logo}</span></div>
          <h3 className="tk-title">{title}</h3>
          {details}
          <div className="tk-foot">{holder}{meta}</div>
        </div>
        <div className="tk-qrcol">{qr(Math.round(82 * qs))}{codeLine}</div>
      </>
    );
  } else if (d.layout === 'festival') {
    body = (
      <>
        <div className="tk-fest-logo">{logo}</div>
        <div className="tk-main">
          <span className="tk-tier">{tierName}</span>
          <h3 className="tk-title">{title}</h3>
          {details}
          <div className="tk-foot">{holder}{meta}</div>
        </div>
        <div className="tk-fest-qr">{qr(Math.round(70 * qs))}{codeLine}</div>
      </>
    );
  } else {
    body = (
      <>
        <div className="tk-main">
          <div className="tk-top"><span className="tk-logo">{logo}</span><span className="tk-tier">{tierName}</span></div>
          <h3 className="tk-title">{title}</h3>
          {details}
          <div className="tk-foot">{holder}{meta}</div>
        </div>
        <div className="tk-stub">{qr(Math.round(82 * qs))}{codeLine}<span className="tk-label">Scan at entry</span></div>
      </>
    );
  }

  return (
    <div className={cls} style={style} data-es-true-color="">
      <div className="tk-pattern" aria-hidden="true" />
      {body}
      {d.footerNote && <div className="tk-note">{d.footerNote}</div>}
      {checkedIn && <div className="tk-stamp">Checked in</div>}
    </div>
  );
}

export default TicketArt;