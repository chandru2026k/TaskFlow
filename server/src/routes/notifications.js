const express = require('express');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

function createNotificationRouter(io) {
  const router = express.Router();
  router.use(authMiddleware);

  // Get notifications for current user
  router.get('/', (req, res) => {
    try {
      const notifications = db.prepare(`
        SELECT * FROM notifications 
        WHERE user_id = ? 
        ORDER BY created_at DESC 
        LIMIT 50
      `).all(req.user.id);

      const unreadCount = db.prepare(`
        SELECT COUNT(*) as count FROM notifications 
        WHERE user_id = ? AND is_read = 0
      `).get(req.user.id).count;

      res.json({ notifications, unreadCount });
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  // Mark all as read
  router.post('/mark-read', (req, res) => {
    try {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Failed to mark notifications read' });
    }
  });

  // Mark single as read
  router.patch('/:id/read', (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Failed to update notification' });
    }
  });

  // Clear all
  router.delete('/clear', (req, res) => {
    try {
      db.prepare('DELETE FROM notifications WHERE user_id = ?').run(req.user.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Failed to clear notifications' });
    }
  });

  return router;
}

module.exports = createNotificationRouter;
