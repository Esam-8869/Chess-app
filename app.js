// ========== Main Application ==========
document.addEventListener('DOMContentLoaded', () => {
  // Game state
  let game = new Chess();
  let moveHistory = []; // array of {fen, san, move}
  let currentMoveIndex = -1;
  let analysisTimeout = null;

  // ---- Board Init ----
  Board.init('chess-board', handleMove);
  Board.setChess(game);
  Board.render(game);

  // ---- Engine Init ----
  Engine.init(onEngineReady, onEngineEval);

  function onEngineReady(success) {
    const dot = document.querySelector('#engine-status .status-dot');
    const text = document.getElementById('engine-status-text');
    if (success) {
      dot.className = 'status-dot';
      text.textContent = 'Ready';
      triggerAnalysis();
    } else {
      dot.className = 'status-dot error';
      text.textContent = 'Failed to load';
    }
  }

  let lastEvalInfo = {};
  function onEngineEval(data) {
    if (data.type === 'info') {
      lastEvalInfo = data;
      // Adjust score for black's perspective
      const turn = game.turn();
      let displayScore = data.score;
      let displayText = data.scoreText;
      // Score from engine is always from current side's perspective
      // We want positive = white advantage
      if (turn === 'b') {
        displayScore = -displayScore;
        if (data.scoreType === 'cp' || data.scoreType !== 'mate') {
          displayText = (displayScore >= 0 ? '+' : '') + displayScore.toFixed(1);
        }
      }

      updateEvalBar(displayScore, displayText);
      document.getElementById('eval-detail-text').textContent = displayText;
      document.getElementById('depth-info-text').textContent = data.depth + '/' + Engine.currentDepth;

      // Convert PV moves to SAN
      if (data.pv && data.pv.length > 0) {
        const pvSan = pvToSan(game.fen(), data.pv.slice(0, 8));
        document.getElementById('pv-line-text').textContent = pvSan;
      }
    } else if (data.type === 'bestmove') {
      const san = uciToSan(game.fen(), data.move);
      document.getElementById('best-move-text').textContent = san || data.move;
    }
  }

  function updateEvalBar(score, text) {
    const fill = document.getElementById('eval-fill');
    const scoreEl = document.getElementById('eval-score');
    // Clamp score for display
    const clamped = Math.max(-10, Math.min(10, score));
    const pct = 50 + (clamped / 10) * 50;
    fill.style.height = pct + '%';
    scoreEl.textContent = text;
    // Color the score
    if (score > 0.5) scoreEl.style.color = '#e0e0e0';
    else if (score < -0.5) scoreEl.style.color = '#555';
    else scoreEl.style.color = '#999';
  }

  function pvToSan(fen, uciMoves) {
    const tempGame = new Chess(fen);
    const sans = [];
    for (const uci of uciMoves) {
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promo = uci.length > 4 ? uci[4] : undefined;
      const m = tempGame.move({ from, to, promotion: promo });
      if (m) sans.push(m.san);
      else break;
    }
    return sans.join(' ');
  }

  function uciToSan(fen, uci) {
    if (!uci || uci === '(none)') return '—';
    const tempGame = new Chess(fen);
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promo = uci.length > 4 ? uci[4] : undefined;
    const m = tempGame.move({ from, to, promotion: promo });
    return m ? m.san : uci;
  }

  function triggerAnalysis() {
    clearTimeout(analysisTimeout);
    analysisTimeout = setTimeout(() => {
      if (Engine.ready) {
        Engine.analyze(game.fen(), Engine.currentDepth);
      }
    }, 150);
  }

  // ---- Move Handling ----
  function handleMove(from, to, promotion) {
    const move = game.move({ from, to, promotion: promotion || undefined });
    if (move) {
      // Truncate future moves if we're in the middle of history
      if (currentMoveIndex < moveHistory.length - 1) {
        moveHistory = moveHistory.slice(0, currentMoveIndex + 1);
      }
      moveHistory.push({ fen: game.fen(), san: move.san, move: { from: move.from, to: move.to } });
      currentMoveIndex = moveHistory.length - 1;
      Board.setLastMove({ from: move.from, to: move.to });
      Board.clearSelection();
      Board.setChess(game);
      Board.render(game);
      updateMoveList();
      updatePGN();
      triggerAnalysis();
    }
  }

  // ---- Move List ----
  function updateMoveList() {
    const container = document.getElementById('move-list');
    if (moveHistory.length === 0) {
      container.innerHTML = '<div class="move-list-placeholder">Play a move or load a game to begin</div>';
      return;
    }
    let html = '';
    for (let i = 0; i < moveHistory.length; i += 2) {
      const moveNum = Math.floor(i / 2) + 1;
      html += '<div class="move-row">';
      html += `<span class="move-number">${moveNum}.</span>`;
      html += `<span class="move-cell${i === currentMoveIndex ? ' active' : ''}" data-idx="${i}">${moveHistory[i].san}</span>`;
      if (i + 1 < moveHistory.length) {
        html += `<span class="move-cell${i + 1 === currentMoveIndex ? ' active' : ''}" data-idx="${i + 1}">${moveHistory[i + 1].san}</span>`;
      }
      html += '</div>';
    }
    container.innerHTML = html;
    // Click handlers
    container.querySelectorAll('.move-cell').forEach(el => {
      el.addEventListener('click', () => goToMove(parseInt(el.dataset.idx)));
    });
    // Scroll active into view
    const active = container.querySelector('.move-cell.active');
    if (active) active.scrollIntoView({ block: 'nearest' });
  }

  function goToMove(idx) {
    if (idx < 0 || idx >= moveHistory.length) return;
    currentMoveIndex = idx;
    game = new Chess(moveHistory[idx].fen);
    Board.setChess(game);
    if (moveHistory[idx].move) {
      Board.setLastMove(moveHistory[idx].move);
    }
    Board.clearSelection();
    Board.render(game);
    updateMoveList();
    triggerAnalysis();
  }

  function goToStart() {
    currentMoveIndex = -1;
    game = new Chess();
    Board.setChess(game);
    Board.setLastMove(null);
    Board.clearSelection();
    Board.render(game);
    updateMoveList();
    triggerAnalysis();
  }

  // ---- PGN ----
  function updatePGN() {
    document.getElementById('pgn-textarea').value = buildPGN();
  }

  function buildPGN() {
    const g = new Chess();
    for (const mh of moveHistory) {
      const moves = g.moves({ verbose: true });
      const match = moves.find(m => m.san === mh.san);
      if (match) g.move(match.san);
      else break;
    }
    return g.pgn();
  }

  function loadPGN(pgn) {
    const g = new Chess();
    try {
      // chess.js 0.10.x load_pgn
      const success = g.load_pgn(pgn);
      if (!success) throw new Error('Invalid PGN');
    } catch (e) {
      showToast('Failed to load PGN: ' + e.message);
      return false;
    }

    // Extract move history
    const history = g.history({ verbose: true });
    game = new Chess();
    moveHistory = [];
    currentMoveIndex = -1;

    for (const move of history) {
      game.move(move.san);
      moveHistory.push({
        fen: game.fen(),
        san: move.san,
        move: { from: move.from, to: move.to }
      });
      currentMoveIndex++;
    }

    Board.setChess(game);
    if (moveHistory.length > 0) {
      Board.setLastMove(moveHistory[moveHistory.length - 1].move);
    }
    Board.clearSelection();
    Board.render(game);
    updateMoveList();
    updatePGN();
    triggerAnalysis();

    // Try to extract player names from PGN headers
    const whiteMatch = pgn.match(/\[White\s+"([^"]+)"\]/);
    const blackMatch = pgn.match(/\[Black\s+"([^"]+)"\]/);
    if (whiteMatch) document.getElementById('white-name').textContent = whiteMatch[1];
    else document.getElementById('white-name').textContent = 'White';
    if (blackMatch) document.getElementById('black-name').textContent = blackMatch[1];
    else document.getElementById('black-name').textContent = 'Black';

    return true;
  }

  function newGame() {
    game = new Chess();
    moveHistory = [];
    currentMoveIndex = -1;
    Board.setChess(game);
    Board.setLastMove(null);
    Board.clearSelection();
    Board.render(game);
    updateMoveList();
    updatePGN();
    document.getElementById('white-name').textContent = 'White';
    document.getElementById('black-name').textContent = 'Black';
    document.getElementById('best-move-text').textContent = '—';
    document.getElementById('eval-detail-text').textContent = '—';
    document.getElementById('depth-info-text').textContent = '—';
    document.getElementById('pv-line-text').textContent = '—';
    updateEvalBar(0, '0.0');
    triggerAnalysis();
  }

  // ---- Navigation Controls ----
  document.getElementById('btn-start').addEventListener('click', goToStart);
  
  document.getElementById('btn-prev').addEventListener('click', () => {
    if (currentMoveIndex > 0) {
      goToMove(currentMoveIndex - 1);
    } else if (currentMoveIndex === 0) {
      goToStart();
    }
  });

  document.getElementById('btn-next').addEventListener('click', () => {
    if (currentMoveIndex < moveHistory.length - 1) goToMove(currentMoveIndex + 1);
  });
  
  document.getElementById('btn-end').addEventListener('click', () => {
    if (moveHistory.length > 0) goToMove(moveHistory.length - 1);
  });
  
  document.getElementById('btn-new-game').addEventListener('click', newGame);
  document.getElementById('btn-flip').addEventListener('click', () => Board.flip());

  // Keyboard nav
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (currentMoveIndex > 0) goToMove(currentMoveIndex - 1);
      else if (currentMoveIndex === 0) goToStart();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (currentMoveIndex < moveHistory.length - 1) goToMove(currentMoveIndex + 1);
    } else if (e.key === 'Home') {
      e.preventDefault(); goToStart();
    } else if (e.key === 'End') {
      e.preventDefault();
      if (moveHistory.length > 0) goToMove(moveHistory.length - 1);
    }
  });

  // Depth slider
  const depthSlider = document.getElementById('depth-slider');
  depthSlider.addEventListener('input', () => {
    const val = parseInt(depthSlider.value);
    document.getElementById('depth-value').textContent = val;
    Engine.setDepth(val);
    triggerAnalysis();
  });

  // ---- PGN Buttons ----
  document.getElementById('btn-copy-pgn').addEventListener('click', () => {
    const pgn = document.getElementById('pgn-textarea').value;
    navigator.clipboard.writeText(pgn).then(() => showToast('PGN copied!'));
  });

  document.getElementById('btn-load-pgn').addEventListener('click', () => {
    openModal('modal-load-pgn');
  });

  document.getElementById('modal-pgn-confirm').addEventListener('click', () => {
    const pgn = document.getElementById('load-pgn-input').value.trim();
    if (pgn && loadPGN(pgn)) {
      closeModal('modal-load-pgn');
      document.getElementById('load-pgn-input').value = '';
      showToast('Game loaded!');
    }
  });

  // ---- Save Game ----
  document.getElementById('btn-save-game').addEventListener('click', () => {
    if (moveHistory.length === 0) {
      showToast('No moves to save');
      return;
    }
    populateFolderSelect();
    const nameInput = document.getElementById('save-game-name');
    nameInput.value = 'Game ' + new Date().toLocaleDateString();
    openModal('modal-save-game');
    nameInput.focus();
  });

  document.getElementById('modal-save-confirm').addEventListener('click', () => {
    const name = document.getElementById('save-game-name').value.trim() || 'Untitled Game';
    const folderId = document.getElementById('save-game-folder').value;
    if (!folderId) {
      showToast('Please select or create a folder first');
      return;
    }
    const pgn = buildPGN();
    Storage.saveGame(folderId, name, pgn);
    closeModal('modal-save-game');
    showToast('Game saved!');
    if (document.getElementById('tab-my-games').classList.contains('active')) {
      renderFolders();
    }
  });

  function populateFolderSelect() {
    const select = document.getElementById('save-game-folder');
    const folders = Storage.getFolders();
    select.innerHTML = '';
    if (folders.length === 0) {
      select.innerHTML = '<option value="">No folders — create one first</option>';
      return;
    }
    folders.forEach(f => {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = f.name;
      select.appendChild(opt);
    });
  }

  // ---- Tab Navigation ----
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + tab).classList.add('active');
      if (tab === 'my-games') renderFolders();
    });
  });

  // ---- My Games Tab ----
  let activeFolderId = null;

  document.getElementById('btn-create-folder').addEventListener('click', () => {
    openModal('modal-create-folder');
    document.getElementById('folder-name-input').value = '';
    document.getElementById('folder-name-input').focus();
  });

  document.getElementById('modal-folder-confirm').addEventListener('click', () => {
    const name = document.getElementById('folder-name-input').value.trim();
    if (!name) { showToast('Please enter a folder name'); return; }
    Storage.createFolder(name);
    closeModal('modal-create-folder');
    renderFolders();
    showToast('Folder created!');
  });

  function renderFolders() {
    const container = document.getElementById('folders-list');
    const folders = Storage.getFolders();
    if (folders.length === 0) {
      container.innerHTML = '<div class="folder-placeholder">No folders yet. Create one to start organizing your games.</div>';
      return;
    }
    container.innerHTML = '';
    folders.forEach(f => {
      const games = Storage.getGamesByFolder(f.id);
      const el = document.createElement('div');
      el.className = 'folder-item' + (f.id === activeFolderId ? ' active' : '');
      el.innerHTML = `
        <span class="folder-icon">📁</span>
        <span class="folder-name">${escHtml(f.name)}</span>
        <span class="folder-count">${games.length}</span>
        <button class="folder-delete" title="Delete folder">&times;</button>
      `;
      el.addEventListener('click', (e) => {
        if (e.target.classList.contains('folder-delete')) return;
        activeFolderId = f.id;
        renderFolders();
        renderGames(f.id, f.name);
      });
      el.querySelector('.folder-delete').addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm('Delete folder "' + f.name + '" and all its games?')) {
          Storage.deleteFolder(f.id);
          if (activeFolderId === f.id) {
            activeFolderId = null;
            document.getElementById('games-list').innerHTML = '<div class="games-placeholder"><p>Select a folder to view saved games</p></div>';
            document.getElementById('games-panel-title').textContent = 'Select a folder';
            document.getElementById('game-count').textContent = '';
          }
          renderFolders();
          showToast('Folder deleted');
        }
      });
      container.appendChild(el);
    });
  }

  function renderGames(folderId, folderName) {
    const container = document.getElementById('games-list');
    const games = Storage.getGamesByFolder(folderId);
    document.getElementById('games-panel-title').textContent = folderName;
    document.getElementById('game-count').textContent = games.length + ' game' + (games.length !== 1 ? 's' : '');

    if (games.length === 0) {
      container.innerHTML = '<div class="games-placeholder"><p>No games in this folder yet</p></div>';
      return;
    }
    container.innerHTML = '';
    games.forEach(g => {
      const date = new Date(g.savedAt);
      const el = document.createElement('div');
      el.className = 'game-item';
      el.innerHTML = `
        <span class="game-icon">♟</span>
        <div class="game-info">
          <div class="game-name">${escHtml(g.name)}</div>
          <div class="game-date">${date.toLocaleDateString()} ${date.toLocaleTimeString()}</div>
        </div>
        <button class="game-delete" title="Delete game">&times;</button>
      `;
      el.addEventListener('click', (e) => {
        if (e.target.classList.contains('game-delete')) return;
        loadPGN(g.pgn);
        // Switch to board tab
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        document.getElementById('nav-board').classList.add('active');
        document.getElementById('tab-board').classList.add('active');
        showToast('Game loaded for analysis');
      });
      el.querySelector('.game-delete').addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm('Delete this game?')) {
          Storage.deleteGame(g.id);
          renderGames(folderId, folderName);
          renderFolders();
          showToast('Game deleted');
        }
      });
      container.appendChild(el);
    });
  }

  // ---- Search Tab ----
  const yearSelect = document.getElementById('search-year');
  const currentYear = new Date().getFullYear();
  for (let y = currentYear; y >= 2007; y--) {
    const opt = document.createElement('option');
    opt.value = y; opt.textContent = y;
    yearSelect.appendChild(opt);
  }
  // Default to current month/year
  document.getElementById('search-month').value = String(new Date().getMonth() + 1).padStart(2, '0');
  yearSelect.value = currentYear;

  let searchUsername = '';
  document.getElementById('btn-search').addEventListener('click', doSearch);
  document.getElementById('search-username').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doSearch();
  });

  async function doSearch() {
    const username = document.getElementById('search-username').value.trim();
    const month = document.getElementById('search-month').value;
    const year = document.getElementById('search-year').value;

    if (!username) { showToast('Enter a username'); return; }
    if (!month || !year) { showToast('Select month and year'); return; }

    searchUsername = username;
    const container = document.getElementById('search-results');
    container.innerHTML = '<div class="search-loading"><div class="spinner"></div><p>Searching games...</p></div>';
    document.getElementById('btn-search').disabled = true;

    try {
      const games = await ChessComSearch.fetchGames(username, year, month);
      renderSearchResults(games, username);
    } catch (err) {
      container.innerHTML = `<div class="search-placeholder"><h3>Error</h3><p>${escHtml(err.message)}</p></div>`;
    } finally {
      document.getElementById('btn-search').disabled = false;
    }
  }

  function renderSearchResults(games, username) {
    const container = document.getElementById('search-results');
    if (games.length === 0) {
      container.innerHTML = '<div class="search-placeholder"><h3>No games found</h3><p>Try a different month or year</p></div>';
      return;
    }
    container.innerHTML = '';
    games.forEach(rawGame => {
      const g = ChessComSearch.parseGame(rawGame, username);
      if (!g.pgn) return;
      const el = document.createElement('div');
      el.className = 'search-result-item';
      el.innerHTML = `
        <div class="result-players">
          <div class="result-white">⬜ <span>${escHtml(g.white)}</span> (${g.whiteRating})</div>
          <div class="result-vs">vs</div>
          <div class="result-black">⬛ <span>${escHtml(g.black)}</span> (${g.blackRating})</div>
        </div>
        <div class="result-meta">
          <div class="result-result ${g.resultClass}">${g.result}</div>
          <div class="result-date">${g.date}</div>
          <div class="result-time">${g.timeControl} ${g.timeClass}</div>
        </div>
      `;
      el.addEventListener('click', () => {
        loadPGN(g.pgn);
        // Switch to board
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        document.getElementById('nav-board').classList.add('active');
        document.getElementById('tab-board').classList.add('active');
        showToast('Game loaded for analysis');
      });
      container.appendChild(el);
    });
  }

  // ---- Modal Helpers ----
  function openModal(id) {
    document.getElementById(id).classList.add('active');
  }
  function closeModal(id) {
    document.getElementById(id).classList.remove('active');
  }

  // Close buttons
  document.querySelectorAll('.modal-close, [id$="-cancel"]').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.closest('.modal-overlay').classList.remove('active');
    });
  });
  // Close on overlay click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.remove('active');
    });
  });

  // ---- Toast ----
  let toastTimeout;
  function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.remove('show'), 2500);
  }

  // ---- Utility ----
  function escHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  // Expose for global access
  window.ChessMindApp = { loadPGN, newGame, showToast };
});
