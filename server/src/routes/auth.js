const express = require('express');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const { db } = require('../db');
const { generateToken, authMiddleware } = require('../middleware/auth');

const router = express.Router();

const AVATAR_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6',
  '#06b6d4', '#f97316', '#6366f1', '#14b8a6', '#e11d48'
];

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatar_color: user.avatar_color,
    avatar_url: user.avatar_url || null,
    auth_provider: user.auth_provider || 'local'
  };
}

function addUserToDemoProjects(userId) {
  const allProjects = db.prepare('SELECT id FROM projects').all();
  const insertMember = db.prepare('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)');
  allProjects.forEach(p => {
    insertMember.run(p.id, userId, 'member');
  });
}

async function verifyGooglePayload({ credential, accessToken }) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    const err = new Error('Google authentication is not configured on the server (missing GOOGLE_CLIENT_ID).');
    err.status = 503;
    throw err;
  }

  if (credential) {
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      const err = new Error('Google token did not contain an email address.');
      err.status = 400;
      throw err;
    }
    if (payload.email_verified === false) {
      const err = new Error('Google email address is not verified.');
      err.status = 403;
      throw err;
    }
    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase().trim(),
      name: payload.name || payload.email.split('@')[0],
      avatarUrl: payload.picture || null
    };
  }

  if (accessToken) {
    const tokenInfoRes = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!tokenInfoRes.ok) {
      const err = new Error('Invalid or expired Google access token.');
      err.status = 401;
      throw err;
    }
    const tokenInfo = await tokenInfoRes.json();
    const tokenAud = tokenInfo.aud || tokenInfo.azp;
    if (tokenAud !== clientId) {
      const err = new Error('Google token audience mismatch.');
      err.status = 401;
      throw err;
    }

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!userInfoRes.ok) {
      const err = new Error('Failed to fetch Google user profile.');
      err.status = 401;
      throw err;
    }
    const profile = await userInfoRes.json();
    if (!profile.email || profile.email_verified === false) {
      const err = new Error('Verified Google email is required.');
      err.status = 403;
      throw err;
    }

    return {
      googleId: profile.sub,
      email: profile.email.toLowerCase().trim(),
      name: profile.name || profile.email.split('@')[0],
      avatarUrl: profile.picture || null
    };
  }

  const err = new Error('Google credential or accessToken is required.');
  err.status = 400;
  throw err;
}

// Public auth configuration
router.get('/config', (req, res) => {
  const googleClientId = process.env.GOOGLE_CLIENT_ID || null;
  res.json({
    googleClientId,
    googleEnabled: Boolean(googleClientId)
  });
});

// Register
router.post('/register', (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const result = db.prepare(
      "INSERT INTO users (name, email, password, avatar_color, auth_provider) VALUES (?, ?, ?, ?, 'local')"
    ).run(name.trim(), cleanEmail, hashedPassword, color);

    const user = sanitizeUser({
      id: result.lastInsertRowid,
      name: name.trim(),
      email: cleanEmail,
      avatar_color: color,
      avatar_url: null,
      auth_provider: 'local'
    });

    addUserToDemoProjects(user.id);

    const token = generateToken(user);
    res.status(201).json({ user, token });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// Login
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.password) {
      return res.status(401).json({ error: 'This account uses Google Sign-In. Please continue with Google.' });
    }

    const valid = bcrypt.compareSync(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userData = sanitizeUser(user);
    const token = generateToken(userData);
    res.json({ user: userData, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Google OAuth Sign-In / Sign-Up
router.post('/google', async (req, res) => {
  try {
    const { credential, accessToken } = req.body;
    const googleProfile = await verifyGooglePayload({ credential, accessToken });

    let user = db.prepare('SELECT * FROM users WHERE google_id = ? OR email = ?')
      .get(googleProfile.googleId, googleProfile.email);

    if (user) {
      const nextProvider = user.auth_provider && !user.auth_provider.includes('google')
        ? `${user.auth_provider},google`
        : (user.auth_provider || 'google');

      db.prepare(`
        UPDATE users
        SET google_id = COALESCE(google_id, ?),
            avatar_url = COALESCE(?, avatar_url),
            auth_provider = ?
        WHERE id = ?
      `).run(googleProfile.googleId, googleProfile.avatarUrl, nextProvider, user.id);

      user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    } else {
      const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      const result = db.prepare(`
        INSERT INTO users (name, email, password, avatar_color, google_id, avatar_url, auth_provider)
        VALUES (?, ?, '', ?, ?, ?, 'google')
      `).run(
        googleProfile.name,
        googleProfile.email,
        color,
        googleProfile.googleId,
        googleProfile.avatarUrl
      );

      user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
      addUserToDemoProjects(user.id);
    }

    const userData = sanitizeUser(user);
    const token = generateToken(userData);
    res.json({ user: userData, token });
  } catch (err) {
    console.error('Google auth error:', err);
    res.status(err.status || 401).json({
      error: err.message || 'Google authentication failed'
    });
  }
});

// Current user profile
router.get('/me', authMiddleware, (req, res) => {
  try {
    const user = db.prepare(
      'SELECT id, name, email, avatar_color, avatar_url, auth_provider, created_at FROM users WHERE id = ?'
    ).get(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user profile' });
  }
});

// Search / list users for assigning tasks or inviting to projects
router.get('/users', authMiddleware, (req, res) => {
  try {
    const query = req.query.q ? `%${req.query.q}%` : '%';
    const users = db.prepare(
      'SELECT id, name, email, avatar_color, avatar_url FROM users WHERE name LIKE ? OR email LIKE ? LIMIT 30'
    ).all(query, query);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to query users' });
  }
});

module.exports = router;
