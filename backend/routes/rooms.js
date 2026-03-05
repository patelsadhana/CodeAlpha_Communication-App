const express = require('express');
const Room = require('../models/Room');
const Message = require('../models/Message');
const User = require('../models/User');
const { authMiddleware } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Create room
router.post('/create', authMiddleware, async (req, res) => {
    try {
        const { name, description, isPrivate, allowedUsers, maxParticipants } = req.body;

        const roomId = uuidv4();

        // when private rooms are created the frontend sends a list of usernames
        // convert those usernames to real ObjectId references so the permissions
        // checks later will work correctly.  We also return an error if any of the
        // supplied names couldn't be resolved so callers know why they were denied.
        let resolvedAllowedIds = [];
        if (isPrivate && Array.isArray(allowedUsers)) {
            // make sure we only keep non-empty strings
            const userNames = allowedUsers.filter(u => typeof u === 'string' && u.trim());
            if (userNames.length) {
                const users = await User.find({ username: { $in: userNames } }, '_id username');
                const foundNames = users.map(u => u.username);
                const missing = userNames.filter(u => !foundNames.includes(u));
                if (missing.length) {
                    return res.status(400).json({
                        message: 'Some allowed users were not found',
                        missing
                    });
                }
                resolvedAllowedIds = users.map(u => u._id);
            }
        }

        const room = new Room({
            roomId,
            name,
            description: description || '',
            createdBy: req.userId,
            isPrivate: isPrivate || false,
            allowedUsers: resolvedAllowedIds,
            maxParticipants: maxParticipants || 100,
            participants: [{
                userId: req.userId,
                username: req.username,
                displayName: req.displayName || req.username,
                joinedAt: new Date(),
                isActive: true
            }]
        });

        await room.save();

        res.status(201).json({
            message: 'Room created successfully',
            room: {
                roomId: room.roomId,
                name: room.name,
                description: room.description,
                createdBy: room.createdBy,
                maxParticipants: room.maxParticipants,
                isPrivate: room.isPrivate,
                participants: room.participants
            }
        });
    } catch (error) {
        console.error('Room creation error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get room details
router.get('/:roomId', authMiddleware, async (req, res) => {
    try {
        const room = await Room.findOne({ roomId: req.params.roomId })
            .populate('createdBy', 'username displayName profileImage')
            .populate('allowedUsers', 'username displayName');

        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        // Check access permission.  allowedUsers is stored as an array of ObjectIds,
        // so compare by converting to string for reliable equality.
        const allowedStrings = room.allowedUsers.map(id => id.toString());
        // Some older rooms may have stored usernames instead of ObjectIds; include
        // that possibility as a fallback.
        if (req.username) {
            allowedStrings.push(req.username);
        }

        const hasAccess = !room.isPrivate ||
            allowedStrings.includes(req.userId) ||
            room.createdBy._id.toString() === req.userId;
        if (!hasAccess) {
            return res.status(403).json({ message: 'Access denied' });
        }

        res.json({ room });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Join room
router.post('/:roomId/join', authMiddleware, async (req, res) => {
    try {
        const room = await Room.findOne({ roomId: req.params.roomId });

        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        // Check if private room.  Convert ids to string before checking.
        const allowedStrings = room.allowedUsers.map(id => id.toString());
        if (req.username) {
            allowedStrings.push(req.username);
        }
        const canJoin = !room.isPrivate ||
            allowedStrings.includes(req.userId) ||
            room.createdBy.toString() === req.userId;
        if (!canJoin) {
            return res.status(403).json({ message: 'Access denied' });
        }

        // Check max participants
        const activeParticipants = room.participants.filter(p => p.isActive).length;
        if (activeParticipants >= room.maxParticipants) {
            return res.status(400).json({ message: 'Room is full' });
        }

        // Check if already joined
        let participant = room.participants.find(p => p.userId.toString() === req.userId);

        if (participant) {
            participant.isActive = true;
            participant.joinedAt = new Date();
            participant.leftAt = null;
        } else {
            room.participants.push({
                userId: req.userId,
                username: req.username,
                displayName: req.displayName || req.username,
                joinedAt: new Date(),
                isActive: true
            });
        }

        await room.save();

        res.json({
            message: 'Joined room successfully',
            room: {
                roomId: room.roomId,
                name: room.name,
                participants: room.participants.filter(p => p.isActive)
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Leave room
router.post('/:roomId/leave', authMiddleware, async (req, res) => {
    try {
        const room = await Room.findOne({ roomId: req.params.roomId });

        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        const participant = room.participants.find(p => p.userId.toString() === req.userId);

        if (participant) {
            participant.isActive = false;
            participant.leftAt = new Date();
        }

        await room.save();

        res.json({ message: 'Left room successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get room messages
router.get('/:roomId/messages', authMiddleware, async (req, res) => {
    try {
        const messages = await Message.find({ roomId: req.params.roomId })
            .sort({ createdAt: -1 })
            .limit(100)
            .select('-encryptedContent');

        res.json({ messages: messages.reverse() });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// List user's rooms
router.get('/user/myrooms', authMiddleware, async (req, res) => {
    try {
        const rooms = await Room.find({ 'participants.userId': req.userId })
            .select('roomId name description createdBy participants updatedAt');

        res.json({ rooms });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;
