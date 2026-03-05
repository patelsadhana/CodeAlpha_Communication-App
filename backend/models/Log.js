const mongoose = require('mongoose');

const logSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    username: {
        type: String,
        required: true,
        index: true
    },
    displayName: {
        type: String,
        default: ''
    },
    event: {
        type: String,
        enum: ['connected', 'disconnected', 'room_joined', 'room_left'],
        required: true,
        index: true
    },
    socketId: {
        type: String,
        default: null
    },
    roomId: {
        type: String,
        default: null,
        index: true
    },
    ipAddress: {
        type: String,
        default: null
    },
    userAgent: {
        type: String,
        default: null
    },
    duration: {
        type: Number,
        default: null // in seconds
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: null
    },
    createdAt: {
        type: Date,
        default: Date.now,
        index: true
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// TTL Index - keep logs for 90 days
logSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

// Compound index for efficient querying
logSchema.index({ userId: 1, event: 1, createdAt: -1 });

module.exports = mongoose.model('Log', logSchema);
