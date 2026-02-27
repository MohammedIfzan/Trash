const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  firstName:   { type: String, required: true, trim: true },
  lastName:    { type: String, required: true, trim: true },
  email:       { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:    { type: String, required: true, minlength: 6, select: false },
  mobile:      { type: String, trim: true },
  city:        { type: String, trim: true, default: 'Coimbatore' },
  bio:         { type: String, maxlength: 300 },
  avatar:      { type: String, default: '' },     // Cloudinary URL
  coverPhoto:  { type: String, default: '' },     // Cloudinary URL
  role:        { type: String, enum: ['user', 'moderator', 'admin'], default: 'user' },
  isVerified:  { type: Boolean, default: false },
  isActive:    { type: Boolean, default: true },

  // Social stats
  followers:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  following:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  bookmarks:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'Listing' }],

  // Badges
  badges: [{
    type: { type: String },
    label: { type: String },
    awardedAt: { type: Date, default: Date.now }
  }],

  // Ratings
  ratings: [{
    by:      { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    score:   { type: Number, min: 1, max: 5 },
    comment: { type: String },
    date:    { type: Date, default: Date.now }
  }],
  avgRating: { type: Number, default: 0 },

  // Privacy settings
  privacy: {
    publicProfile:    { type: Boolean, default: true },
    showPhone:        { type: Boolean, default: false },
    allowTagging:     { type: Boolean, default: true },
    shareLocation:    { type: Boolean, default: true },
  },

  // Notification preferences
  notifPrefs: {
    messages:        { type: Boolean, default: true },
    listingApproved: { type: Boolean, default: true },
    foodAlerts:      { type: Boolean, default: true },
    likes:           { type: Boolean, default: true },
    pushNotifs:      { type: Boolean, default: true },
    weeklyDigest:    { type: Boolean, default: false },
  },

  plan: { type: String, enum: ['free', 'pro', 'impact'], default: 'free' },
  listingsThisMonth: { type: Number, default: 0 },
  lastActive: { type: Date, default: Date.now },

}, { timestamps: true });

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Virtual: full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual: listing count
userSchema.virtual('listingCount', {
  ref: 'Listing',
  localField: '_id',
  foreignField: 'seller',
  count: true,
});

module.exports = mongoose.model('User', userSchema);
