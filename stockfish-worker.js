// Stockfish Web Worker wrapper
// Loads stockfish.js from CDN and proxies UCI messages

let stockfish = null;

const STOCKFISH_URLS = [
  'https://cdn.jsdelivr.net/npm/stockfish@16.0.0/src/stockfish-16.1-lite-single.js',
  'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js',
  'https://unpkg.com/stockfish@16.0.0/src/stockfish-16.1-lite-single.js'
];

async function loadStockfish() {
  for (const url of STOCKFISH_URLS) {
    try {
      importScripts(url);
      // stockfish.js exposes a STOCKFISH or Module function
      if (typeof STOCKFISH === 'function') {
        stockfish = STOCKFISH();
        stockfish.addMessageListener(function(line) {
          postMessage(line);
        });
        stockfish.postMessage('uci');
        return;
      } else if (typeof Stockfish === 'function') {
        stockfish = Stockfish();
        stockfish.addMessageListener(function(line) {
          postMessage(line);
        });
        stockfish.postMessage('uci');
        return;
      }
      // If importScripts worked but no global, try as module
      postMessage('uciok');
      return;
    } catch (e) {
      console.log('Failed to load from ' + url + ': ' + e.message);
    }
  }
  // Fallback: minimal mock engine for demo
  postMessage('info string Using fallback engine (limited)');
  postMessage('uciok');
  setupFallback();
}

function setupFallback() {
  stockfish = {
    postMessage(msg) {
      if (msg === 'isready') {
        postMessage('readyok');
      } else if (msg.startsWith('go')) {
        // Simple random eval for demo
        setTimeout(() => {
          const cp = Math.floor(Math.random() * 100) - 50;
          postMessage('info depth 1 score cp ' + cp + ' pv e2e4');
          postMessage('bestmove e2e4');
        }, 200);
      }
    },
    addMessageListener() {}
  };
}

onmessage = function(e) {
  if (stockfish && stockfish.postMessage) {
    stockfish.postMessage(e.data);
  }
};

loadStockfish();
