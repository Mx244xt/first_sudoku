// 保存済みのテーマ（ダークモード）を描画前に適用する。
// ちらつきを避けるため、両画面の <head> で最初に読み込む。
(function () {
  try {
    if (localStorage.getItem('sudoku-theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {
    // テーマが適用できなくてもゲーム自体には影響しない
  }
})();
