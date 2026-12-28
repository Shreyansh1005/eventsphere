import nodemailer from 'nodemailer';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';

let transporter = null;
function getTransporter() {
  if (transporter !== null) return transporter;
  if (!process.env.SMTP_HOST) {
    transporter = false;
    return transporter;
  }
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
}

function emailHtml(title, message, link) {
  const appUrl = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
  return `<div style="background:#050403;padding:32px;font-family:Inter,Arial,sans-serif">
    <div style="max-width:520px;margin:auto;background:#120f0a;border:1px solid #4a3a1d;border-radius:18px;padding:28px;color:#f7efdd">
      <div style="font-family:Georgia,serif;font-size:22px;color:#f7c65f;margin-bottom:6px">EventSphere</div>
      <h2 style="margin:12px 0 8px;font-size:18px">${title}</h2>
      <p style="color:#bcae90;line-height:1.6;white-space:pre-line">${message}</p>
      ${link ? `<a href="${appUrl}${link}" style="display:inline-block;margin-top:16px;padding:10px 20px;border-radius:999px;background:#e0a53f;color:#1b1710;font-weight:700;text-decoration:none">Open in EventSphere</a>` : ''}
    </div></div>`;
}

export async function sendEmail(to, title, message, link) {
  const t = getTransporter();
  if (!t) {
    if (process.env.LOG_EMAILS === 'true') console.log(`[email:dev] → ${to}: ${title}`);
    return false;
  }
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM || 'EventSphere <no-reply@eventsphere.app>',
      to,
      subject: title,
      text: `${message}\n\n${link || ''}`,
      html: emailHtml(title, message, link),
    });
    return true;
  } catch (err) {
    console.warn('Email send failed:', err.message);
    return false;
  }
}

/**
 * Notify one or more users in-app, and by email when they allow it.
 * @param {Array<string|ObjectId>|string} userIds
 */
export async function notify(userIds, { type = 'system', title, message = '', link = '', meta, sentBy, email = true }) {
  const ids = [...new Set((Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean).map(String))];
  if (!ids.length) return 0;
  await Notification.insertMany(ids.map((user) => ({ user, type, title, message, link, meta, sentBy })));

  if (email && getTransporter()) {
    const users = await User.find({ _id: { $in: ids }, 'notificationPrefs.email': { $ne: false } }).select('email');
    // fire-and-forget so API responses stay fast
    Promise.allSettled(users.map((u) => sendEmail(u.email, title, message, link)));
  }
  return ids.length;
}

export async function notifyAdmins(payload) {
  const admins = await User.find({ role: 'admin' }).select('_id');
  return notify(admins.map((a) => a._id), { ...payload, email: false });
}
