// トップ画面に、途中保存の再開リンクとクリア統計を表示する
(function () {
  const DIFFICULTY_NAMES = {
    '1': 'demo',
    '30': 'イージー',
    '40': 'ノーマル',
    '50': 'ハード',
    '55': 'エキスパート'
  };

  function formatTime(sec) {
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const seconds = sec % 60;
    const pad = (n) => n.toString().padStart(2, '0');
    return pad(hours) + ':' + pad(minutes) + ':' + pad(seconds);
  }

  try {
    const saveRaw = localStorage.getItem('sudoku-progress');
    if (saveRaw) {
      const save = JSON.parse(saveRaw);
      const resume = document.getElementById('resumeInfo');
      if (resume && save && save.difficulty) {
        const filled = save.values ? Object.keys(save.values).length : 0;
        const name = DIFFICULTY_NAMES[ String(save.difficulty) ] || save.difficulty;
        const link = document.createElement('a');
        link.href = './sudoku.html?value=' + save.difficulty;
        link.textContent = 'つづきからプレイ（' + name + '・入力済み ' + filled + ' マス）';
        resume.appendChild(link);
        resume.style.display = 'block';
      }
    }

    const statsRaw = localStorage.getItem('sudoku-stats');
    if (statsRaw) {
      const stats = JSON.parse(statsRaw);
      const lines = [];
      const keys = [ '30', '40', '50', '55' ];
      for (let i = 0; i < keys.length; i++) {
        const key = keys[ i ];
        const clears = stats.clears && stats.clears[ key ];
        if (clears) {
          let line = DIFFICULTY_NAMES[ key ] + '：クリア ' + clears + ' 回';
          if (stats.bestTimes && stats.bestTimes[ key ]) {
            line += '／ベスト ' + formatTime(stats.bestTimes[ key ]);
          }
          lines.push(line);
        }
      }
      const statsEl = document.getElementById('statsInfo');
      if (statsEl && lines.length > 0) {
        statsEl.textContent = lines.join('　');
        statsEl.style.display = 'block';
      }
    }
  } catch (e) {
    // 表示できなくてもゲーム自体には影響しない
  }
})();
