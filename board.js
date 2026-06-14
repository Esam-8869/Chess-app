// ========== Board Rendering Module ==========
const Board = {
  element: null,
  flipped: false,
  selectedSquare: null,
  legalMoves: [],
  lastMove: null,
  onMove: null, // callback(from, to, promotion)
  _currentChess: null,

  init(elementId, onMove) {
    this.element = document.getElementById(elementId);
    this.onMove = onMove;
    this._createSquares();
  },

  _createSquares() {
    this.element.innerHTML = '';
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const sq = document.createElement('div');
        const r = this.flipped ? 7 - row : row;
        const c = this.flipped ? 7 - col : col;
        const file = String.fromCharCode(97 + c);
        const rank = 8 - r;
        const sqName = file + rank;
        const isLight = (r + c) % 2 === 0;

        sq.className = 'square ' + (isLight ? 'light' : 'dark');
        sq.dataset.square = sqName;

        // Piece container
        const pieceContainer = document.createElement('div');
        pieceContainer.className = 'piece-container';
        sq.appendChild(pieceContainer);

        // Legal move indicator
        const legalIndicator = document.createElement('div');
        legalIndicator.className = 'legal-indicator';
        sq.appendChild(legalIndicator);

        // Coordinates inside the square (Lichess/Chess.com style)
        // Render rank numbers on the leftmost column
        if (col === 0) {
          const rankSpan = document.createElement('span');
          rankSpan.className = 'coordinate rank';
          rankSpan.textContent = rank;
          sq.appendChild(rankSpan);
        }
        // Render file letters on the bottom row
        if (row === 7) {
          const fileSpan = document.createElement('span');
          fileSpan.className = 'coordinate file';
          fileSpan.textContent = file;
          sq.appendChild(fileSpan);
        }

        // Event listeners
        sq.addEventListener('click', () => this._onSquareClick(sqName));

        // Drag and drop events on square
        sq.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        });

        sq.addEventListener('dragenter', (e) => {
          e.preventDefault();
          if (this.legalMoves.includes(sqName)) {
            sq.classList.add('drag-hover');
          }
        });

        sq.addEventListener('dragleave', () => {
          sq.classList.remove('drag-hover');
        });

        sq.addEventListener('drop', (e) => {
          e.preventDefault();
          sq.classList.remove('drag-hover');
          this._onDrop(e, sqName);
        });

        this.element.appendChild(sq);
      }
    }
  },

  render(chess) {
    const board = chess.board();
    const inCheck = chess.in_check();
    const turn = chess.turn();

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const r = this.flipped ? 7 - row : row;
        const c = this.flipped ? 7 - col : col;
        const file = String.fromCharCode(97 + c);
        const rank = 8 - r;
        const sqName = file + rank;
        const sqEl = this.element.children[row * 8 + col];
        const piece = board[r][c];
        const isLight = (r + c) % 2 === 0;

        // Reset class list
        sqEl.className = 'square ' + (isLight ? 'light' : 'dark');

        // Highlight selected
        if (this.selectedSquare === sqName) {
          sqEl.classList.add('selected');
        }

        // Highlight last move
        if (this.lastMove && (this.lastMove.from === sqName || this.lastMove.to === sqName)) {
          sqEl.classList.add('last-move');
        }

        // Highlight check
        if (inCheck && piece && piece.type === 'k' && piece.color === turn) {
          sqEl.classList.add('check');
        }

        // Highlight legal move indicators
        if (this.legalMoves.includes(sqName)) {
          sqEl.classList.add('legal-move');
        }

        if (piece) {
          sqEl.classList.add('has-piece');
        }

        // Piece rendering inside piece-container
        const container = sqEl.querySelector('.piece-container');
        if (piece) {
          const pieceCode = piece.color + piece.type.toUpperCase(); // e.g. wP, bK
          let img = container.querySelector('img');
          if (!img || img.dataset.piece !== pieceCode) {
            container.innerHTML = '';
            img = document.createElement('img');
            img.className = 'piece';
            img.src = `https://lichess1.org/assets/piece/cburnett/${pieceCode}.svg`;
            img.alt = `${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}`;
            img.dataset.piece = pieceCode;
            img.draggable = true;

            // Piece drag events
            img.addEventListener('dragstart', (e) => {
              this._onDragStart(e, sqName);
            });
            img.addEventListener('dragend', (e) => {
              this._onDragEnd(e);
            });

            container.appendChild(img);
          }
        } else {
          container.innerHTML = '';
        }
      }
    }
  },

  _onSquareClick(sqName) {
    if (this.selectedSquare) {
      // Attempt move
      if (this.legalMoves.includes(sqName)) {
        const from = this.selectedSquare;
        const to = sqName;
        // Check for promotion
        let promotion = null;
        if (this._isPromotion(from, to)) {
          promotion = prompt('Promote to (q/r/b/n):', 'q') || 'q';
          promotion = promotion.toLowerCase();
          if (!['q', 'r', 'b', 'n'].includes(promotion)) promotion = 'q';
        }
        this.selectedSquare = null;
        this.legalMoves = [];
        if (this.onMove) this.onMove(from, to, promotion);
      } else {
        // Select new piece or deselect
        this.selectedSquare = null;
        this.legalMoves = [];
        this._trySelect(sqName);
      }
    } else {
      this._trySelect(sqName);
    }
  },

  _trySelect(sqName) {
    if (this._currentChess) {
      const moves = this._currentChess.moves({ square: sqName, verbose: true });
      if (moves.length > 0) {
        this.selectedSquare = sqName;
        this.legalMoves = moves.map(m => m.to);
        this.render(this._currentChess);
        return;
      }
    }
    this.selectedSquare = null;
    this.legalMoves = [];
    if (this._currentChess) this.render(this._currentChess);
  },

  _isPromotion(from, to) {
    if (!this._currentChess) return false;
    const moves = this._currentChess.moves({ square: from, verbose: true });
    return moves.some(m => m.to === to && m.promotion);
  },

  _onDragStart(e, sqName) {
    e.dataTransfer.setData('text/plain', sqName);
    e.dataTransfer.effectAllowed = 'move';

    const sqEl = e.target.closest('.square');
    if (sqEl) {
      sqEl.classList.add('dragging');
    }

    // Delay selection update slightly to let browser draw drag image of the unmutated piece
    setTimeout(() => {
      this._trySelect(sqName);
    }, 0);
  },

  _onDragEnd(e) {
    this.element.querySelectorAll('.square').forEach(sq => {
      sq.classList.remove('dragging');
      sq.classList.remove('drag-hover');
    });
  },

  _onDrop(e, destSq) {
    const srcSq = e.dataTransfer.getData('text/plain');
    if (srcSq && this.legalMoves.includes(destSq)) {
      const from = srcSq;
      const to = destSq;
      let promotion = null;
      if (this._isPromotion(from, to)) {
        promotion = prompt('Promote to (q/r/b/n):', 'q') || 'q';
        promotion = promotion.toLowerCase();
        if (!['q', 'r', 'b', 'n'].includes(promotion)) promotion = 'q';
      }
      this.selectedSquare = null;
      this.legalMoves = [];
      if (this.onMove) this.onMove(from, to, promotion);
    } else {
      this.selectedSquare = null;
      this.legalMoves = [];
      if (this._currentChess) this.render(this._currentChess);
    }
  },

  setChess(chess) {
    this._currentChess = chess;
  },

  flip() {
    this.flipped = !this.flipped;
    this._createSquares();
    if (this._currentChess) this.render(this._currentChess);
  },

  setLastMove(move) {
    this.lastMove = move;
  },

  clearSelection() {
    this.selectedSquare = null;
    this.legalMoves = [];
  }
};
