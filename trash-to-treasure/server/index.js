require('dotenv').config();
const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const cors       = require('cors');
const path       = require('path');
const connectDB  = require('./config/db');
const jwt        = require('jsonwebtoken');
const User       = require('./models/User');

// ── Connect to MongoDB ────────────────────────────────
connectDB();

const app    = express();
const server = http.createServer(app);

// ── Socket.IO ─────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || '*',
    methods: ['GET', 'POST'],
  },
});

// Socket.IO auth middleware
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('No token'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) return next(new Error('User not found'));
    socket.user = user;
    next();
  } catch (err) {
    next(new Error('Authentication error'));
  }
});

// Track online users
const onlineUsers = new Map(); // userId -> socketId

io.on('connection', (socket) => {
  const userId = socket.user._id.toString();
  onlineUsers.set(userId, socket.id);
  console.log(`⚡ ${socket.user.firstName} connected (${socket.id})`);

  // Broadcast online status
  socket.broadcast.emit('user:online', { userId });

  // ── Join conversation room ──────────────────────────
  socket.on('chat:join', (conversationId) => {
    socket.join(`conv:${conversationId}`);
  });

  socket.on('chat:leave', (conversationId) => {
    socket.leave(`conv:${conversationId}`);
  });

  // ── Send message ────────────────────────────────────
  socket.on('chat:message', async (data) => {
    try {
      const { conversationId, text, type = 'text', listingRef } = data;

      const { Conversation, Message } = require('./models/Message');

      // Verify user is participant
      const conversation = await Conversation.findById(conversationId);
      if (!conversation || !conversation.participants.includes(socket.user._id)) return;

      // Save message to DB
      const message = await Message.create({
        conversation: conversationId,
        sender: socket.user._id,
        text,
        type,
        listingRef: listingRef || null,
        readBy: [socket.user._id],
      });

      await message.populate('sender', 'firstName lastName avatar');

      // Update conversation metadata
      const otherUser = conversation.participants.find(p => p.toString() !== userId);
      await Conversation.findByIdAndUpdate(conversationId, {
        lastMessage: message._id,
        lastMessageAt: new Date(),
        $inc: { [`unreadCount.${otherUser}`]: 1 },
      });

      // Emit to conversation room
      io.to(`conv:${conversationId}`).emit('chat:newMessage', { message });

      // Emit notification to recipient if online
      const recipientSocketId = onlineUsers.get(otherUser.toString());
      if (recipientSocketId) {
        io.to(recipientSocketId).emit('notification:new', {
          type: 'message',
          title: 'New Message',
          body: `${socket.user.firstName}: ${text.slice(0, 60)}`,
          conversationId,
        });
      }
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  });

  // ── Typing indicator ────────────────────────────────
  socket.on('chat:typing', ({ conversationId, isTyping }) => {
    socket.to(`conv:${conversationId}`).emit('chat:typing', {
      userId,
      name: socket.user.firstName,
      isTyping,
    });
  });

  // ── Message read ────────────────────────────────────
  socket.on('chat:read', async ({ conversationId }) => {
    const { Message, Conversation } = require('./models/Message');
    await Message.updateMany(
      { conversation: conversationId, sender: { $ne: socket.user._id }, readBy: { $ne: socket.user._id } },
      { $addToSet: { readBy: socket.user._id } }
    );
    await Conversation.findByIdAndUpdate(conversationId, {
      $set: { [`unreadCount.${userId}`]: 0 },
    });
    socket.to(`conv:${conversationId}`).emit('chat:messagesRead', { userId, conversationId });
  });

  // ── Get online users ─────────────────────────────────
  socket.on('users:online', () => {
    socket.emit('users:online', { onlineUserIds: Array.from(onlineUsers.keys()) });
  });

  // ── Disconnect ───────────────────────────────────────
  socket.on('disconnect', () => {
    onlineUsers.delete(userId);
    socket.broadcast.emit('user:offline', { userId });
    console.log(`❌ ${socket.user.firstName} disconnected`);
  });
});

// ── Express Middlewares ───────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || '*',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files (uploaded images fallback)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ── API Routes ────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/listings', require('./routes/listings'));
app.use('/api/chat',     require('./routes/chat'));
app.use('/api/admin',    require('./routes/admin'));

// ── Health check ──────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV,
  });
});

// ── 404 Handler ───────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

// ── Global Error Handler ──────────────────────────────
app.use((err, req, res, next) => {
  console.error('🔥 Server Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Something went wrong.' : err.message,
  });
});

// ── Start Server ──────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = { app, io };
