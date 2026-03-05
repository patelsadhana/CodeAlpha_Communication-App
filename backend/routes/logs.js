const express = require('express');
const router = express.Router();
const Log = require('../models/Log');
const { authMiddleware } = require('../middleware/auth');

// Get all logs (admin only)
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { userId, username, event, roomId, limit = 100, skip = 0 } = req.query;

        const filter = {};
        if (userId) filter.userId = userId;
        if (username) filter.username = username;
        if (event) filter.event = event;
        if (roomId) filter.roomId = roomId;

        const logs = await Log.find(filter)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(skip));

        const total = await Log.countDocuments(filter);

        res.json({
            total,
            logs,
            limit: parseInt(limit),
            skip: parseInt(skip)
        });
    } catch (error) {
        console.error('Error fetching logs:', error);
        res.status(500).json({ message: 'Error fetching logs', error: error.message });
    }
});

// Get logs for current user
router.get('/user/me', authMiddleware, async (req, res) => {
    try {
        const { event, limit = 50, skip = 0 } = req.query;

        const filter = { userId: req.userId };
        if (event) filter.event = event;

        const logs = await Log.find(filter)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(skip));

        const total = await Log.countDocuments(filter);

        res.json({
            total,
            logs,
            limit: parseInt(limit),
            skip: parseInt(skip)
        });
    } catch (error) {
        console.error('Error fetching user logs:', error);
        res.status(500).json({ message: 'Error fetching logs', error: error.message });
    }
});

// Get user connection stats
router.get('/stats/user/:userId', authMiddleware, async (req, res) => {
    try {
        const { userId } = req.params;
        const { days = 30 } = req.query;

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));

        const stats = await Log.aggregate([
            {
                $match: {
                    userId: require('mongoose').Types.ObjectId(userId),
                    createdAt: { $gte: startDate }
                }
            },
            {
                $facet: {
                    connections: [
                        { $match: { event: 'connected' } },
                        { $count: 'total' }
                    ],
                    disconnections: [
                        { $match: { event: 'disconnected' } },
                        { $count: 'total' }
                    ],
                    avgDuration: [
                        { $match: { event: 'disconnected', duration: { $ne: null } } },
                        { $group: { _id: null, avg: { $avg: '$duration' } } }
                    ],
                    roomActivities: [
                        { $match: { event: { $in: ['room_joined', 'room_left'] } } },
                        { $count: 'total' }
                    ]
                }
            }
        ]);

        res.json({
            period: `Last ${days} days`,
            stats: stats[0]
        });
    } catch (error) {
        console.error('Error fetching stats:', error);
        res.status(500).json({ message: 'Error fetching stats', error: error.message });
    }
});

// Get activity timeline
router.get('/timeline/:userId', authMiddleware, async (req, res) => {
    try {
        const { userId } = req.params;
        const { date } = req.query;

        const filter = { userId: require('mongoose').Types.ObjectId(userId) };

        if (date) {
            const startDate = new Date(date);
            const endDate = new Date(date);
            endDate.setDate(endDate.getDate() + 1);

            filter.createdAt = {
                $gte: startDate,
                $lt: endDate
            };
        }

        const timeline = await Log.find(filter)
            .sort({ createdAt: 1 });

        res.json({ timeline });
    } catch (error) {
        console.error('Error fetching timeline:', error);
        res.status(500).json({ message: 'Error fetching timeline', error: error.message });
    }
});

// Delete old logs (cleanup)
router.delete('/cleanup', authMiddleware, async (req, res) => {
    try {
        const { days = 90 } = req.query;
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));

        const result = await Log.deleteMany({
            createdAt: { $lt: cutoffDate }
        });

        res.json({
            message: `Deleted ${result.deletedCount} logs older than ${days} days`
        });
    } catch (error) {
        console.error('Error deleting logs:', error);
        res.status(500).json({ message: 'Error deleting logs', error: error.message });
    }
});

module.exports = router;
