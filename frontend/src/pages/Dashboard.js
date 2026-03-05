import { useContext, useEffect, useState } from 'react';
import { FiLogOut, FiMoon, FiPhone, FiPlus, FiSun } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { SocketContext } from '../context/SocketContext';
import { ThemeContext } from '../context/ThemeContext';
import api from '../services/api';
import '../styles/Dashboard.css';

const Dashboard = () => {
    const navigate = useNavigate();
    const { user, handleLogout } = useContext(AuthContext);
    const { socket } = useContext(SocketContext);
    const { dark, toggle } = useContext(ThemeContext);
    const [rooms, setRooms] = useState([]);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        isPrivate: false,
        maxParticipants: 10,
        allowedUsers: '' // comma-separated usernames for private room
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        loadRooms();
    }, []);

    const loadRooms = async () => {
        try {
            const response = await api.get('/api/rooms/user/myrooms');
            setRooms(response.data.rooms || []);
        } catch (error) {
            console.error('Failed to load rooms:', error);
        }
    };

    const handleFormChange = (e) => {
        const { name, type, checked, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleCreateRoom = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            // prepare payload
            const payload = { ...formData };
            if (formData.allowedUsers) {
                payload.allowedUsers = formData.allowedUsers.split(',').map(u => u.trim()).filter(Boolean);
            }

            const response = await api.post('/api/rooms/create', payload);
            const newRoom = response.data.room;
            setRooms(prev => [newRoom, ...prev]);
            setFormData({ name: '', description: '', isPrivate: false, maxParticipants: 10, allowedUsers: '' });
            setShowCreateForm(false);
        } catch (error) {
            setError(error.response?.data?.message || 'Failed to create room');
        } finally {
            setLoading(false);
        }
    };

    const [joinError, setJoinError] = useState('');

    const handleJoinRoom = async (roomId) => {
        setJoinError('');
        try {
            await api.post(`/api/rooms/${roomId}/join`);
            navigate(`/room/${roomId}`);
        } catch (err) {
            console.error('Error joining room:', err);
            setJoinError(err.response?.data?.message || 'Unable to join room');
        }
    };

    const handleLogoutClick = () => {
        handleLogout();
        navigate('/login');
    };


    return (
        <div className="dashboard-container">
            {/* Header */}
            <div className="dashboard-header">
                <div className="header-left">
                    <div className="profile">
                        <span className="avatar">
                            {(user?.displayName || user?.username || 'U').charAt(0).toUpperCase()}
                        </span>
                        <div>
                            <h1>🎥 VisionMeet</h1>
                            <p>Welcome, {user?.displayName || user?.username}!</p>
                        </div>
                    </div>
                </div>
                <div className="header-right">
                    <button className="btn-theme" onClick={toggle} title="Toggle light/dark mode">
                        {dark ? <FiSun /> : <FiMoon />}
                    </button>
                    <button className="btn-logout" onClick={handleLogoutClick}>
                        <FiLogOut /> Logout
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="dashboard-content">
                {/* Actions */}
                {!showCreateForm ? (
                    <div className="quick-actions">
                        <button
                            className="action-card btn-create-room"
                            onClick={() => setShowCreateForm(true)}
                        >
                            <FiPlus /> Create New Room
                        </button>
                        <button
                            className="action-card btn-join-code"
                            onClick={() => navigate('/join')}
                        >
                            <FiPhone /> Join by Code
                        </button>
                    </div>
                ) : (
                    <div className="create-room-form">
                        <h3>Create New Room</h3>
                        {error && <div className="error-message">{error}</div>}

                        <form onSubmit={handleCreateRoom} className="form-grid">
                            <div className="form-group">
                                <label>Room Name</label>
                                <input
                                    type="text"
                                    name="name"
                                    placeholder="Enter room name"
                                    value={formData.name}
                                    onChange={handleFormChange}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Description</label>
                                <input
                                    type="text"
                                    name="description"
                                    placeholder="Optional description"
                                    value={formData.description}
                                    onChange={handleFormChange}
                                />
                            </div>

                            <div className="form-group">
                                <label>Max Participants</label>
                                <input
                                    type="number"
                                    name="maxParticipants"
                                    min="1"
                                    max="100"
                                    value={formData.maxParticipants}
                                    onChange={handleFormChange}
                                />
                            </div>

                            <div className="form-group checkbox">
                                <input
                                    type="checkbox"
                                    name="isPrivate"
                                    checked={formData.isPrivate}
                                    onChange={handleFormChange}
                                    id="isPrivate"
                                />
                                <label htmlFor="isPrivate">Private Room</label>
                            </div>
                            {formData.isPrivate && (
                                <div className="form-group">
                                    <label>Allowed Users (comma separated usernames)</label>
                                    <input
                                        type="text"
                                        name="allowedUsers"
                                        placeholder="user1,user2"
                                        value={formData.allowedUsers}
                                        onChange={handleFormChange}
                                    />
                                </div>
                            )}

                            <div className="form-buttons">
                                <button type="submit" className="btn-primary" disabled={loading}>
                                    {loading ? 'Creating...' : 'Create Room'}
                                </button>
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => setShowCreateForm(false)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Rooms Grid */}
                <div className="rooms-section">
                    <h2>Your Rooms <span className="room-count">({rooms.length})</span></h2>
                    {joinError && <div className="error-message">{joinError}</div>}
                    {rooms.length === 0 ? (
                        <div className="empty-state">
                            <p>No rooms yet. Create one to get started!</p>
                        </div>
                    ) : (
                        <div className="rooms-grid">
                            {rooms.map(room => (
                                <div key={room.roomId} className="room-card">
                                    <div className="room-header">
                                        <h3>{room.name}</h3>
                                        <span className={`badge ${room.isPrivate ? 'private' : 'public'}`}>
                                            {room.isPrivate ? 'Private' : 'Public'}
                                        </span>
                                    </div>

                                    <p className="room-description">{room.description || 'No description'}</p>

                                    <div className="room-info">
                                        <span>👥 {room.participants?.filter(p => p.isActive).length || 0} active</span>
                                    </div>

                                    <button
                                        className="btn-join"
                                        onClick={() => handleJoinRoom(room.roomId)}
                                    >
                                        <FiPhone /> Join Room
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
