const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));
const TelegramBot = require('node-telegram-bot-api');
const dotenv = require('dotenv');
const { createCanvas, loadImage } = require('canvas'); // For generating images
const path = require('path');

// Load environment variables from .env file
dotenv.config();

// Load environment variables
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const CHAT_ID = process.env.CHAT_ID;
const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY;

// Validate environment variables
if (!TELEGRAM_TOKEN || !CHAT_ID || !ETHERSCAN_API_KEY) {
  throw new Error('Missing required environment variables: TELEGRAM_TOKEN, CHAT_ID, or ETHERSCAN_API_KEY');
}

// Etherscan API URL
const API_URL = `https://api.etherscan.io/api?module=gastracker&action=gasoracle&apikey=${ETHERSCAN_API_KEY}`;

// Initialize Telegram bot
const bot = new TelegramBot(TELEGRAM_TOKEN, { polling: false });

/**
 * Fetches Ethereum gas prices from Etherscan API.
 * @returns {Promise<{ low: number, average: number, high: number }>} Gas prices in Gwei.
 */
async function getEthereumGasPrice() {
  try {
    const response = await fetch(API_URL);
    const data = await response.json();

    if (data.status !== '1' || !data.result) {
      throw new Error('Failed to fetch gas price: Invalid response from Etherscan API');
    }

    const { SafeGasPrice, ProposeGasPrice, FastGasPrice } = data.result;
    return {
      low: parseFloat(SafeGasPrice),      // Preserve decimals
      average: parseFloat(ProposeGasPrice), // Preserve decimals
      high: parseFloat(FastGasPrice),     // Preserve decimals
    };
  } catch (error) {
    console.error('Error fetching gas price:', error.message);
    throw error;
  }
}

/**
 * Generates an advanced and sleek image with the gas prices.
 * @param {number} low - Low gas price in Gwei.
 * @param {number} average - Average gas price in Gwei.
 * @param {number} high - High gas price in Gwei.
 * @returns {Promise<Buffer>} Image buffer.
 */
async function generateGasPriceImage(low, average, high) {
  const canvas = createCanvas(800, 400);
  const ctx = canvas.getContext('2d');

  // Dark theme background
  ctx.fillStyle = '#0A0A0A'; // Almost black
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Load Ethereum logo
  const logo = await loadImage(path.join(__dirname, 'ethereum-logo.png')); // Ensure you have an Ethereum logo image
  ctx.drawImage(logo, 30, 30, 60, 60);

  // Title with neumorphic effect
  ctx.font = 'bold 36px "Arial", sans-serif';
  ctx.fillStyle = '#FFFFFF'; // White text
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.1)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 5;
  ctx.shadowOffsetY = 5;
  ctx.fillText('Ethereum Gas Prices', canvas.width / 2, 80);

  // Reset shadow
  ctx.shadowColor = 'transparent';

  // Neumorphic cards for gas prices
  const drawCard = (x, y, width, height, label, value) => {
    // Card background
    ctx.fillStyle = '#1A1A1A'; // Dark gray
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 20);
    ctx.fill();

    // Neumorphic shadow
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 20);
    ctx.stroke();

    // Label text
    ctx.font = 'bold 20px "Arial", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + width / 2, y + 50);

    // Value text
    ctx.font = 'bold 28px "Arial", sans-serif';
    ctx.fillStyle = '#3B82F6'; // Blue accent
    ctx.fillText(`${value.toFixed(1)} Gwei`, x + width / 2, y + 100); // Preserve decimals
  };

  // Draw cards for low, average, and high gas prices
  drawCard(50, 120, 200, 150, 'Low', low);
  drawCard(300, 120, 200, 150, 'Average', average);
  drawCard(550, 120, 200, 150, 'High', high);

  // Add a subtle line graph visualization
  const maxGas = Math.max(low, average, high);
  const graphY = 300;
  const graphHeight = 80;

  // Draw graph lines
  ctx.strokeStyle = '#3B82F6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(100, graphY + graphHeight - (low / maxGas) * graphHeight);
  ctx.lineTo(400, graphY + graphHeight - (average / maxGas) * graphHeight);
  ctx.lineTo(700, graphY + graphHeight - (high / maxGas) * graphHeight);
  ctx.stroke();

  // Convert canvas to image buffer
  return canvas.toBuffer('image/png');
}

/**
 * Sends Ethereum gas price update to Telegram with an advanced image.
 */
async function sendGasPriceUpdate() {
  try {
    // Fetch gas prices
    const { low, average, high } = await getEthereumGasPrice();

    // Generate advanced image
    const imageBuffer = await generateGasPriceImage(low, average, high);

    // Format caption
    const caption = `
🚦 *Ethereum Gas Prices* 🚦
- Low: ${low.toFixed(1)} Gwei
- Average: ${average.toFixed(1)} Gwei
- High: ${high.toFixed(1)} Gwei
    `;

    // Send image with caption to Telegram
    await bot.sendPhoto(CHAT_ID, imageBuffer, { caption, parse_mode: 'Markdown' });
    console.log(`Gas price update sent with advanced image: ${caption.trim()}`);
  } catch (error) {
    console.error('Error sending gas price update:', error.message);
  } finally {
    // Schedule next update (adjust interval to stay within API limits)
    const nextInterval = 60 * 1000; // 1 minute (adjust as needed)
    console.log(`Next update in ${nextInterval / 1000} seconds...`);
    setTimeout(sendGasPriceUpdate, nextInterval);
  }
}

// Start the first update
sendGasPriceUpdate();

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Stopping bot...');
  process.exit();
});
