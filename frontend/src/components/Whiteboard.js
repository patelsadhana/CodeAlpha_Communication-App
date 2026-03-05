import { useEffect, useRef, useState } from 'react';
import { FiDownload, FiTrash2 } from 'react-icons/fi';
import '../styles/Whiteboard.css';

const Whiteboard = ({ roomId, socket }) => {
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [color, setColor] = useState('#000000');
    const [size, setSize] = useState(3);
    const [ctx, setCtx] = useState(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas) {
            const context = canvas.getContext('2d');
            context.lineCap = 'round';
            context.lineJoin = 'round';
            setCtx(context);

            // Set canvas size
            canvas.width = canvas.offsetWidth;
            canvas.height = canvas.offsetHeight;
        }

        if (socket) {
            socket.on('whiteboard:draw', handleRemoteDraw);
            socket.on('whiteboard:clear', handleClear);

            return () => {
                socket.off('whiteboard:draw');
                socket.off('whiteboard:clear');
            };
        }
    }, [socket]);

    const handleRemoteDraw = (data) => {
        if (ctx) {
            ctx.strokeStyle = data.color;
            ctx.lineWidth = data.size;

            if (data.point.type === 'start') {
                ctx.beginPath();
                ctx.moveTo(data.point.x, data.point.y);
            } else if (data.point.type === 'draw') {
                ctx.lineTo(data.point.x, data.point.y);
                ctx.stroke();
            } else if (data.point.type === 'end') {
                ctx.closePath();
            }
        }
    };

    const handleClear = () => {
        if (ctx && canvasRef.current) {
            ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
    };

    const startDrawing = (e) => {
        const rect = canvasRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        ctx.strokeStyle = color;
        ctx.lineWidth = size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        setIsDrawing(true);

        socket?.emit('whiteboard:draw', {
            roomId,
            point: { x, y, type: 'start' },
            color,
            size
        });
    };

    const draw = (e) => {
        if (!isDrawing) return;

        const rect = canvasRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        ctx.lineTo(x, y);
        ctx.stroke();

        socket?.emit('whiteboard:draw', {
            roomId,
            point: { x, y, type: 'draw' },
            color,
            size
        });
    };

    const stopDrawing = () => {
        if (isDrawing) {
            ctx.closePath();
            setIsDrawing(false);

            socket?.emit('whiteboard:draw', {
                roomId,
                point: { type: 'end' },
                color,
                size
            });
        }
    };

    const clearCanvas = () => {
        if (canvasRef.current && ctx) {
            ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
            socket?.emit('whiteboard:clear', { roomId });
        }
    };

    const saveWhiteboard = () => {
        const canvas = canvasRef.current;
        const image = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = image;
        link.download = `whiteboard-${Date.now()}.png`;
        link.click();

        socket?.emit('whiteboard:save', {
            roomId,
            imageData: image,
            title: 'Whiteboard drawing'
        });
    };

    return (
        <div className="whiteboard-container">
            <div className="whiteboard-toolbar">
                <div className="toolbar-section">
                    <label>
                        Color:
                        <input
                            type="color"
                            value={color}
                            onChange={(e) => setColor(e.target.value)}
                        />
                    </label>

                    <label>
                        Size:
                        <input
                            type="range"
                            min="1"
                            max="20"
                            value={size}
                            onChange={(e) => setSize(parseInt(e.target.value))}
                        />
                        <span>{size}px</span>
                    </label>
                </div>

                <div className="toolbar-section">
                    <button className="btn-icon" onClick={saveWhiteboard} title="Save">
                        <FiDownload /> Save
                    </button>
                    <button className="btn-icon" onClick={clearCanvas} title="Clear">
                        <FiTrash2 /> Clear
                    </button>
                </div>
            </div>

            <canvas
                ref={canvasRef}
                className="whiteboard-canvas"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
            />
        </div>
    );
};

export default Whiteboard;
