
const { v4: uuidv4 } = require('uuid');
const { DrawingState } = require('./drawing-state.js');

// Predefined colors for users
const USER_COLORS = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', 
    '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2',
    '#F8B739', '#52BE80', '#EC7063', '#5DADE2'
];

class RoomManager {
    constructor() {
        this.activeRooms = new Map(); // roomId -> Room
        this.userData = new Map(); // socketId -> { userId, userName, color, roomId }
    }

    createUser(socketId) {
        const userId = uuidv4();
        // initially we are setting random color by using random function 
// // which will range from range 0 to 11 of colours array
        const userName = `User-${userId.substring(0, 6)}`;
        const color = USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)];
        
        this.userData.set(socketId, { userId, userName, color, roomId: null });
        return { userId, userName, color };
    }

    createRoom(socketId) {
        const roomId = uuidv4();
        const userInfo = this.userData.get(socketId);
        
        const room = {
            id: roomId,
            users: new Map(),
            drawingState: new DrawingState()
        };
        
        this.activeRooms.set(roomId, room);
        userInfo.roomId = roomId;
        room.users.set(socketId, {
            userId: userInfo.userId,
            userName: userInfo.userName,
            color: userInfo.color
        });
        
        return { roomId, room, userInfo };
    }

    joinRoom(socketId, roomId) {
        if (!this.activeRooms.has(roomId)) {
            return null;
        }
        
        const room = this.activeRooms.get(roomId);
        const userInfo = this.userData.get(socketId);
        
        userInfo.roomId = roomId;
        room.users.set(socketId, {
            userId: userInfo.userId,
            userName: userInfo.userName,
            color: userInfo.color
        });
        
        return { room, userInfo };
    }

    leaveRoom(socketId) {
        const userInfo = this.userData.get(socketId);
        if (!userInfo || !userInfo.roomId) {
            return null;
        }
        
        const room = this.activeRooms.get(userInfo.roomId);
        if (!room) {
            return null;
        }
        
        room.users.delete(socketId);
        
        // Don't delete room immediately - let server handle with delay
        // This allows time for page redirect/reconnection
        
        return { room, userInfo };
    }

    removeUser(socketId) {
        this.userData.delete(socketId);
    }

    getUserInfo(socketId) {
        return this.userData.get(socketId);
    }

    getRoom(roomId) {
        return this.activeRooms.get(roomId);
    }

    getRoomBySocket(socketId) {
        const userInfo = this.userData.get(socketId);
        if (!userInfo || !userInfo.roomId) {
            return null;
        }
        return this.activeRooms.get(userInfo.roomId);
    }
// this returns a list of all currently active room ids in the system
// //key represent room ids
    getActiveRoomIds() {
        return Array.from(this.activeRooms.keys());
    }
}

module.exports = { RoomManager };

