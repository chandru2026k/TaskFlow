const express = require('express');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

function createProjectRouter(io) {
  const router = express.Router();
  router.use(authMiddleware);

  // List all projects the user is a member of or created
  router.get('/', (req, res) => {
    try {
      const projects = db.prepare(`
        SELECT p.id, p.name, p.description, p.created_by, p.created_at,
               pm.role, u.name as creator_name,
               (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count,
               (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as task_count,
               (SELECT COUNT(*) FROM tasks t 
                JOIN columns c ON t.column_id = c.id 
                WHERE t.project_id = p.id AND LOWER(c.title) LIKE '%done%') as completed_tasks
        FROM projects p
        JOIN project_members pm ON p.id = pm.project_id
        JOIN users u ON p.created_by = u.id
        WHERE pm.user_id = ?
        ORDER BY p.created_at DESC
      `).all(req.user.id);

      res.json(projects);
    } catch (err) {
      console.error('Fetch projects error:', err);
      res.status(500).json({ error: 'Failed to fetch projects' });
    }
  });

  // Create project
  router.post('/', (req, res) => {
    try {
      const { name, description } = req.body;
      if (!name) {
        return res.status(400).json({ error: 'Project name is required' });
      }

      const insertProject = db.prepare('INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)');
      const projectResult = insertProject.run(name.trim(), description || '', req.user.id);
      const projectId = projectResult.lastInsertRowid;

      // Add creator as owner
      db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)').run(projectId, req.user.id, 'owner');

      // Default Kanban columns
      const insertColumn = db.prepare('INSERT INTO columns (project_id, title, position, color) VALUES (?, ?, ?, ?)');
      insertColumn.run(projectId, 'To Do', 0, '#64748b');
      insertColumn.run(projectId, 'In Progress', 1, '#3b82f6');
      insertColumn.run(projectId, 'Review', 2, '#8b5cf6');
      insertColumn.run(projectId, 'Done', 3, '#10b981');

      const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
      
      // Notify via socket
      io.emit('project_created', { project, creatorId: req.user.id });

      res.status(201).json(project);
    } catch (err) {
      console.error('Create project error:', err);
      res.status(500).json({ error: 'Failed to create project' });
    }
  });

  // Get project details with full columns, tasks, and members
  router.get('/:id', (req, res) => {
    try {
      const projectId = parseInt(req.params.id, 10);

      // Check membership
      const membership = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, req.user.id);
      if (!membership) {
        return res.status(403).json({ error: 'You are not a member of this project' });
      }

      const project = db.prepare(`
        SELECT p.*, u.name as creator_name 
        FROM projects p 
        JOIN users u ON p.created_by = u.id 
        WHERE p.id = ?
      `).get(projectId);

      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }

      // Fetch members
      const members = db.prepare(`
        SELECT u.id, u.name, u.email, u.avatar_color, pm.role, pm.joined_at
        FROM project_members pm
        JOIN users u ON pm.user_id = u.id
        WHERE pm.project_id = ?
        ORDER BY pm.role DESC, u.name ASC
      `).all(projectId);

      // Fetch columns
      const columns = db.prepare(`
        SELECT * FROM columns WHERE project_id = ? ORDER BY position ASC, id ASC
      `).all(projectId);

      // Fetch all tasks for this project
      const tasks = db.prepare(`
        SELECT t.*, 
               u_assign.name as assignee_name, u_assign.email as assignee_email, u_assign.avatar_color as assignee_color,
               u_creator.name as creator_name,
               (SELECT COUNT(*) FROM comments WHERE task_id = t.id) as comment_count,
               (SELECT COUNT(*) FROM checklists WHERE task_id = t.id) as total_checklists,
               (SELECT COUNT(*) FROM checklists WHERE task_id = t.id AND is_completed = 1) as completed_checklists
        FROM tasks t
        LEFT JOIN users u_assign ON t.assignee_id = u_assign.id
        JOIN users u_creator ON t.created_by = u_creator.id
        WHERE t.project_id = ?
        ORDER BY t.position ASC, t.id ASC
      `).all(projectId);

      const allLabels = db.prepare(`
        SELECT tl.* FROM task_labels tl
        JOIN tasks t ON tl.task_id = t.id
        WHERE t.project_id = ?
      `).all(projectId);

      // Structure columns with tasks
      const columnsWithTasks = columns.map(col => ({
        ...col,
        tasks: tasks.filter(t => t.column_id === col.id).map(t => ({
          ...t,
          labels: allLabels.filter(l => l.task_id === t.id)
        }))
      }));

      res.json({
        ...project,
        role: membership.role,
        members,
        columns: columnsWithTasks
      });
    } catch (err) {
      console.error('Get project details error:', err);
      res.status(500).json({ error: 'Failed to get project details' });
    }
  });

  // Update project details
  router.patch('/:id', (req, res) => {
    try {
      const projectId = parseInt(req.params.id, 10);
      const { name, description } = req.body;

      const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, req.user.id);
      if (!member) {
        return res.status(403).json({ error: 'Access denied' });
      }

      db.prepare('UPDATE projects SET name = COALESCE(?, name), description = COALESCE(?, description) WHERE id = ?')
        .run(name || null, description !== undefined ? description : null, projectId);

      const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
      io.to(`project_${projectId}`).emit('project_updated', updated);

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: 'Failed to update project' });
    }
  });

  // Delete project
  router.delete('/:id', (req, res) => {
    try {
      const projectId = parseInt(req.params.id, 10);
      const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, req.user.id);
      if (!member || member.role !== 'owner') {
        return res.status(403).json({ error: 'Only the project owner can delete this project' });
      }

      db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
      io.to(`project_${projectId}`).emit('project_deleted', { projectId });

      res.json({ success: true, message: 'Project deleted' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to delete project' });
    }
  });

  // Add member to project
  router.post('/:id/members', (req, res) => {
    try {
      const projectId = parseInt(req.params.id, 10);
      const { userId, email, role = 'member' } = req.body;

      let targetUser = null;
      if (userId) {
        targetUser = db.prepare('SELECT id, name, email, avatar_color FROM users WHERE id = ?').get(userId);
      } else if (email) {
        targetUser = db.prepare('SELECT id, name, email, avatar_color FROM users WHERE email = ?').get(email.toLowerCase().trim());
      }

      if (!targetUser) {
        return res.status(404).json({ error: 'User not found to add to project' });
      }

      const existing = db.prepare('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, targetUser.id);
      if (existing) {
        return res.status(400).json({ error: 'User is already a project member' });
      }

      db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)').run(projectId, targetUser.id, role);

      const project = db.prepare('SELECT name FROM projects WHERE id = ?').get(projectId);

      // Create notification for added user
      db.prepare(`
        INSERT INTO notifications (user_id, type, title, message, project_id)
        VALUES (?, 'project_invite', 'Project Invitation', ?, ?)
      `).run(targetUser.id, `${req.user.name} added you to project "${project.name}"`, projectId);

      const newMember = {
        ...targetUser,
        role,
        joined_at: new Date().toISOString()
      };

      io.to(`project_${projectId}`).emit('member_added', { projectId, member: newMember });
      io.to(`user_${targetUser.id}`).emit('notification', {
        type: 'project_invite',
        title: 'Project Invitation',
        message: `${req.user.name} added you to project "${project.name}"`,
        projectId
      });

      res.status(201).json(newMember);
    } catch (err) {
      console.error('Add member error:', err);
      res.status(500).json({ error: 'Failed to add project member' });
    }
  });

  // Add column
  router.post('/:id/columns', (req, res) => {
    try {
      const projectId = parseInt(req.params.id, 10);
      const { title, color = '#64748b' } = req.body;
      if (!title) return res.status(400).json({ error: 'Column title is required' });

      const maxPos = db.prepare('SELECT MAX(position) as maxPos FROM columns WHERE project_id = ?').get(projectId).maxPos || 0;
      const result = db.prepare('INSERT INTO columns (project_id, title, position, color) VALUES (?, ?, ?, ?)').run(projectId, title.trim(), maxPos + 1, color);

      const newCol = {
        id: result.lastInsertRowid,
        project_id: projectId,
        title: title.trim(),
        position: maxPos + 1,
        color,
        tasks: []
      };

      io.to(`project_${projectId}`).emit('column_created', newCol);
      res.status(201).json(newCol);
    } catch (err) {
      res.status(500).json({ error: 'Failed to create column' });
    }
  });

  return router;
}

module.exports = createProjectRouter;
