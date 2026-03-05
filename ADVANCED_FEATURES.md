# 🚀 Advanced Features & Customization Guide

**Complete Implementation Guide for VisionMeet Optional Enhancements**

---

## 📚 Quick Navigation

| Feature | Description | Implementation Level | Files |
|---------|-------------|----------------------|-------|
| 📹 [Video Recording](#-feature-1-video-recording-complete-implementation) | Record meetings with auto-compression | ⭐⭐⭐ Advanced | Backend: `models/Recording.js`, `routes/recordings.js`<br/>Frontend: `components/Recording.js` |
| 📊 [Analytics Dashboard](#-feature-2-analytics-dashboard-complete-implementation) | Real-time stats & charts with Recharts | ⭐⭐⭐ Advanced | Backend: `models/Analytics.js`, `routes/analytics.js`<br/>Frontend: `components/AnalyticsDashboard.js` |
| 🎙️ [Audio-Only Rooms](#-feature-3-audio-only-rooms) | Voice conferencing without video | ⭐⭐ Intermediate | Backend: `models/AudioRoom.js`<br/>Frontend: `pages/AudioRoom.js` |
| 🎨 [Video Filters & Effects](#-feature-4-video-filters--effects) | Blur, grayscale, virtual background | ⭐⭐⭐ Advanced | Frontend: `services/videoFilters.js` |
| 🌍 [Multi-Language Support (i18n)](#-feature-5-multi-language-support-i18n) | Support EN, ES, FR + more | ⭐⭐ Intermediate | Config: `locales/`, `i18n/config.js` |
| 📱 [React Native Mobile App](#-feature-6-react-native-mobile-app) | iOS & Android native app | ⭐⭐⭐⭐ Expert | Mobile: `mobile/src/screens/`, `store/` |

---

## ⚡ Quick Start - Implementation Order

1. **Start with Video Recording** (easiest) - 30 mins
2. **Add Analytics Dashboard** (visual) - 45 mins  
3. **Enable Multi-Language** (quick win) - 20 mins
4. **Audio-Only Rooms** (feature expansion) - 40 mins
5. **Video Filters** (polish) - 25 mins
6. **React Native App** (long-term) - 2-3 days

---

This guide shows how to add advanced features to your VisionMeet application.

---

## 📹 Feature 1: Video Recording (Complete Implementation)

### Backend Setup

Install dependencies:
```bash
npm install fluent-ffmpeg multer dotenv
```

Create `backend/models/Recording.js`:

```javascript
const mongoose = require('mongoose');

const recordingSchema = new mongoose.Schema({
  roomId: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  filename: { type: String, required: true },
  filepath: { type: String, required: true },
  size: Number,
  duration: Number, // seconds
  mimeType: String,
  status: {
    enum: ['recording', 'processing', 'completed', 'failed'],
    default: 'recording'
  },
  downloadUrl: String,
  participantCount: Number,
  quality: { type: String, default: '720p' },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) } // 30 days
});

recordingSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Recording', recordingSchema);
```

Create `backend/utils/recording.js`:

```javascript
const path = require('path');
const fs = require('fs').promises;
const ffmpeg = require('fluent-ffmpeg');
const Recording = require('../models/Recording');

class RecordingService {
  async startRecording(roomId, userId) {
    const filename = `recording-${roomId}-${Date.now()}.webm`;
    const filepath = path.join(__dirname, '../uploads/recordings', filename);

    // Ensure directory exists
    await fs.mkdir(path.dirname(filepath), { recursive: true });

    const recording = await Recording.create({
      roomId,
      userId,
      filename,
      filepath,
      status: 'recording'
    });

    return { recordingId: recording._id, filename, filepath };
  }

  async stopRecording(recordingId) {
    const recording = await Recording.findByIdAndUpdate(
      recordingId,
      { status: 'processing' },
      { new: true }
    );

    return recording;
  }

  async processRecording(recordingPath, recordingId) {
    return new Promise((resolve, reject) => {
      const outputPath = recordingPath.replace('.webm', '-processed.mp4');

      ffmpeg(recordingPath)
        .outputOptions([
          '-c:v libx264',
          '-preset medium',
          '-crf 23',
          '-c:a aac',
          '-b:a 128k'
        ])
        .on('end', async () => {
          try {
            const stats = await fs.stat(outputPath);
            const duration = await this.getVideoDuration(outputPath);

            await Recording.findByIdAndUpdate(recordingId, {
              filepath: outputPath,
              size: stats.size,
              duration,
              status: 'completed',
              downloadUrl: `/api/recordings/download/${recordingId}`
            });

            // Clean up original file
            await fs.unlink(recordingPath);
            resolve({ success: true, path: outputPath });
          } catch (error) {
            reject(error);
          }
        })
        .on('error', reject)
        .save(outputPath);
    });
  }

  async getVideoDuration(filepath) {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filepath, (err, metadata) => {
        if (err) reject(err);
        else resolve(Math.round(metadata.format.duration));
      });
    });
  }

  async deleteRecording(recordingId) {
    const recording = await Recording.findByIdAndDelete(recordingId);
    if (recording && recording.filepath) {
      try {
        await fs.unlink(recording.filepath);
      } catch (error) {
        console.error('Failed to delete file:', error);
      }
    }
    return recording;
  }

  async getRecordings(roomId) {
    return Recording.find({ roomId }).select('-filepath').sort({ createdAt: -1 });
  }
}

module.exports = new RecordingService();
```

Create `backend/routes/recordings.js`:

```javascript
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const authMiddleware = require('../middleware/auth');
const recordingService = require('../utils/recording');
const Recording = require('../models/Recording');

const router = express.Router();

const upload = multer({
  dest: path.join(__dirname, '../uploads/recordings'),
  limits: { fileSize: 5 * 1024 * 1024 * 1024 } // 5GB
});

// Start recording
router.post('/start', authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.body;
    const recording = await recordingService.startRecording(roomId, req.userId);
    
    res.json({ 
      success: true, 
      recordingId: recording.recordingId 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Stop recording
router.post('/stop/:recordingId', authMiddleware, async (req, res) => {
  try {
    const recording = await recordingService.stopRecording(req.params.recordingId);
    
    // Start processing in background
    recordingService.processRecording(recording.filepath, recording._id)
      .catch(err => console.error('Recording processing failed:', err));
    
    res.json({ success: true, message: 'Recording stopped and queued for processing' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upload recording chunks
router.post('/upload', upload.single('chunk'), async (req, res) => {
  try {
    res.json({ success: true, chunkIndex: req.body.chunkIndex });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get recordings for room
router.get('/room/:roomId', authMiddleware, async (req, res) => {
  try {
    const recordings = await recordingService.getRecordings(req.params.roomId);
    res.json(recordings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Download recording
router.get('/download/:recordingId', authMiddleware, async (req, res) => {
  try {
    const recording = await Recording.findById(req.params.recordingId);
    if (!recording) return res.status(404).json({ error: 'Recording not found' });

    res.download(recording.filepath, `${recording.filename}.mp4`);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete recording
router.delete('/:recordingId', authMiddleware, async (req, res) => {
  try {
    const recording = await Recording.findById(req.params.recordingId);
    
    if (recording.userId.toString() !== req.userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await recordingService.deleteRecording(req.params.recordingId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

### Frontend Component

Create `frontend/src/components/Recording.js`:

```javascript
import React, { useState, useRef, useContext } from 'react';
import { FiRecorder, FiDownload, FiTrash2 } from 'react-icons/fi';
import { SocketContext } from '../context/SocketContext';
import { AuthContext } from '../context/AuthContext';
import '../styles/Recording.css';

const Recording = ({ roomId }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordings, setRecordings] = useState([]);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [recordingId, setRecordingId] = useState(null);
  const chunksRef = useRef([]);
  const { socket } = useContext(SocketContext);
  const { user } = useContext(AuthContext);

  const startRecording = async () => {
    try {
      const response = await fetch('/api/recordings/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId })
      });
      const { recordingId } = await response.json();
      setRecordingId(recordingId);

      // Get audio and video streams
      const canvas = document.querySelector('canvas');
      const stream = canvas.captureStream(30);
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const audioTracks = audioStream.getAudioTracks();
      stream.addTrack(audioTracks[0]);

      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
      recorder.onstop = () => uploadRecording();

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);

      socket.emit('room:recording-started', { roomId });
    } catch (error) {
      console.error('Failed to start recording:', error);
    }
  };

  const stopRecording = async () => {
    if (mediaRecorder) {
      mediaRecorder.stop();
      setIsRecording(false);

      await fetch(`/api/recordings/stop/${recordingId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      socket.emit('room:recording-stopped', { roomId });
    }
  };

  const uploadRecording = async () => {
    const blob = new Blob(chunksRef.current, { type: 'video/webm' });
    const formData = new FormData();
    formData.append('file', blob);
    formData.append('roomId', roomId);
    formData.append('recordingId', recordingId);

    try {
      await fetch('/api/recordings/upload', {
        method: 'POST',
        body: formData
      });

      fetchRecordings();
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  const fetchRecordings = async () => {
    try {
      const response = await fetch(`/api/recordings/room/${roomId}`);
      const data = await response.json();
      setRecordings(data);
    } catch (error) {
      console.error('Failed to fetch recordings:', error);
    }
  };

  const downloadRecording = (id) => {
    window.location.href = `/api/recordings/download/${id}`;
  };

  const deleteRecording = async (id) => {
    if (window.confirm('Delete this recording?')) {
      try {
        await fetch(`/api/recordings/${id}`, { method: 'DELETE' });
        fetchRecordings();
      } catch (error) {
        console.error('Delete failed:', error);
      }
    }
  };

  return (
    <div className="recording-container">
      <button
        onClick={isRecording ? stopRecording : startRecording}
        className={`btn-record ${isRecording ? 'active' : ''}`}
      >
        <FiRecorder />
        {isRecording ? 'Stop Recording' : 'Start Recording'}
      </button>

      <div className="recordings-list">
        <h3>Recordings</h3>
        {recordings.map((rec) => (
          <div key={rec._id} className="recording-item">
            <span>{rec.filename}</span>
            <div className="recording-actions">
              <button onClick={() => downloadRecording(rec._id)}>
                <FiDownload /> Download
              </button>
              <button onClick={() => deleteRecording(rec._id)}>
                <FiTrash2 /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Recording;
```

Create `frontend/src/styles/Recording.css`:

```css
.recording-container {
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 8px;
  margin: 1rem 0;
}

.btn-record {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  background: #dc3545;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.3s;
}

.btn-record:hover {
  background: #c82333;
}

.btn-record.active {
  background: #28a745;
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.recordings-list {
  margin-top: 1rem;
}

.recording-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem;
  background: white;
  border-radius: 4px;
  margin: 0.5rem 0;
}

.recording-actions {
  display: flex;
  gap: 0.5rem;
}

.recording-actions button {
  padding: 0.5rem 1rem;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.recording-actions button:hover {
  background: #0056b3;
}
```

---

## �️ Feature 3: Audio-Only Rooms

### Backend Audio-Only Room Model

Create `backend/models/AudioRoom.js`:

```javascript
const mongoose = require('mongoose');

const audioRoomSchema = new mongoose.Schema({
  roomId: { type: String, required: true, unique: true },
  name: String,
  description: String,
  createdBy: mongoose.Schema.Types.ObjectId,
  isAudioOnly: { type: Boolean, default: true },
  maxParticipants: { type: Number, default: 50 },
  recordAudio: { type: Boolean, default: false },
  audioQuality: {
    enum: ['low', 'medium', 'high'],
    default: 'high'
  },
  participants: [{
    userId: mongoose.Schema.Types.ObjectId,
    username: String,
    joinedAt: Date,
    audioEnabled: Boolean,
    isSpeaking: Boolean
  }],
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('AudioRoom', audioRoomSchema);
```

### Backend Audio Room Service

Create `backend/services/audioRoomService.js`:

```javascript
const AudioRoom = require('../models/AudioRoom');

class AudioRoomService {
  async createAudioRoom(roomData) {
    const audioRoom = new AudioRoom({
      roomId: `audio-${Date.now()}`,
      ...roomData
    });
    return audioRoom.save();
  }

  async addParticipant(roomId, userId, username) {
    return AudioRoom.findOneAndUpdate(
      { roomId },
      {
        $push: {
          participants: {
            userId,
            username,
            joinedAt: new Date(),
            audioEnabled: true,
            isSpeaking: false
          }
        }
      },
      { new: true }
    );
  }

  async removeParticipant(roomId, userId) {
    return AudioRoom.findOneAndUpdate(
      { roomId },
      { $pull: { participants: { userId } } },
      { new: true }
    );
  }

  async updateParticipantStatus(roomId, userId, audioEnabled, isSpeaking) {
    return AudioRoom.findOneAndUpdate(
      { roomId, 'participants.userId': userId },
      {
        $set: {
          'participants.$.audioEnabled': audioEnabled,
          'participants.$.isSpeaking': isSpeaking
        }
      },
      { new: true }
    );
  }

  async getAudioRoom(roomId) {
    return AudioRoom.findOne({ roomId });
  }

  async getAllAudioRooms() {
    return AudioRoom.find({ isActive: true });
  }
}

module.exports = new AudioRoomService();
```

### Backend Socket Handlers for Audio Rooms

Add to `backend/handlers/socketHandlers.js`:

```javascript
socket.on('audio-room:join', async (data) => {
  const { roomId, userId, username } = data;
  
  socket.join(roomId);
  socket.userId = userId;
  
  // Notify others
  io.to(roomId).emit('audio-room:user-joined', {
    userId,
    username,
    timestamp: new Date()
  });
});

socket.on('audio-room:speaking', (data) => {
  const { roomId, userId, isSpeaking } = data;
  
  io.to(roomId).emit('audio-room:user-speaking', {
    userId,
    isSpeaking,
    timestamp: new Date()
  });
});

socket.on('audio-room:audio-toggle', (data) => {
  const { roomId, userId, audioEnabled } = data;
  
  io.to(roomId).emit('audio-room:user-audio-changed', {
    userId,
    audioEnabled,
    timestamp: new Date()
  });
});

socket.on('audio-room:leave', (data) => {
  const { roomId } = data;
  
  socket.leave(roomId);
  io.to(roomId).emit('audio-room:user-left', {
    userId: socket.userId,
    timestamp: new Date()
  });
});
```

### Frontend Audio Room Component

Create `frontend/src/pages/AudioRoom.js`:

```javascript
import React, { useState, useEffect, useContext, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { FiMic, FiMicOff, FiPhoneOff, FiVolume2 } from 'react-icons/fi';
import { SocketContext } from '../context/SocketContext';
import { AuthContext } from '../context/AuthContext';
import '../styles/AudioRoom.css';

const AudioRoom = () => {
  const { roomId } = useParams();
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [localStream, setLocalStream] = useState(null);
  const { socket } = useContext(SocketContext);
  const { user } = useContext(AuthContext);
  const analyserRef = useRef(null);

  useEffect(() => {
    initializeAudio();
    joinRoom();

    socket.on('audio-room:user-joined', (data) => {
      setParticipants(prev => [...prev, { id: data.userId, name: data.username }]);
    });

    socket.on('audio-room:user-speaking', (data) => {
      setParticipants(prev =>
        prev.map(p => p.id === data.userId ? { ...p, speaking: data.isSpeaking } : p)
      );
    });

    socket.on('audio-room:user-left', (data) => {
      setParticipants(prev => prev.filter(p => p.id !== data.userId));
    });

    return () => {
      leaveRoom();
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [socket, roomId]);

  const initializeAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });

      setLocalStream(stream);

      // Setup voice activity detection
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      analyserRef.current = analyser;
      detectVoiceActivity(analyser);
    } catch (error) {
      console.error('Failed to get audio:', error);
    }
  };

  const detectVoiceActivity = (analyser) => {
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const threshold = 30;

    const check = () => {
      analyser.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((a, b) => a + b) / dataArray.length;

      setIsSpeaking(average > threshold);
      requestAnimationFrame(check);
    };

    check();
  };

  const joinRoom = () => {
    socket.emit('audio-room:join', {
      roomId,
      userId: user._id,
      username: user.username
    });
  };

  const leaveRoom = () => {
    socket.emit('audio-room:leave', { roomId });
  };

  const toggleAudio = () => {
    if (localStream) {
      const audioTracks = localStream.getAudioTracks();
      const newState = !audioEnabled;
      audioTracks.forEach(track => track.enabled = newState);
      setAudioEnabled(newState);

      socket.emit('audio-room:audio-toggle', {
        roomId,
        userId: user._id,
        audioEnabled: newState
      });
    }
  };

  const endCall = () => {
    leaveRoom();
    window.history.back();
  };

  return (
    <div className="audio-room-container">
      <div className="audio-room-header">
        <h1>Audio Room #{roomId}</h1>
        <p>Participants: {participants.length + 1}</p>
      </div>

      <div className="participants-grid">
        {/* Current user */}
        <div className={`participant ${isSpeaking ? 'speaking' : ''}`}>
          <div className="participant-avatar">
            {user.username.charAt(0).toUpperCase()}
          </div>
          <p className="participant-name">You</p>
          <div className="audio-indicator">
            {isSpeaking && <div className="pulse"></div>}
          </div>
        </div>

        {/* Other participants */}
        {participants.map(participant => (
          <div key={participant.id} className={`participant ${participant.speaking ? 'speaking' : ''}`}>
            <div className="participant-avatar">
              {participant.name.charAt(0).toUpperCase()}
            </div>
            <p className="participant-name">{participant.name}</p>
            <div className="audio-indicator">
              {participant.speaking && <div className="pulse"></div>}
            </div>
          </div>
        ))}
      </div>

      <div className="audio-controls">
        <button
          className={`control-btn ${audioEnabled ? 'active' : ''}`}
          onClick={toggleAudio}
          title={audioEnabled ? 'Mute' : 'Unmute'}
        >
          {audioEnabled ? <FiMic /> : <FiMicOff />}
        </button>

        <button className="control-btn end-call" onClick={endCall} title="End call">
          <FiPhoneOff />
        </button>

        <button className="control-btn" title="Volume">
          <FiVolume2 />
        </button>
      </div>
    </div>
  );
};

export default AudioRoom;
```

Create `frontend/src/styles/AudioRoom.css`:

```css
.audio-room-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 2rem;
}

.audio-room-header {
  text-align: center;
  margin-bottom: 2rem;
}

.audio-room-header h1 {
  margin: 0;
  font-size: 2rem;
}

.participants-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 1.5rem;
  flex: 1;
  overflow: auto;
}

.participant {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 1.5rem;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  backdrop-filter: blur(10px);
  border: 2px solid rgba(255, 255, 255, 0.1);
  transition: all 0.3s ease;
}

.participant.speaking {
  border-color: #4a9eff;
  background: rgba(74, 158, 255, 0.2);
  transform: scale(1.05);
}

.participant-avatar {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  font-weight: bold;
  border: 2px solid rgba(255, 255, 255, 0.5);
}

.audio-indicator {
  position: relative;
  width: 16px;
  height: 16px;
}

.pulse {
  position: absolute;
  width: 100%;
  height: 100%;
  background: #4a9eff;
  border-radius: 50%;
  animation: pulse-animation 1s infinite;
}

@keyframes pulse-animation {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  100% {
    transform: scale(1.5);
    opacity: 0;
  }
}

.audio-controls {
  display: flex;
  justify-content: center;
  gap: 1rem;
  margin-top: 2rem;
}

.control-btn {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.2);
  color: white;
  font-size: 1.5rem;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.control-btn:hover {
  background: rgba(255, 255, 255, 0.3);
  transform: scale(1.1);
}

.control-btn.active {
  background: #4a9eff;
}

.control-btn.end-call {
  background: #e74c3c;
}

.control-btn.end-call:hover {
  background: #c0392b;
}
```

---

## 📊 Feature 2: Analytics Dashboard (Complete Implementation)

### Backend Analytics Model

Create `backend/models/Analytics.js`:

```javascript
const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
  roomId: String,
  userId: mongoose.Schema.Types.ObjectId,
  username: String,
  action: {
    enum: [
      'room:join',
      'room:leave',
      'screen:share-start',
      'screen:share-stop',
      'file:upload',
      'file:download',
      'message:send',
      'video:enabled',
      'video:disabled',
      'audio:enabled',
      'audio:disabled'
    ],
    required: true
  },
  metadata: mongoose.Schema.Types.Mixed,
  duration: Number, // seconds
  timestamp: { type: Date, default: Date.now, index: true }
});

analyticsSchema.index({ roomId: 1, timestamp: -1 });
analyticsSchema.index({ userId: 1, timestamp: -1 });

module.exports = mongoose.model('Analytics', analyticsSchema);
```

Create `backend/models/RoomStats.js`:

```javascript
const mongoose = require('mongoose');

const roomStatsSchema = new mongoose.Schema({
  roomId: { type: String, required: true, unique: true },
  totalSessions: { type: Number, default: 0 },
  totalParticipants: { type: Number, default: 0 },
  totalDuration: { type: Number, default: 0 }, // minutes
  averageParticipants: { type: Number, default: 0 },
  peakParticipants: { type: Number, default: 0 },
  filesShared: { type: Number, default: 0 },
  messagesCount: { type: Number, default: 0 },
  screenShareCount: { type: Number, default: 0 },
  lastUpdated: { type: Date, default: Date.now }
});

module.exports = mongoose.model('RoomStats', roomStatsSchema);
```

### Backend Analytics Service

Create `backend/services/analyticsService.js`:

```javascript
const Analytics = require('../models/Analytics');
const RoomStats = require('../models/RoomStats');

class AnalyticsService {
  async trackEvent(roomId, userId, username, action, metadata = {}) {
    try {
      const analytics = await Analytics.create({
        roomId,
        userId,
        username,
        action,
        metadata,
        timestamp: new Date()
      });

      // Update room stats
      await this.updateRoomStats(roomId, action);

      return analytics;
    } catch (error) {
      console.error('Analytics tracking error:', error);
    }
  }

  async updateRoomStats(roomId, action) {
    const stats = await RoomStats.findOne({ roomId });

    if (!stats) {
      await RoomStats.create({ roomId });
      return;
    }

    switch (action) {
      case 'room:join':
        stats.totalSessions += 1;
        break;
      case 'file:upload':
        stats.filesShared += 1;
        break;
      case 'message:send':
        stats.messagesCount += 1;
        break;
      case 'screen:share-start':
        stats.screenShareCount += 1;
        break;
    }

    stats.lastUpdated = new Date();
    await stats.save();
  }

  async getRoomAnalytics(roomId, startDate, endDate) {
    const analytics = await Analytics.find({
      roomId,
      timestamp: { $gte: startDate, $lte: endDate }
    }).sort({ timestamp: -1 });

    return {
      totalEvents: analytics.length,
      events: analytics,
      summary: this.summarizeEvents(analytics)
    };
  }

  async getUserAnalytics(userId, startDate, endDate) {
    const analytics = await Analytics.find({
      userId,
      timestamp: { $gte: startDate, $lte: endDate }
    }).sort({ timestamp: -1 });

    return {
      totalEvents: analytics.length,
      events: analytics,
      rooms: this.getUniqRoomsFromAnalytics(analytics)
    };
  }

  summarizeEvents(events) {
    const summary = {
      joins: 0,
      leaves: 0,
      screenShares: 0,
      filesUploaded: 0,
      messages: 0,
      videoOnTime: 0,
      audioOnTime: 0
    };

    events.forEach(event => {
      switch (event.action) {
        case 'room:join': summary.joins++; break;
        case 'room:leave': summary.leaves++; break;
        case 'screen:share-start': summary.screenShares++; break;
        case 'file:upload': summary.filesUploaded++; break;
        case 'message:send': summary.messages++; break;
        case 'video:enabled': summary.videoOnTime += event.duration || 0; break;
        case 'audio:enabled': summary.audioOnTime += event.duration || 0; break;
      }
    });

    return summary;
  }

  getUniqRoomsFromAnalytics(events) {
    return [...new Set(events.map(e => e.roomId))];
  }

  async getDetailedRoomStats(roomId) {
    const stats = await RoomStats.findOne({ roomId });
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const last7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const events24h = await Analytics.countDocuments({
      roomId,
      timestamp: { $gte: last24h }
    });

    const events7d = await Analytics.countDocuments({
      roomId,
      timestamp: { $gte: last7d }
    });

    return {
      stats,
      events24h,
      events7d,
      activeParticipants: await this.getActiveParticipants(roomId)
    };
  }

  async getActiveParticipants(roomId) {
    const joins = await Analytics.distinct('userId', {
      roomId,
      action: 'room:join'
    });

    return joins.length;
  }
}

module.exports = new AnalyticsService();
```

### Backend Analytics Routes

Create `backend/routes/analytics.js`:

```javascript
const express = require('express');
const authMiddleware = require('../middleware/auth');
const analyticsService = require('../services/analyticsService');
const Analytics = require('../models/Analytics');
const RoomStats = require('../models/RoomStats');

const router = express.Router();

// Track event
router.post('/track', authMiddleware, async (req, res) => {
  try {
    const { roomId, action, metadata } = req.body;
    const analytics = await analyticsService.trackEvent(
      roomId,
      req.userId,
      req.user.username,
      action,
      metadata
    );
    res.json({ success: true, analytics });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get room analytics
router.get('/room/:roomId', authMiddleware, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const start = new Date(startDate || Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = new Date(endDate || Date.now());

    const analytics = await analyticsService.getRoomAnalytics(req.params.roomId, start, end);
    const stats = await analyticsService.getDetailedRoomStats(req.params.roomId);

    res.json({ analytics, stats });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user analytics
router.get('/user/:userId', authMiddleware, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const start = new Date(startDate || Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = new Date(endDate || Date.now());

    const analytics = await analyticsService.getUserAnalytics(req.params.userId, start, end);
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Dashboard stats
router.get('/dashboard/stats', authMiddleware, async (req, res) => {
  try {
    const last7days = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const totalRooms = await RoomStats.countDocuments();
    const totalEvents = await Analytics.countDocuments({
      timestamp: { $gte: last7days }
    });
    const totalParticipants = await Analytics.distinct('userId', {
      timestamp: { $gte: last7days }
    });

    const topRooms = await RoomStats.find().sort({ totalSessions: -1 }).limit(5);

    res.json({
      totalRooms,
      totalEvents,
      activeParticipants: totalParticipants.length,
      topRooms
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

### Frontend Analytics Dashboard Component

Create `frontend/src/components/AnalyticsDashboard.js`:

```javascript
import React, { useState, useEffect } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import '../styles/AnalyticsDashboard.css';

const AnalyticsDashboard = ({ roomId }) => {
  const [stats, setStats] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('7d');

  const COLORS = ['#667eea', '#764ba2', '#f093fb', '#4a9eff', '#43e97b', '#fa709a'];

  useEffect(() => {
    fetchAnalytics();
  }, [roomId, dateRange]);

  const fetchAnalytics = async () => {
    try {
      const response = await fetch(`/api/analytics/room/${roomId}`);
      const data = await response.json();
      
      setStats(data.stats);
      prepareChartData(data.analytics.events);
      setLoading(false);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
      setLoading(false);
    }
  };

  const prepareChartData = (events) => {
    const groupedByDate = {};

    events.forEach(event => {
      const date = new Date(event.timestamp).toLocaleDateString();
      if (!groupedByDate[date]) {
        groupedByDate[date] = {
          date,
          joins: 0,
          messages: 0,
          screenShares: 0,
          fileUploads: 0
        };
      }

      switch (event.action) {
        case 'room:join':
          groupedByDate[date].joins++;
          break;
        case 'message:send':
          groupedByDate[date].messages++;
          break;
        case 'screen:share-start':
          groupedByDate[date].screenShares++;
          break;
        case 'file:upload':
          groupedByDate[date].fileUploads++;
          break;
      }
    });

    setChartData(Object.values(groupedByDate).reverse().slice(0, 30));
  };

  if (loading) return <div className="analytics-loading">Loading analytics...</div>;

  if (!stats) return <div>No data available</div>;

  const summaryCards = [
    { label: 'Total Sessions', value: stats.stats?.totalSessions || 0, color: '#667eea' },
    { label: 'Total Participants', value: stats.stats?.totalParticipants || 0, color: '#764ba2' },
    { label: 'Files Shared', value: stats.stats?.filesShared || 0, color: '#f093fb' },
    { label: 'Messages', value: stats.stats?.messagesCount || 0, color: '#4a9eff' }
  ];

  const pieData = [
    { name: 'Video Calls', value: stats.stats?.totalSessions || 0 },
    { name: 'Screen Shares', value: stats.stats?.screenShareCount || 0 },
    { name: 'Files', value: stats.stats?.filesShared || 0 }
  ];

  return (
    <div className="analytics-dashboard">
      <div className="analytics-header">
        <h1>Room Analytics</h1>
        <div className="date-range-selector">
          <button
            className={dateRange === '7d' ? 'active' : ''}
            onClick={() => setDateRange('7d')}
          >
            Last 7 Days
          </button>
          <button
            className={dateRange === '30d' ? 'active' : ''}
            onClick={() => setDateRange('30d')}
          >
            Last 30 Days
          </button>
          <button
            className={dateRange === '90d' ? 'active' : ''}
            onClick={() => setDateRange('90d')}
          >
            Last 90 Days
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="summary-cards">
        {summaryCards.map((card, idx) => (
          <div key={idx} className="summary-card">
            <div className="card-color" style={{ backgroundColor: card.color }}></div>
            <div className="card-content">
              <p className="card-label">{card.label}</p>
              <h3 className="card-value">{card.value}</h3>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="charts-container">
        <div className="chart-wrapper">
          <h2>Activity Over Time</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="joins" stroke="#667eea" />
              <Line type="monotone" dataKey="messages" stroke="#764ba2" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-wrapper">
          <h2>Activity Breakdown</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="joins" fill="#667eea" />
              <Bar dataKey="screenShares" fill="#f093fb" />
              <Bar dataKey="fileUploads" fill="#43e97b" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-wrapper">
          <h2>Usage Distribution</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value }) => `${name}: ${value}`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Statistics */}
      <div className="statistics-section">
        <h2>Detailed Statistics</h2>
        <div className="stats-grid">
          <div className="stat-item">
            <label>Average Participants</label>
            <span>{stats.stats?.averageParticipants || 0}</span>
          </div>
          <div className="stat-item">
            <label>Peak Participants</label>
            <span>{stats.stats?.peakParticipants || 0}</span>
          </div>
          <div className="stat-item">
            <label>Total Duration (min)</label>
            <span>{stats.stats?.totalDuration || 0}</span>
          </div>
          <div className="stat-item">
            <label>Active Participants (24h)</label>
            <span>{stats.activeParticipants || 0}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
```

Create `frontend/src/styles/AnalyticsDashboard.css`:

```css
.analytics-dashboard {
  padding: 2rem;
  background: #f8f9fa;
  border-radius: 8px;
  margin: 1rem 0;
}

.analytics-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.analytics-header h1 {
  margin: 0;
  color: #333;
}

.date-range-selector {
  display: flex;
  gap: 0.5rem;
}

.date-range-selector button {
  padding: 0.5rem 1rem;
  background: white;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s;
}

.date-range-selector button.active {
  background: #667eea;
  color: white;
  border-color: #667eea;
}

.summary-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.summary-card {
  display: flex;
  background: white;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.card-color {
  width: 4px;
  height: auto;
}

.card-content {
  padding: 1.5rem;
  flex: 1;
}

.card-label {
  margin: 0;
  color: #666;
  font-size: 0.9rem;
}

.card-value {
  margin: 0.5rem 0 0 0;
  font-size: 2rem;
  color: #333;
}

.charts-container {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
  gap: 2rem;
  margin: 2rem 0;
}

.chart-wrapper {
  background: white;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.chart-wrapper h2 {
  margin: 0 0 1rem 0;
  color: #333;
  font-size: 1.1rem;
}

.statistics-section {
  background: white;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.statistics-section h2 {
  margin-top: 0;
  color: #333;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1rem;
}

.stat-item {
  display: flex;
  flex-direction: column;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 4px;
  border-left: 4px solid #667eea;
}

.stat-item label {
  color: #666;
  font-size: 0.85rem;
  margin-bottom: 0.5rem;
}

.stat-item span {
  font-size: 1.5rem;
  font-weight: bold;
  color: #333;
}

.analytics-loading {
  text-align: center;
  padding: 2rem;
  color: #666;
}
```

---

## 🎨 Feature 4: Video Filters & Effects

Create `frontend/src/services/videoFilters.js`:

```javascript
class VideoFilterService {
  // Apply blur effect
  applyBlur(videoElement, blurAmount = 10) {
    videoElement.style.filter = `blur(${blurAmount}px)`;
  }

  // Apply color filters
  applyGrayscale(videoElement) {
    videoElement.style.filter = 'grayscale(100%)';
  }

  applySepia(videoElement) {
    videoElement.style.filter = 'sepia(100%)';
  }

  applyBrightness(videoElement, amount = 1.2) {
    videoElement.style.filter = `brightness(${amount})`;
  }

  // Virtual background (WebGL)
  async applyVirtualBackground(canvas, backgroundImage) {
    return new Promise((resolve) => {
      const ctx = canvas.getContext('2d');
      // Use body-pix or similar for segmentation
      // Replace background
      resolve(canvas);
    });
  }

  // Reset filters
  resetFilters(videoElement) {
    videoElement.style.filter = 'none';
  }
}

export default new VideoFilterService();
```

Usage in Room:
```javascript
import videoFilters from '../services/videoFilters';

// Apply blur
videoFilters.applyBlur(videoRef.current, 8);

// Remove background
videoFilters.applyVirtualBackground(canvasRef.current, bgImage);
```

---

## 📅 Feature 3: Meeting Scheduling

### Backend Model

Create `backend/models/Meeting.js`:

```javascript
const mongoose = require('mongoose');

const meetingSchema = new mongoose.Schema({
  title: String,
  description: String,
  scheduledTime: Date,
  duration: Number, // minutes
  roomId: String,
  createdBy: mongoose.Schema.Types.ObjectId,
  invitees: [mongoose.Schema.Types.ObjectId],
  status: {
    enum: ['scheduled', 'ongoing', 'completed'],
    default: 'scheduled'
  },
  reminders: [String] // email reminders
});

module.exports = mongoose.model('Meeting', meetingSchema);
```

### Backend Route

Create `backend/routes/meetings.js`:

```javascript
router.post('/schedule', authMiddleware, async (req, res) => {
  const meeting = new Meeting({
    ...req.body,
    createdBy: req.userId
  });

  await meeting.save();

  // Send email reminders
  sendReminderEmails(meeting);

  res.json({ meeting });
});

router.get('/upcoming', authMiddleware, async (req, res) => {
  const meetings = await Meeting.find({
    scheduledTime: { $gte: new Date() },
    $or: [
      { createdBy: req.userId },
      { invitees: req.userId }
    ]
  });

  res.json({ meetings });
});
```

---

## 🔔 Feature 4: Desktop Notifications

Create `frontend/src/services/notifications.js`:

```javascript
class NotificationService {
  requestPermission() {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        return Promise.resolve();
      }
      return Notification.requestPermission();
    }
  }

  sendNotification(title, options = {}) {
    if (Notification.permission === 'granted') {
      return new Notification(title, {
        icon: '/logo.png',
        ...options
      });
    }
  }

  notifyUserJoined(username) {
    this.sendNotification(`${username} joined the call`, {
      tag: 'user-joined',
      requireInteraction: false
    });
  }

  notifyIncomingCall(from) {
    this.sendNotification(`Incoming call from ${from}`, {
      tag: 'incoming-call',
      requireInteraction: true
    });
  }

  notifyMessageReceived(from, message) {
    this.sendNotification(`New message from ${from}`, {
      body: message.substring(0, 50),
      tag: 'new-message'
    });
  }
}

export default new NotificationService();
```

---

## 🎤 Feature 5: Advanced Audio Processing

Create `frontend/src/services/audioProcessing.js`:

```javascript
class AudioProcessingService {
  constructor() {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    this.analyser = this.audioContext.createAnalyser();
  }

  // Voice activity detection
  detectVoiceActivity(stream) {
    const source = this.audioContext.createMediaStreamSource(stream);
    source.connect(this.analyser);

    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
    const threshold = 30;

    return setInterval(() => {
      this.analyser.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((a, b) => a + b) / dataArray.length;

      if (average > threshold) {
        // Voice detected - could emit event
        console.log('Voice detected');
      }
    }, 100);
  }

  // Noise suppression (simple)
  enableNoiseGate(stream, threshold = -40) {
    // Advanced implementation would use WebAudio API
    // or external library like Krisp
  }

  // Echo cancellation (built-in)
  // Handled by WebRTC constraints:
  // { echoCancellation: true, noiseSuppression: true }
}

export default new AudioProcessingService();
```

---

## 👥 Feature 6: User Presence & Status

### Update Socket Handler

```javascript
socket.on('user:status-change', (data) => {
  const { status } = data; // 'available', 'busy', 'away'
  
  io.to(roomId).emit('user:status-updated', {
    userId: socket.userId,
    status,
    timestamp: new Date()
  });
});

// Automatic away status
socket.on('user:idle', (data) => {
  io.to(roomId).emit('user:status-updated', {
    userId: socket.userId,
    status: 'away',
    idleTime: data.duration
  });
});
```

### Frontend Status Manager

```javascript
class PresenceManager {
  setStatus(status) {
    socket.emit('user:status-change', { status });
  }

  detectIdle(timeout = 5 * 60 * 1000) { // 5 minutes
    let idleTimer = null;
    const resetIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        socket.emit('user:idle', { duration: timeout });
      }, timeout);
    };

    document.addEventListener('mousedown', resetIdle);
    document.addEventListener('keydown', resetIdle);
    resetIdle();
  }
}
```

---

## 💾 Feature 7: Message Archival

Create archive route:

```javascript
router.get('/archive/:roomId', authMiddleware, async (req, res) => {
  const { format = 'json' } = req.query;

  const messages = await Message.find({ roomId: req.params.roomId })
    .select('-encryptedContent');

  if (format === 'csv') {
    const csv = convertToCSV(messages);
    res.setHeader('Content-Type', 'text/csv');
    res.send(csv);
  } else {
    res.json({ messages });
  }
});

function convertToCSV(messages) {
  const headers = ['Username', 'Message', 'Timestamp'];
  const rows = messages.map(m => [
    m.username,
    `"${m.content}"`,
    new Date(m.createdAt).toISOString()
  ]);

  return [headers, ...rows]
    .map(row => row.join(','))
    .join('\n');
}
```

---

## 🎯 Feature 8: Usage Analytics

Create `backend/models/Analytics.js`:

```javascript
const analyticsSchema = new mongoose.Schema({
  roomId: String,
  userId: String,
  action: {
    enum: ['join', 'leave', 'share-screen', 'file-upload', 'message'],
    required: true
  },
  metadata: mongoose.Schema.Types.Mixed,
  timestamp: { type: Date, default: Date.now }
});

// Track in socket handlers
socket.on('room:join', (data) => {
  Analytics.create({
    roomId: data.roomId,
    userId: socket.userId,
    action: 'join',
    metadata: { duration: 0 }
  });
});
```

---

## 🔌 Feature 9: Webhook Integration

Create webhook system:

```javascript
// Trigger webhooks
async function triggerWebhook(event, data) {
  const webhooks = await Webhook.find({ 
    events: event,
    enabled: true 
  });

  webhooks.forEach(webhook => {
    fetch(webhook.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        data,
        timestamp: new Date()
      })
    });
  });
}

// Usage
triggerWebhook('message.sent', { roomId, message });
triggerWebhook('user.joined', { roomId, userId });
```

---

## 🌍 Feature 10: Internationalization (i18n)

Create `frontend/i18n.js`:

```javascript
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

i18n.use(initReactI18next).init({
  resources: {
    en: {
      translation: {
        'button.join': 'Join Room',
        'button.leave': 'Leave',
        'label.chat': 'Chat'
      }
    },
    es: {
      translation: {
        'button.join': 'Unirse a la sala',
        'button.leave': 'Salir',
        'label.chat': 'Chat'
      }
    }
  },
  lng: navigator.language,
  fallbackLng: 'en',
  interpolation: { escapeValue: false }
});

export default i18n;
```

---

## 🧪 Testing Advanced Features

### Unit Test Example

```javascript
describe('VideoFilterService', () => {
  it('should apply blur filter', () => {
    const video = document.createElement('video');
    videoFilters.applyBlur(video, 10);
    
    expect(video.style.filter).toContain('blur(10px)');
  });

  it('should reset all filters', () => {
    const video = document.createElement('video');
    video.style.filter = 'blur(10px)';
    videoFilters.resetFilters(video);
    
    expect(video.style.filter).toBe('none');
  });
});
```

---

## 🌍 Feature 5: Multi-Language Support (i18n)

Install dependencies:
```bash
npm install i18next i18next-browser-languagedetector i18next-http-backend react-i18next
```

Create `frontend/locales/en/translation.json`:

```json
{
  "common": {
    "app_name": "VisionMeet",
    "join": "Join",
    "leave": "Leave",
    "send": "Send",
    "cancel": "Cancel",
    "delete": "Delete",
    "save": "Save"
  },
  "auth": {
    "login": "Login",
    "register": "Register",
    "logout": "Logout",
    "username": "Username",
    "email": "Email",
    "password": "Password",
    "password_confirm": "Confirm Password",
    "forgot_password": "Forgot Password?",
    "no_account": "Don't have an account?",
    "have_account": "Already have an account?"
  },
  "room": {
    "room_name": "Room Name",
    "room_description": "Room Description",
    "participant_limit": "Participant Limit",
    "public": "Public",
    "private": "Private",
    "create_room": "Create Room",
    "join_room": "Join Room",
    "participants": "Participants",
    "no_participants": "No other participants"
  },
  "controls": {
    "video": "Video",
    "audio": "Audio",
    "screen_share": "Screen Share",
    "file_share": "File Share",
    "whiteboard": "Whiteboard",
    "chat": "Chat",
    "raise_hand": "Raise Hand",
    "mute": "Mute",
    "unmute": "Unmute",
    "camera_on": "Camera On",
    "camera_off": "Camera Off"
  },
  "messages": {
    "welcome": "Welcome to VisionMeet",
    "user_joined": "{{user}} joined the call",
    "user_left": "{{user}} left the call",
    "call_started": "Call started",
    "call_ended": "Call ended",
    "file_shared": "{{user}} shared a file",
    "screen_shared": "{{user}} is sharing screen"
  },
  "errors": {
    "invalid_credentials": "Invalid username or password",
    "user_exists": "User already exists",
    "room_not_found": "Room not found",
    "permission_denied": "Permission denied",
    "connection_error": "Connection error. Please try again"
  }
}
```

Create `frontend/locales/es/translation.json`:

```json
{
  "common": {
    "app_name": "VisionMeet",
    "join": "Unirse",
    "leave": "Salir",
    "send": "Enviar",
    "cancel": "Cancelar",
    "delete": "Eliminar",
    "save": "Guardar"
  },
  "auth": {
    "login": "Iniciar sesión",
    "register": "Registrarse",
    "logout": "Cerrar sesión",
    "username": "Nombre de usuario",
    "email": "Correo electrónico",
    "password": "Contraseña",
    "password_confirm": "Confirmar contraseña",
    "forgot_password": "¿Olvidó su contraseña?",
    "no_account": "¿No tiene una cuenta?",
    "have_account": "¿Ya tiene una cuenta?"
  },
  "room": {
    "room_name": "Nombre de la sala",
    "room_description": "Descripción de la sala",
    "participant_limit": "Límite de participantes",
    "public": "Público",
    "private": "Privado",
    "create_room": "Crear sala",
    "join_room": "Unirse a la sala",
    "participants": "Participantes",
    "no_participants": "Sin otros participantes"
  }
}
```

Create `frontend/i18n/config.js`:

```javascript
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import translationEN from '../locales/en/translation.json';
import translationES from '../locales/es/translation.json';

const resources = {
  en: { translation: translationEN },
  es: { translation: translationES }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    debug: false,
    interpolation: {
      escapeValue: false
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage']
    }
  });

export default i18n;
```

Create `frontend/src/components/LanguageSwitcher.js`:

```javascript
import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiGlobe } from 'react-icons/fi';

const LanguageSwitcher = () => {
  const { i18n } = useTranslation();

  const handleLanguageChange = (language) => {
    i18n.changeLanguage(language);
  };

  return (
    <div className="language-switcher">
      <button
        onClick={() => handleLanguageChange('en')}
        className={i18n.language === 'en' ? 'active' : ''}
        title="English"
      >
        <FiGlobe /> EN
      </button>
      <button
        onClick={() => handleLanguageChange('es')}
        className={i18n.language === 'es' ? 'active' : ''}
        title="Español"
      >
        <FiGlobe /> ES
      </button>
      <button
        onClick={() => handleLanguageChange('fr')}
        className={i18n.language === 'fr' ? 'active' : ''}
        title="Français"
      >
        <FiGlobe /> FR
      </button>
    </div>
  );
};

export default LanguageSwitcher;
```

Usage in components:

```javascript
import { useTranslation } from 'react-i18next';

const MyComponent = () => {
  const { t } = useTranslation();

  return (
    <div>
      <h1>{t('common.app_name')}</h1>
      <button>{t('common.join')}</button>
      <p>{t('messages.welcome')}</p>
    </div>
  );
};
```

---

## 📱 Feature 6: React Native Mobile App

Create `mobile/package.json`:

```json
{
  "name": "visionmeet-mobile",
  "version": "1.0.0",
  "main": "index.js",
  "scripts": {
    "android": "react-native run-android",
    "ios": "react-native run-ios",
    "start": "react-native start",
    "test": "jest"
  },
  "dependencies": {
    "react": "^18.0.0",
    "react-native": "^0.71.0",
    "@react-navigation/native": "^6.0.0",
    "@react-navigation/bottom-tabs": "^6.0.0",
    "react-native-screens": "^3.0.0",
    "socket.io-client": "^4.5.0",
    "react-native-webrtc": "^102.0.0",
    "react-native-camera": "^4.2.0",
    "react-native-gesture-handler": "^2.0.0",
    "@react-native-firebase/app": "^16.0.0",
    "@react-native-firebase/auth": "^16.0.0",
    "axios": "^1.0.0",
    "zustand": "^4.0.0"
  },
  "devDependencies": {
    "@react-native-community/eslint-config": "^3.0.0",
    "jest": "^29.0.0"
  }
}
```

Create `mobile/src/screens/LoginScreen.js`:

```javascript
import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator
} from 'react-native';
import { useAuthStore } from '../store/authStore';

const LoginScreen = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuthStore();

  const handleLogin = async () => {
    if (!username || !password) {
      setError('Please fill all fields');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await login(username, password);
      navigation.replace('Home');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>VisionMeet</Text>
        <Text style={styles.subtitle}>Video Conferencing App</Text>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <TextInput
          style={styles.input}
          placeholder="Username"
          placeholderTextColor="#999"
          value={username}
          onChangeText={setUsername}
          editable={!loading}
        />

        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#999"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          editable={!loading}
        />

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Login</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Register')}>
          <Text style={styles.link}>Don't have an account? Register</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#667eea'
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center'
  },
  subtitle: {
    fontSize: 16,
    color: '#ddd',
    marginBottom: 32,
    textAlign: 'center'
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginVertical: 8,
    fontSize: 16,
    color: '#333'
  },
  button: {
    backgroundColor: '#764ba2',
    borderRadius: 8,
    padding: 14,
    marginTop: 20,
    alignItems: 'center'
  },
  buttonDisabled: {
    opacity: 0.7
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  },
  link: {
    color: '#fff',
    textAlign: 'center',
    marginTop: 20,
    textDecorationLine: 'underline'
  },
  errorText: {
    color: '#ff6b6b',
    marginBottom: 16,
    textAlign: 'center',
    fontSize: 14
  }
});

