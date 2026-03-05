const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  name: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  participants: [{
    userId: mongoose.Schema.Types.ObjectId,
    username: String,
    displayName: String,
    joinedAt: Date,
    leftAt: Date,
    isActive: Boolean
  }],
  maxParticipants: {
    type: Number,
    default: 100
  },
  isPrivate: {
    type: Boolean,
    default: false
  },
  allowedUsers: [mongoose.Schema.Types.ObjectId],
  settings: {
    allowScreenShare: { type: Boolean, default: true },
    allowFileShare: { type: Boolean, default: true },
    allowWhiteboard: { type: Boolean, default: true }
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
  }
}, {
  timestamps: true,
  collection: 'rooms'
});

// TTL Index for auto-deletion after 24 hours
roomSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Room', roomSchema);
