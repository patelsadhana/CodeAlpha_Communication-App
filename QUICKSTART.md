# 🎥 Quick Start Guide - VisionMeet

## ✅ Setup Complete!

Your VisionMeet instance is now **running and ready to use**!

### 🚀 Running Application

Both servers are started:
- **Backend Server**: http://localhost:5000 (Node.js + Express + Socket.io)
- **Frontend App**: http://localhost:3000 (React)
- **Database**: MongoDB connected locally

---

## 🎬 How to Use

### Step 1: Register / Login
1. Open http://localhost:3000 in your browser
2. Click **"Sign up"** to create a new account
3. Fill in:
   - Username (unique)
   - Email
   - Display Name (optional)
   - Password (min 6 characters)
4. Click **"Sign Up"**

Or login if you already have an account

### Step 2: Create a Room
1. After login, you'll see the **Dashboard**
2. Click **"Create New Room"** button
3. Fill in:
   - **Room Name**: e.g., "Team Meeting"
   - **Description**: Optional
   - **Max Participants**: Number (default 10)
   - **Private Room**: Toggle if you want it private
4. Click **"Create Room"**

### Step 3: Join the Room
1. Click **"Join Room"** on the room card
2. **Allow camera and microphone access** when prompted
3. You'll see your video in the grid

### Step 4: Test Each Feature

#### 🎥 Video Calling
- Your video appears automatically
- Participants can join using the same room link
- Use mute/video toggle buttons in control bar
- Click the ✋ button to raise or lower your hand (icon turns yellow when active)

#### 🖥️ Screen Sharing
- Click **"Share Screen"** button
- Select screen or application window to share
- All participants see your shared screen
- Click **"Stop Sharing"** to resume camera

#### 💬 Chat
- Click **"💬 Chat"** tab
- Type messages
- Messages appear in real-time
- Optional encryption (set password first)

#### 🎨 Whiteboard
- Click **"Board"** tab
- Select color and brush size
- Draw collaboratively
- Save drawing as PNG
- Clear to start new drawing

#### 📁 File Sharing
- Click **"Files"** button
- Drag & drop files or click to browse
- Files are shared encrypted
- Other participants can download

---

## 📊 Testing Multi-User

To test with multiple users:

### In Same Computer:
1. Open new **incognito/private browser window**
2. Go to http://localhost:3000
3. Register with different account
4. Create/join same room
5. See video and features working!

### On Different Computer:
1. Get your computer IP: `ipconfig` (Windows) or `ifconfig` (Mac/Linux)
2. Replace `localhost` with your IP: `http://YOUR_IP:3000`
3. Register on other computer
4. Join same room
5. Real-time communication works!

---

## 🔐 Security Features

### Authentication
- ✅ Password hashing (bcrypt)
- ✅ JWT tokens (7-day expiry)
- ✅ Secure session management

### Encryption
- ✅ AES-256-GCM for messages
- ✅ RSA 4096 key pairs generated per user
- ✅ Client-side encryption available
- ✅ File integrity verification (SHA-256)

### WebRTC
- ✅ Peer-to-peer encrypted media (DTLS/SRTP)
- ✅ No central server stores video
- ✅ ICE candidate filtering

---

## 📁 Project Structure Quick Reference

```
VisionMeet/
├── backend/                 # Node.js/Express server
│   ├── models/             # MongoDB schemas
│   ├── routes/             # API endpoints
│   ├── handlers/           # Socket.io events
│   ├── middleware/         # JWT auth
│   ├── utils/              # Encryption service
│   └── server.js           # Main app entry
│
├── frontend/               # React application
│   ├── pages/             # Full page components
│   ├── components/        # Reusable components
│   ├── services/          # API, WebRTC, Socket.io
│   ├── context/           # React Context
│   └── styles/            # CSS files
│
└── README.md              # Full documentation
```

---

## 🛠️ Troubleshooting

### Camera/Microphone Not Working
- [ ] Check browser permissions
- [ ] Try different browser
- [ ] Restart browser and visit http://localhost:3000

### MongoDB Connection Error
- [ ] Install MongoDB locally: https://www.mongodb.com/try/download/community
- [ ] Or use MongoDB Atlas cloud: https://www.mongodb.com/cloud/atlas/register
- [ ] Update `backend/.env` MONGODB_URI

### Port Already in Use
- [ ] Change `PORT` in `backend/.env`
- [ ] Or kill process using the port

### WebRTC Connection Issues
- [ ] Both users must be on same network (or use different computer)
- [ ] Check firewall settings
- [ ] Try STUN server (already configured)

---

## 🔧 Common Commands

```bash
# Stop servers (Ctrl+C in terminal)
# And these commands:

# Restart backend
cd backend && npm start

# Restart frontend
cd frontend && npm start

# View MongoDB data
mongosh

# Check server status
curl http://localhost:5000
```

---

## 🌐 Next Steps

### Local Testing
1. Test all features in incognito window
2. Try file sharing
3. Draw on whiteboard
4. Test screen sharing

### Network Testing
1. Use different computer on same WiFi
2. Test video calling
3. Verify encryption works
4. Test file transfer speed

### Customization Ideas
- [x] Add user profiles
- [ ] Add room scheduling

- [ ] Add filters/effects
- [ ] Mobile app with React Native
- [ ] Deploy to Heroku/Railway

---

## 📚 Learn More

- WebRTC: https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API
- Socket.io: https://socket.io/
- MongoDB: https://docs.mongodb.com/
- React: https://react.dev/
- Express: https://expressjs.com/

---

## 🎓 What You've Built

### Skills Gained
✅ Full-stack web development
✅ Real-time communication (Socket.io & WebRTC)
✅ Video/audio streaming
✅ Client-server architecture
✅ Database design (MongoDB)
✅ Authentication & security
✅ Encryption protocols
✅ Responsive UI/UX

### Real-World Applications
- Video conferencing platform
- Team collaboration tool
- Online education platform
- Virtual meeting room
- Live streaming app

---

## 💡 Tips

1. **Performance**: Close unused tabs to free memory for WebRTC
2. **Security**: Change JWT_SECRET in production
3. **Scalability**: Use Redis for scaling Socket.io
4. **Monitoring**: Check browser console for errors (F12)
5. **Testing**: Use browser DevTools Network tab to monitor bandwidth

---

## 🎉 Ready to Go!

Your VisionMeet application is **fully functional** with:
- ✅ Multi-user video conferencing
- ✅ Screen sharing
- ✅ File sharing with encryption
- ✅ Real-time whiteboard
- ✅ Secure messaging
- ✅ User authentication
- ✅ Full database persistence

**Have fun building and testing! 🚀**
