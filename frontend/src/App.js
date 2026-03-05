import { useEffect, useState } from 'react';
import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import { AuthContext } from './context/AuthContext';
import { SocketContext } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';
import api from './services/api';
import socket from './services/socket';

// Layouts & Pages
import PrivateRoute from './components/PrivateRoute';
import Dashboard from './pages/Dashboard';
import JoinRoom from './pages/JoinRoom';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Room from './pages/Room';

import './styles/App.css';

function App() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const checkAuth = async () => {
            const token = localStorage.getItem('token');
            if (token) {
                try {
                    const response = await api.get('/api/auth/me');
                    setUser(response.data.user);
                    socket.auth = { token };
                    socket.connect();
                } catch (error) {
                    console.error('Auth check failed:', error);
                    localStorage.removeItem('token');
                }
            }
            setLoading(false);
        };

        checkAuth();

        return () => {
            socket.disconnect();
        };
    }, []);

    const handleLogin = (userData, token) => {
        setUser(userData);
        localStorage.setItem('token', token);
        socket.auth = { token };
        socket.connect();
    };

    const handleLogout = () => {
        setUser(null);
        localStorage.removeItem('token');
        socket.disconnect();
    };

    if (loading) {
        return (
            <div className="loading-container">
                <div className="spinner"></div>
                <p>Loading...</p>
            </div>
        );
    }

    return (
        <ThemeProvider>
            <Router>
                <AuthContext.Provider value={{ user, setUser, handleLogin, handleLogout }}>
                    <SocketContext.Provider value={{ socket }}>
                        <Routes>
                            <Route path="/" element={user ? <Navigate to="/dashboard" /> : <Landing />} />
                            <Route path="/login" element={<Login onLogin={handleLogin} />} />
                            <Route path="/register" element={<Register onLogin={handleLogin} />} />
                            <Route
                                path="/dashboard"
                                element={<PrivateRoute component={Dashboard} user={user} />}
                            />
                            <Route
                                path="/join"
                                element={<PrivateRoute component={JoinRoom} user={user} />}
                            />
                            <Route
                                path="/room/:roomId"
                                element={<PrivateRoute component={Room} user={user} />}
                            />
                            <Route path="*" element={<Navigate to="/" />} />
                        </Routes>
                    </SocketContext.Provider>
                </AuthContext.Provider>
            </Router>
        </ThemeProvider>
    );
}

export default App;
