class FIFAQueueManager {
    constructor() {
        this.ws = null;
        this.queues = new Map();
        this.stats = { active: 0, success: 0 };
        
        this.initializeElements();
        this.setupEventListeners();
        this.connectWebSocket();
    }

    initializeElements() {
        this.elements = {
            queueCount: document.getElementById('queueCount'),
            startQueues: document.getElementById('startQueues'),
            stopAll: document.getElementById('stopAll'),
            clearCompleted: document.getElementById('clearCompleted'),
            clearLogs: document.getElementById('clearLogs'),
            queueGrid: document.getElementById('queueGrid'),
            logs: document.getElementById('logs'),
            activeQueues: document.getElementById('activeQueues'),
            totalSuccess: document.getElementById('totalSuccess')
        };
    }

    setupEventListeners() {
        this.elements.startQueues.addEventListener('click', () => this.startQueues());
        this.elements.stopAll.addEventListener('click', () => this.stopAllQueues());
        this.elements.clearCompleted.addEventListener('click', () => this.clearCompletedQueues());
        this.elements.clearLogs.addEventListener('click', () => this.clearLogs());
    }

    connectWebSocket() {
        this.ws = new WebSocket('ws://localhost:3001');
        
        this.ws.onopen = () => {
            this.log('Connected to server', 'success');
        };

        this.ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            this.handleWebSocketMessage(data);
        };

        this.ws.onclose = () => {
            this.log('Disconnected from server', 'warning');
            setTimeout(() => this.connectWebSocket(), 3000);
        };

        this.ws.onerror = (error) => {
            this.log(`WebSocket error: ${error.message}`, 'error');
        };
    }

    handleWebSocketMessage(data) {
        switch (data.type) {
            case 'queueUpdate':
                this.updateQueue(data.payload);
                break;
            case 'queueRemoved':
                this.removeQueue(data.payload.id);
                break;
            case 'stats':
                this.updateStats(data.payload);
                break;
            case 'log':
                this.log(data.payload.message, data.payload.level);
                break;
        }
    }

    async startQueues() {
        const count = parseInt(this.elements.queueCount.value);
        if (count < 1 || count > 10) {
            this.log('Invalid queue count. Must be between 1 and 10.', 'error');
            return;
        }

        this.elements.startQueues.disabled = true;
        
        try {
            const response = await fetch('/api/queues/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ count })
            });

            const result = await response.json();
            
            if (response.ok) {
                this.log(`Starting ${count} queue(s)...`, 'info');
            } else {
                this.log(`Error starting queues: ${result.error}`, 'error');
            }
        } catch (error) {
            this.log(`Failed to start queues: ${error.message}`, 'error');
        } finally {
            this.elements.startQueues.disabled = false;
        }
    }

    async stopAllQueues() {
        try {
            const response = await fetch('/api/queues/stop-all', { method: 'POST' });
            const result = await response.json();
            
            if (response.ok) {
                this.log('Stopping all queues...', 'info');
            } else {
                this.log(`Error stopping queues: ${result.error}`, 'error');
            }
        } catch (error) {
            this.log(`Failed to stop queues: ${error.message}`, 'error');
        }
    }

    async clearCompletedQueues() {
        try {
            const response = await fetch('/api/queues/clear-completed', { method: 'POST' });
            const result = await response.json();
            
            if (response.ok) {
                this.log('Cleared completed queues', 'info');
            } else {
                this.log(`Error clearing queues: ${result.error}`, 'error');
            }
        } catch (error) {
            this.log(`Failed to clear queues: ${error.message}`, 'error');
        }
    }

    async stopQueue(queueId) {
        try {
            const response = await fetch(`/api/queues/${queueId}/stop`, { method: 'POST' });
            const result = await response.json();
            
            if (response.ok) {
                this.log(`Stopping queue ${queueId}...`, 'info');
            } else {
                this.log(`Error stopping queue ${queueId}: ${result.error}`, 'error');
            }
        } catch (error) {
            this.log(`Failed to stop queue ${queueId}: ${error.message}`, 'error');
        }
    }

    updateQueue(queueData) {
        this.queues.set(queueData.id, queueData);
        this.renderQueue(queueData);
    }

    removeQueue(queueId) {
        this.queues.delete(queueId);
        const queueElement = document.getElementById(`queue-${queueId}`);
        if (queueElement) {
            queueElement.remove();
        }
    }

    renderQueue(queueData) {
        let queueElement = document.getElementById(`queue-${queueData.id}`);
        
        if (!queueElement) {
            queueElement = document.createElement('div');
            queueElement.id = `queue-${queueData.id}`;
            queueElement.className = 'queue-card';
            this.elements.queueGrid.appendChild(queueElement);
        }

        queueElement.innerHTML = `
            <div class="queue-header">
                <div class="queue-id">Queue #${queueData.id}</div>
                <div class="queue-status status-${queueData.status}">${queueData.status}</div>
            </div>
            
            <div class="queue-screenshot">
                ${queueData.screenshot ? 
                    `<img src="${queueData.screenshot}" alt="Queue Screenshot">` : 
                    '<div class="no-screenshot"><i class="fas fa-camera-retro"></i> No screenshot available</div>'
                }
            </div>
            
            <div class="queue-info">
                <div class="info-item">
                    <span class="info-label">Position</span>
                    <span class="info-value">${queueData.position || 'Unknown'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Wait Time</span>
                    <span class="info-value">${queueData.waitTime || 'Unknown'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Started</span>
                    <span class="info-value">${new Date(queueData.startedAt).toLocaleTimeString()}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Last Update</span>
                    <span class="info-value">${new Date(queueData.lastUpdate).toLocaleTimeString()}</span>
                </div>
            </div>
            
            ${queueData.error ? `<div class="error-message">${queueData.error}</div>` : ''}
            
            <div class="queue-actions">
                ${queueData.status === 'waiting' || queueData.status === 'starting' ? 
                    `<button class="btn btn-danger btn-sm" onclick="app.stopQueue('${queueData.id}')">
                        <i class="fas fa-stop"></i> Stop
                    </button>` : ''
                }
                ${queueData.status === 'ready' ? 
                    `<button class="btn btn-primary btn-sm" onclick="window.open('${queueData.url}', '_blank')">
                        <i class="fas fa-external-link-alt"></i> Open
                    </button>` : ''
                }
            </div>
        `;
    }

    updateStats(stats) {
        this.stats = stats;
        this.elements.activeQueues.textContent = stats.active;
        this.elements.totalSuccess.textContent = stats.success;
    }

    log(message, level = 'info') {
        const timestamp = new Date().toLocaleTimeString();
        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        logEntry.innerHTML = `
            <span class="log-timestamp">[${timestamp}]</span>
            <span class="log-level-${level}">${message}</span>
        `;
        
        this.elements.logs.appendChild(logEntry);
        this.elements.logs.scrollTop = this.elements.logs.scrollHeight;

        // Keep only last 100 log entries
        while (this.elements.logs.children.length > 100) {
            this.elements.logs.removeChild(this.elements.logs.firstChild);
        }
    }

    clearLogs() {
        this.elements.logs.innerHTML = '';
    }
}

// Initialize the application
const app = new FIFAQueueManager();