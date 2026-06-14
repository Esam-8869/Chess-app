// ========== Storage Module (localStorage) ==========
const Storage = {
  FOLDERS_KEY: 'chessmind_folders',
  GAMES_KEY: 'chessmind_games',

  getFolders() {
    try {
      return JSON.parse(localStorage.getItem(this.FOLDERS_KEY)) || [];
    } catch { return []; }
  },

  saveFolders(folders) {
    localStorage.setItem(this.FOLDERS_KEY, JSON.stringify(folders));
  },

  createFolder(name) {
    const folders = this.getFolders();
    const folder = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      name,
      createdAt: new Date().toISOString()
    };
    folders.unshift(folder);
    this.saveFolders(folders);
    return folder;
  },

  deleteFolder(folderId) {
    let folders = this.getFolders();
    folders = folders.filter(f => f.id !== folderId);
    this.saveFolders(folders);
    // Also delete games in this folder
    let games = this.getGames();
    games = games.filter(g => g.folderId !== folderId);
    this.saveGames(games);
  },

  getGames() {
    try {
      return JSON.parse(localStorage.getItem(this.GAMES_KEY)) || [];
    } catch { return []; }
  },

  saveGames(games) {
    localStorage.setItem(this.GAMES_KEY, JSON.stringify(games));
  },

  getGamesByFolder(folderId) {
    return this.getGames()
      .filter(g => g.folderId === folderId)
      .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
  },

  saveGame(folderId, name, pgn) {
    const games = this.getGames();
    const game = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      folderId,
      name,
      pgn,
      savedAt: new Date().toISOString()
    };
    games.unshift(game);
    this.saveGames(games);
    return game;
  },

  deleteGame(gameId) {
    let games = this.getGames();
    games = games.filter(g => g.id !== gameId);
    this.saveGames(games);
  }
};
