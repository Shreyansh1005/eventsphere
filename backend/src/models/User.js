import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const ROLES = ['attendee', 'organizer', 'admin'];

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email'],
    },
    password: { type: String, required: [true, 'Password is required'], minlength: 6, select: false },
    // 'user' is accepted for accounts created by v1 and normalised to 'organizer' on login
    role: { type: String, enum: [...ROLES, 'user'], default: 'attendee', index: true },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    avatar: {
      type: String,
      default: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80',
    },
    phone: { type: String, default: '', trim: true },
    company: { type: String, default: '', trim: true }, // organizer brand / organisation name
    bio: { type: String, default: '', maxlength: 600 },
    website: { type: String, default: '', trim: true },
    bookmarks: { type: [String], default: [] }, // event publicIds
    notificationPrefs: {
      email: { type: Boolean, default: true },
      reminders: { type: Boolean, default: true },
      marketing: { type: Boolean, default: false },
    },
    // Accounts where an organizer receives direct payments (shown to buyers at checkout)
    receiving: {
      upiId: { type: String, default: '', trim: true }, // e.g. name@okhdfcbank
      upiName: { type: String, default: '', trim: true }, // payee name shown in the UPI app
      bankName: { type: String, default: '', trim: true },
      accountName: { type: String, default: '', trim: true },
      accountNumber: { type: String, default: '', trim: true },
      iban: { type: String, default: '', trim: true },
      ifsc: { type: String, default: '', trim: true }, // India · SWIFT/BIC also fits here
      qrImage: { type: String, default: '' }, // the bank's own payment QR (small data URL)
      instructions: { type: String, default: '', maxlength: 500 },
    },
    lastLoginAt: Date,
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

UserSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

UserSchema.methods.matchPassword = function matchPassword(plain) {
  return bcrypt.compare(plain, this.password);
};

UserSchema.methods.publicProfile = function publicProfile() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    status: this.status,
    avatar: this.avatar,
    phone: this.phone,
    company: this.company,
    bio: this.bio,
    website: this.website,
    bookmarks: this.bookmarks,
    notificationPrefs: this.notificationPrefs,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', UserSchema);