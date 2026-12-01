const express = require('express');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

function createTaskRouter(io) {
  const router = express.Router();
  router.use(authMiddleware);

  // Helper to fetch full task details including checklist items and labels
  function getTaskDetails(taskId) {
    const task = db.prepare(`
      SELECT t.*, 
             u_assign.name as assignee_name, u_assign.email as assignee_email, u_assign.avatar_color as assignee_color,
             u_creator.name as creator_name,
             (SELECT COUNT(*) FROM comments WHERE task_id = t.id) as comment_count,
             (SELECT COUNT(*) FROM checklists WHERE task_id = t.id) as total_checklists,
             (SELECT COUNT(*) FROM checklists WHERE task_id = t.id AND is_completed = 1) as completed_checklists
      FROM tasks t
      LEFT JOIN users u_assign ON t.assignee_id = u_assign.id
      JOIN users u_creator ON t.created_by = u_creator.id
      WHERE t.id = ?
    `).get(taskId);

    if (!task) return null;

    const checklists = db.prepare('SELECT * FROM checklists WHERE task_id = ? ORDER BY id ASC').all(taskId);
    const labels = db.prepare('SELECT * FROM task_labels WHERE task_id = ? ORDER BY id ASC').all(taskId);

    return {
      ...task,
      checklists,
      labels
    };
  }

  // Create a new task
  router.post('/', (req, res) => {
    try {
      const { project_id, column_id, title, description, priority = 'medium', assignee_id, due_date, labels = [] } = req.body;
      if (!project_id || !column_id || !title) {
        return res.status(400).json({ error: 'project_id, column_id, and title are required' });
      }

      // Check access
      const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(project_id, req.user.id);
      if (!member) {
        return res.status(403).json({ error: 'You are not a member of this project' });
      }

      const maxPos = db.prepare('SELECT MAX(position) as maxPos FROM tasks WHERE column_id = ?').get(column_id).maxPos || 0;

      const result = db.prepare(`
        INSERT INTO tasks (project_id, column_id, title, description, priority, assignee_id, due_date, position, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        project_id,
        column_id,
        title.trim(),
        description || '',
        priority,
        assignee_id || null,
        due_date || null,
        maxPos + 1,
        req.user.id
      );

      const taskId = result.lastInsertRowid;

      // Insert labels if provided
      if (Array.isArray(labels) && labels.length > 0) {
        const insertLabel = db.prepare('INSERT INTO task_labels (task_id, name, color) VALUES (?, ?, ?)');
        labels.forEach(l => {
          if (l.name) insertLabel.run(taskId, l.name.trim(), l.color || '#3b82f6');
        });
      }

      // Activity log
      db.prepare('INSERT INTO activity_logs (project_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(
        project_id, req.user.id, 'created_task', `Created task "${title.trim()}"`
      );

      const fullTask = getTaskDetails(taskId);

      // Handle notification if assigned to another user
      if (assignee_id && parseInt(assignee_id, 10) !== req.user.id) {
        const project = db.prepare('SELECT name FROM projects WHERE id = ?').get(project_id);
        db.prepare(`
          INSERT INTO notifications (user_id, type, title, message, project_id, task_id)
          VALUES (?, 'task_assigned', 'Assigned to task', ?, ?, ?)
        `).run(
          assignee_id,
          `${req.user.name} assigned you to "${fullTask.title}" in project "${project ? project.name : ''}"`,
          project_id,
          taskId
        );

        io.to(`user_${assignee_id}`).emit('notification', {
          type: 'task_assigned',
          title: 'Assigned to task',
          message: `${req.user.name} assigned you to "${fullTask.title}"`,
          project_id,
          task_id: taskId
        });
      }

      // Realtime broadcast to project room
      io.to(`project_${project_id}`).emit('task_created', fullTask);

      res.status(201).json(fullTask);
    } catch (err) {
      console.error('Create task error:', err);
      res.status(500).json({ error: 'Failed to create task' });
    }
  });

  // Get single task with comments, checklists, and labels
  router.get('/:id', (req, res) => {
    try {
      const taskId = parseInt(req.params.id, 10);
      const task = getTaskDetails(taskId);
      if (!task) return res.status(404).json({ error: 'Task not found' });

      // Check membership
      const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(task.project_id, req.user.id);
      if (!member) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const comments = db.prepare(`
        SELECT c.*, u.name as user_name, u.email as user_email, u.avatar_color as user_color
        FROM comments c
        JOIN users u ON c.user_id = u.id
        WHERE c.task_id = ?
        ORDER BY c.created_at ASC
      `).all(taskId);

      res.json({ ...task, comments });
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch task details' });
    }
  });

  // Update task details
  router.patch('/:id', (req, res) => {
    try {
      const taskId = parseInt(req.params.id, 10);
      const existing = getTaskDetails(taskId);
      if (!existing) return res.status(404).json({ error: 'Task not found' });

      const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(existing.project_id, req.user.id);
      if (!member) return res.status(403).json({ error: 'Access denied' });

      const { title, description, priority, assignee_id, due_date, column_id, position } = req.body;
      const previousAssignee = existing.assignee_id;

      db.prepare(`
        UPDATE tasks SET
          title = COALESCE(?, title),
          description = COALESCE(?, description),
          priority = COALESCE(?, priority),
          assignee_id = CASE WHEN ? = 'NULL' THEN NULL WHEN ? IS NOT NULL THEN ? ELSE assignee_id END,
          due_date = CASE WHEN ? = 'NULL' THEN NULL WHEN ? IS NOT NULL THEN ? ELSE due_date END,
          column_id = COALESCE(?, column_id),
          position = COALESCE(?, position),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        title !== undefined ? title : null,
        description !== undefined ? description : null,
        priority !== undefined ? priority : null,
        assignee_id === null ? 'NULL' : null, assignee_id !== undefined ? assignee_id : null, assignee_id !== undefined ? assignee_id : null,
        due_date === null ? 'NULL' : null, due_date !== undefined ? due_date : null, due_date !== undefined ? due_date : null,
        column_id !== undefined ? column_id : null,
        position !== undefined ? position : null,
        taskId
      );

      const updatedTask = getTaskDetails(taskId);

      // Notify new assignee if changed
      if (assignee_id && parseInt(assignee_id, 10) !== previousAssignee && parseInt(assignee_id, 10) !== req.user.id) {
        db.prepare(`
          INSERT INTO notifications (user_id, type, title, message, project_id, task_id)
          VALUES (?, 'task_assigned', 'Assigned to task', ?, ?, ?)
        `).run(
          assignee_id,
          `${req.user.name} assigned you to "${updatedTask.title}"`,
          updatedTask.project_id,
          taskId
        );

        io.to(`user_${assignee_id}`).emit('notification', {
          type: 'task_assigned',
          title: 'Assigned to task',
          message: `${req.user.name} assigned you to "${updatedTask.title}"`,
          project_id: updatedTask.project_id,
          task_id: taskId
        });
      }

      // Realtime update
      io.to(`project_${existing.project_id}`).emit('task_updated', updatedTask);

      res.json(updatedTask);
    } catch (err) {
      console.error('Update task error:', err);
      res.status(500).json({ error: 'Failed to update task' });
    }
  });

  // Checklist Item Endpoints
  router.post('/:id/checklists', (req, res) => {
    try {
      const taskId = parseInt(req.params.id, 10);
      const { title } = req.body;
      if (!title || !title.trim()) return res.status(400).json({ error: 'Checklist title is required' });

      const existing = getTaskDetails(taskId);
      if (!existing) return res.status(404).json({ error: 'Task not found' });

      const result = db.prepare('INSERT INTO checklists (task_id, title, is_completed) VALUES (?, ?, 0)')
        .run(taskId, title.trim());

      const item = db.prepare('SELECT * FROM checklists WHERE id = ?').get(result.lastInsertRowid);
      const updatedTask = getTaskDetails(taskId);
      io.to(`project_${existing.project_id}`).emit('task_updated', updatedTask);

      res.status(201).json({ item, task: updatedTask });
    } catch (err) {
      res.status(500).json({ error: 'Failed to add checklist item' });
    }
  });

  router.patch('/checklists/:itemId', (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId, 10);
      const { is_completed, title } = req.body;

      const item = db.prepare('SELECT * FROM checklists WHERE id = ?').get(itemId);
      if (!item) return res.status(404).json({ error: 'Checklist item not found' });

      db.prepare(`
        UPDATE checklists 
        SET is_completed = COALESCE(?, is_completed), title = COALESCE(?, title) 
        WHERE id = ?
      `).run(is_completed !== undefined ? (is_completed ? 1 : 0) : null, title || null, itemId);

      const updatedTask = getTaskDetails(item.task_id);
      io.to(`project_${updatedTask.project_id}`).emit('task_updated', updatedTask);

      res.json({ success: true, task: updatedTask });
    } catch (err) {
      res.status(500).json({ error: 'Failed to toggle checklist item' });
    }
  });

  router.delete('/checklists/:itemId', (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId, 10);
      const item = db.prepare('SELECT * FROM checklists WHERE id = ?').get(itemId);
      if (!item) return res.status(404).json({ error: 'Checklist item not found' });

      db.prepare('DELETE FROM checklists WHERE id = ?').run(itemId);
      const updatedTask = getTaskDetails(item.task_id);
      io.to(`project_${updatedTask.project_id}`).emit('task_updated', updatedTask);

      res.json({ success: true, task: updatedTask });
    } catch (err) {
      res.status(500).json({ error: 'Failed to remove checklist item' });
    }
  });

  // Label Endpoints
  router.post('/:id/labels', (req, res) => {
    try {
      const taskId = parseInt(req.params.id, 10);
      const { name, color = '#3b82f6' } = req.body;
      if (!name || !name.trim()) return res.status(400).json({ error: 'Label name is required' });

      const existing = getTaskDetails(taskId);
      if (!existing) return res.status(404).json({ error: 'Task not found' });

      db.prepare('INSERT INTO task_labels (task_id, name, color) VALUES (?, ?, ?)')
        .run(taskId, name.trim(), color);

      const updatedTask = getTaskDetails(taskId);
      io.to(`project_${existing.project_id}`).emit('task_updated', updatedTask);

      res.status(201).json(updatedTask);
    } catch (err) {
      res.status(500).json({ error: 'Failed to add label' });
    }
  });

  router.delete('/labels/:labelId', (req, res) => {
    try {
      const labelId = parseInt(req.params.labelId, 10);
      const label = db.prepare('SELECT * FROM task_labels WHERE id = ?').get(labelId);
      if (!label) return res.status(404).json({ error: 'Label not found' });

      db.prepare('DELETE FROM task_labels WHERE id = ?').run(labelId);
      const updatedTask = getTaskDetails(label.task_id);
      io.to(`project_${updatedTask.project_id}`).emit('task_updated', updatedTask);

      res.json({ success: true, task: updatedTask });
    } catch (err) {
      res.status(500).json({ error: 'Failed to remove label' });
    }
  });

  // Reorder/move task between columns or positions
  router.post('/move', (req, res) => {
    try {
      const { taskId, sourceColumnId, targetColumnId, newPosition, project_id } = req.body;
      if (!taskId || !targetColumnId || newPosition === undefined) {
        return res.status(400).json({ error: 'Invalid move parameters' });
      }

      const task = getTaskDetails(taskId);
      if (!task) return res.status(404).json({ error: 'Task not found' });

      // Update task column and position
      db.prepare(`
        UPDATE tasks 
        SET column_id = ?, position = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(targetColumnId, newPosition, taskId);

      const updated = getTaskDetails(taskId);

      io.to(`project_${task.project_id}`).emit('task_moved', {
        taskId,
        sourceColumnId,
        targetColumnId,
        newPosition,
        task: updated
      });

      res.json({ success: true, task: updated });
    } catch (err) {
      console.error('Move task error:', err);
      res.status(500).json({ error: 'Failed to move task' });
    }
  });

  // Delete task
  router.delete('/:id', (req, res) => {
    try {
      const taskId = parseInt(req.params.id, 10);
      const existing = getTaskDetails(taskId);
      if (!existing) return res.status(404).json({ error: 'Task not found' });

      const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(existing.project_id, req.user.id);
      if (!member) return res.status(403).json({ error: 'Access denied' });

      db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);

      io.to(`project_${existing.project_id}`).emit('task_deleted', {
        taskId,
        columnId: existing.column_id,
        projectId: existing.project_id
      });

      res.json({ success: true, taskId });
    } catch (err) {
      res.status(500).json({ error: 'Failed to delete task' });
    }
  });

  return router;
}

module.exports = createTaskRouter;
