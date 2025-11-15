// App initialization and coordination

window.onload = function() {
    // Get DOM elements
    const canvas = document.getElementById('canvas');
    const cursorCanvas = document.getElementById('cursorCanvas');
    const colorInput = document.getElementById('color');
    const opacityInput = document.getElementById('opacity');
    const thicknessInput = document.getElementById('thickness');
    const penStyleSelect = document.getElementById('penStyle');
    const brushStyleSelect = document.getElementById('brushStyle');
    const clearButton = document.getElementById('clearButton');
    const eraserButton = document.getElementById('eraserButton');
    const undoButton = document.getElementById('undoButton');
    const redoButton = document.getElementById('redoButton');
    const usersListDiv = document.getElementById('usersList');

    // Get room ID from URL
    const urlParams = new URLSearchParams(window.location.search);
    const roomId = urlParams.get('roomId');

    // Only initialize canvas if we have a valid roomId and canvas elements exist
    // If roomId is invalid, websocket manager will handle redirect
    if (!roomId) {
        // No roomId - should be on landing page, don't initialize canvas
        return;
    }

    // Check if canvas elements exist (they won't if we're on landing page)
    if (!canvas || !cursorCanvas) {
        return;
    }

    // Initialize managers
    const canvasManager = new CanvasManager(canvas, cursorCanvas);
    const wsManager = new WebSocketManager(roomId);

    // Drawing state
    let painting = false;
    let erasing = false;
    let lastPos = null;
    let lastDrawTime = 0;
    let cursorThrottle = 0;
    const DRAW_THROTTLE = 16; // ~60fps

    // Setup WebSocket callbacks
    wsManager.onRoomJoined = (data) => {
        // Room joined successfully
    };

    wsManager.onRoomCreated = (data) => {
        // Room created successfully
    };

    wsManager.onUsersListUpdate = (users) => {
        updateUsersList(users, wsManager.getUserInfo());
    };

    wsManager.onUserLeft = (userId) => {
        canvasManager.drawCursors(wsManager.getOtherCursors(), wsManager.getOnlineUsers());
    };

    wsManager.onDrawingPoint = (data) => {
        canvasManager.drawRemotePoint(data);
    };

    wsManager.onCanvasHistory = (history) => {
        canvasManager.setHistory(history, history.length - 1);
    };

    wsManager.onUndo = (data) => {
        canvasManager.updateHistoryIndex(data.historyIndex);
    };

    wsManager.onRedo = (data) => {
        canvasManager.updateHistoryIndex(data.historyIndex);
        if (data.stroke) {
            canvasManager.addStrokeToHistory(data.stroke);
        }
    };

    wsManager.onClearCanvas = () => {
        canvasManager.clearCanvas();
    };

    wsManager.onCursorMove = (cursors) => {
        canvasManager.drawCursors(cursors, wsManager.getOnlineUsers());
    };

    // Update users list UI
    function updateUsersList(users, userInfo) {
        usersListDiv.innerHTML = '';
        users.forEach((user, userId) => {
            const userDiv = document.createElement('div');
            userDiv.className = 'user-item';
            userDiv.style.cssText = `
                padding: 5px;
                margin: 5px 0;
                background: rgba(255,255,255,0.1);
                border-radius: 5px;
                color: white;
                display: flex;
                align-items: center;
            `;
            const colorBox = document.createElement('div');
            colorBox.style.cssText = `
                width: 15px;
                height: 15px;
                background: ${user.color};
                border-radius: 50%;
                margin-right: 8px;
                border: 2px solid white;
            `;
            const nameSpan = document.createElement('span');
            nameSpan.textContent = user.userName;
            if (userInfo && userId === userInfo.userId) {
                nameSpan.textContent += ' (You)';
                nameSpan.style.fontWeight = 'bold';
            }
            userDiv.appendChild(colorBox);
            userDiv.appendChild(nameSpan);
            usersListDiv.appendChild(userDiv);
        });
    }

    // Drawing functions
    function startPosition(e) {
        painting = true;
        lastPos = null;
        const pos = canvasManager.getMousePos(e);
        drawPoint(pos, true);
        lastPos = { x: pos.x, y: pos.y };
    }

    function endPosition() {
        if (painting) {
            painting = false;
        }
    }

    function drawPoint(pos, isStart = false) {
        if (!painting || !wsManager.getUserInfo() || !roomId) return;

        const now = Date.now();
        if (!isStart && now - lastDrawTime < DRAW_THROTTLE) {
            return; // Throttle drawing events
        }
        lastDrawTime = now;

        const settings = {
            lineWidth: thicknessInput.value,
            strokeStyle: colorInput.value,
            globalAlpha: opacityInput.value,
            globalCompositeOperation: erasing ? 'destination-out' : 'source-over',
            brushStyle: brushStyleSelect.value,
            penStyle: penStyleSelect.value
        };

        if (erasing) {
            settings.lineWidth = thicknessInput.value * 2;
        }

        pos.prevPos = lastPos;
        canvasManager.drawPoint(pos, settings, isStart);

        // Send to server
        wsManager.emitDrawingPoint({
            x: pos.x,
            y: pos.y,
            lineWidth: settings.lineWidth,
            strokeStyle: settings.strokeStyle,
            globalAlpha: settings.globalAlpha,
            globalCompositeOperation: settings.globalCompositeOperation,
            brushStyle: settings.brushStyle,
            isStart: isStart
        });
    }

    function draw(e) {
        const pos = canvasManager.getMousePos(e);
        
        if (!painting) {
            // Track cursor position even when not drawing (throttled)
            const now = Date.now();
            if (now - cursorThrottle > 100) { // Update cursor every 100ms
                cursorThrottle = now;
                wsManager.emitCursorMove(pos.x, pos.y);
            }
            return;
        }

        drawPoint(pos, false);
        lastPos = { x: pos.x, y: pos.y };
    }

    // Tool functions
    function toggleEraser() {
        erasing = !erasing;
        eraserButton.textContent = erasing ? 'Drawing' : 'Eraser';
        wsManager.emitToggleEraser(erasing);
    }

    function clearCanvas() {
        canvasManager.clearCanvas();
        wsManager.emitClearCanvas();
    }

    function undo() {
        wsManager.emitUndo();
    }

    function redo() {
        wsManager.emitRedo();
    }

    function updateBrushSettings() {
        // Don't broadcast settings changes to others
    }

    // Event listeners
    canvas.addEventListener('mousedown', startPosition);
    canvas.addEventListener('mouseup', endPosition);
    canvas.addEventListener('mouseleave', endPosition);
    canvas.addEventListener('mousemove', draw);
    eraserButton.addEventListener('click', toggleEraser);
    clearButton.addEventListener('click', clearCanvas);
    undoButton.addEventListener('click', undo);
    redoButton.addEventListener('click', redo);

    colorInput.addEventListener('change', updateBrushSettings);
    opacityInput.addEventListener('change', updateBrushSettings);
    thicknessInput.addEventListener('change', updateBrushSettings);
    penStyleSelect.addEventListener('change', updateBrushSettings);
    brushStyleSelect.addEventListener('change', updateBrushSettings);

    // Touch support for mobile
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const touch = e.touches[0];
        const mouseEvent = new MouseEvent('mousedown', {
            clientX: touch.clientX,
            clientY: touch.clientY
        });
        canvas.dispatchEvent(mouseEvent);
    });

    canvas.addEventListener('touchend', (e) => {
        e.preventDefault();
        const mouseEvent = new MouseEvent('mouseup', {});
        canvas.dispatchEvent(mouseEvent);
    });

    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const touch = e.touches[0];
        const mouseEvent = new MouseEvent('mousemove', {
            clientX: touch.clientX,
            clientY: touch.clientY
        });
        canvas.dispatchEvent(mouseEvent);
    });
};

