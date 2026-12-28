import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { Notification } from '../models/Notification.js';
import { ah } from '../utils/http.js';

const router = Router();
router.use(protect);

/** GET /api/notifications?unread=true&limit=30 */
router.get(
  '/',
  ah(async (req, res) => {
    const filter = { user: req.user._id };
    if (req.query.unread === 'true') filter.read = false;
    const limit = Math.min(parseInt(req.query.limit, 10) || 30, 100);
    const [items, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(limit),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ]);
    res.json({ success: true, data: { items, unread } });
  })
);

router.get(
  '/unread-count',
  ah(async (req, res) => {
    const unread = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ success: true, data: { unread } });
  })
);

router.patch(
  '/:id/read',
  ah(async (req, res) => {
    await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { read: true });
    res.json({ success: true });
  })
);

router.post(
  '/read-all',
  ah(async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.json({ success: true });
  })
);

router.delete(
  '/:id',
  ah(async (req, res) => {
    await Notification.deleteOne({ _id: req.params.id, user: req.user._id });
    res.json({ success: true });
  })
);

export default router;
