import { useEffect, useRef } from 'react';
import '../styles/VideoGrid.css';

const VideoGrid = ({ localVideoRef, remoteStreams, participants, currentUser, raisedHands = new Map() }) => {
    const remoteVideoRefs = useRef({});

    useEffect(() => {
        remoteStreams.forEach((stream, userId) => {
            if (remoteVideoRefs.current[userId]) {
                remoteVideoRefs.current[userId].srcObject = stream;
            }
        });
    }, [remoteStreams]);

    const activeParticipants = participants.filter(p => p.isActive);
    const gridSize = Math.ceil(Math.sqrt(activeParticipants.length + 1));

    return (
        <div className="video-grid" style={{
            gridTemplateColumns: `repeat(auto-fit, minmax(${Math.max(300, 100 / gridSize)}%, 1fr))`
        }}>
            {/* Local Video */}
            <div className="video-container local">
                {raisedHands.get(currentUser.id) && (
                    <div className="hand-indicator">✋</div>
                )}
                <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="video-element"
                />
                <div className="video-label">You</div>
            </div>

            {/* Remote Videos */}
            {activeParticipants.map(participant => (
                participant.userId && (
                    <div key={participant.userId} className="video-container remote">
                        {raisedHands.get(participant.userId) && (
                            <div className="hand-indicator">✋</div>
                        )}
                        <video
                            ref={el => {
                                if (el && !remoteVideoRefs.current[participant.userId]) {
                                    remoteVideoRefs.current[participant.userId] = el;
                                }
                            }}
                            autoPlay
                            playsInline
                            className="video-element"
                        />
                        <div className="video-label">{participant.displayName || participant.username}</div>
                    </div>
                )
            ))}
        </div>
    );
};

export default VideoGrid;
