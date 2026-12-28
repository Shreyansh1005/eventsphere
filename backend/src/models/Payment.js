import mongoose from 'mongoose';

export const PAYMENT_METHODS = ['card', 'apple_pay', 'google_pay', 'mada', 'stc_pay', 'upi', 'bank_transfer', 'free'];
/** Methods where the buyer pays the organizer directly and the organizer confirms receipt */
export const DIRECT_METHODS = ['upi', 'bank_transfer'];

const PaymentSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, index: true },
    registration: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    amount: { type: Number, required: true, min: 0 }, // what the buyer pays
    platformFee: { type: Number, default: 0 },
    organizerNet: { type: Number, default: 0 },
    currency: { type: String, default: 'USD' },
    method: { type: String, enum: PAYMENT_METHODS, default: 'card' },
    provider: { type: String, enum: ['simulated', 'stripe', 'manual', 'none'], default: 'simulated' },
    providerRef: String,
    checkoutUrl: String,
    cardBrand: String,
    cardLast4: String,
    // 'platform' = money collected by EventSphere and paid out later · 'direct' = paid straight to the organizer (UPI / bank)
    settlement: { type: String, enum: ['platform', 'direct'], default: 'platform' },
    // pending → submitted (buyer sent proof of a direct payment) → paid | failed
    status: { type: String, enum: ['pending', 'submitted', 'paid', 'failed', 'refunded'], default: 'pending', index: true },
    proof: {
      reference: String, // UPI UTR / bank transaction reference
      payerName: String,
      screenshot: String, // small data URL, optional
      submittedAt: Date,
    },
    review: {
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      at: Date,
      note: String,
    },
    failureReason: String,
    paidAt: { type: Date, index: true },
    refundedAt: Date,
    refundReason: String,
  },
  { timestamps: true, toJSON: { transform: (_d, r) => { r.id = r._id.toString(); delete r.__v; return r; } } }
);

export const Payment = mongoose.model('Payment', PaymentSchema);