export default LoginScreen;
```

Create `mobile/src/screens/RoomScreen.js`:

```javascript
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  FlatList,
  Modal
} from 'react-native';
import {
  FiVideo,
  FiVideoOff,
  FiMic,
  FiMicOff,
  FiPhoneOff,
  FiMessageCircle
} from 'react-icons/fi';
import { useRoomStore } from '../store/roomStore';
import RTCView from 'react-native-webrtc/RTCView';

const RoomScreen = ({ route, navigation }) => {
  const { roomId } = route.params;
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [participants, setParticipants] = useState([]);
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState([]);

  const { joinRoom, leaveRoom, getParticipants } = useRoomStore();

  useEffect(() => {
    joinRoom(roomId);
    const interval = setInterval(() => {
      setParticipants(getParticipants());
    }, 1000);

    return () => {
      clearInterval(interval);
      leaveRoom();
    };
  }, [roomId]);

  const handleEndCall = () => {
    leaveRoom();
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Video Grid */}
      <View style={styles.videoContainer}>
        <FlatList
          data={participants}
          keyExtractor={(item) => item.id}
          numColumns={2}
          renderItem={({ item }) => (
            <View style={styles.videoWrapper}>
              <RTCView
                streamURL={item.stream.toURL()}
                style={styles.video}
                objectFit="cover"
              />
              <Text style={styles.participantName}>{item.name}</Text>
            </View>
          )}
        />
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.controlBtn, !videoEnabled && styles.disabled]}
          onPress={() => setVideoEnabled(!videoEnabled)}
        >
          {videoEnabled ? FiVideo : FiVideoOff}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.controlBtn, !audioEnabled && styles.disabled]}
          onPress={() => setAudioEnabled(!audioEnabled)}
        >
          {audioEnabled ? FiMic : FiMicOff}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.controlBtn, styles.endCall]}
          onPress={handleEndCall}
        >
          {FiPhoneOff}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.controlBtn}
          onPress={() => setShowChat(true)}
        >
          {FiMessageCircle}
        </TouchableOpacity>
      </View>

      {/* Chat Modal */}
      <Modal visible={showChat} onRequestClose={() => setShowChat(false)}>
        <View style={styles.chatModal}>
          <TouchableOpacity onPress={() => setShowChat(false)}>
            <Text style={styles.closeBtn}>✕</Text>
          </TouchableOpacity>
          <Text style={styles.chatTitle}>Chat</Text>
          {/* Chat messages and input */}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000'
  },
  videoContainer: {
    flex: 1,
    padding: 8
  },
  videoWrapper: {
    flex: 1,
    margin: 4,
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'flex-end',
    justifyContent: 'flex-end'
  },
  video: {
    width: '100%',
    height: '100%'
  },
  participantName: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    color: '#fff',
    fontSize: 12,
    fontWeight: '600'
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 20,
    backgroundColor: '#1a1a1a'
  },
  controlBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center'
  },
  disabled: {
    backgroundColor: '#666'
  },
  endCall: {
    backgroundColor: '#e74c3c'
  },
  chatModal: {
    flex: 1,
    backgroundColor: '#fff'
  },
  closeBtn: {
    fontSize: 24,
    padding: 16,
    color: '#333'
  },
  chatTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginVertical: 12,
    color: '#333'
  }
});

