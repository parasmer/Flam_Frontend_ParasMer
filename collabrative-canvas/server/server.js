
const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const { RoomManager } = require('./rooms.js');

const app = express();
const port = process.env.PORT || 4000;
const server = http.createServer(app);
const io = new Server(server);
const roomManager = new RoomManager();

// Middleware setup
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '..', 'client')));

// Serve index.html for root and canvas routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

app.get('/canvas', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

// WebSocket connection handling
io.on('connection', (socket) => {
    const userInfo = roomManager.createUser(socket.id);
    console.log(`User connected: ${socket.id} (${userInfo.userName})`);

    socket.on('createRoom', () => {
        try {
            const userInfo = roomManager.getUserInfo(socket.id);
            if (!userInfo) {
                console.error(`User not found for socket ${socket.id}`);
                socket.emit('error', { message: 'User not found. Please refresh the page.' });
                return;
            }
            const { roomId, room, userInfo: roomUserInfo } = roomManager.createRoom(socket.id);
            socket.join(roomId);
            
            socket.emit('roomCreated', { roomId, userInfo: roomUserInfo });
            socket.emit('usersList', Array.from(room.users.values()));
            console.log(`Room created with ID: ${roomId} by user ${roomUserInfo.userName}`);
        } catch (error) {
            console.error('Error creating room:', error);
            socket.emit('error', { message: 'Failed to create room. Please try again.' });
        }
    });

    socket.on('joinRoom', ({ roomId }) => {
        if (!roomId) {
            socket.emit('roomNotFound', roomId || 'unknown');
            console.log(`Invalid room ID provided by ${socket.id}`);
            return;
        }
        
        const result = roomManager.joinRoom(socket.id, roomId);
        if (result) {
            const { room, userInfo: roomUserInfo } = result;
            socket.join(roomId);
            
            socket.emit('roomJoined', { roomId, userInfo: roomUserInfo });
            socket.emit('usersList', Array.from(room.users.values()));
            socket.emit('canvasHistory', room.drawingState.getHistory());
            
            // Notify other users
            socket.to(roomId).emit('userJoined', {
                userId: roomUserInfo.userId,
                userName: roomUserInfo.userName,
                color: roomUserInfo.color
            });
            io.to(roomId).emit('usersList', Array.from(room.users.values()));
            console.log(`User ${roomUserInfo.userName} joined room with ID: ${roomId}`);
        } else {
            socket.emit('roomNotFound', roomId);
            // This is expected behavior - rooms are stored in memory and lost on server restart
            // Only log if there are active rooms (to help debug), otherwise it's normal
            const activeRooms = roomManager.getActiveRoomIds();
            if (activeRooms.length > 0) {
                console.log(`[INFO] Room ${roomId.substring(0, 8)}... not found. Active rooms: ${activeRooms.length}`);
            }
            // Silently handle - client will redirect user to create new room
        }
    });

    socket.on('disconnect', () => {
        const result = roomManager.leaveRoom(socket.id);
        if (result) {
            const { room, userInfo } = result;
            socket.to(userInfo.roomId).emit('userLeft', userInfo.userId);
            io.to(userInfo.roomId).emit('usersList', Array.from(room.users.values()));
            
            // Small delay before deleting room to allow for page redirect/reconnection
            if (room.users.size === 0) {
                setTimeout(() => {
                    // Check again if room is still empty (user might have rejoined)
                    const currentRoom = roomManager.getRoom(userInfo.roomId);
                    if (currentRoom && currentRoom.users.size === 0) {
                        roomManager.activeRooms.delete(userInfo.roomId);
                        console.log(`Room ${userInfo.roomId} deleted (no users)`);
                    }
                }, 2000); // 2 second grace period
            }
        }
        roomManager.removeUser(socket.id);
        console.log(`User disconnected: ${socket.id}`);
    });

    // Handle real-time drawing event (single point)
    socket.on('drawingPoint', (data) => {
        const userInfo = roomManager.getUserInfo(socket.id);
        if (!userInfo || !userInfo.roomId) return;
        
        const room = roomManager.getRoom(userInfo.roomId);
        if (!room) return;
        
        const drawingData = {
            ...data,
            userId: userInfo.userId,
            userName: userInfo.userName,
            userColor: userInfo.color,
            timestamp: Date.now(),
            operationId: uuidv4()
        };
        
        // Add to history
        room.drawingState.addDrawingPoint(drawingData, data.isStart);
        
        // Broadcast to all clients in the room (excluding sender for real-time sync)
        socket.to(userInfo.roomId).emit('drawingPoint', drawingData);
    });

    // Handle cursor position
    socket.on('cursorMove', (data) => {
        const userInfo = roomManager.getUserInfo(socket.id);
        if (!userInfo || !userInfo.roomId) return;
        
        socket.to(userInfo.roomId).emit('cursorMove', {
            userId: userInfo.userId,
            userName: userInfo.userName,
            color: userInfo.color,
            x: data.x,
            y: data.y
        });
    });

    // Handle undo
    socket.on('undo', () => {
        const userInfo = roomManager.getUserInfo(socket.id);
        if (!userInfo || !userInfo.roomId) return;
        
        const room = roomManager.getRoom(userInfo.roomId);
        if (!room) return;
        
        if (room.drawingState.undo()) {
            io.to(userInfo.roomId).emit('undo', { 
                historyIndex: room.drawingState.getHistoryIndex() 
            });
        }
    });

    // Handle redo
    socket.on('redo', () => {
        const userInfo = roomManager.getUserInfo(socket.id);
        if (!userInfo || !userInfo.roomId) return;
        
        const room = roomManager.getRoom(userInfo.roomId);
        if (!room) return;
        
        const stroke = room.drawingState.redo();
        if (stroke) {
            io.to(userInfo.roomId).emit('redo', { 
                historyIndex: room.drawingState.getHistoryIndex(),
                stroke: stroke
            });
        }
    });

    // Handle clear canvas event
    socket.on('clearCanvas', (roomId) => {
        const userInfo = roomManager.getUserInfo(socket.id);
        if (!userInfo || userInfo.roomId !== roomId) return;
        
        const room = roomManager.getRoom(roomId);
        if (!room) return;
        
        room.drawingState.clear();
        io.to(roomId).emit('clearCanvas');
    });

    // Handle toggle eraser event
    socket.on('toggleEraser', ({ roomId, erasing }) => {
        socket.to(roomId).emit('toggleEraser', erasing);
    });

    // Handle update brush settings event
    socket.on('updateBrushSettings', ({ roomId, settings }) => {
        socket.to(roomId).emit('updateBrushSettings', settings);
    });
});

// Start server
server.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});


