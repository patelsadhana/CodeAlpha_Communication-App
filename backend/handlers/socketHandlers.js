const Message = require('../models/Message');
const Room = require('../models/Room');
const User = require('../models/User');
const Log = require('../models/Log');
const encryptionService = require('../utils/encryption');
const { socketAuthMiddleware } = require('../middleware/auth');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

module.exports = (io) => {

    io.use(socketAuthMiddleware);

    const activeConnections = new Map();

    io.on('connection', async (socket) => {

        console.log(`User ${socket.username} connected: ${socket.id}`);

        const connectedAt = new Date();

        activeConnections.set(socket.userId, {
            socketId: socket.id,
            username: socket.username,
            displayName: socket.displayName,
            connectedAt
        });

        // ================= ROOM JOIN =================

        socket.on('room:join', async ({ roomId }) => {
            try {
                socket.join(roomId);

                const room = await Room.findOne({ roomId });
                if (!room) {
                    return socket.emit('error', { message: 'Room not found' });
                }

                let participant = room.participants.find(
                    p => p.userId.toString() === socket.userId
                );

                if (participant) {
                    participant.isActive = true;
                } else {
                    room.participants.push({
                        userId: socket.userId,
                        username: socket.username,
                        displayName: socket.displayName,
                        joinedAt: new Date(),
                        isActive: true
                    });
                }

                await room.save();

                io.to(roomId).emit('room:user-joined', {
                    userId: socket.userId,
                    username: socket.username,
                    displayName: socket.displayName,
                    participants: room.participants.filter(p => p.isActive)
                });

                socket.emit('room:joined', {
                    roomId,
                    participants: room.participants.filter(p => p.isActive),
                    messages: []
                });

            } catch (error) {
                console.error('Room join error:', error);
                socket.emit('error', { message: error.message });
            }
        });

        // ================= ROOM LEAVE =================

        socket.on('room:leave', async ({ roomId }) => {
            try {
                socket.leave(roomId);

                const room = await Room.findOne({ roomId });

                if (room) {
                    const participant = room.participants.find(
                        p => p.userId.toString() === socket.userId
                    );

                    if (participant) {
                        participant.isActive = false;
                        participant.leftAt = new Date();
                    }

                    await room.save();
                }

                io.to(roomId).emit('room:user-left', {
                    userId: socket.userId,
                    username: socket.username
                });

            } catch (error) {
                console.error('Room leave error:', error);
            }
        });

        // ================= WEBRTC =================

        socket.on('webrtc:offer', ({ roomId, to, offer }) => {
            io.to(roomId).emit('webrtc:offer-received', {
                from: socket.userId,
                offer,
                to
            });
        });

        socket.on('webrtc:answer', ({ roomId, to, answer }) => {
            io.to(roomId).emit('webrtc:answer-received', {
                from: socket.userId,
                answer,
                to
            });
        });

        socket.on('webrtc:ice-candidate', ({ roomId, to, candidate }) => {
            io.to(roomId).emit('webrtc:ice-candidate', {
                from: socket.userId,
                candidate,
                to
            });
        });

        // ================= CHAT =================

        socket.on('chat:message', async ({ roomId, message }) => {
            try {
                const messageDoc = new Message({
                    roomId,
                    userId: socket.userId,
                    username: socket.username,
                    content: message,
                    type: 'text'
                });

                await messageDoc.save();

                io.to(roomId).emit('chat:message', {
                    _id: messageDoc._id,
                    roomId,
                    userId: socket.userId,
                    username: socket.username,
                    content: message,
                    type: 'text',
                    timestamp: new Date()
                });

            } catch (error) {
                console.error('Message error:', error);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });

        // ================= TYPING =================

        socket.on('typing', ({ roomId }) => {
            io.to(roomId).emit('user:typing', {
                userId: socket.userId,
                username: socket.username
            });
        });

        socket.on('stop-typing', ({ roomId }) => {
            io.to(roomId).emit('user:stop-typing', {
                userId: socket.userId
            });
        });

        // ================= FILE UPLOAD =================
        socket.on('file:upload', async ({ roomId, fileName, fileSize, fileType, fileData, checksum }) => {
            try {
                // Convert incoming binary to Buffer (socket.io sends Buffer for binary data)
                const buffer = Buffer.from(fileData);

                // Verify checksum
                const calculated = encryptionService.hashFile(buffer);
                if (checksum && calculated !== checksum) {
                    return socket.emit('file:upload:error', { message: 'Checksum mismatch' });
                }

                // Ensure upload directory
                const uploadDir = path.join(__dirname, '..', 'uploads', roomId);
                fs.mkdirSync(uploadDir, { recursive: true });

                const storedName = `${uuidv4()}_${fileName}`;
                const storedPath = path.join(uploadDir, storedName);

                fs.writeFileSync(storedPath, buffer);

                const fileUrl = `/uploads/${roomId}/${storedName}`;

                // Persist message record (store metadata in fileData, keep content as short text)
                const messageDoc = new Message({
                    roomId,
                    userId: socket.userId,
                    username: socket.username,
                    content: fileName,
                    fileData: {
                        fileName,
                        fileSize,
                        fileType,
                        fileUrl,
                    },
                    type: 'file'
                });

                await messageDoc.save();

                io.to(roomId).emit('file:uploaded', {
                    _id: messageDoc._id,
                    roomId,
                    userId: socket.userId,
                    username: socket.username,
                    fileName,
                    fileType,
                    fileSize,
                    url: fileUrl,
                    checksum: calculated,
                    timestamp: new Date()
                });
            } catch (error) {
                console.error('File upload error:', error);
                socket.emit('file:upload:error', { message: 'Failed to upload file' });
            }
        });

        // ================= WHITEBOARD =================
        socket.on('whiteboard:draw', ({ roomId, data }) => {
            socket.to(roomId).emit('whiteboard:draw', data);
        });

        socket.on('whiteboard:clear', ({ roomId }) => {
            socket.to(roomId).emit('whiteboard:clear');
        });

        socket.on('whiteboard:save', async ({ roomId, imageData, title }) => {
            try {
                // imageData expected as data URL (data:image/png;base64,...)
                const matches = /^data:(image\/(png|jpeg));base64,(.+)$/.exec(imageData);
                if (!matches) {
                    return socket.emit('whiteboard:save:error', { message: 'Invalid image data' });
                }

                const ext = matches[2] === 'jpeg' ? 'jpg' : 'png';
                const base64Data = matches[3];
                const buffer = Buffer.from(base64Data, 'base64');

                const saveDir = path.join(__dirname, '..', 'uploads', roomId, 'whiteboards');
                fs.mkdirSync(saveDir, { recursive: true });

                const fileName = `${uuidv4()}_whiteboard.${ext}`;
                const savePath = path.join(saveDir, fileName);
                fs.writeFileSync(savePath, buffer);

                const url = `/uploads/${roomId}/whiteboards/${fileName}`;

                const messageDoc = new Message({
                    roomId,
                    userId: socket.userId,
                    username: socket.username,
                    content: title || 'Whiteboard',
                    fileData: {
                        fileName,
                        fileSize: buffer.length,
                        fileType: `image/${ext}`,
                        fileUrl: url
                    },
                    type: 'whiteboard'
                });

                await messageDoc.save();

                io.to(roomId).emit('whiteboard:saved', {
                    _id: messageDoc._id,
                    roomId,
                    userId: socket.userId,
                    username: socket.username,
                    url,
                    title: title || 'Whiteboard',
                    timestamp: new Date()
                });
            } catch (error) {
                console.error('Whiteboard save error:', error);
                socket.emit('whiteboard:save:error', { message: 'Failed to save whiteboard' });
            }
        });



        // ================= DISCONNECT =================

        socket.on('disconnect', async () => {

            console.log(`User ${socket.username} disconnected`);

            activeConnections.delete(socket.userId);

            const rooms = await Room.find({ 'participants.userId': socket.userId });

            for (const room of rooms) {
                const participant = room.participants.find(
                    p => p.userId.toString() === socket.userId
                );

                if (participant) {
                    participant.isActive = false;
                    participant.leftAt = new Date();
                }

                await room.save();

                io.to(room.roomId).emit('room:user-disconnected', {
                    userId: socket.userId,
                    username: socket.username
                });
            }

            io.emit('user:offline', {
                userId: socket.userId,
                username: socket.username
            });
        });

    }); // END connection

}; // END module