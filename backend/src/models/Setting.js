import mongoose from 'mongoose';

const SettingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'platform', unique: true },
    platformName: { type: String, default: 'EventSphere' },
    currency: { type: String, default: 'USD' },
    platformFeePercent: { type: Number, default: 5, min: 0, max: 50 },
    platformFeeFixed: { type: Number, default: 0.5, min: 0 },
    passFeesToBuyer: { type: Boolean, default: false },
    paymentMethods: {
      card: { type: Boolean, default: true },
      apple_pay: { type: Boolean, default: true },
      google_pay: { type: Boolean, default: true },
      mada: { type: Boolean, default: false },
      stc_pay: { type: Boolean, default: false },
      bank_transfer: { type: Boolean, default: false },
    },
    requireEventApproval: { type: Boolean, default: false },
    allowOrganizerSignup: { type: Boolean, default: true },
    payoutMinimum: { type: Number, default: 50 },
    supportEmail: { type: String, default: 'support@eventsphere.app' },
  },
  { timestamps: true, toJSON: { transform: (_d, r) => { delete r.__v; delete r._id; return r; } } }
);

export const Setting = mongoose.model('Setting', SettingSchema);

export async function getSettings() {
  let s = await Setting.findOne({ key: 'platform' });
  if (!s) s = await Setting.create({ key: 'platform' });
  return s;
}
