import { Link } from 'react-router-dom';
import '../styles/Landing.css';

// simplified landing page with just auth actions
const Landing = () => {
    return (
        <div className="landing-container">
            <div className="landing-card">
                <h1 className="landing-header">Welcome to VisionMeet</h1>
                <p className="landing-subtitle">Sign in or create an account to start chatting and meeting.</p>
                <div className="auth-buttons">
                    <Link to="/login" className="btn-primary">
                        Sign In
                    </Link>
                    <Link to="/register" className="btn-secondary">
                        Sign Up
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default Landing;
