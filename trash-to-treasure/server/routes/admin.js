const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Listing = require('../models/Listing');
const { Notification, Orphanage } = require('../models/Notification');
const { protect, restrictTo } = require('../middleware/auth');

// All admin routes require login + admin/moderator role
router.use(protect);
router.use(restrictTo('admin', 'moderator'));

// ── GET /api/admin/stats ─────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const [
      totalUsers, activeUsers, totalListings,
      pendingListings, approvedListings, donations,
      openReports, totalFood,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      Listing.countDocuments(),
      Listing.countDocuments({ status: 'pending' }),
      Listing.countDocuments({ status: 'approved' }),
      Listing.countDocuments({ type: 'donate', status: 'approved' }),
      Listing.countDocuments({ flagged: true }),
      Listing.countDocuments({ type: 'food' }),
    ]);

    // Category breakdown
    const categories = await Listing.aggregate([
      { $match: { status: 'approved' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    // Recent signups (last 7 days by day)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const dailySignups = await User.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
      }},
      { $sort: { _id: 1 } },
    ]);

    res.json({
      success: true,
      data: {
        totalUsers, activeUsers, totalListings,
        pendingListings, approvedListings, donations,
        openReports, totalFood, categories, dailySignups,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/admin/users ─────────────────────────────
router.get('/users', async (req, res) => {
  try {
    const { role, status, search, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (role)   filter.role = role;
    if (status === 'active')   filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (search) {
      filter.$or = [
        { firstName: new RegExp(search, 'i') },
        { lastName:  new RegExp(search, 'i') },
        { email:     new RegExp(search, 'i') },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .select('-password')
      .sort('-createdAt')
      .skip(skip)
      .limit(Number(limit));

    res.json({ success: true, total, data: { users } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── PATCH /api/admin/users/:id ────────────────────────
router.patch('/users/:id', restrictTo('admin'), async (req, res) => {
  try {
    const { role, isActive } = req.body;
    const updates = {};
    if (role !== undefined)     updates.role = role;
    if (isActive !== undefined) updates.isActive = isActive;

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select('-password');
    res.json({ success: true, data: { user } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/admin/pending ───────────────────────────
router.get('/pending', async (req, res) => {
  try {
    const listings = await Listing.find({ status: 'pending' })
      .populate('seller', 'firstName lastName email avatar')
      .sort('createdAt');
    res.json({ success: true, data: { listings } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── PATCH /api/admin/listings/:id/approve ────────────
router.patch('/listings/:id/approve', async (req, res) => {
  try {
    const listing = await Listing.findByIdAndUpdate(
      req.params.id,
      { status: 'approved', flagged: false },
      { new: true }
    ).populate('seller', 'firstName lastName email');

    // TODO: send notification to seller
    res.json({ success: true, message: 'Listing approved.', data: { listing } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── PATCH /api/admin/listings/:id/reject ─────────────
router.patch('/listings/:id/reject', async (req, res) => {
  try {
    const { reason } = req.body;
    const listing = await Listing.findByIdAndUpdate(
      req.params.id,
      { status: 'rejected' },
      { new: true }
    );
    res.json({ success: true, message: 'Listing rejected.', data: { listing } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/admin/reports ───────────────────────────
router.get('/reports', async (req, res) => {
  try {
    const flagged = await Listing.find({ flagged: true, status: 'approved' })
      .populate('seller', 'firstName lastName email')
      .populate('reports.reportedBy', 'firstName lastName')
      .sort('-updatedAt');
    res.json({ success: true, data: { flagged } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── DELETE /api/admin/listings/:id ───────────────────
router.delete('/listings/:id', async (req, res) => {
  try {
    await Listing.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Listing removed.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/admin/orphanages ───────────────────────
router.post('/orphanages', async (req, res) => {
  try {
    const orphanage = await Orphanage.create({ ...req.body, isVerified: true });
    res.status(201).json({ success: true, data: { orphanage } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/admin/orphanages ────────────────────────
router.get('/orphanages', async (req, res) => {
  try {
    const orphanages = await Orphanage.find().sort('name');
    res.json({ success: true, data: { orphanages } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
