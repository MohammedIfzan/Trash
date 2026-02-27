const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Storage for listing images
const listingStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'trash-to-treasure/listings',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 900, height: 900, crop: 'limit', quality: 'auto' }],
  },
});

// Storage for profile/cover photos
const profileStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'trash-to-treasure/profiles',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face', quality: 'auto' }],
  },
});

const coverStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'trash-to-treasure/covers',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 1200, height: 400, crop: 'fill', quality: 'auto' }],
  },
});

// Multer instances
const uploadListingImages = multer({
  storage: listingStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
}).array('images', 5);

const uploadProfilePhoto = multer({
  storage: profileStorage,
  limits: { fileSize: 3 * 1024 * 1024 },
}).single('avatar');

const uploadCoverPhoto = multer({
  storage: coverStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
}).single('cover');

module.exports = { cloudinary, uploadListingImages, uploadProfilePhoto, uploadCoverPhoto };
