import { plugin } from 'puppeteer-with-fingerprints';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';
import CONFIG from './config.js';

export class QueueInstance {
    constructor(id) {
        this.id = id;
        this.browser = null;
        this.page = null;
        this.status = 'starting';
        this.position = null;
        this.waitTime = null;
        this.error = null;
        this.startedAt = new Date();
        this.lastUpdate = new Date();
        this.screenshot = null;
        this.url = null;
        this.retryCount = 0;
        
        // Monitoring intervals
        this.screenshotInterval = null;
        this.statusInterval = null;
    }

    async initialize() {
        try {
            // Set service key for puppeteer-with-fingerprints
            if (CONFIG.FINGERPRINT_SERVICE_KEY && CONFIG.FINGERPRINT_SERVICE_KEY !== 'YOUR_SERVICE_KEY_HERE') {
                plugin.setServiceKey(CONFIG.FINGERPRINT_SERVICE_KEY);
            }

            // Fetch and apply fingerprint
            const fingerprint = await plugin.fetch({
                tags: ['Microsoft Windows', 'Chrome']
            });
            
            plugin.useFingerprint(fingerprint);

            // Launch browser with fingerprint
            this.browser = await plugin.launch({
                ...CONFIG.BROWSER_OPTIONS,
                userDataDir: `./temp/profile-${this.id}` // Separate profile for each instance
            });

            this.page = await this.browser.newPage();
            
            // Set viewport
            await this.page.setViewport(CONFIG.BROWSER_OPTIONS.defaultViewport);
            
            // Navigate to FIFA queue
            const queueUrl = `${CONFIG.FIFA_QUEUE_URL}?queue=${CONFIG.FIFA_QUEUE_NAME}`;
            await this.page.goto(queueUrl, { waitUntil: 'networkidle0' });
            
            this.status = 'waiting';
            this.lastUpdate = new Date();
            
            // Start monitoring
            this.startMonitoring();
            
            return true;
        } catch (error) {
            this.error = error.message;
            this.status = 'error';
            this.lastUpdate = new Date();
            console.error(`Queue ${this.id} initialization error:`, error);
            return false;
        }
    }

    startMonitoring() {
        // Screenshot monitoring
        this.screenshotInterval = setInterval(async () => {
            await this.takeScreenshot();
        }, CONFIG.SCREENSHOT_INTERVAL);

        // Status monitoring
        this.statusInterval = setInterval(async () => {
            await this.checkStatus();
        }, CONFIG.STATUS_CHECK_INTERVAL);
    }

    async takeScreenshot() {
        if (!this.page || this.status === 'error' || this.status === 'completed') {
            return;
        }

        try {
            const screenshotBuffer = await this.page.screenshot({
                type: 'jpeg',
                quality: 60,
                fullPage: false
            });

            // Resize screenshot for web display
            const resizedBuffer = await sharp(screenshotBuffer)
                .resize(400, 300, { fit: 'cover' })
                .jpeg({ quality: 70 })
                .toBuffer();

            // Convert to base64 for web display
            this.screenshot = `data:image/jpeg;base64,${resizedBuffer.toString('base64')}`;
        } catch (error) {
            console.error(`Screenshot error for queue ${this.id}:`, error);
        }
    }

    async checkStatus() {
        if (!this.page || this.status === 'error' || this.status === 'completed') {
            return;
        }

        try {
            // Check if we're still on the waiting page or have been redirected
            const currentUrl = this.page.url();
            
            // Check for queue position
            const position = await this.page.evaluate(() => {
                const positionElement = document.getElementById('queueposition');
                return positionElement ? positionElement.textContent.trim() : null;
            });

            // Check for wait time
            const waitTime = await this.page.evaluate(() => {
                const waitElement = document.getElementById('wait');
                return waitElement ? waitElement.textContent.trim() : null;
            });

            // Check if ready to enter (canEnter button visible)
            const canEnter = await this.page.evaluate(() => {
                const enterButton = document.querySelector('#actionButton');
                return enterButton && enterButton.style.display !== 'none';
            });

            // Check for errors
            const errorMessage = await this.page.evaluate(() => {
                const errorElement = document.getElementById('error');
                return errorElement && errorElement.style.display !== 'none' 
                    ? errorElement.textContent.trim() : null;
            });

            // Update status based on findings
            if (errorMessage) {
                this.status = 'error';
                this.error = errorMessage;
            } else if (canEnter) {
                this.status = 'ready';
                this.url = currentUrl;
            } else if (currentUrl !== `${CONFIG.FIFA_QUEUE_URL}?queue=${CONFIG.FIFA_QUEUE_NAME}`) {
                // We've been redirected to the actual site
                this.status = 'completed';
                this.url = currentUrl;
            } else {
                this.status = 'waiting';
            }

            this.position = position || 'Unknown';
            this.waitTime = waitTime || 'Unknown';
            this.lastUpdate = new Date();

        } catch (error) {
            console.error(`Status check error for queue ${this.id}:`, error);
            this.retryCount++;
            
            if (this.retryCount >= CONFIG.RETRY_ATTEMPTS) {
                this.status = 'error';
                this.error = 'Too many status check failures';
            }
        }
    }

