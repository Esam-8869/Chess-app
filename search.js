// ========== Chess.com Search Module ==========
const ChessComSearch = {
  async fetchGames(username, year, month) {
    const url = `https://api.chess.com/pub/player/${username.toLowerCase()}/games/${year}/${month}`;
    const response = await fetch(url, {
      headers: { 'Accept': 'application/json' }
    });
    if (!response.ok) {
      if (response.status === 404) throw new Error('Player not found');
      throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    return (data.games || []).reverse(); // newest first
  },

  async fetchArchives(username) {
    const url = `https://api.chess.com/pub/player/${username.toLowerCase()}/games/archives`;
    const response = await fetch(url, {
      headers: { 'Accept': 'application/json' }
    });
    if (!response.ok) {
      if (response.status === 404) throw new Error('Player not found');
      throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    return data.archives || [];
  },

  parseGame(game, searchUsername) {
    const white = game.white?.username || 'Unknown';
    const black = game.black?.username || 'Unknown';
    const whiteRating = game.white?.rating || '?';
    const blackRating = game.black?.rating || '?';
    const timeControl = game.time_control || 'Unknown';
    const timeClass = game.time_class || '';
    const endTime = game.end_time ? new Date(game.end_time * 1000) : null;
    const pgn = game.pgn || '';

    let result = '';
    let resultClass = '';
    const uLower = searchUsername.toLowerCase();
    if (game.white?.result === 'win' || game.black?.result === 'win') {
      const winner = game.white?.result === 'win' ? white : black;
      if (winner.toLowerCase() === uLower) {
        result = 'Win'; resultClass = 'win';
      } else {
        result = 'Loss'; resultClass = 'loss';
      }
    } else {
      result = 'Draw'; resultClass = 'draw';
    }

    const formatTC = (tc) => {
      if (!tc) return '';
      const parts = tc.split('+');
      const base = parseInt(parts[0]);
      const inc = parts[1] ? parseInt(parts[1]) : 0;
      const mins = Math.floor(base / 60);
      if (inc > 0) return `${mins}+${inc}`;
      return `${mins} min`;
    };

    return {
      white, black, whiteRating, blackRating,
      timeControl: formatTC(timeControl),
      timeClass,
      date: endTime ? endTime.toLocaleDateString() : '',
      result, resultClass, pgn
    };
  }
};
