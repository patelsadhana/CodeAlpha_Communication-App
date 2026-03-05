import { useContext, useRef, useState } from 'react';
import { FiUploadCloud, FiX } from 'react-icons/fi';
import { AuthContext } from '../context/AuthContext';
import '../styles/FileSharing.css';

const FileSharing = ({ roomId, socket, onClose }) => {
    const { user } = useContext(AuthContext);
    const [dragActive, setDragActive] = useState(false);
    const [uploading, setUploading] = useState(false);
    const inputRef = useRef(null);

    const handleFile = async (file) => {
        if (!file) return;

        setUploading(true);

        try {
            const reader = new FileReader();

            reader.onload = async (e) => {
                const fileData = e.target.result;
                const checksum = await calculateChecksum(fileData);

                socket?.emit('file:upload', {
                    roomId,
                    fileName: file.name,
                    fileSize: file.size,
                    fileType: file.type,
                    fileData,
                    checksum
                });
            };

            reader.readAsArrayBuffer(file);
        } catch (error) {
            console.error('File upload error:', error);
        } finally {
            setUploading(false);
        }
    };

    const calculateChecksum = async (data) => {
        const buffer = new Uint8Array(data);
        const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    };

    const handleDrag = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);

        const files = e.dataTransfer.files;
        if (files && files[0]) {
            handleFile(files[0]);
        }
    };

    const handleChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            handleFile(e.target.files[0]);
        }
    };

    return (
        <div className="file-sharing-panel">
            <div className="file-header">
                <h3>File Sharing</h3>
                <button className="close-btn" onClick={onClose}>
                    <FiX />
                </button>
            </div>

            <div
                className={`drop-zone ${dragActive ? 'active' : ''}`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
            >
                <FiUploadCloud className="upload-icon" />
                <p>Drop files here or click to upload</p>
                <span className="file-info">Max 100MB</span>
            </div>

            <input
                ref={inputRef}
                type="file"
                onChange={handleChange}
                style={{ display: 'none' }}
            />

            {uploading && (
                <div className="uploading">
                    <div className="spinner"></div>
                    <p>Uploading...</p>
                </div>
            )}
        </div>
    );
};

export default FileSharing;
