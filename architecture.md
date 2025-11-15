# Architecture Documentation

## Overview

This is a real-time collaborative drawing platform built with Node.js, Express, Socket.io, and vanilla JavaScript. Multiple users can draw on a shared canvas simultaneously with real-time synchronization.

## Project Structure

```
collaborative-canvas/
├── client/                    # Frontend application
│   ├── index.html            # Main HTML file
│   ├── style.css             # Stylesheet
│   ├── canvas.js             # Canvas drawing logic and brush implementations
│   ├── websocket.js          # WebSocket client communication
│   └── main.js               # App initialization and coordination
├── server/                    # Backend application
│   ├── server.js             # Express + WebSocket server
│   ├── rooms.js              # Room management logic
│   └── drawing-state.js      # Canvas state management
├── package.json              # Project dependencies
├── README.md                 # Project documentation
└── ARCHITECTURE.md           # This file
```

## Architecture Components

### Client-Side Architecture

#### `index.html`
- Main HTML structure
- Contains canvas elements, tool controls, and user list
- Loads all JavaScript modules

#### `canvas.js` - CanvasManager Class
**Responsibilities:**
- Canvas initialization and resizing
- Drawing operations (pen, highlighter, spray, shiny brushes)
- Rendering strokes from history
- Drawing remote user cursors
- Managing canvas history state

**Key Methods:**
- `drawPoint()` - Draws a point with current brush settings
- `drawRemotePoint()` - Draws points from other users
- `drawStroke()` - Renders a complete stroke from history
- `redrawCanvas()` - Redraws entire canvas from history
- `drawCursors()` - Renders other users' cursor positions

#### `websocket.js` - WebSocketManager Class
**Responsibilities:**
- WebSocket connection management
- Event handling for all socket events
- User and room state management
- Communication with server

**Key Methods:**
- `emitDrawingPoint()` - Sends drawing data to server
- `emitCursorMove()` - Sends cursor position updates
- `emitUndo()` / `emitRedo()` - Sends undo/redo commands
- Event callbacks for server responses

#### `main.js`
**Responsibilities:**
- Application initialization
- DOM event listeners
- Coordination between CanvasManager and WebSocketManager
- Drawing state management (painting, erasing, etc.)
- Touch event handling for mobile devices

### Server-Side Architecture

#### `server.js`
**Responsibilities:**
- Express server setup
- Static file serving
- Socket.io server initialization
- WebSocket event routing
- HTTP route handling

**Key Features:**
- Serves client files from `/client` directory
- Handles all socket events and routes them appropriately
- Manages socket connections and disconnections

#### `rooms.js` - RoomManager Class
**Responsibilities:**
- Room creation and management
- User assignment to rooms
- User data management (IDs, names, colors)
- Room lifecycle (create, join, leave, delete)

**Key Methods:**
- `createUser()` - Creates a new user with unique ID and color
- `createRoom()` - Creates a new drawing room
- `joinRoom()` - Adds user to existing room
- `leaveRoom()` - Removes user from room
- `getRoom()` - Retrieves room by ID

#### `drawing-state.js` - DrawingState Class
**Responsibilities:**
- Canvas history management
- Undo/redo state tracking
- Stroke storage and retrieval
- History index management

**Key Methods:**
- `addDrawingPoint()` - Adds point to current stroke or creates new stroke
- `undo()` - Moves history index back
- `redo()` - Moves history index forward
- `clear()` - Clears all history
- `getHistory()` - Returns current history state

## Data Flow

### Drawing Flow
1. User draws on canvas → `main.js` captures mouse/touch events
2. `main.js` calls `canvasManager.drawPoint()` → draws locally
3. `main.js` calls `wsManager.emitDrawingPoint()` → sends to server
4. Server receives → `server.js` routes to room
5. Server updates → `room.drawingState.addDrawingPoint()`
6. Server broadcasts → sends to all other clients in room
7. Other clients receive → `websocket.js` triggers callback
8. Other clients draw → `canvasManager.drawRemotePoint()`

### Undo/Redo Flow
1. User clicks undo/redo → `main.js` handles click
2. `main.js` calls `wsManager.emitUndo()` / `emitRedo()`
3. Server receives → updates `drawingState` history index
4. Server broadcasts → sends new history index to all clients
5. All clients receive → `canvasManager.updateHistoryIndex()`
6. All clients redraw → `canvasManager.redrawCanvas()`

### Room Management Flow
1. User creates/joins room → `websocket.js` emits event
2. Server receives → `roomManager.createRoom()` / `joinRoom()`
3. Server creates/updates room → assigns user to room
4. Server sends history → new users receive `canvasHistory`
5. Server notifies others → broadcasts `userJoined` event
6. All clients update → user list updates in UI

## Real-Time Synchronization

### Conflict Resolution
- **Strategy**: Last-write-wins with timestamps
- Each drawing point includes a timestamp
- Server maintains authoritative history
- Clients draw points as received (no local conflict resolution needed)

### Performance Optimizations
- **Throttling**: Drawing events throttled to ~60fps (16ms intervals)
- **Cursor Updates**: Cursor positions updated every 100ms
- **Selective Broadcasting**: Drawing points only sent to other users (not sender)
- **History Management**: Only current history state sent to new users

## State Management

### Client State
- `painting` - Whether user is currently drawing
- `erasing` - Whether eraser mode is active
- `lastPos` - Last mouse position for smooth line drawing
- `canvasHistory` - Local copy of canvas history
- `historyIndex` - Current position in history
- `onlineUsers` - Map of online users
- `otherCursors` - Map of other users' cursor positions

### Server State
- `activeRooms` - Map of all active rooms
- `userData` - Map of all connected users
- Each room contains:
  - `users` - Map of users in room
  - `drawingState` - DrawingState instance with history

## WebSocket Events

### Client → Server
- `createRoom` - Create a new room
- `joinRoom` - Join an existing room
- `drawingPoint` - Send a drawing point
- `cursorMove` - Send cursor position
- `undo` - Request undo
- `redo` - Request redo
- `clearCanvas` - Clear the canvas
- `toggleEraser` - Toggle eraser mode

### Server → Client
- `roomCreated` - Room created successfully
- `roomJoined` - Room joined successfully
- `roomNotFound` - Room doesn't exist
- `usersList` - List of users in room
- `userJoined` - New user joined room
- `userLeft` - User left room
- `drawingPoint` - Drawing point from another user
- `canvasHistory` - Full canvas history (on join)
- `undo` - Undo operation completed
- `redo` - Redo operation completed
- `clearCanvas` - Canvas cleared
- `cursorMove` - Cursor position from another user

## Technologies Used

- **Frontend**: Vanilla JavaScript, HTML5 Canvas, CSS3
- **Backend**: Node.js, Express.js
- **Real-time**: Socket.io
- **Utilities**: UUID for unique IDs

## Design Patterns

- **Module Pattern**: Each file is a self-contained module
- **Class-based Architecture**: CanvasManager, WebSocketManager, RoomManager, DrawingState
- **Event-driven**: Communication via WebSocket events
- **Separation of Concerns**: Clear separation between drawing, networking, and state management

## Future Enhancements

- Persistent storage (save/load drawings)
- User authentication
- Drawing layers
- More brush types
- Image import/export
- Text tool
- Shape tools (rectangle, circle, etc.)

