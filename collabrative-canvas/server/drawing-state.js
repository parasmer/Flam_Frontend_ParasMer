// Canvas state management

class DrawingState {
    constructor() {
        this.history = [];
        this.historyIndex = -1;
    }

    addDrawingPoint(data, isStart) {
        if (isStart) {
            // New stroke started
            this.historyIndex++;
            this.history = this.history.slice(0, this.historyIndex);
            this.history.push({
                type: 'stroke',
                operationId: data.operationId,
                userId: data.userId,
                points: [data],
                settings: {
                    lineWidth: data.lineWidth,
                    strokeStyle: data.strokeStyle,
                    globalAlpha: data.globalAlpha,
                    globalCompositeOperation: data.globalCompositeOperation,
                    brushStyle: data.brushStyle
                }
            });
        } else if (this.history.length > 0 && this.historyIndex >= 0) {
            // Add point to current stroke
            const currentStroke = this.history[this.historyIndex];
            if (currentStroke && currentStroke.type === 'stroke') {
                currentStroke.points.push(data);
            }
        }
    }

    undo() {
        if (this.historyIndex < 0) return false;
        this.historyIndex--;
        return true;
    }

    redo() {
        if (this.historyIndex >= this.history.length - 1) return null;
        this.historyIndex++;
        return this.history[this.historyIndex];
    }

    clear() {
        this.history = [];
        this.historyIndex = -1;
    }

    getHistory() {
        return this.history.slice(0, this.historyIndex + 1);
    }

    getHistoryIndex() {
        return this.historyIndex;
    }
}

module.exports = { DrawingState };

