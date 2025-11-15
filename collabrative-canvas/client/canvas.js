// Canvas drawing logic and brush implementations

class CanvasManager {
    constructor(canvas, cursorCanvas) {
        this.canvas = canvas;
        this.cursorCanvas = cursorCanvas;
        this.ctx = canvas.getContext('2d');
        this.cursorCtx = cursorCanvas.getContext('2d');
        
        this.canvasHistory = [];
        this.historyIndex = -1;
        this.userLastPositions = new Map();
        
        this.resizeCanvases();
        window.addEventListener('resize', () => this.resizeCanvases());
    }

    resizeCanvases() {
        const container = this.canvas.parentElement;
        const rect = container.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        
        // Set display size (CSS)
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';
        this.cursorCanvas.style.width = rect.width + 'px';
        this.cursorCanvas.style.height = rect.height + 'px';
        
        // Set actual size in memory (scaled for device pixel ratio)
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.cursorCanvas.width = rect.width * dpr;
        this.cursorCanvas.height = rect.height * dpr;
        
        // Reset transform and scale the context to account for device pixel ratio
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.cursorCtx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.scale(dpr, dpr);
        this.cursorCtx.scale(dpr, dpr);
        
        // Redraw canvas after resize
        this.redrawCanvas();
    }

    getMousePos(evt) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: evt.clientX - rect.left,
            y: evt.clientY - rect.top
        };
    }

    // Brush implementations
    penBrush(ctx, pos, lineWidth) {
        if (pos.prevPos) {
            ctx.beginPath();
            ctx.moveTo(pos.prevPos.x, pos.prevPos.y);
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, lineWidth / 2, 0, Math.PI * 2);
            ctx.fill();
        }
        if (!pos.prevPos) {
            pos.prevPos = { x: pos.x, y: pos.y };
        }
    }

    highlighterBrush(ctx, pos, lineWidth) {
        ctx.lineWidth = lineWidth * 5;
        ctx.globalAlpha = 0.2;
        if (pos.prevPos) {
            ctx.beginPath();
            ctx.moveTo(pos.prevPos.x, pos.prevPos.y);
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, ctx.lineWidth / 2, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    sprayPaint(ctx, pos, lineWidth, color) {
        const density = 50;
        ctx.fillStyle = color;
        for (let i = 0; i < density; i++) {
            const offsetX = (Math.random() - 0.5) * lineWidth * 2;
            const offsetY = (Math.random() - 0.5) * lineWidth * 2;
            ctx.fillRect(pos.x + offsetX, pos.y + offsetY, 1, 1);
        }
    }

    shinyBrush(ctx, pos, lineWidth, color) {
        const gradient = ctx.createRadialGradient(
            pos.x, pos.y, 0,
            pos.x, pos.y, lineWidth
        );
        gradient.addColorStop(0, 'white');
        gradient.addColorStop(0.5, color);
        gradient.addColorStop(1, 'black');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
    }

    drawPoint(pos, settings, isStart = false) {
        this.ctx.save();
        this.ctx.lineWidth = settings.lineWidth;
        this.ctx.lineCap = 'round';
        this.ctx.strokeStyle = settings.strokeStyle;
        this.ctx.globalAlpha = settings.globalAlpha;
        this.ctx.globalCompositeOperation = settings.globalCompositeOperation;

        // Apply pen style
        switch (settings.penStyle) {
            case 'dashed':
                this.ctx.setLineDash([10, 10]);
                break;
            case 'dotted':
                this.ctx.setLineDash([2, 10]);
                break;
            case 'solid':
            default:
                this.ctx.setLineDash([]);
                break;
        }

        // Draw based on brush style
        switch (settings.brushStyle) {
            case 'highlighter':
                this.highlighterBrush(this.ctx, pos, settings.lineWidth);
                break;
            case 'spray':
                this.sprayPaint(this.ctx, pos, settings.lineWidth, settings.strokeStyle);
                break;
            case 'shiny':
                this.shinyBrush(this.ctx, pos, settings.lineWidth, settings.strokeStyle);
                break;
            case 'pen':
            default:
                this.penBrush(this.ctx, pos, settings.lineWidth);
                break;
        }
        this.ctx.restore();
    }

    drawRemotePoint(data) {
        const pos = { x: data.x, y: data.y };
        const lastUserPos = this.userLastPositions.get(data.userId);
        pos.prevPos = lastUserPos || null;
        
        this.ctx.save();
        this.ctx.lineWidth = data.lineWidth;
        this.ctx.strokeStyle = data.strokeStyle;
        this.ctx.globalAlpha = data.globalAlpha;
        this.ctx.globalCompositeOperation = data.globalCompositeOperation;
        this.ctx.lineCap = 'round';
        this.ctx.setLineDash([]);

        switch (data.brushStyle) {
            case 'pen':
                this.penBrush(this.ctx, pos, data.lineWidth);
                break;
            case 'highlighter':
                this.ctx.lineWidth = data.lineWidth * 5;
                this.ctx.globalAlpha = 0.2;
                this.highlighterBrush(this.ctx, pos, data.lineWidth);
                break;
            case 'spray':
                this.sprayPaint(this.ctx, pos, data.lineWidth, data.strokeStyle);
                break;
            case 'shiny':
                this.shinyBrush(this.ctx, pos, data.lineWidth, data.strokeStyle);
                break;
        }
        this.ctx.restore();
        
        // Store position for next point
        this.userLastPositions.set(data.userId, { x: pos.x, y: pos.y });
        
        // Clear last position on stroke start
        if (data.isStart) {
            this.userLastPositions.delete(data.userId);
        }
    }

    drawStroke(stroke) {
        if (!stroke || !stroke.points || stroke.points.length === 0) return;

        this.ctx.save();
        const settings = stroke.settings;
        this.ctx.lineWidth = settings.lineWidth;
        this.ctx.strokeStyle = settings.strokeStyle;
        this.ctx.globalAlpha = settings.globalAlpha;
        this.ctx.globalCompositeOperation = settings.globalCompositeOperation;
        this.ctx.lineCap = 'round';

        const points = stroke.points;
        for (let i = 0; i < points.length; i++) {
            const point = points[i];
            const pos = { x: point.x, y: point.y };
            
            switch (settings.brushStyle) {
                case 'pen':
                    if (i === 0) {
                        this.ctx.beginPath();
                        this.ctx.arc(pos.x, pos.y, this.ctx.lineWidth / 2, 0, Math.PI * 2);
                        this.ctx.fill();
                    } else {
                        this.ctx.beginPath();
                        this.ctx.moveTo(points[i-1].x, points[i-1].y);
                        this.ctx.lineTo(pos.x, pos.y);
                        this.ctx.stroke();
                    }
                    break;
                case 'highlighter':
                    this.ctx.lineWidth = settings.lineWidth * 5;
                    this.ctx.globalAlpha = 0.2;
                    if (i === 0) {
                        this.ctx.beginPath();
                        this.ctx.arc(pos.x, pos.y, this.ctx.lineWidth / 2, 0, Math.PI * 2);
                        this.ctx.fill();
                    } else {
                        this.ctx.beginPath();
                        this.ctx.moveTo(points[i-1].x, points[i-1].y);
                        this.ctx.lineTo(pos.x, pos.y);
                        this.ctx.stroke();
                    }
                    break;
                case 'spray':
                    const density = 50;
                    this.ctx.fillStyle = settings.strokeStyle;
                    for (let j = 0; j < density; j++) {
                        const offsetX = (Math.random() - 0.5) * settings.lineWidth * 2;
                        const offsetY = (Math.random() - 0.5) * settings.lineWidth * 2;
                        this.ctx.fillRect(pos.x + offsetX, pos.y + offsetY, 1, 1);
                    }
                    break;
                case 'shiny':
                    const gradient = this.ctx.createRadialGradient(
                        pos.x, pos.y, 0,
                        pos.x, pos.y, settings.lineWidth
                    );
                    gradient.addColorStop(0, 'white');
                    gradient.addColorStop(0.5, settings.strokeStyle);
                    gradient.addColorStop(1, 'black');
                    this.ctx.fillStyle = gradient;
                    this.ctx.beginPath();
                    this.ctx.arc(pos.x, pos.y, settings.lineWidth / 2, 0, Math.PI * 2);
                    this.ctx.fill();
                    break;
            }
        }
        this.ctx.restore();
    }

    redrawCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        for (let i = 0; i <= this.historyIndex && i < this.canvasHistory.length; i++) {
            const stroke = this.canvasHistory[i];
            if (stroke && stroke.type === 'stroke') {
                this.drawStroke(stroke);
            }
        }
    }

    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.canvasHistory = [];
        this.historyIndex = -1;
        this.userLastPositions.clear();
    }

    setHistory(history, index) {
        this.canvasHistory = history;
        this.historyIndex = index;
        this.redrawCanvas();
        this.userLastPositions.clear();
    }

    updateHistoryIndex(index) {
        this.historyIndex = index;
        this.canvasHistory = this.canvasHistory.slice(0, index + 1);
        this.redrawCanvas();
    }

    addStrokeToHistory(stroke) {
        if (this.canvasHistory.length <= this.historyIndex) {
            this.canvasHistory.push(stroke);
        }
        this.drawStroke(stroke);
    }

    drawCursors(cursors, users) {
        this.cursorCtx.clearRect(0, 0, this.cursorCanvas.width, this.cursorCanvas.height);
        cursors.forEach((cursor, userId) => {
            const user = users.get(userId);
            if (!user) return;

            this.cursorCtx.save();
            this.cursorCtx.strokeStyle = user.color;
            this.cursorCtx.fillStyle = user.color;
            this.cursorCtx.lineWidth = 2;

            // Draw cursor circle
            this.cursorCtx.beginPath();
            this.cursorCtx.arc(cursor.x, cursor.y, 10, 0, Math.PI * 2);
            this.cursorCtx.stroke();

            // Draw crosshair
            this.cursorCtx.beginPath();
            this.cursorCtx.moveTo(cursor.x - 15, cursor.y);
            this.cursorCtx.lineTo(cursor.x + 15, cursor.y);
            this.cursorCtx.moveTo(cursor.x, cursor.y - 15);
            this.cursorCtx.lineTo(cursor.x, cursor.y + 15);
            this.cursorCtx.stroke();

            // Draw user name label
            this.cursorCtx.fillStyle = user.color;
            this.cursorCtx.font = '12px Arial';
            this.cursorCtx.fillText(cursor.userName, cursor.x + 15, cursor.y - 15);
            this.cursorCtx.restore();
        });
    }
}

