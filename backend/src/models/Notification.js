import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['registration', 'payment', 'event_update', 'reminder', 'broadcast', 'system', 'payout', 'moderation', 'sale'],
      default: 'system',
    },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, default: '', maxlength: 2000 },
    link: { type: String, default: '' },
    read: { type: Boolean, default: false, index: true },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    meta: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true, toJSON: { transform: (_d, r) => { r.id = r._id.toString(); delete r.__v; return r; } } }
);

export const Notification = mongoose.model('Notification', NotificationSchema);

/** Record of an announcement sent by an organizer (to an event's attendees) or an admin (platform-wide) */
const AnnouncementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    message: { type: String, required: true },
    audience: { type: String, required: true }, // all | attendees | organizers | event
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
    channels: { type: [String], default: ['in_app'] },
    recipients: { type: Number, default: 0 },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    sentByRole: String,
  },
  { timestamps: true, toJSON: { transform: (_d, r) => { r.id = r._id.toString(); delete r.__v; return r; } } }
);

export const Announcement = mongoose.model('Announcement', AnnouncementSchema);
