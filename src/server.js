import express from 'express';
import { WebSocketServer } from 'ws';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { QueueManager } from './QueueManager.js';
import CONFIG from './config.js';

// ES Module equivalent of __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class FIFAQueueServer {
    constructor() {
        this.app = express();
        this.wsServer = null;
        this.queueManager = null;
        
        this.setupMiddleware();
        this.setupRoutes();
        this.setupWebSocket();
    }

    setupMiddleware() {
        this.app.use(cors());
        this.app.use(express.json());
        this.app.use(express.static(path.join(__dirname, '..', 'public')));
    }

    setupRoutes() {
        // API Routes
        this.app.post('/api/queues/start', async (req, res) => {
            try {
                const { count = 1 } = req.body;
                
                if (count < 1 || count > CONFIG.MAX_CONCURRENT_QUEUES) {
                    return res.status(400).json({ 
                        error: `Invalid count. Must be between 1 and ${CONFIG.MAX_CONCURRENT_QUEUES}` 
                    });
                }

                const queueIds = await this.queueManager.startQueues(count);
                
                res.json({ 
                    success: true, 
                    message: `Started ${count} queue(s)`,
                    queueIds 
                });
            } catch (error) {
                console.error('Error starting queues:', error);
                res.status(500).json({ error: error.message });
            }
        });

        this.app.post('/api/queues/stop-all', async (req, res) => {
            try {
                await this.queueManager.stopAllQueues();
                res.json({ success: true, message: 'All queues stopped' });
            } catch (error) {
                console.error('Error stopping all queues:', error);
                res.status(500).json({ error: error.message });
            }
        });

        this.app.post('/api/queues/:id/stop', async (req, res) => {
            try {
                const { id } = req.params;
                await this.queueManager.stopQueue(id);
                res.json({ success: true, message: `Queue ${id} stopped` });
            } catch (error) {
                console.error(`Error stopping queue ${req.params.id}:`, error);
                res.status(500).json({ error: error.message });
            }
        });

        this.app.post('/api/queues/clear-completed', async (req, res) => {
            try {
                const clearedCount = await this.queueManager.clearCompletedQueues();
                res.json({ 
                    success: true, 
                    message: `Cleared ${clearedCount} completed queues` 
                });
            } catch (error) {
                console.error('Error clearing completed queues:', error);
                res.status(500).json({ error: error.message });
            }
        });

        this.app.get('/api/queues', (req, res) => {
            try {
                const queues = this.queueManager.getAllQueuesStatus();
                res.json({ queues });
            } catch (error) {
                console.error('Error getting queues:', error);
                res.status(500).json({ error: error.message });
            }
        });

        this.app.get('/api/queues/:id', (req, res) => {
            try {
                const { id } = req.params;
                const queue = this.queueManager.getQueueStatus(id);
                
                if (!queue) {
                    return res.status(404).json({ error: 'Queue not found' });
                }
                
                res.json({ queue });
            } catch (error) {
                console.error(`Error getting queue ${req.params.id}:`, error);
                res.status(500).json({ error: error.message });
            }
        });

        // Health check endpoint
        this.app.get('/api/health', (req, res) => {
            res.json({ 
                status: 'ok', 
                timestamp: new Date().toISOString(),
                config: {
                    maxQueues: CONFIG.MAX_CONCURRENT_QUEUES,
                    hasServiceKey: CONFIG.FINGERPRINT_SERVICE_KEY !== 'YOUR_SERVICE_KEY_HERE'
                }
            });
        });

        // Serve main page
        this.app.get('/', (req, res) => {
            res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
        });

        // Handle 404
        this.app.use((req, res) => {
            res.status(404).json({ error: 'Endpoint not found' });
        });

        // Error handler
        this.app.use((error, req, res, next) => {
            console.error('Server error:', error);
            res.status(500).json({ error: 'Internal server error' });
        });
    }

    setupWebSocket() {
        this.wsServer = new WebSocketServer({ port: CONFIG.WS_PORT });
        
        this.wsServer.on('connection', (ws, req) => {
            console.log(`WebSocket client connected from ${req.socket.remoteAddress}`);
            
            // Send initial data to new client
            const queues = this.queueManager ? this.queueManager.getAllQueuesStatus() : [];
            const stats = this.queueManager ? this.queueManager.stats : { active: 0, success: 0, total: 0 };
            
            ws.send(JSON.stringify({ type: 'stats', payload: stats }));
            
            queues.forEach(queue => {
                ws.send(JSON.stringify({ type: 'queueUpdate', payload: queue }));
            });

            ws.on('close', () => {
                console.log('WebSocket client disconnected');
            });

            ws.on('error', (error) => {
                console.error('WebSocket error:', error);
            });
        });

        this.wsServer.on('error', (error) => {
            console.error('WebSocket server error:', error);
        });

        console.log(`WebSocket server started on port ${CONFIG.WS_PORT}`);
    }

    async start() {
        try {
            // Initialize queue manager
            this.queueManager = new QueueManager(this.wsServer);

            // Start HTTP server
            this.app.listen(CONFIG.PORT, () => {
                console.log('🚀 FIFA Queue Manager Server Started');
                console.log(`📍 HTTP Server: http://localhost:${CONFIG.PORT}`);
                console.log(`🔌 WebSocket Server: ws://localhost:${CONFIG.WS_PORT}`);
                console.log(`⚙️  Max Concurrent Queues: ${CONFIG.MAX_CONCURRENT_QUEUES}`);
                console.log(`🔑 Service Key Configured: ${CONFIG.FINGERPRINT_SERVICE_KEY !== 'YOUR_SERVICE_KEY_HERE'}`);
                console.log('');
                console.log('🎯 FIFA Queue URL:', CONFIG.FIFA_QUEUE_URL);
                console.log('📋 Queue Name:', CONFIG.FIFA_QUEUE_NAME);
                console.log('');
                console.log('✅ Ready to manage FIFA queues!');
            });

            // Graceful shutdown handling
            process.on('SIGTERM', () => this.shutdown());
            process.on('SIGINT', () => this.shutdown());

        } catch (error) {
            console.error('Failed to start server:', error);
            process.exit(1);
        }
    }

    async shutdown() {
        console.log('\n🔄 Shutting down gracefully...');
        
        try {
            // Stop all queues
            if (this.queueManager) {
                await this.queueManager.stopAllQueues();
                console.log('✅ All queues stopped');
            }

            // Close WebSocket server
            if (this.wsServer) {
                this.wsServer.close();
                console.log('✅ WebSocket server closed');
            }

            console.log('✅ Shutdown complete');
            process.exit(0);
        } catch (error) {
            console.error('❌ Error during shutdown:', error);
            process.exit(1);
        }
    }
}

// Start the server
const server = new FIFAQueueServer();
server.start();