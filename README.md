# FIFA Queue Manager

A comprehensive Node.js application for managing multiple FIFA ticket queues using Puppeteer with fingerprints technology. This system allows you to launch and monitor multiple queue instances through a beautiful web interface with real-time updates.

## 🚀 Features

- **Multi-Queue Management**: Launch up to 10 concurrent FIFA queues
- **Browser Fingerprinting**: Uses `puppeteer-with-fingerprints` for enhanced anonymity
- **Real-time Monitoring**: Live status updates, screenshots, and queue positions
- **Web Interface**: Beautiful, responsive dashboard for queue management
- **WebSocket Integration**: Real-time communication between server and clients
- **Smart Status Detection**: Automatically detects queue progress and completion
- **Error Handling**: Comprehensive error recovery and retry mechanisms

## 🛠️ Installation

1. **Clone or download this project**
2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure your service key** (Optional but recommended):
   - Open `src/config.js`
   - Replace `YOUR_SERVICE_KEY_HERE` with your actual puppeteer-with-fingerprints service key
   - Get your service key from: https://bablosoft.com/

## ⚙️ Configuration

Edit `src/config.js` to customize:

```javascript
export const CONFIG = {
  // Your fingerprint service key
  FINGERPRINT_SERVICE_KEY: 'your-actual-service-key-here',
  
  // Server ports
  PORT: 3000,           // Web interface port
  WS_PORT: 3001,        // WebSocket port
  
  // Queue settings
  MAX_CONCURRENT_QUEUES: 10,  // Maximum simultaneous queues
  
  // Monitoring intervals
  SCREENSHOT_INTERVAL: 10000, // Screenshot every 10 seconds
  STATUS_CHECK_INTERVAL: 5000, // Status check every 5 seconds
};
```

## 🎯 Usage

### Starting the Server

```bash
# Production mode
npm start

# Development mode (with auto-reload)
npm run dev
```

The server will start on:
- **Web Interface**: http://localhost:3000
- **WebSocket Server**: ws://localhost:3001

### Using the Web Interface

1. **Open your browser** and navigate to `http://localhost:3000`
2. **Set the number of queues** you want to launch (1-10)
3. **Click "Start Queues"** to begin the process
4. **Monitor progress** through real-time updates:
   - Live screenshots of each queue
   - Queue positions and wait times
   - Status indicators (starting, waiting, ready, completed, error)
5. **Manage queues** with individual controls:
   - Stop individual queues
   - Stop all queues at once
   - Clear completed queues

### Queue Status Meanings

- **Starting**: Queue is initializing and loading the FIFA page
- **Waiting**: Queue is active and waiting in line
- **Ready**: Queue has reached the front and is ready to enter
- **Completed**: Successfully entered the FIFA ticket system
- **Error**: An error occurred (with error message displayed)

## 🔧 API Endpoints

### Queue Management
- `POST /api/queues/start` - Start new queues
- `POST /api/queues/stop-all` - Stop all active queues
- `POST /api/queues/:id/stop` - Stop specific queue
- `POST /api/queues/clear-completed` - Remove completed queues

### Status & Monitoring
- `GET /api/queues` - Get all queue statuses
- `GET /api/queues/:id` - Get specific queue status
- `GET /api/health` - Health check and configuration info

## 📁 Project Structure

```
fifa-queue-manager/
├── src/
│   ├── server.js          # Main server application
│   ├── QueueManager.js    # Queue management logic
│   └── config.js          # Configuration settings
├── public/
│   ├── index.html         # Web interface
│   ├── styles.css         # Styling
│   └── app.js            # Frontend JavaScript
├── temp/                  # Temporary browser profiles
├── package.json
└── README.md
```

## 🔐 Security & Privacy

- **Browser Fingerprinting**: Each queue instance uses unique fingerprints
- **Isolated Profiles**: Separate browser profiles for each queue
- **No Data Storage**: No personal information is stored or logged
- **Local Operation**: Everything runs locally on your machine

## ⚠️ Important Notes

1. **Windows Only**: `puppeteer-with-fingerprints` only works on Windows systems
2. **Service Key**: While optional, a service key provides better fingerprints
3. **Resource Usage**: Each queue uses significant CPU/memory resources
4. **Fair Use**: Use responsibly and respect FIFA's terms of service

## 🛡️ DataDome Protection

The system is designed to work with FIFA's DataDome protection:
- Each browser instance has unique fingerprints
- Natural browsing patterns are simulated
- Proper timing between actions is maintained

## 🚨 Troubleshooting

### Common Issues

1. **"Cannot start queues" error**
   - Check if you're on Windows (requirement for puppeteer-with-fingerprints)
   - Ensure you haven't exceeded the maximum concurrent queue limit

2. **Queues showing "error" status**
   - Check the error message in the queue card
   - Verify internet connection
   - Try stopping and restarting the problematic queue

3. **No screenshots appearing**
   - Screenshots may take a few seconds to appear
   - Check browser instances are actually opening

4. **WebSocket connection issues**
   - Refresh the page
   - Check if ports 3000 and 3001 are available

### Debug Mode

Enable debug logging by setting environment variable:
```bash
DEBUG=fifa-queue:* npm start
```

## 📝 License

MIT License - feel free to modify and use as needed.

## ⚡ Performance Tips

1. **Start queues gradually** - Add delay between launches for better stability
2. **Monitor system resources** - Each queue uses ~200-300MB RAM
3. **Close unnecessary applications** - Free up system resources
4. **Use SSD storage** - Faster browser profile loading

## 🎮 FIFA World Cup 26™ Specific

This system is specifically configured for:
- **FIFA World Cup 26™ Visa Presale Draw**
- **Queue Name**: `10-FWC26-LotteryFCFS`
- **Entry URL**: FIFA's official ticketing system

Good luck getting your tickets! ⚽🎫