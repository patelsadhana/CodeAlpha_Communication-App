class WebRTCService {
    constructor() {
        this.peerConnections = new Map();
        this.localStream = null;
        this.screenStream = null;
        this.stunServers = [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
            { urls: 'stun:stun2.l.google.com:19302' }
        ];
    }

    // Get user media (camera + microphone)
    async getLocalStream(videoEnabled = true, audioEnabled = true) {
        try {
            const constraints = {
                video: videoEnabled ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
                audio: audioEnabled ? { echoCancellation: true, noiseSuppression: true } : false
            };

            this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
            return this.localStream;
        } catch (error) {
            // Enhance permission errors with a friendlier message so the
            // caller can display something useful in the UI.
            console.error('Error accessing media devices:', error);

            if (
                error.name === 'NotAllowedError' ||
                error.name === 'PermissionDeniedError' ||
                error.message?.toLowerCase().includes('permission')
            ) {
                // wrap in new Error so we don't lose the original stack
                throw new Error('Permission denied for camera/microphone');
            }

            throw error;
        }
    }

    // Get screen stream for screen sharing
    async getScreenStream() {
        try {
            this.screenStream = await navigator.mediaDevices.getDisplayMedia({
                video: { cursor: 'always' },
                audio: false
            });
            return this.screenStream;
        } catch (error) {
            console.error('Error accessing screen:', error);
            throw error;
        }
    }

    // Stop screen sharing
    stopScreenShare() {
        if (this.screenStream) {
            this.screenStream.getTracks().forEach(track => track.stop());
            this.screenStream = null;
        }
    }

    // Create peer connection
    createPeerConnection(userId, onIceCandidate, onTrack) {
        const peerConnection = new RTCPeerConnection({
            iceServers: this.stunServers,
            iceTransportPolicy: 'all'
        });

        // Handle ICE candidates
        peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                onIceCandidate(event.candidate, userId);
            }
        };

        // Handle remote track
        peerConnection.ontrack = (event) => {
            console.log('Remote track received:', event.track);
            onTrack(event.streams[0], userId);
        };

        // Handle connection state changes
        peerConnection.onconnectionstatechange = () => {
            console.log(`Connection state with ${userId}:`, peerConnection.connectionState);
        };

        peerConnection.oniceconnectionstatechange = () => {
            console.log(`ICE connection state with ${userId}:`, peerConnection.iceConnectionState);
        };

        this.peerConnections.set(userId, peerConnection);
        return peerConnection;
    }

    // Add track to peer connection
    addTrack(userId, stream) {
        const peerConnection = this.peerConnections.get(userId);
        if (peerConnection && stream) {
            stream.getTracks().forEach(track => {
                peerConnection.addTrack(track, stream);
            });
        }
    }

    // Remove track from peer connection
    removeTrack(userId, trackKind) {
        const peerConnection = this.peerConnections.get(userId);
        if (peerConnection) {
            peerConnection.getSenders().forEach(sender => {
                if (sender.track?.kind === trackKind) {
                    peerConnection.removeTrack(sender);
                }
            });
        }
    }

    // Replace tracks for screen sharing
    async replaceTrack(userId, stream) {
        const peerConnection = this.peerConnections.get(userId);
        if (peerConnection && stream) {
            const videoTrack = stream.getVideoTracks()[0];
            if (videoTrack) {
                const sender = peerConnection.getSenders().find(s => s.track?.kind === 'video');
                if (sender) {
                    await sender.replaceTrack(videoTrack);
                }
            }
        }
    }

    // Create offer
    async createOffer(userId) {
        const peerConnection = this.peerConnections.get(userId);
        if (peerConnection) {
            const offer = await peerConnection.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: true
            });
            await peerConnection.setLocalDescription(offer);
            return offer;
        }
    }

    // Create answer
    async createAnswer(userId) {
        const peerConnection = this.peerConnections.get(userId);
        if (peerConnection) {
            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(answer);
            return answer;
        }
    }

    // Set remote description
    async setRemoteDescription(userId, description) {
        const peerConnection = this.peerConnections.get(userId);
        if (peerConnection) {
            await peerConnection.setRemoteDescription(new RTCSessionDescription(description));
        }
    }

    // Add ICE candidate
    async addIceCandidate(userId, candidate) {
        const peerConnection = this.peerConnections.get(userId);
        if (peerConnection && candidate) {
            try {
                await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (error) {
                console.error('Error adding ICE candidate:', error);
            }
        }
    }

    // Close peer connection
    closePeerConnection(userId) {
        const peerConnection = this.peerConnections.get(userId);
        if (peerConnection) {
            peerConnection.close();
            this.peerConnections.delete(userId);
        }
    }

    // Close all connections
    closeAllConnections() {
        this.peerConnections.forEach(pc => pc.close());
        this.peerConnections.clear();

        if (this.localStream) {
            this.localStream.getTracks().forEach(track => track.stop());
            this.localStream = null;
        }

        if (this.screenStream) {
            this.screenStream.getTracks().forEach(track => track.stop());
            this.screenStream = null;
        }
    }

    // Toggle audio
    toggleAudio(enabled) {
        if (this.localStream) {
            this.localStream.getAudioTracks().forEach(track => {
                track.enabled = enabled;
            });
        }
    }

    // Toggle video
    toggleVideo(enabled) {
        if (this.localStream) {
            this.localStream.getVideoTracks().forEach(track => {
                track.enabled = enabled;
            });
        }
    }
}

export default new WebRTCService();
