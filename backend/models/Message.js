const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    roomId: {
        type: String,
        required: true,
        index: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    username: {
        type: String,
        required: true
    },
    content: {
        type: String,
        required: true
    },
    encryptedContent: {
        type: String,
        default: null
    },
    type: {
        type: String,
        enum: ['text', 'file', 'whiteboard', 'system'],
        default: 'text'
    },
    fileData: {
        fileName: String,
        fileSize: Number,
        fileType: String,
        fileUrl: String
    },
    createdAt: {
        type: Date,
        default: Date.now,
        index: true
    }
});

// TTL Index - keep messages for 30 days
messageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

module.exports = mongoose.model('Message', messageSchema);
