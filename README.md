# 🎥 VisionMeet – Real-Time Collaboration

A video conferencing + collaboration tool. Core features:
- Video calling (multi-user)
- Screen sharing
- File sharing
- Whiteboard for drawing/writing
- Data encryption
- User authentication

Gain experience across frontend, backend, media streaming, and security.

## 🧰 Tools / Libraries

- **WebRTC** for real-time media
- **Socket.io** (or Firebase) for real-time communication
- Secure backend for auth & data handling

## 🎯 Features

### Core Features
- **🎬 Multi-User Video Calling** - Real-time video conferencing using WebRTC
- **🖥️ Screen Sharing** - Share your screen with participants
- **📁 File Sharing** - Share files securely with encryption
- **🎨 Whiteboard** - Collaborate with drawing and writing tools
- **💬 Real-Time Chat** - Text messaging with optional encryption
- **✋ Raise Hand** - Participants can signal the host from the toolbar
- **🔐 End-to-End Encryption** - Secure data transmission
- **👤 User Authentication** - Secure JWT-based authentication

### Advanced Features
- Public and private rooms
- Participant management
- Real-time presence indicators
- Message history
- Screen sharing with quality optimization
- File integrity verification (SHA-256)
- AES-256-GCM encryption for data protection
- Responsive design for all devices

## 🛠️ Tech Stack

### Backend
- **Node.js** with Express.js
- **Socket.io** for real-time communication
- **MongoDB** for data persistence
- **JWT** for authentication
- **bcryptjs** for password hashing
- **libsodium.js** for encryption

### Frontend
- **React 18** for UI
- **WebRTC** for video/audio streaming
- **Socket.io-client** for real-time updates
- **CSS3** with responsive design
- **Crypto API** for client-side encryption

## 📋 Prerequisites

- Node.js (v14 or higher)
- MongoDB (local or cloud - MongoDB Atlas)
- npm or yarn
- Modern web browser with WebRTC support

## 🚀 Installation & Setup

*(previous content references updated to VisionMeet)*

### 1. Clone the Repository
```bash
cd "c:\Users\shimm\Desktop\VisionMeet"
```

### 2. Install Root Dependencies
```bash
npm install
```

### 3. Backend Setup

#### Navigate to backend
```bash
cd backend
```

#### Install dependencies
```bash
npm install
```

#### Configure Environment Variables
Edit `.env` file:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/visionmeet
# For MongoDB Atlas (cloud):
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/visionmeet

JWT_SECRET=your_jwt_secret_key_change_in_production
CLIENT_URL=http://localhost:3000
NODE_ENV=development
ENCRYPTION_KEY=your_encryption_key_32_bytes_long!!!
```

#### Start MongoDB (if local)
```bash
# Windows
mongod

# macOS/Linux
brew services start mongodb-community
```

#### Start Backend Server
```bash
# Development mode with auto-reload
npm run dev

# OR Production mode
npm start
```

Server will run on `http://localhost:5000`

### 4. Frontend Setup

#### Navigate to frontend (in a new terminal)
```bash
cd frontend
```

#### Install dependencies
```bash
npm install
```

#### Start Development Server
```bash
npm start
```

Frontend will open on `http://localhost:3000`

### 5. Complete Startup (from root directory)

To run both backend and frontend concurrently:
```bash
npm start
```

## 📖 Usage

### 1. Register / Login
- Visit http://localhost:3000
- Create a new account or login
- Secure registration with password hashing

### 2. Create a Room
- Click "Create New Room"
- Fill in room details
- Choose between public/private rooms
- Click "Create Room"

### 3. Join a Room
- Click "Join" on a room
- Camera and microphone access will be requested
- Grant permissions to start video

### 4. Feature Usage

#### Video Calling
- Multiple participants see each other
- Mute/unmute audio
- Enable/disable video
- Real-time latency optimization

#### Screen Sharing
- Click "Share Screen"
- Select screen/window to share
- All participants see your screen
- Click "Stop Sharing" to resume camera

#### Chat
- Send text messages
- Messages are stored in database
- Optional end-to-end encryption
- Message timestamps

#### Whiteboard
- Switch to "Whiteboard" tab
- Select color and brush size
- Draw collaboratively
- Save drawings as PNG
- Clear canvas for new drawings

#### File Sharing
- Click "Files" button
- Drag & drop files or click to browse
- Files are encrypted and shared
- Participants can download shared files

#### Encryption
- Enable encryption in settings
- Set a password
- All messages encrypted with AES-256-GCM
- Only users with password can decrypt

## 📊 Project Structure

