const mongoose = require('mongoose');

const listingSchema = new mongoose.Schema({
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },

  title:       { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, maxlength: 2000 },

  type: {
    type: String,
    enum: ['resale', 'donate', 'food'],
    required: true,
  },

  category: {
    type: String,
    enum: ['electronics', 'clothes', 'furniture', 'food', 'books', 'appliances', 'other'],
    required: true,
  },

  condition: {
    type: String,
    enum: ['brand-new', 'like-new', 'good', 'fair', 'na'],
    default: 'good',
  },

  price: { type: Number, default: 0 },   // 0 = free

  images: [{ type: String }],            // Cloudinary URLs

  location: {
    city:    { type: String, required: true },
    area:    { type: String },
    pincode: { type: String },
    lat:     { type: Number },
    lng:     { type: Number },
  },

  // Food-specific fields
  food: {
    expiresAt:   { type: Date },
    servings:    { type: Number },
    matchedOrphanage: { type: mongoose.Schema.Types.ObjectId, ref: 'Orphanage' },
  },

  tags:    [{ type: String, lowercase: true }],
  mentions:[{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'sold', 'donated', 'expired'],
    default: 'pending',
  },

  // Engagement
  likes:    [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  comments: [{
    user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    text:      { type: String, maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
  }],
  views:    { type: Number, default: 0 },
  shares:   { type: Number, default: 0 },

  // Moderation
  reports: [{
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reason:     { type: String },
    date:       { type: Date, default: Date.now },
  }],
  flagged:    { type: Boolean, default: false },
  boosted:    { type: Boolean, default: false },
  boostExpiry:{ type: Date },

}, { timestamps: true });

// Index for location-based queries
listingSchema.index({ 'location.city': 1, category: 1, status: 1 });
listingSchema.index({ seller: 1 });
listingSchema.index({ createdAt: -1 });
listingSchema.index({ 'food.expiresAt': 1 }, { expireAfterSeconds: 0, partialFilterExpression: { type: 'food' } });

module.exports = mongoose.model('Listing', listingSchema);
