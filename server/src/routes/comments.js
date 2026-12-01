const express = require('express');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

function createCommentRouter(io) {
  const router = express.Router();
  router.use(authMiddleware);

  // Add comment to task
  router.post('/:taskId', (req, res) => {
    try {
      const taskId = parseInt(req.params.taskId, 10);
      const { content } = req.body;
      if (!content || !content.trim()) {
        return res.status(400).json({ error: 'Comment content cannot be empty' });
      }

      const task = db.prepare(`
        SELECT t.*, p.name as project_name 
        FROM tasks t 
        JOIN projects p ON t.project_id = p.id 
        WHERE t.id = ?
      `).get(taskId);

      if (!task) {
        return res.status(404).json({ error: 'Task not found' });
      }

      // Check project membership
      const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(task.project_id, req.user.id);
      if (!member) {
        return res.status(403).json({ error: 'Access denied to this task' });
      }

      const insertResult = db.prepare(
        'INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)'
      ).run(taskId, req.user.id, content.trim());

      const commentId = insertResult.lastInsertRowid;
      const comment = db.prepare(`
        SELECT c.*, u.name as user_name, u.email as user_email, u.avatar_color as user_color
        FROM comments c
        JOIN users u ON c.user_id = u.id
        WHERE c.id = ?
      `).get(commentId);

      // Determine who to notify:
      // 1. Task assignee (if not commenter)
      // 2. Task creator (if not commenter and not assignee)
      const recipientIds = new Set();
      if (task.assignee_id && task.assignee_id !== req.user.id) {
        recipientIds.add(task.assignee_id);
      }
      if (task.created_by && task.created_by !== req.user.id) {
        recipientIds.add(task.created_by);
      }

      recipientIds.forEach(targetId => {
        db.prepare(`
          INSERT INTO notifications (user_id, type, title, message, project_id, task_id)
          VALUES (?, 'new_comment', 'New comment on task', ?, ?, ?)
        `).run(
          targetId,
          `${req.user.name} commented on "${task.title}": "${content.slice(0, 50)}${content.length > 50 ? '...' : ''}"`,
          task.project_id,
          taskId
        );

        io.to(`user_${targetId}`).emit('notification', {
          type: 'new_comment',
          title: 'New comment on task',
          message: `${req.user.name} commented on "${task.title}"`,
          project_id: task.project_id,
          task_id: taskId
        });
      });

      // Broadcast comment addition to task room & project room
      io.to(`project_${task.project_id}`).emit('comment_added', {
        taskId,
        comment,
        projectId: task.project_id
      });

      res.status(201).json(comment);
    } catch (err) {
      console.error('Add comment error:', err);
      res.status(500).json({ error: 'Failed to add comment' });
    }
  });

  // Delete comment
  router.delete('/item/:commentId', (req, res) => {
    try {
      const commentId = parseInt(req.params.commentId, 10);
      const comment = db.prepare('SELECT c.*, t.project_id FROM comments c JOIN tasks t ON c.task_id = t.id WHERE c.id = ?').get(commentId);
      if (!comment) return res.status(404).json({ error: 'Comment not found' });

      if (comment.user_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only delete your own comments' });
      }

      db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);

      io.to(`project_${comment.project_id}`).emit('comment_deleted', {
        taskId: comment.task_id,
        commentId,
        projectId: comment.project_id
      });

      res.json({ success: true, commentId });
    } catch (err) {
      res.status(500).json({ error: 'Failed to delete comment' });
    }
  });

  return router;
}

module.exports = createCommentRouter;
