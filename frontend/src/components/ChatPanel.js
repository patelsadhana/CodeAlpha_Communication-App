import { useContext, useEffect, useRef, useState } from 'react';
import { FiSend } from 'react-icons/fi';
import { AuthContext } from '../context/AuthContext';
import { SocketContext } from '../context/SocketContext';
import api from '../services/api';
import encryptionService from '../services/encryption';
import '../styles/ChatPanel.css';

// helper component for decrypted text
const EncryptedText = ({ encrypted, password }) => {
    const [decrypted, setDecrypted] = useState(null);

    useEffect(() => {
        let cancel = false;
        const decode = async () => {
            if (password && encrypted) {
                try {
                    const msg = await encryptionService.decrypt(encrypted, password);
                    if (!cancel) setDecrypted(msg);
                } catch (e) {
                    console.warn('Failed to decrypt message');
                    if (!cancel) setDecrypted('[Unable to decrypt]');
                }
            }
        };
        decode();
        return () => { cancel = true; };
    }, [encrypted, password]);

    if (!password) return <em>[Encrypted]</em>;
    if (decrypted === null) return <em>Decrypting…</em>;
    return <span>{decrypted}</span>;
};

const ChatPanel = ({ roomId, encryptionEnabled, encryptionPassword }) => {
    const { user } = useContext(AuthContext);
    const { socket } = useContext(SocketContext);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(true);
    const messagesEndRef = useRef(null);

    useEffect(() => {
        loadMessages();
    }, [roomId]);

    useEffect(() => {
        if (!socket) return;

        socket.on('chat:message', handleNewMessage);
        socket.on('file:shared', handleFileShared);
        socket.on('whiteboard:saved', handleWhiteboardSaved);
        socket.on('user:typing', handleUserTyping);
        socket.on('user:stop-typing', handleUserStopTyping);

        return () => {
            socket.off('chat:message');
            socket.off('file:shared');
            socket.off('whiteboard:saved');
            socket.off('user:typing');
            socket.off('user:stop-typing');
        };
    }, [socket]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const loadMessages = async () => {
        try {
            const response = await api.get(`/api/rooms/${roomId}/messages`);
            setMessages(response.data.messages || []);
            setLoading(false);
        } catch (error) {
            console.error('Failed to load messages:', error);
            setLoading(false);
        }
    };

    const handleNewMessage = (messageData) => {
        setMessages(prev => [...prev, messageData]);
    };

    const handleFileShared = (data) => {
        const msg = {
            _id: data.messageId || Date.now(),
            roomId,
            userId: data.from,
            username: data.username,
            content: `Shared file: ${data.fileName}`,
            type: 'file',
            fileData: {
                fileName: data.fileName,
                fileType: data.fileType,
                fileSize: data.fileSize,
                fileUrl: `/uploads/${data.from}/${data.fileName}`
            },
            timestamp: data.timestamp
        };
        setMessages(prev => [...prev, msg]);
    };

    const handleWhiteboardSaved = (data) => {
        const msg = {
            _id: Date.now(),
            roomId,
            userId: data.from,
            username: data.username,
            content: data.title || 'Whiteboard drawing',
            type: 'whiteboard',
            timestamp: data.timestamp
        };
        setMessages(prev => [...prev, msg]);
    };

    const handleUserTyping = (data) => {
        // Could show typing indicator
    };

    const handleUserStopTyping = (data) => {
        // Remove typing indicator
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const sendMessage = async (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        try {
            let messageToSend = input;
            let encrypted = null;

            if (encryptionEnabled && encryptionPassword) {
                encrypted = await encryptionService.encrypt(input, encryptionPassword);
            }

            socket?.emit('chat:message', {
                roomId,
                message: messageToSend,
                encrypted
            });

            setInput('');
        } catch (error) {
            console.error('Error sending message:', error);
        }
    };

    if (loading) {
        return <div className="chat-loading">Loading messages...</div>;
    }

    return (
        <div className="chat-panel">
            <div className="messages-list">
                {messages.length === 0 ? (
                    <div className="empty-chat">No messages yet. Start the conversation!</div>
                ) : (
                    messages.map((msg, idx) => (
                        <div
                            key={msg._id || idx}
                            className={`message ${msg.userId === user.id ? 'sent' : 'received'}`}
                        >
                            <div className="message-header">
                                <span className="message-user">{msg.username}</span>
                                <span className="message-time">
                                    {new Date(msg.timestamp).toLocaleTimeString()}
                                </span>
                            </div>
                            <div className="message-content">
                                {msg.type === 'file' ? (
                                    <a
                                        href={msg.fileData?.fileUrl}
                                        download={msg.fileData?.fileName}
                                        className="file-link"
                                    >
                                        📎 {msg.fileData?.fileName}
                                    </a>
                                ) : msg.type === 'whiteboard' ? (
                                    <em>🖼️ {msg.content || 'Whiteboard drawing'}</em>
                                ) : msg.encrypted ? (
                                    <EncryptedText
                                        encrypted={msg.encrypted}
                                        password={encryptionPassword}
                                    />
                                ) : (
                                    msg.content
                                )}
                            </div>
                        </div>
                    ))
                )}
                <div ref={messagesEndRef} />
            </div>

            <div className="message-input-section">
                {encryptionEnabled && (
                    <div className="encryption-badge">🔒 Encrypted</div>
                )}
                <form onSubmit={sendMessage} className="message-form">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Type a message..."
                        className="message-input"
                    />
                    <button type="submit" className="send-btn">
                        <FiSend />
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ChatPanel;
