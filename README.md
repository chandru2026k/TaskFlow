# TaskFlow - Collaborative Project Management (Trello / Asana)

TaskFlow is a modern, full-stack, collaborative project and task management application built with Node.js, Express, SQLite, React (Vite), and Socket.IO for real-time WebSockets synchronization.

---

## 🌟 Key Features

1. **User Authentication & Role System**
   - JWT-based authentication with password hashing (`bcryptjs`) and **Google OAuth 2.0 Sign-In**.
   - Profile management with Google profile pictures, customizable avatars, and color identifiers.
   - Quick one-click demo login buttons for instant team testing (Alex, Sarah, Marcus, Elena).

2. **Group Projects & Workspace Management**
   - Create projects with custom titles and descriptions.
   - Team memberships with role permissions (`owner`, `admin`, `member`).
   - Member search & email invitation dialog.
   - Project progress tracker calculating completion rates dynamically.

3. **Interactive Project Boards (Kanban)**
   - Customizable board columns (*To Do*, *In Progress*, *Review*, *Done*).
   - Drag-and-drop task movement between columns and positions.
   - Celebratory visual feedback (confetti) upon moving tasks to *Done*.
   - Filter board tasks by Assignee and Priority level.

4. **Task Cards & Comprehensive Detail Modal**
   - Task priorities (*Urgent*, *High*, *Medium*, *Low*).
   - Assign tasks to any project member.
   - Due dates with visual indicators and overdue highlighting.
   - Inline editable title and rich description.

5. **Communication & Comments Thread**
   - Threaded discussion directly inside task cards.
   - Real-time comment broadcasting across connected users.
   - Real-time remote typing indicator (*"Sarah is typing..."*).
   - Comment deletion for authors.

6. **Real-Time WebSockets & Notifications (Bonus)**
   - Socket.IO rooms per project (`project_{id}`) and user (`user_{id}`).
   - Instant multi-client synchronization: task creation, movement, updates, and comments.
   - Presence tracking showing count of active collaborators online.
   - Dedicated Notification Drawer alerting users when assigned tasks or mentioned in comments.

---

## 🚀 How to Run TaskFlow Locally

### 1. Start the Backend API & WebSocket Server
```bash
cd server
npm start
# Server listens on http://localhost:5001
```

### 2. Start the Frontend Vite Client
```bash
cd client
npm run dev
# Open in browser: http://localhost:3000
```

### 3. Demo Credentials
All seeded demo accounts use the password: `password123`
- **Alex Rivera (Team Lead)**: `alex@taskflow.dev`
- **Sarah Chen (Product Designer)**: `sarah@taskflow.dev`
- **Marcus Johnson (Fullstack Dev)**: `marcus@taskflow.dev`
- **Elena Rostova (Security Engineer)**: `elena@taskflow.dev`

### 4. Enabling Google Authentication (OAuth 2.0)
1. Create an **OAuth 2.0 Web Client ID** in [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Under **Authorized JavaScript origins**, add `http://localhost:3000` (and `http://localhost:3001` if Vite falls back to 3001).
3. Copy `server/.env.example` to `server/.env` and set `GOOGLE_CLIENT_ID=<your-client-id>`.
4. Restart the backend server — the **Continue with Google** button will automatically activate.
