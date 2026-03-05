import { useContext, useEffect, useRef, useState } from 'react';
import {
    FiEdit,
    FiFile,
    FiMic,
    FiMicOff,
    FiMonitor,
    FiMoon,
    FiPhoneOff,
    FiSun,
    FiVideo,
    FiVideoOff
} from 'react-icons/fi';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import ChatPanel from '../components/ChatPanel';
import FileSharing from '../components/FileSharing';

import VideoGrid from '../components/VideoGrid';
import Whiteboard from '../components/Whiteboard';

import { AuthContext } from '../context/AuthContext';
import { SocketContext } from '../context/SocketContext';
import { ThemeContext } from '../context/ThemeContext';

import api from '../services/api';
import webrtcService from '../services/webrtc';

import '../styles/Room.css';

const Room = () => {
    const { roomId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    const { user } = useContext(AuthContext);
    const { socket } = useContext(SocketContext);
    const { dark, toggle } = useContext(ThemeContext);

    const initOptions = location.state || {};

    const [room, setRoom] = useState(null);
    const [participants, setParticipants] = useState([]);
    const [remoteStreams, setRemoteStreams] = useState(new Map());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [warning, setWarning] = useState('');
    const [inviteCopied, setInviteCopied] = useState(false);
    const [activePanel, setActivePanel] = useState('chat');
    const [raisedHands, setRaisedHands] = useState(new Map());

    const [audioEnabled, setAudioEnabled] = useState(
        initOptions.audioEnabled ?? true
    );
    const [videoEnabled, setVideoEnabled] = useState(
        initOptions.videoEnabled ?? true
    );

    const localVideoRef = useRef(null);
    const [screenSharing, setScreenSharing] = useState(false);
    const [localStream, setLocalStream] = useState(null);

    const stopLocalScreen = async () => {
        try {
            webrtcService.stopScreenShare();
        } catch (e) {
            // ignore
        }
    };

    // =========================
    // JOIN ROOM
    // =========================
    const joinRoom = async () => {
        try {
            setLoading(true);
            const roomResponse = await api.get(`/api/rooms/${roomId}`);
            setRoom(roomResponse.data.room);

            await api.post(`/api/rooms/${roomId}/join`);
            socket?.emit('room:join', { roomId });

            if (videoEnabled || audioEnabled) {
                try {
                    const stream = await webrtcService.getLocalStream(
                        videoEnabled,
                        audioEnabled
                    );
                    setLocalStream(stream);

                    if (localVideoRef.current) {
                        localVideoRef.current.srcObject = stream;
                    }
                } catch (mediaErr) {
                    // if the user denied permission, disable audio/video
                    // but allow them to continue with other features
                    if (
                        mediaErr.name === 'NotAllowedError' ||
                        mediaErr.name === 'PermissionDeniedError' ||
                        mediaErr.message?.toLowerCase().includes('permission')
                    ) {
                        setWarning(
                            'Camera/microphone access denied. You can still use chat, file sharing, and whiteboard.'
                        );
                        setAudioEnabled(false);
                        setVideoEnabled(false);
                    } else {
                        throw mediaErr; // propagate other errors to the outer catch
                    }
                }
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                'Failed to join room'
            );
        } finally {
            setLoading(false);
        }
    };

    const leaveRoom = async () => {
        try {
            webrtcService.closeAllConnections();
            await api.post(`/api/rooms/${roomId}/leave`);
            socket?.emit('room:leave', { roomId });
        } catch (error) {
            console.error(error);
        }
    };

    useEffect(() => {
        joinRoom();
        return () => leaveRoom();
    }, [roomId]);

    // ===== WebRTC signaling and socket handlers =====
    useEffect(() => {
        if (!socket) return;

        const handleUserJoined = async (data) => {
            // when a new user joins, create peer connection and initiate offer
            const newUserId = data.userId;
            if (newUserId === user?.id) return;

            const onIceCandidate = (candidate, toUserId) => {
                socket.emit('webrtc:ice-candidate', { roomId, to: toUserId, candidate });
            };

            const onTrack = (stream, fromUserId) => {
                setRemoteStreams(prev => {
                    const next = new Map(prev);
                    next.set(fromUserId, stream);
                    return next;
                });
            };

            const pc = webrtcService.createPeerConnection(newUserId, onIceCandidate, onTrack);

            // add local tracks
            if (localStream) {
                webrtcService.addTrack(newUserId, localStream);
            }

            try {
                const offer = await webrtcService.createOffer(newUserId);
                socket.emit('webrtc:offer', { roomId, to: newUserId, offer });
            } catch (err) {
                console.error('Failed to create/send offer', err);
            }
        };

        const handleRoomJoined = async ({ roomId: rId, participants: joinedParticipants }) => {
            // participants array includes current user and others
            for (const p of joinedParticipants) {
                const newUserId = p.userId;
                if (newUserId === user?.id) continue;

                if (webrtcService.peerConnections.get(newUserId)) continue;

                const onIceCandidate = (candidate, toUserId) => {
                    socket.emit('webrtc:ice-candidate', { roomId, to: toUserId, candidate });
                };

                const onTrack = (stream, fromUserId) => {
                    setRemoteStreams(prev => {
                        const next = new Map(prev);
                        next.set(fromUserId, stream);
                        return next;
                    });
                };

                webrtcService.createPeerConnection(newUserId, onIceCandidate, onTrack);
                if (localStream) {
                    webrtcService.addTrack(newUserId, localStream);
                }

                try {
                    const offer = await webrtcService.createOffer(newUserId);
                    socket.emit('webrtc:offer', { roomId, to: newUserId, offer });
                } catch (err) {
                    console.error('Failed to create/send offer for participant', newUserId, err);
                }
            }
        };

        const handleOfferReceived = async ({ from, offer, to }) => {
            if (!user || to !== user.id) return;

            const onIceCandidate = (candidate, toUserId) => {
                socket.emit('webrtc:ice-candidate', { roomId, to: toUserId, candidate });
            };

            const onTrack = (stream, fromUserId) => {
                setRemoteStreams(prev => {
                    const next = new Map(prev);
                    next.set(fromUserId, stream);
                    return next;
                });
            };

            // create peer connection if missing
            if (!webrtcService.peerConnections.get(from)) {
                webrtcService.createPeerConnection(from, onIceCandidate, onTrack);
            }

            await webrtcService.setRemoteDescription(from, offer);

            // add local tracks
            if (localStream) {
                webrtcService.addTrack(from, localStream);
            }

            const answer = await webrtcService.createAnswer(from);
            socket.emit('webrtc:answer', { roomId, to: from, answer });
        };

        const handleAnswerReceived = async ({ from, answer, to }) => {
            if (!user || to !== user.id) return;
            try {
                await webrtcService.setRemoteDescription(from, answer);
            } catch (err) {
                console.error('Error setting remote description (answer):', err);
            }
        };

        const handleIceCandidate = async ({ from, candidate, to }) => {
            if (!user || to !== user.id) return;
            try {
                await webrtcService.addIceCandidate(from, candidate);
            } catch (err) {
                console.error('Error adding ICE candidate:', err);
            }
        };

        socket.on('room:user-joined', handleUserJoined);
        socket.on('room:joined', handleRoomJoined);
        socket.on('webrtc:offer-received', handleOfferReceived);
        socket.on('webrtc:answer-received', handleAnswerReceived);
        socket.on('webrtc:ice-candidate', handleIceCandidate);

        return () => {
            socket.off('room:user-joined', handleUserJoined);
            socket.off('webrtc:offer-received', handleOfferReceived);
            socket.off('webrtc:answer-received', handleAnswerReceived);
            socket.off('webrtc:ice-candidate', handleIceCandidate);
            socket.off('room:joined', handleRoomJoined);
        };
    }, [socket, localStream, user, roomId]);

    // Handle screen sharing toggle
    useEffect(() => {
        if (!screenSharing) {
            // stop screen share: replace tracks with camera video
            const stop = async () => {
                try {
                    await stopLocalScreen();

                    // replace each peer's video sender with local camera video
                    if (localStream) {
                        const videoTrack = localStream.getVideoTracks()[0];
                        webrtcService.peerConnections.forEach((pc, userId) => {
                            const sender = pc.getSenders().find(s => s.track?.kind === 'video');
                            if (sender && videoTrack) {
                                sender.replaceTrack(videoTrack).catch(err => console.error(err));
                            } else if (videoTrack) {
                                webrtcService.addTrack(userId, localStream);
                            }
                        });

                        if (localVideoRef.current) {
                            localVideoRef.current.srcObject = localStream;
                        }
                    }
                } catch (err) {
                    console.error('Error stopping screen share:', err);
                }
            };

            stop();
            return;
        }

        // start screen share
        const start = async () => {
            try {
                const screenStream = await webrtcService.getScreenStream();

                // when the screen stream ends, turn off screenSharing
                const videoTrack = screenStream.getVideoTracks()[0];
                if (videoTrack) {
                    videoTrack.onended = () => setScreenSharing(false);
                }

                // replace sender tracks with screen track for all peers
                webrtcService.peerConnections.forEach((pc, userId) => {
                    const sender = pc.getSenders().find(s => s.track?.kind === 'video');
                    if (sender && videoTrack) {
                        sender.replaceTrack(videoTrack).catch(err => console.error(err));
                    } else if (videoTrack) {
                        webrtcService.addTrack(userId, screenStream);
                    }
                });

                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = screenStream;
                }
            } catch (err) {
                console.error('Screen share error:', err);
                setScreenSharing(false);
            }
        };

        start();
    }, [screenSharing, localStream]);

    // Toggle audio/video tracks when user toggles controls
    useEffect(() => {
        webrtcService.toggleAudio(audioEnabled);
    }, [audioEnabled]);

    useEffect(() => {
        webrtcService.toggleVideo(videoEnabled);
        // update local video element visibility by removing/adding tracks
        if (localVideoRef.current && localStream) {
            if (!videoEnabled) {
                // mute video visually by hiding element
                localVideoRef.current.style.opacity = '0.35';
            } else {
                localVideoRef.current.style.opacity = '1';
            }
        }
    }, [videoEnabled, localStream]);

    // =========================
    // LOADING
    // =========================
    if (loading) {
        return (
            <div className="loading-container">
                <div className="spinner"></div>
                <p>Joining room...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="error-container">
                <p>{error}</p>
                <button onClick={() => navigate('/dashboard')}>
                    Back to Dashboard
                </button>
            </div>
        );
    }

    const handleLeaveRoom = () => {
        leaveRoom();
        navigate('/dashboard');
    };

    const handleCopyInvite = () => {
        navigator.clipboard.writeText(window.location.href).then(() => {
            setInviteCopied(true);
            setTimeout(() => setInviteCopied(false), 2000);
        });
    };

    // =========================
    // UI
    // =========================
    return (
        <div className="room-container">

            {warning && (
                <div className="warning-container">
                    <p>{warning}</p>
                </div>
            )}

            {/* Header */}
            <div className="room-header">
                <div className="room-title">
                    🎫 {room?.name}
                </div>

                <div className="room-meta">
                    👥 {participants.length}
                    <button onClick={handleCopyInvite}>
                        Invite
                    </button>
                    {inviteCopied && <span>Copied!</span>}
                </div>

                <div className="room-actions">
                    <button onClick={toggle}>
                        {dark ? <FiSun /> : <FiMoon />}
                    </button>
                    <button onClick={handleLeaveRoom}>
                        <FiPhoneOff /> Leave
                    </button>
                </div>
            </div>

            <div className="room-content">

                {/* VIDEO SECTION */}
                <div className="video-section">
                    <VideoGrid
                        localVideoRef={localVideoRef}
                        remoteStreams={remoteStreams}
                        participants={participants}
                        currentUser={user}
                        raisedHands={raisedHands}
                    />

                    <div className="video-controls">
                        <button className={audioEnabled ? 'on' : ''} onClick={() => setAudioEnabled(!audioEnabled)}>
                            {audioEnabled ? <FiMic /> : <FiMicOff />}
                        </button>

                        <button className={videoEnabled ? 'on' : ''} onClick={() => setVideoEnabled(!videoEnabled)}>
                            {videoEnabled ? <FiVideo /> : <FiVideoOff />}
                        </button>

                        <button className={screenSharing ? 'on' : ''} onClick={() => setScreenSharing(!screenSharing)}>
                            <FiMonitor />
                        </button>

                        <button onClick={() => setActivePanel('files')}>
                            <FiFile />
                        </button>

                        <button onClick={() => setActivePanel('whiteboard')}>
                            <FiEdit />
                        </button>
                    </div>
                </div>

                {/* SIDE PANEL */}
                <div className="side-panel">

                    <div className="panel-tabs">
                        <button onClick={() => setActivePanel('chat')}>
                            Chat
                        </button>
                        <button onClick={() => setActivePanel('files')}>
                            Files
                        </button>
                        <button onClick={() => setActivePanel('whiteboard')}>
                            Whiteboard
                        </button>
                    </div>

                    {/* CONDITIONAL PANELS INSIDE SIDE PANEL */}
                    {activePanel === 'chat' && (
                        <ChatPanel roomId={roomId} />
                    )}

                    {activePanel === 'files' && (
                        <FileSharing
                            roomId={roomId}
                            socket={socket}
                            onClose={() => setActivePanel('chat')}
                        />
                    )}

                    {activePanel === 'whiteboard' && (
                        <Whiteboard
                            roomId={roomId}
                            socket={socket}
                        />
                    )}
                </div>
            </div>



        </div>
    );
};

export default Room;