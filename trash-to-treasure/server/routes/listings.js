const express = require('express');
const router = express.Router();
const Listing = require('../models/Listing');
const { Orphanage } = require('../models/Notification');
const { protect, restrictTo, optionalAuth } = require('../middleware/auth');
const { uploadListingImages } = require('../config/cloudinary');

// ── GET /api/listings ─────────────────────────────────
// Public: browse approved listings with filters
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      type, category, city, minPrice, maxPrice,
      condition, search, sort = '-createdAt',
      page = 1, limit = 20
    } = req.query;

    const filter = { status: 'approved' };
    if (type)      filter.type = type;
    if (category)  filter.category = category;
    if (city)      filter['location.city'] = new RegExp(city, 'i');
    if (condition) filter.condition = condition;
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }
    if (search) {
      filter.$or = [
        { title: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') },
        { tags: new RegExp(search, 'i') },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await Listing.countDocuments(filter);
    const listings = await Listing.find(filter)
      .populate('seller', 'firstName lastName avatar city avgRating isVerified')
      .sort(sort)
      .skip(skip)
      .limit(Number(limit));

    res.json({
      success: true,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      data: { listings },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/listings/food/nearby ────────────────────
// Get food listings and match with orphanages
router.get('/food/nearby', async (req, res) => {
  try {
    const { city = 'Coimbatore' } = req.query;

    const foodListings = await Listing.find({
      type: 'food',
      status: 'approved',
      'location.city': new RegExp(city, 'i'),
      'food.expiresAt': { $gt: new Date() },
    })
    .populate('seller', 'firstName lastName avatar')
    .sort({ 'food.expiresAt': 1 });

    const orphanages = await Orphanage.find({
      city: new RegExp(city, 'i'),
      isVerified: true,
      isActive: true,
    });

    res.json({ success: true, data: { foodListings, orphanages } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/listings ────────────────────────────────
// Create listing with image uploads
router.post('/', protect, (req, res) => {
  uploadListingImages(req, res, async (err) => {
    if (err) return res.status(400).json({ success: false, message: err.message });

    try {
      const {
        title, description, type, category,
        condition, price, city, area, pincode,
        tags, foodExpiresAt, foodServings,
      } = req.body;

      // Collect uploaded image URLs
      const images = req.files ? req.files.map(f => f.path) : [];

      // Check listing limit for free plan
      const user = req.user;
      if (user.plan === 'free' && user.listingsThisMonth >= 5) {
        return res.status(403).json({
          success: false,
          message: 'Free plan allows 5 listings per month. Upgrade to Pro for unlimited listings.',
        });
      }

      const listing = await Listing.create({
        seller: user._id,
        title,
        description,
        type,
        category,
        condition: condition || 'good',
        price: type === 'donate' ? 0 : (Number(price) || 0),
        images,
        location: { city, area, pincode },
        tags: tags ? tags.split(',').map(t => t.trim().toLowerCase()) : [],
        food: type === 'food' ? {
          expiresAt: foodExpiresAt ? new Date(foodExpiresAt) : null,
          servings: Number(foodServings) || 0,
        } : undefined,
        status: 'pending', // Requires admin approval
      });

      // Increment monthly listing count
      await require('../models/User').findByIdAndUpdate(user._id, {
        $inc: { listingsThisMonth: 1 },
      });

      await listing.populate('seller', 'firstName lastName avatar city');

      res.status(201).json({ success: true, data: { listing } });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });
});

// ── GET /api/listings/:id ─────────────────────────────
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id)
      .populate('seller', 'firstName lastName avatar city avgRating isVerified followers')
      .populate('comments.user', 'firstName lastName avatar');

    if (!listing) return res.status(404).json({ success: false, message: 'Listing not found.' });

    // Increment view count
    listing.views += 1;
    await listing.save({ validateBeforeSave: false });

    res.json({ success: true, data: { listing } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── PATCH /api/listings/:id ───────────────────────────
router.patch('/:id', protect, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ success: false, message: 'Listing not found.' });

    if (listing.seller.toString() !== req.user._id.toString() && req.user.role === 'user') {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    const allowed = ['title', 'description', 'price', 'condition', 'status', 'location', 'tags'];
    allowed.forEach(f => { if (req.body[f] !== undefined) listing[f] = req.body[f]; });
    if (req.user.role !== 'user') listing.status = req.body.status || listing.status; // Admin can change status

    await listing.save();
    res.json({ success: true, data: { listing } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── DELETE /api/listings/:id ──────────────────────────
router.delete('/:id', protect, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ success: false, message: 'Listing not found.' });

    if (listing.seller.toString() !== req.user._id.toString() && req.user.role === 'user') {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    await listing.deleteOne();
    res.json({ success: true, message: 'Listing deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/listings/:id/like ───────────────────────
router.post('/:id/like', protect, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ success: false, message: 'Listing not found.' });

    const liked = listing.likes.includes(req.user._id);
    if (liked) {
      listing.likes.pull(req.user._id);
    } else {
      listing.likes.push(req.user._id);
    }
    await listing.save({ validateBeforeSave: false });

    res.json({ success: true, liked: !liked, likeCount: listing.likes.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/listings/:id/comment ────────────────────
router.post('/:id/comment', protect, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ success: false, message: 'Comment text required.' });

    const listing = await Listing.findByIdAndUpdate(
      req.params.id,
      { $push: { comments: { user: req.user._id, text } } },
      { new: true }
    ).populate('comments.user', 'firstName lastName avatar');

    res.json({ success: true, data: { comments: listing.comments } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/listings/:id/report ─────────────────────
router.post('/:id/report', protect, async (req, res) => {
  try {
    const { reason } = req.body;
    const listing = await Listing.findByIdAndUpdate(
      req.params.id,
      {
        $push: { reports: { reportedBy: req.user._id, reason } },
        $set: { flagged: true },
      },
      { new: true }
    );
    res.json({ success: true, message: 'Reported. Our team will review this listing.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/listings/:id/bookmark ──────────────────
router.post('/:id/bookmark', protect, async (req, res) => {
  try {
    const user = await require('../models/User').findById(req.user._id);
    const bookmarked = user.bookmarks.includes(req.params.id);
    if (bookmarked) {
      user.bookmarks.pull(req.params.id);
    } else {
      user.bookmarks.push(req.params.id);
    }
    await user.save({ validateBeforeSave: false });
    res.json({ success: true, bookmarked: !bookmarked });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/listings/my/listings ────────────────────
router.get('/my/listings', protect, async (req, res) => {
  try {
    const listings = await Listing.find({ seller: req.user._id }).sort('-createdAt');
    res.json({ success: true, data: { listings } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
