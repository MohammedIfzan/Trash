const express = require('express');
const router = express.Router();
const { Conversation, Message } = require('../models/Message');
const { protect } = require('../middleware/auth');

// ── GET /api/chat/conversations ───────────────────────
router.get('/conversations', protect, async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
    .populate('participants', 'firstName lastName avatar lastActive')
    .populate('lastMessage')
    .populate('listing', 'title images price type')
    .sort({ lastMessageAt: -1 });

    res.json({ success: true, data: { conversations } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/chat/conversations ──────────────────────
// Start or get a conversation with another user
router.post('/conversations', protect, async (req, res) => {
  try {
    const { recipientId, listingId } = req.body;

    if (recipientId === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot chat with yourself.' });
    }

    // Check if conversation already exists
    let conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, recipientId] },
      listing: listingId || null,
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [req.user._id, recipientId],
        listing: listingId || null,
        unreadCount: { [recipientId]: 0, [req.user._id]: 0 },
      });
    }

    await conversation.populate('participants', 'firstName lastName avatar lastActive');
    if (listingId) await conversation.populate('listing', 'title images price type');

    res.json({ success: true, data: { conversation } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/chat/conversations/:id/messages ─────────
router.get('/conversations/:id/messages', protect, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ success: false, message: 'Conversation not found.' });

    if (!conversation.participants.includes(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    const { page = 1, limit = 50 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const messages = await Message.find({
      conversation: req.params.id,
      deletedFor: { $ne: req.user._id },
    })
    .populate('sender', 'firstName lastName avatar')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));

    // Mark messages as read
    await Message.updateMany(
      { conversation: req.params.id, sender: { $ne: req.user._id }, readBy: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } }
    );

    // Reset unread count for this user
    await Conversation.findByIdAndUpdate(req.params.id, {
      $set: { [`unreadCount.${req.user._id}`]: 0 },
    });

    res.json({ success: true, data: { messages: messages.reverse() } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/chat/conversations/:id/messages ────────
// Send a message (HTTP fallback — Socket.IO is preferred)
router.post('/conversations/:id/messages', protect, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ success: false, message: 'Conversation not found.' });

    if (!conversation.participants.includes(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    const { text, type = 'text' } = req.body;
    if (!text) return res.status(400).json({ success: false, message: 'Message text required.' });

    const message = await Message.create({
      conversation: req.params.id,
      sender: req.user._id,
      text,
      type,
      readBy: [req.user._id],
    });

    // Update conversation
    const otherUser = conversation.participants.find(p => p.toString() !== req.user._id.toString());
    await Conversation.findByIdAndUpdate(req.params.id, {
      lastMessage: message._id,
      lastMessageAt: new Date(),
      $inc: { [`unreadCount.${otherUser}`]: 1 },
    });

    await message.populate('sender', 'firstName lastName avatar');
    res.status(201).json({ success: true, data: { message } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── DELETE /api/chat/messages/:id ────────────────────
router.delete('/messages/:id', protect, async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ success: false, message: 'Message not found.' });

    if (message.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    await Message.findByIdAndUpdate(req.params.id, {
      $addToSet: { deletedFor: req.user._id },
    });

    res.json({ success: true, message: 'Message deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
