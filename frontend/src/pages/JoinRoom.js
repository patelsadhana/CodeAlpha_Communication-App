import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import '../styles/JoinRoom.css';

const JoinRoom = () => {
    const [roomId, setRoomId] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [audioEnabled, setAudioEnabled] = useState(true);
    const [videoEnabled, setVideoEnabled] = useState(true);
    const [encryptionEnabled, setEncryptionEnabled] = useState(false);
    const [encryptionPassword, setEncryptionPassword] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!roomId.trim()) {
            setError('Please enter a room ID');
            return;
        }

        // Skip pre-check for media - let the Room component handle media errors
        // This allows users to join and use all features even without camera/microphone access

        setLoading(true);
        try {
            await api.post(`/api/rooms/${roomId}/join`);
            navigate(`/room/${roomId}`, {
                state: { audioEnabled, videoEnabled, encryptionEnabled, encryptionPassword }
            });
        } catch (err) {
            console.error('Join room failed', err);
            setError(err.response?.data?.message || 'Failed to join room');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="joinroom-container">
            <div className="joinroom-card">
                <h2>Join a Room</h2>
                {error && <div className="error-message">{error}</div>}
                <p style={{ fontSize: '12px', color: '#555', marginBottom: '12px' }}>
                    You can disable camera or microphone below if you prefer not to share them or
                    if your browser blocks access. Encryption can be enabled as well.
                </p>
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label htmlFor="roomId">Room ID</label>
                        <input
                            id="roomId"
                            type="text"
                            placeholder="Enter room ID or invite code"
                            value={roomId}
                            onChange={(e) => setRoomId(e.target.value)}
                            required
                        />
                    </div>

                    <div className="form-group checkbox">
                        <input
                            type="checkbox"
                            id="audioEnabled"
                            checked={audioEnabled}
                            onChange={e => setAudioEnabled(e.target.checked)}
                        />
                        <label htmlFor="audioEnabled">Enable Microphone</label>
                    </div>
                    <div className="form-group checkbox">
                        <input
                            type="checkbox"
                            id="videoEnabled"
                            checked={videoEnabled}
                            onChange={e => setVideoEnabled(e.target.checked)}
                        />
                        <label htmlFor="videoEnabled">Enable Camera</label>
                    </div>

                    <div className="form-group checkbox">
                        <input
                            type="checkbox"
                            id="encryptionEnabled"
                            checked={encryptionEnabled}
                            onChange={e => setEncryptionEnabled(e.target.checked)}
                        />
                        <label htmlFor="encryptionEnabled">Use End-to-End Encryption</label>
                    </div>
                    {encryptionEnabled && (
                        <div className="form-group">
                            <input
                                type="password"
                                placeholder="Encryption password"
                                value={encryptionPassword}
                                onChange={e => setEncryptionPassword(e.target.value)}
                            />
                        </div>
                    )}

                    <button type="submit" disabled={loading} className="btn-primary">
                        {loading ? 'Joining...' : 'Join Room'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default JoinRoom;
