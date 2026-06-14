// ========== Stockfish Engine Module ==========
const Engine = {
  worker: null,
  ready: false,
  analyzing: false,
  onReady: null,
  onEval: null,
  currentDepth: 15,
  _pendingResolve: null,

  init(onReady, onEval) {
    this.onReady = onReady;
    this.onEval = onEval;
    try {
      // Try multiple Stockfish WASM sources
      this.worker = new Worker('stockfish-worker.js');
      this.worker.onmessage = (e) => this._handleMessage(e.data);
      this.worker.onerror = (err) => {
        console.error('Stockfish worker error:', err);
        if (this.onReady) this.onReady(false);
      };
    } catch (err) {
      console.error('Failed to create Stockfish worker:', err);
      if (this.onReady) this.onReady(false);
    }
  },

  _handleMessage(line) {
    if (typeof line !== 'string') return;

    if (line === 'uciok') {
      this.worker.postMessage('isready');
    } else if (line === 'readyok') {
      this.ready = true;
      if (this.onReady) this.onReady(true);
    } else if (line.startsWith('info') && line.includes('score')) {
      this._parseInfo(line);
    } else if (line.startsWith('bestmove')) {
      this.analyzing = false;
      const parts = line.split(' ');
      const bestMove = parts[1];
      if (this.onEval) {
        this.onEval({ type: 'bestmove', move: bestMove });
      }
    }
  },

  _parseInfo(line) {
    const depthMatch = line.match(/depth (\d+)/);
    const scoreMatch = line.match(/score (cp|mate) (-?\d+)/);
    const pvMatch = line.match(/ pv (.+)/);
    const nodesMatch = line.match(/nodes (\d+)/);

    if (!scoreMatch) return;

    const depth = depthMatch ? parseInt(depthMatch[1]) : 0;
    const scoreType = scoreMatch[1];
    const scoreValue = parseInt(scoreMatch[2]);
    const pv = pvMatch ? pvMatch[1].trim().split(' ') : [];

    let evalScore;
    let evalText;
    if (scoreType === 'mate') {
      evalScore = scoreValue > 0 ? 100 : -100;
      evalText = `M${Math.abs(scoreValue)}`;
    } else {
      evalScore = scoreValue / 100;
      evalText = (scoreValue >= 0 ? '+' : '') + (scoreValue / 100).toFixed(1);
    }

    if (this.onEval) {
      this.onEval({
        type: 'info',
        depth,
        score: evalScore,
        scoreText: evalText,
        scoreType,
        scoreMateIn: scoreType === 'mate' ? scoreValue : null,
        pv,
        nodes: nodesMatch ? parseInt(nodesMatch[1]) : 0
      });
    }
  },

  analyze(fen, depth) {
    if (!this.ready || !this.worker) return;
    this.stop();
    this.analyzing = true;
    this.currentDepth = depth || this.currentDepth;
    this.worker.postMessage('position fen ' + fen);
    this.worker.postMessage('go depth ' + this.currentDepth);
  },

  stop() {
    if (this.worker && this.analyzing) {
      this.worker.postMessage('stop');
      this.analyzing = false;
    }
  },

  setDepth(d) {
    this.currentDepth = d;
  },

  destroy() {
    if (this.worker) {
      this.stop();
      this.worker.terminate();
      this.worker = null;
    }
  }
};
