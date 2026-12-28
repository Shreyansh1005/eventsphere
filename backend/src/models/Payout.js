import mongoose from 'mongoose';

const PayoutSchema = new mongoose.Schema(
  {
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    method: { type: String, default: 'bank_transfer' },
    accountDetails: { type: String, default: '' },
    note: { type: String, default: '' },
    status: { type: String, enum: ['requested', 'approved', 'paid', 'rejected'], default: 'requested', index: true },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    processedAt: Date,
  },
  { timestamps: true, toJSON: { transform: (_d, r) => { r.id = r._id.toString(); delete r.__v; return r; } } }
);

export const Payout = mongoose.model('Payout', PayoutSchema);
