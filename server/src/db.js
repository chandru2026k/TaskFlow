const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, '..', 'taskflow.db');
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

function initDB() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL DEFAULT '',
      avatar_color TEXT DEFAULT '#4f46e5',
      google_id TEXT,
      avatar_url TEXT,
      auth_provider TEXT DEFAULT 'local',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_members (
      project_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role TEXT DEFAULT 'member', -- owner, admin, member
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (project_id, user_id),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS columns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      color TEXT DEFAULT '#64748b',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      column_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      priority TEXT DEFAULT 'medium', -- low, medium, high, urgent
      assignee_id INTEGER,
      due_date TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (column_id) REFERENCES columns(id) ON DELETE CASCADE,
      FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL, -- task_assigned, new_comment, task_moved, project_invite
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      project_id INTEGER,
      task_id INTEGER,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS checklists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      is_completed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS task_labels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#3b82f6',
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe migrations for Google OAuth columns on existing databases
  const userCols = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
  if (!userCols.includes('google_id')) {
    db.exec('ALTER TABLE users ADD COLUMN google_id TEXT');
  }
  if (!userCols.includes('avatar_url')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar_url TEXT');
  }
  if (!userCols.includes('auth_provider')) {
    db.exec("ALTER TABLE users ADD COLUMN auth_provider TEXT DEFAULT 'local'");
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL');

  // Check if we need demo data
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount === 0) {
    seedDemoData();
  }
}

function seedDemoData() {
  const hash = bcrypt.hashSync('password123', 10);
  
  const insertUser = db.prepare('INSERT INTO users (name, email, password, avatar_color) VALUES (?, ?, ?, ?)');
  const u1 = insertUser.run('Alex Rivera', 'alex@taskflow.dev', hash, '#3b82f6').lastInsertRowid;
  const u2 = insertUser.run('Sarah Chen', 'sarah@taskflow.dev', hash, '#10b981').lastInsertRowid;
  const u3 = insertUser.run('Marcus Johnson', 'marcus@taskflow.dev', hash, '#f59e0b').lastInsertRowid;
  const u4 = insertUser.run('Elena Rostova', 'elena@taskflow.dev', hash, '#ec4899').lastInsertRowid;

  const insertProject = db.prepare('INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)');
  const p1 = insertProject.run('TaskFlow Product Launch v1.0', 'Cross-functional engineering and design roadmap for the initial public release', u1).lastInsertRowid;
  const p2 = insertProject.run('Mobile App Redesign', 'Revamping user experience and navigation for iOS and Android apps', u2).lastInsertRowid;

  const insertMember = db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)');
  [u1, u2, u3, u4].forEach(u => {
    insertMember.run(p1, u, u === u1 ? 'owner' : 'member');
  });
  [u2, u1, u3].forEach(u => {
    insertMember.run(p2, u, u === u2 ? 'owner' : 'member');
  });

  const insertCol = db.prepare('INSERT INTO columns (project_id, title, position, color) VALUES (?, ?, ?, ?)');
  const c1 = insertCol.run(p1, 'Backlog', 0, '#64748b').lastInsertRowid;
  const c2 = insertCol.run(p1, 'In Progress', 1, '#3b82f6').lastInsertRowid;
  const c3 = insertCol.run(p1, 'In Review', 2, '#8b5cf6').lastInsertRowid;
  const c4 = insertCol.run(p1, 'Done', 3, '#10b981').lastInsertRowid;

  // Project 2 columns
  insertCol.run(p2, 'Ideas & Wireframes', 0, '#64748b');
  insertCol.run(p2, 'Design System', 1, '#3b82f6');
  insertCol.run(p2, 'Prototyping', 2, '#8b5cf6');
  insertCol.run(p2, 'User Testing', 3, '#10b981');

  const insertTask = db.prepare(`
    INSERT INTO tasks (project_id, column_id, title, description, priority, assignee_id, due_date, position, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const t1 = insertTask.run(
    p1, c1,
    'Implement OAuth2 & Google Sign-In',
    'Allow team members to authenticate seamlessly with corporate Google Workspace accounts.',
    'high', u3, '2026-12-05', 0, u1
  ).lastInsertRowid;

  const t2 = insertTask.run(
    p1, c2,
    'Real-time WebSocket event synchronization',
    'Broadcast board state changes, task reordering, and live comment feeds with Socket.IO.',
    'urgent', u1, '2026-12-01', 0, u1
  ).lastInsertRowid;

  const t3 = insertTask.run(
    p1, c2,
    'Refine Kanban Drag-and-Drop UX',
    'Add smooth animations, responsive touch handles, and confetti celebration on moving tasks to Done.',
    'medium', u2, '2026-12-03', 1, u1
  ).lastInsertRowid;

  const t4 = insertTask.run(
    p1, c3,
    'Security Audit & SQL Injection Verification',
    'Ensure all parameterized queries, CORS configs, and JWT tokens are hardened.',
    'high', u4, '2026-12-02', 0, u1
  ).lastInsertRowid;

  const t5 = insertTask.run(
    p1, c4,
    'Database Schema Design & Migration Scripts',
    'Set up normalized SQLite schema for users, projects, columns, tasks, comments, and notifications.',
    'medium', u1, '2026-11-28', 0, u1
  ).lastInsertRowid;

  const insertComment = db.prepare('INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)');
  insertComment.run(t2, u2, 'I tested the socket connection with 10 concurrent tabs, latency is under 5ms!');
  insertComment.run(t2, u1, 'Awesome work Sarah, will merge into staging shortly.');
  insertComment.run(t3, u4, 'The drag feel is super responsive. Love the visual feedback!');

  const insertNotification = db.prepare(`
    INSERT INTO notifications (user_id, type, title, message, project_id, task_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNotification.run(u1, 'new_comment', 'New comment on Real-time WebSocket', 'Sarah Chen commented on your task.', p1, t2);
  insertNotification.run(u1, 'task_assigned', 'Assigned to task', 'You were assigned to Real-time WebSocket event synchronization.', p1, t2);
}

module.exports = {
  db,
  initDB
};
