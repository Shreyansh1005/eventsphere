import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { Payment } from '../models/Payment.js';
import { notify } from './notify.js';
import { randomCode, HttpError } from '../utils/http.js';

/**
 * Finalise a paid / free order: reserve inventory atomically, issue ticket codes, notify both sides.
 */
export async function confirmOrder(registrationId, paymentPatch = {}) {
  const reg = await Registration.findById(registrationId);
  if (!reg) throw new HttpError(404, 'Order not found');
  if (reg.status === 'confirmed') return reg;
  if (!['pending', 'verifying'].includes(reg.status)) throw new HttpError(400, `Order is ${reg.status}`);

  // Reserve every ticket type atomically (sold + qty <= quantity)
  const reserved = [];
  for (const item of reg.items) {
    // Optimistic concurrency: only increment if `sold` hasn't changed since we read it
    let applied = false;
    let soldOut = false;
    for (let attempt = 0; attempt < 5 && !applied && !soldOut; attempt++) {
      const ev = await Event.findById(reg.event).select('ticketTypes');
      const tt = ev?.ticketTypes.id(item.ticketTypeId);
      if (!tt || tt.sold + item.qty > tt.quantity) {
        soldOut = true;
        break;
      }
      const res = await Event.updateOne(
        { _id: reg.event, ticketTypes: { $elemMatch: { _id: item.ticketTypeId, sold: tt.sold } } },
        { $inc: { 'ticketTypes.$.sold': item.qty } }
      );
      applied = res.modifiedCount === 1;
    }
    if (!applied) {
      for (const r of reserved) {
        await Event.updateOne({ _id: reg.event, 'ticketTypes._id': r.ticketTypeId }, { $inc: { 'ticketTypes.$.sold': -r.qty } });
      }
      throw new HttpError(409, `"${item.name}" just sold out. Please pick another ticket.`);
    }
    reserved.push(item);
  }

  const event = await Event.findById(reg.event);
  event.syncSummary();
  await event.save();

  reg.tickets = reg.items.flatMap((item) =>
    Array.from({ length: item.qty }, () => ({
      code: `ES-${randomCode(4)}-${randomCode(4)}`,
      ticketTypeId: item.ticketTypeId,
      ticketTypeName: item.name,
      price: item.price,
      holderName: reg.buyerName,
      holderEmail: reg.buyerEmail,
    }))
  );
  reg.status = 'confirmed';
  reg.confirmedAt = new Date();
  await reg.save();

  if (reg.payment) {
    await Payment.updateOne({ _id: reg.payment }, { status: 'paid', paidAt: new Date(), ...paymentPatch });
  }

  const money = reg.total ? `${reg.currency} ${reg.total.toFixed(2)}` : 'Free';
  await notify(reg.user, {
    type: 'registration',
    title: `You're going to ${event.title}!`,
    message: `${reg.quantity} ticket(s) confirmed · ${event.displayDate} · ${event.venue}. Order ${reg.orderNumber} (${money}).`,
    link: '/me/tickets',
    meta: { registration: reg._id, event: event.publicId },
  });
  if (event.createdBy) {
    await notify(event.createdBy, {
      type: 'sale',
      title: `New registration · ${event.title}`,
      message: `${reg.buyerName} booked ${reg.quantity} ticket(s) (${money}).`,
      link: `/organizer/events/${event.publicId}?tab=orders`,
      email: false,
    });
  }
  return reg;
}

/** Cancel / refund an order and release inventory */
export async function releaseOrder(reg, newStatus = 'cancelled') {
  if (reg.status === 'confirmed') {
    for (const item of reg.items) {
      await Event.updateOne({ _id: reg.event, 'ticketTypes._id': item.ticketTypeId }, { $inc: { 'ticketTypes.$.sold': -item.qty } });
    }
    const event = await Event.findById(reg.event);
    if (event) {
      event.ticketTypes.forEach((t) => { if (t.sold < 0) t.sold = 0; });
      event.syncSummary();
      await event.save();
    }
  }
  reg.status = newStatus;
  await reg.save();
  return reg;
}