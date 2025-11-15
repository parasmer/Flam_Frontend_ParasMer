// WebSocket client communication

class WebSocketManager {
    constructor(roomId) {
        this.roomId = roomId;
        this.socket = io();
        this.userInfo = null;
        this.onlineUsers = new Map();
        this.otherCursors = new Map();
        this.redirecting = false; // Prevent multiple redirects
        
        this.setupEventHandlers();
    }

    setupEventHandlers() {
        this.socket.on('connect', () => {
            console.log('Connected to server socket');
            if (this.roomId) {
                // Wait a bit to ensure socket is fully connected
                setTimeout(() => {
                    this.socket.emit('joinRoom', { roomId: this.roomId });
                    console.log(`Attempting to join room: ${this.roomId}`);
                }, 100);
            }
        });

        this.socket.on('roomNotFound', (roomId) => {
            // Room doesn't exist (likely server was restarted or room expired)
            // Prevent multiple redirect attempts
            if (this.redirecting) return;
            this.redirecting = true;
            
            console.log(`Room not found, redirecting to landing page...`);
            // Redirect to landing page (don't reload - that keeps the roomId in URL)
            window.location.href = '/';
        });

        this.socket.on('roomJoined', (data) => {
            this.userInfo = data.userInfo;
            console.log('Room joined, user info:', this.userInfo);
            if (this.onRoomJoined) this.onRoomJoined(data);
        });

        this.socket.on('roomCreated', (data) => {
            this.userInfo = data.userInfo;
            console.log('Room created, user info:', this.userInfo);
            if (this.onRoomCreated) this.onRoomCreated(data);
        });

        this.socket.on('usersList', (users) => {
            this.onlineUsers.clear();
            users.forEach(user => {
                this.onlineUsers.set(user.userId, user);
            });
            if (this.onUsersListUpdate) this.onUsersListUpdate(this.onlineUsers);
        });

        this.socket.on('userJoined', (user) => {
            this.onlineUsers.set(user.userId, user);
            if (this.onUsersListUpdate) this.onUsersListUpdate(this.onlineUsers);
        });

        this.socket.on('userLeft', (userId) => {
            this.onlineUsers.delete(userId);
            this.otherCursors.delete(userId);
            if (this.onUsersListUpdate) this.onUsersListUpdate(this.onlineUsers);
            if (this.onUserLeft) this.onUserLeft(userId);
        });

        this.socket.on('drawingPoint', (data) => {
            if (this.onDrawingPoint) this.onDrawingPoint(data);
        });

        this.socket.on('canvasHistory', (history) => {
            if (this.onCanvasHistory) this.onCanvasHistory(history);
        });

        this.socket.on('undo', (data) => {
            if (this.onUndo) this.onUndo(data);
        });

        this.socket.on('redo', (data) => {
            if (this.onRedo) this.onRedo(data);
        });

        this.socket.on('clearCanvas', () => {
            if (this.onClearCanvas) this.onClearCanvas();
        });

        this.socket.on('cursorMove', (data) => {
            this.otherCursors.set(data.userId, {
                x: data.x,
                y: data.y,
                userName: data.userName,
                color: data.color
            });
            if (this.onCursorMove) this.onCursorMove(this.otherCursors);
        });

        this.socket.on('toggleEraser', (erasingState) => {
            // Handle if needed
        });

        this.socket.on('updateBrushSettings', (settings) => {
            // Handle if needed
        });

        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
        });

        this.socket.on('connect_error', (error) => {
            console.error('Connection error:', error);
        });
    }

    emitDrawingPoint(data) {
        if (this.roomId) {
            this.socket.emit('drawingPoint', {
                ...data,
                roomId: this.roomId
            });
        }
    }

    emitCursorMove(x, y) {
        if (this.userInfo && this.roomId) {
            this.socket.emit('cursorMove', { x, y, roomId: this.roomId });
        }
    }

    emitUndo() {
        if (this.roomId) {
            this.socket.emit('undo');
        }
    }

    emitRedo() {
        if (this.roomId) {
            this.socket.emit('redo');
        }
    }

    emitClearCanvas() {
        if (this.roomId) {
            this.socket.emit('clearCanvas', this.roomId);
        }
    }

    emitToggleEraser(erasing) {
        if (this.roomId) {
            this.socket.emit('toggleEraser', { roomId: this.roomId, erasing });
        }
    }

    getUserInfo() {
        return this.userInfo;
    }

    getOnlineUsers() {
        return this.onlineUsers;
    }

    getOtherCursors() {
        return this.otherCursors;
    }
}

