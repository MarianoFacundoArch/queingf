// Configuration file for FIFA Queue Manager

export const CONFIG = {
  // Puppeteer with Fingerprints service key
  FINGERPRINT_SERVICE_KEY: 'P40o1xL0dcN2sgTw4WktX985h77ieF5SP84cQTb0m4sjvg60ideAjSsDrCqyCpZC',
  
  // Server configuration
  PORT: 3000,
  WS_PORT: 3001,
  
  // FIFA Queue URLs
  FIFA_QUEUE_URL: 'https://access.tickets.fifa.com/pkpcontroller/wp/FWC26LOTTERY/index_en.html',
  FIFA_QUEUE_NAME: '10-FWC26-LotteryFCFS',
  
  // Puppeteer settings
  BROWSER_OPTIONS: {
    headless: false,
    defaultViewport: {
      width: 1366,
      height: 768
    },
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor'
    ]
  },
  
  // Monitoring settings
  SCREENSHOT_INTERVAL: 10000, // 10 seconds
  STATUS_CHECK_INTERVAL: 5000, // 5 seconds
  
  // Queue management
  MAX_CONCURRENT_QUEUES: 10,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 5000
};

export default CONFIG;