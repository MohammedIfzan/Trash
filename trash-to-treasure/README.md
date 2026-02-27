# 🗑️➡️💎 Trash To Treasure — Full Stack Setup Guide

## What You Built
A complete platform where users can:
- **Sign up / Log in** with real accounts stored in MongoDB
- **Post listings** with real photo uploads (via Cloudinary)
- **Chat in real-time** via Socket.IO
- **Browse listings** saved in a database
- **Admin dashboard** to approve listings and manage users

---

## 🗂️ Project Structure
```
trash-to-treasure/
├── server/
│   ├── index.js              ← Main server (Express + Socket.IO)
│   ├── config/
│   │   ├── db.js             ← MongoDB connection
│   │   └── cloudinary.js     ← Image upload config
│   ├── models/
│   │   ├── User.js           ← User accounts, auth, profile
│   │   ├── Listing.js        ← All listings (resale, donate, food)
│   │   ├── Message.js        ← Chat conversations & messages
│   │   └── Notification.js   ← Notifications & Orphanages
│   ├── routes/
│   │   ├── auth.js           ← Signup, login, profile, upload
│   │   ├── listings.js       ← CRUD listings + images + likes
│   │   ├── chat.js           ← Conversations + messages
│   │   └── admin.js          ← Dashboard, approvals, reports
│   └── middleware/
│       └── auth.js           ← JWT authentication
├── public/
│   └── index.html            ← Frontend (connects to backend)
├── .env.example              ← Environment variables template
└── package.json
```

---

## 🚀 Step-by-Step Setup

### STEP 1 — Install Node.js
Download from: https://nodejs.org (choose LTS version)
Verify: open terminal and run `node --version`

---

### STEP 2 — Set Up MongoDB (Free)
1. Go to https://cloud.mongodb.com
2. Click "Try Free" → create account
3. Create a free **M0 cluster** (free forever)
4. Click "Connect" → "Connect your application"
5. Copy the connection string — looks like:
   `mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/`
6. Replace `<password>` with your actual password

---

### STEP 3 — Set Up Cloudinary (Free image hosting)
1. Go to https://cloudinary.com → Sign up free
2. Go to your Dashboard
3. Copy your **Cloud Name**, **API Key**, **API Secret**

---

### STEP 4 — Configure Environment Variables
```bash
# In the trash-to-treasure folder:
cp .env.example .env
```
Then open `.env` and fill in:
```
MONGODB_URI=mongodb+srv://youruser:yourpass@cluster0.xxxxx.mongodb.net/trash-to-treasure
JWT_SECRET=make_up_any_long_random_string_here_abc123
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

---

### STEP 5 — Install Dependencies & Run
```bash
# Open terminal in the trash-to-treasure folder
npm install

# Start the server
npm start
```
You should see:
```
✅ MongoDB Connected: cluster0.xxxxx.mongodb.net
🚀 Server running on http://localhost:5000
```

---

### STEP 6 — Open the Frontend
Open `public/index.html` in your browser.
Or serve it properly:
```bash
# Install a simple static server (one time)
npm install -g serve

# Serve the frontend
serve public -p 3000
```
Then open: http://localhost:3000

---

## 📡 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/signup | Create account |
| POST | /api/auth/login | Login |
| GET | /api/auth/me | Get current user |
| PATCH | /api/auth/update-profile | Update profile |
| POST | /api/auth/upload-avatar | Upload profile photo |
| POST | /api/auth/upload-cover | Upload cover photo |
| PATCH | /api/auth/change-password | Change password |
| POST | /api/auth/follow/:id | Follow/unfollow user |

### Listings
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/listings | Browse all listings (with filters) |
| POST | /api/listings | Create listing (with photos) |
| GET | /api/listings/:id | Get single listing |
| PATCH | /api/listings/:id | Edit listing |
| DELETE | /api/listings/:id | Delete listing |
| POST | /api/listings/:id/like | Like/unlike |
| POST | /api/listings/:id/comment | Add comment |
| POST | /api/listings/:id/bookmark | Bookmark |
| POST | /api/listings/:id/report | Report listing |
| GET | /api/listings/food/nearby | Food + orphanage matching |

### Chat
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/chat/conversations | All conversations |
| POST | /api/chat/conversations | Start conversation |
| GET | /api/chat/conversations/:id/messages | Load messages |
| POST | /api/chat/conversations/:id/messages | Send message |

### Admin (Admin/Moderator only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/admin/stats | Dashboard analytics |
| GET | /api/admin/users | User list |
| PATCH | /api/admin/users/:id | Edit user / change role |
| GET | /api/admin/pending | Pending listings |
| PATCH | /api/admin/listings/:id/approve | Approve listing |
| PATCH | /api/admin/listings/:id/reject | Reject listing |
| GET | /api/admin/reports | Flagged content |
| DELETE | /api/admin/listings/:id | Delete listing |

---

## 🧑‍💼 Creating an Admin Account
After signing up normally, open MongoDB Atlas → Browse Collections → users collection → find your user → change `role` from `"user"` to `"admin"` → Save. Log out and log back in.

---

## 🔧 Troubleshooting

**MongoDB not connecting?**
- Check your IP is whitelisted in MongoDB Atlas → Network Access → Add IP → 0.0.0.0/0

**Images not uploading?**
- Verify your Cloudinary keys in .env
- Make sure there are no spaces around the = sign

**Socket.IO not connecting?**
- Make sure server is running on port 5000
- Check browser console for errors

**CORS errors?**
- Set CLIENT_URL in .env to match your frontend URL

---

## 🌐 Deploying to Production
- **Backend**: Deploy to [Railway](https://railway.app) or [Render](https://render.com) (free tiers)
- **Frontend**: Deploy to [Netlify](https://netlify.com) or [Vercel](https://vercel.com) (free)
- Update `CLIENT_URL` and API URL after deployment

---

Built with ❤️ — Node.js · Express · MongoDB · Socket.IO · Cloudinary