export default RoomScreen;
```

Create `mobile/src/store/authStore.js`:

```javascript
import { create } from 'zustand';
import axios from 'axios';

const useAuthStore = create((set) => ({
  user: null,
  token: null,
  loading: false,
  error: null,

  login: async (username, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await axios.post('/api/auth/login', {
        username,
        password
      });
      set({ user: data.user, token: data.token, loading: false });
      return data;
    } catch (error) {
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  register: async (username, email, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await axios.post('/api/auth/register', {
        username,
        email,
        password
      });
      set({ user: data.user, token: data.token, loading: false });
      return data;
    } catch (error) {
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  logout: () => {
    set({ user: null, token: null });
  }
}));

export { useAuthStore };
```

---

```

---

## 📦 Adding a Feature - Checklist

1. **Design Phase**
   - [ ] Define requirements
   - [ ] Design database schema (if needed)
   - [ ] Plan API endpoints
   - [ ] Plan Socket.io events

2. **Backend Implementation**
   - [ ] Create models
   - [ ] Implement routes
   - [ ] Add Socket.io handlers
   - [ ] Add validation
   - [ ] Write tests

3. **Frontend Implementation**
   - [ ] Create components
   - [ ] Add services
   - [ ] Connect to Socket.io
   - [ ] Add styling
   - [ ] Handle errors

4. **Integration**
   - [ ] Test end-to-end
   - [ ] Check performance
   - [ ] Security review
   - [ ] Documentation

5. **Deployment**
   - [ ] Update production env
   - [ ] Database migrations
   - [ ] Version bump
   - [ ] Release notes

---

## 🎓 Learning Resources

### WebRTC & Media
- https://webrtc.org/ - WebRTC Documentation
- https://mdn.org/en-US/docs/Web/API/WebRTC_API - MDN Guide
- https://www.html5rocks.com/en/tutorials/webrtc/ - HTML5 Rocks

### Backend Enhancement
- https://expressjs.com/ - Express.js
- https://socket.io/docs/ - Socket.io
- https://mongodb.com/docs/ - MongoDB

### Frontend Libraries
- https://react.dev/ - React Official
- https://www.tensorflow.org/js/ - TensorFlow.js (ML)
- https://github.com/jitsi/lib-jitsi-meet (Advanced WebRTC)

---

## 🚀 Next Level Enhancements

### SFU (Selective Forwarding Unit) Setup
For 20+ participants, implement an SFU:
- Jitsi Videobridge
- Medooze MediaServer
- GStreamer
- Custom Node.js SFU

### AI/ML Features
- Face detection: face-api.js
- Sentiment analysis: Hugging Face
- Real-time translation: Google Translate API
- Object detection: COCO-SSD

### Enterprise Features
- Single Sign-On (SAML/OAuth)
- Advanced RBAC
- Audit logging
- Data residency compliance

---

**Happy building! 🚀**