```
VisionMeet/
├── backend/
│   ├── models/
│   │   ├── User.js
│   │   ├── Room.js
│   │   └── Message.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── rooms.js
│   │   └── users.js
│   ├── middleware/
│   │   └── auth.js
│   ├── handlers/
│   │   └── socketHandlers.js
│   ├── utils/
│   │   └── encryption.js
│   ├── server.js
│   ├── .env
│   └── package.json
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Login.js
│   │   │   ├── Register.js
│   │   │   ├── Dashboard.js
│   │   │   └── Room.js
│   │   ├── components/
│   │   │   ├── VideoGrid.js
│   │   │   ├── ChatPanel.js
│   │   │   ├── Whiteboard.js
│   │   │   ├── FileSharing.js
│   │   │   └── PrivateRoute.js
│   │   ├── context/
│   │   │   ├── AuthContext.js
│   │   │   └── SocketContext.js
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   ├── socket.js
│   │   │   ├── webrtc.js
│   │   │   └── encryption.js
│   │   ├── styles/
│   │   │   ├── App.css
│   │   │   ├── Auth.css
│   │   │   ├── Dashboard.css
│   │   │   ├── Room.css
│   │   │   ├── VideoGrid.css
│   │   │   ├── ChatPanel.css
│   │   │   ├── Whiteboard.css
│   │   │   └── FileSharing.css
│   │   ├── App.js
│   │   └── index.js
│   └── package.json
├── .gitignore
├── package.json
└── README.md
```

## 🔒 Security Features

1. **Authentication**
   - JWT token-based authentication
   - Bcrypt password hashing
   - Token expires in 7 days

2. **Encryption**
   - AES-256-GCM for data at rest
   - RSA 4096 for key exchange
   - SHA-256 for integrity verification
   - Client-side encryption support

3. **WebRTC Security**
   - DTLS encryption for media streams
   - SRTP for audio/video protection
   - ICE candidate filtering

4. **CORS & HTTPS Ready**
   - CORS configured for security
   - Environment-based configuration
   - Production-ready error handling

## 🐛 Troubleshooting

### Connection Issues
```bash
# Check if backend is running
curl http://localhost:5000

# Check if MongoDB is running
mongosh
```

### Camera/Microphone Not Working
- Ensure browser has permissions
- Check HTTPS requirement (some features need HTTPS)
- Allow insecure localhost in development

### MongoDB Connection Error
```bash
# Install MongoDB locally or use MongoDB Atlas
# Update MONGODB_URI in backend/.env
```

### Port Already in Use
```bash
# Change port in backend/.env
PORT=5001
```

## 📚 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile

### Room Endpoints
- `POST /api/rooms/create` - Create room
- `GET /api/rooms/:roomId` - Get room details
- `POST /api/rooms/:roomId/join` - Join room
- `POST /api/rooms/:roomId/leave` - Leave room
- `GET /api/rooms/:roomId/messages` - Get room messages
- `GET /api/rooms/user/myrooms` - Get user's rooms

### User Endpoints
- `GET /api/users/:userId` - Get user profile
- `GET /api/users/search/:query` - Search users (username/displayName; now also matches email if query contains '@')
- `GET /api/users/email/:email` - Lookup a user profile by email (requires auth)
- `GET /api/users/:userId/publickey` - Get user's public key

## 🎓 Learning Outcomes

By completing this project, you'll gain experience with:

✅ **Frontend Development**
- React hooks and context API
- Real-time state management
- Responsive UI design
- Socket.io client implementation

✅ **Backend Development**
- Express.js REST APIs
- MongoDB database design
- Socket.io real-time events
- JWT authentication

✅ **Real-Time Communication**
- WebRTC peer connections
- ICE candidate handling
- Media stream management
- Screen sharing implementation

✅ **Security**
- Password hashing with bcrypt
- JWT token management
- Data encryption (AES-256-GCM)
- CORS and security headers

✅ **DevOps & Deployment**
- Environment configuration
- Database administration
- Error handling and logging
- Production-ready code

## 🚀 Deployment

### Deploy to Heroku/Railway

```bash
# Backend
git push heroku main

# Update MONGODB_URI to cloud database
# Set environment variables
```

### Deploy Frontend to Vercel

```bash
vercel
```

## 📝 License

MIT License - Feel free to use this project for learning and development.

## 💡 Future Enhancements


- [ ] Multi-language support
- [ ] Mobile app (React Native)
- [ ] Video filters and effects
- [ ] Meeting scheduling
- [ ] Analytics dashboard
- [ ] Payment integration
- [ ] Admin panel
- [ ] User profiles with avatars
- [ ] Direct messaging

## 🤝 Contributing

Feel free to fork, modify, and improve this project!

## 📞 Support

For issues and questions, check the troubleshooting section above or create an issue.

---

**Happy coding! 🚀**