    async stop() {
        try {
            // Clear intervals
            if (this.screenshotInterval) {
                clearInterval(this.screenshotInterval);
                this.screenshotInterval = null;
            }
            
            if (this.statusInterval) {
                clearInterval(this.statusInterval);
                this.statusInterval = null;
            }

            // Close browser
            if (this.browser) {
                await this.browser.close();
                this.browser = null;
                this.page = null;
            }

            this.status = 'stopped';
            this.lastUpdate = new Date();
        } catch (error) {
            console.error(`Error stopping queue ${this.id}:`, error);
        }
    }

    getStatus() {
        return {
            id: this.id,
            status: this.status,
            position: this.position,
            waitTime: this.waitTime,
            error: this.error,
            startedAt: this.startedAt,
            lastUpdate: this.lastUpdate,
            screenshot: this.screenshot,
            url: this.url
        };
    }
}

export class QueueManager {
    constructor(wsServer) {
        this.queues = new Map();
        this.wsServer = wsServer;
        this.stats = { active: 0, success: 0, total: 0 };
    }

    async startQueues(count) {
        const startedQueues = [];
        
        // Check if we're not exceeding max concurrent queues
        if (this.queues.size + count > CONFIG.MAX_CONCURRENT_QUEUES) {
            throw new Error(`Cannot start ${count} queues. Max concurrent limit: ${CONFIG.MAX_CONCURRENT_QUEUES}`);
        }

        for (let i = 0; i < count; i++) {
            const queueId = uuidv4();
            const queue = new QueueInstance(queueId);
            
            this.queues.set(queueId, queue);
            startedQueues.push(queueId);
            
            // Initialize queue in background
            queue.initialize().then((success) => {
                if (success) {
                    this.broadcastUpdate('log', { 
                        message: `Queue ${queueId} started successfully`, 
                        level: 'success' 
                    });
                } else {
                    this.broadcastUpdate('log', { 
                        message: `Queue ${queueId} failed to start: ${queue.error}`, 
                        level: 'error' 
                    });
                }
                this.updateStats();
            });

            // Add small delay between launches to avoid overwhelming the system
            if (i < count - 1) {
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }

        this.updateStats();
        
        // Start periodic status broadcasting
        this.startStatusBroadcasting();
        
        return startedQueues;
    }

    async stopQueue(queueId) {
        const queue = this.queues.get(queueId);
        if (!queue) {
            throw new Error(`Queue ${queueId} not found`);
        }

        await queue.stop();
        this.queues.delete(queueId);
        
        this.broadcastUpdate('queueRemoved', { id: queueId });
        this.updateStats();
        
        return true;
    }

    async stopAllQueues() {
        const stopPromises = Array.from(this.queues.keys()).map(queueId => 
            this.stopQueue(queueId)
        );
        
        await Promise.allSettled(stopPromises);
        
        this.broadcastUpdate('log', { 
            message: 'All queues stopped', 
            level: 'info' 
        });
        
        return true;
    }

    async clearCompletedQueues() {
        const completedQueues = Array.from(this.queues.entries())
            .filter(([_, queue]) => queue.status === 'completed' || queue.status === 'error')
            .map(([queueId, _]) => queueId);

        for (const queueId of completedQueues) {
            await this.stopQueue(queueId);
        }

        this.broadcastUpdate('log', { 
            message: `Cleared ${completedQueues.length} completed queues`, 
            level: 'info' 
        });

        return completedQueues.length;
    }

    startStatusBroadcasting() {
        // Broadcast queue updates every 3 seconds
        this.statusBroadcastInterval = setInterval(() => {
            this.queues.forEach(queue => {
                this.broadcastUpdate('queueUpdate', queue.getStatus());
            });
            this.updateStats();
        }, 3000);
    }

    updateStats() {
        const queues = Array.from(this.queues.values());
        
        this.stats = {
            active: queues.filter(q => q.status === 'waiting' || q.status === 'starting').length,
            success: queues.filter(q => q.status === 'completed').length,
            total: queues.length
        };

        this.broadcastUpdate('stats', this.stats);
    }

    broadcastUpdate(type, payload) {
        if (!this.wsServer) return;

        const message = JSON.stringify({ type, payload });
        
        this.wsServer.clients.forEach(client => {
            if (client.readyState === 1) { // WebSocket.OPEN
                client.send(message);
            }
        });
    }

    getQueueStatus(queueId) {
        const queue = this.queues.get(queueId);
        return queue ? queue.getStatus() : null;
    }

    getAllQueuesStatus() {
        return Array.from(this.queues.values()).map(queue => queue.getStatus());
    }
}