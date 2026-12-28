import { Registration } from '../models/Registration.js';
import { Event } from '../models/Event.js';
import { notify } from './notify.js';

/** Sends a "starts tomorrow" reminder once per order, for events starting within the next 24h. */
export async function runReminders() {
  const now = new Date();
  const soon = new Date(now.getTime() + 24 * 3600e3);
  const events = await Event.find({ status: 'published', startDate: { $gte: now, $lte: soon } }).select('_id title publicId displayDate time venue');
  let sent = 0;
  for (const ev of events) {
    const regs = await Registration.find({ event: ev._id, status: 'confirmed', reminderSentAt: { $exists: false } }).select('user');
    if (!regs.length) continue;
    sent += await notify(regs.map((r) => r.user), {
      type: 'reminder',
      title: `Tomorrow: ${ev.title}`,
      message: `${ev.displayDate} · ${ev.time} · ${ev.venue}. Your tickets are in your EventSphere wallet.`,
      link: '/me/tickets',
    });
    await Registration.updateMany({ _id: { $in: regs.map((r) => r._id) } }, { reminderSentAt: now });
  }
  return sent;
}

export function startReminderJob() {
  const every = Number(process.env.REMINDER_INTERVAL_MIN || 30) * 60 * 1000;
  const tick = () => runReminders().catch((e) => console.warn('reminder job:', e.message));
  setTimeout(tick, 10_000);
  return setInterval(tick, every);
}
