const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { initDB, db } = require('./db');
const { verifySocketToken } = require('./middleware/auth');

const authRouter = require('./routes/auth');
const createProjectRouter = require('./routes/projects');
const createTaskRouter = require('./routes/tasks');
const createCommentRouter = require('./routes/comments');
const createNotificationRouter = require('./routes/notifications');

// Initialize database
initDB();

const app = express();
const server = http.createServer(app);

// Setup Socket.IO with CORS
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH', 'DELETE']
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// Track active users and rooms
const onlineUsers = new Map(); // socketId -> { userId, name, email }

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error('Authentication error'));
  }
  const decoded = verifySocketToken(token);
  if (!decoded) {
    return next(new Error('Invalid token'));
  }
  socket.user = decoded;
  next();
});

io.on('connection', (socket) => {
  const user = socket.user;
  onlineUsers.set(socket.id, user);

  // Join personal user room for targeted notifications
  socket.join(`user_${user.id}`);

  // Broadcast presence
  io.emit('online_users', Array.from(onlineUsers.values()));

  // Join project board room
  socket.on('join_project', (projectId) => {
    socket.join(`project_${projectId}`);
    socket.to(`project_${projectId}`).emit('user_joined_project', {
      user,
      projectId
    });
  });

  // Leave project room
  socket.on('leave_project', (projectId) => {
    socket.leave(`project_${projectId}`);
    socket.to(`project_${projectId}`).emit('user_left_project', {
      user,
      projectId
    });
  });

  // User typing indicator in task comments
  socket.on('typing_comment', ({ projectId, taskId, isTyping }) => {
    socket.to(`project_${projectId}`).emit('user_typing_comment', {
      taskId,
      user: { id: user.id, name: user.name },
      isTyping
    });
  });

  socket.on('disconnect', () => {
    onlineUsers.delete(socket.id);
    io.emit('online_users', Array.from(onlineUsers.values()));
  });
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/projects', createProjectRouter(io));
app.use('/api/tasks', createTaskRouter(io));
app.use('/api/comments', createCommentRouter(io));
app.use('/api/notifications', createNotificationRouter(io));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'TaskFlow API', timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`TaskFlow Server running on http://localhost:${PORT}`);
});
