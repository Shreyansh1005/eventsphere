import mongoose from 'mongoose';

const TicketSchema = new mongoose.Schema({
  code: { type: String, required: true, index: true },
  ticketTypeId: mongoose.Schema.Types.ObjectId,
  ticketTypeName: String,
  price: Number,
  holderName: String,
  holderEmail: String,
  checkedIn: { type: Boolean, default: false },
  checkedInAt: Date,
});

/** An order: one checkout for one event, containing one or more tickets */
const RegistrationSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    eventPublicId: { type: String, index: true },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    buyerName: String,
    buyerEmail: String,
    buyerPhone: String,
    items: [
      {
        _id: false,
        ticketTypeId: mongoose.Schema.Types.ObjectId,
        name: String,
        price: Number,
        currency: String,
        qty: Number,
      },
    ],
    tickets: { type: [TicketSchema], default: [] },
    quantity: { type: Number, default: 1 },
    subtotal: { type: Number, default: 0 },
    fees: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    currency: { type: String, default: 'USD' },
    // 'verifying' = buyer paid by UPI / bank transfer and the organizer is checking the payment
    status: { type: String, enum: ['pending', 'verifying', 'confirmed', 'cancelled', 'refunded'], default: 'pending', index: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    confirmedAt: Date,
    reminderSentAt: Date,
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_d, r) => { r.id = r._id.toString(); delete r.__v; return r; } } }
);

export const Registration = mongoose.model('Registration', RegistrationSchema);