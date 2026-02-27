const mongoose = require('mongoose');

// ── Notification ──────────────────────────────────────
const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  type: {
    type: String,
    enum: [
      'message', 'like', 'comment', 'follow',
      'listing_approved', 'listing_rejected',
      'food_alert', 'report_resolved',
      'mention', 'event_invite', 'group_invite'
    ],
    required: true,
  },
  title:   { type: String },
  body:    { type: String },
  link:    { type: String },
  read:    { type: Boolean, default: false },
  data:    { type: mongoose.Schema.Types.Mixed },
}, { timestamps: true });

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });

// ── Orphanage ─────────────────────────────────────────
const orphanageSchema = new mongoose.Schema({
  name:             { type: String, required: true },
  registrationNo:   { type: String, required: true, unique: true },
  address:          { type: String, required: true },
  city:             { type: String, required: true },
  pincode:          { type: String },
  contactPerson:    { type: String, required: true },
  phone:            { type: String, required: true },
  email:            { type: String },
  numberOfChildren: { type: Number, default: 0 },
  location: {
    lat: { type: Number },
    lng: { type: Number },
  },
  isVerified:   { type: Boolean, default: false },
  isActive:     { type: Boolean, default: true },
  linkedUser:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  foodReceived: { type: Number, default: 0 },   // total food donations received
}, { timestamps: true });

orphanageSchema.index({ city: 1, isVerified: 1 });

const Notification = mongoose.model('Notification', notificationSchema);
const Orphanage    = mongoose.model('Orphanage', orphanageSchema);

module.exports = { Notification, Orphanage };
