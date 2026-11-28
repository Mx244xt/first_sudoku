// 数独（sudoku.html）の jsdom 統合テスト。
// ブラウザの <script> 順に全スクリプトを連結して評価し、
// グローバルスコープの共有（let/const の跨ぎ参照）を再現する。
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const SRC = path.join(__dirname, '..', 'src');
const HTML = fs.readFileSync(path.join(SRC, 'sudoku.html'), 'utf8');
const SCRIPT_FILES = [
  'theme.js',
  'problemGeneration.js',
  'initialSetting.js',
  'clickEvent.js',
  'confetti.js',
  'timerEvent.js'
];
const ALL_SCRIPTS = SCRIPT_FILES
  .map((name) => fs.readFileSync(path.join(SRC, 'js', name), 'utf8'))
  .join('\n;\n');

// ゲーム内タイマーの setInterval がプロセスを生かし続けるため、
// 生成した window はテスト終了時に全て閉じる
const openWindows = [];
after(() => {
  openWindows.forEach((window) => window.close());
});

function loadGame(query, preset) {
  const dom = new JSDOM(HTML, {
    url: 'https://localhost/sudoku.html?' + (query || 'value=30'),
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const { window } = dom;
  openWindows.push(window);
  // jsdom には Canvas 実装がないため、紙吹雪の描画先だけスタブする
  window.HTMLCanvasElement.prototype.getContext = function () {
    return {
      fillStyle: '',
      clearRect() {},
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      scale() {},
      fillRect() {}
    };
  };
  // 紙吹雪のアニメーションは1フレームだけ進める（無限ループ防止）
  let rafUsed = false;
  window.requestAnimationFrame = (cb) => {
    if (!rafUsed) {
      rafUsed = true;
      cb(window.performance.now());
    }
    return 1;
  };
  if (preset) {
    preset(window);
  }
  window.eval(ALL_SCRIPTS);
  window.document.dispatchEvent(
    new window.Event('DOMContentLoaded', { bubbles: true })
  );
  return window;
}

function emptyCells(window) {
  return Array.from(window.document.querySelectorAll('.cell')).filter(
    (cell) => !cell.getAttribute('data-value')
  );
}

function fillSelectedCell(window) {
  const cell = emptyCells(window)[ 0 ];
  cell.click();
  const answer = cell.getAttribute('data-ans');
  window.document.getElementById('panelNo.' + answer).click();
  return cell;
}

test('盤面が81マス生成され、初期表示セルに data-given が付く', () => {
  const window = loadGame('value=30');
  const cells = window.document.querySelectorAll('.cell');
  assert.equal(cells.length, 81);
  const givens = window.document.querySelectorAll('.cell[data-given="true"]');
  assert.ok(givens.length > 0);
  assert.ok(emptyCells(window).length > 0);
});

test('生成される問題の解は1つだけ（一意性）', () => {
  const window = loadGame('value=30');
  const board = window.problemGeneration('30');
  const puzzleCopy = JSON.parse(JSON.stringify(board[ 1 ]));
  assert.equal(window.countSolutions(puzzleCopy, 2), 1);
});

test('正解を入力するとセルに値が入り、途中保存される', () => {
  const window = loadGame('value=30');
  const cell = fillSelectedCell(window);
  assert.equal(cell.getAttribute('data-value'), cell.getAttribute('data-ans'));
  const save = JSON.parse(window.localStorage.getItem('sudoku-progress'));
  assert.equal(save.values[ cell.getAttribute('id') ], cell.getAttribute('data-ans'));
});

test('メモモードでは数字がメモとして表示される', () => {
  const window = loadGame('value=30');
  window.document.getElementById('memoToggle').click();
  const cell = emptyCells(window)[ 0 ];
  cell.click();
  window.document.getElementById('panelNo.5').click();
  assert.equal(cell.getAttribute('data-value'), null);
  assert.ok(cell.querySelector('.memo-grid'));
});

test('Undoで入力が巻き戻り、消しゴムでも消える', () => {
  const window = loadGame('value=30');
  const cell = fillSelectedCell(window);
  window.document.getElementById('undoButton').click();
  assert.equal(cell.getAttribute('data-value'), null);

  const cell2 = fillSelectedCell(window);
  cell2.click();
  window.document.getElementById('eraseButton').click();
  assert.equal(cell2.getAttribute('data-value'), null);
});

test('ポーズ中は盤面カバーが有効になり、入力を受け付けない', () => {
  const window = loadGame('value=30');
  window.document.getElementById('pauseTime').click();
  assert.ok(window.document.body.classList.contains('board-paused'));

  const cell = emptyCells(window)[ 0 ];
  cell.click();
  const answer = cell.getAttribute('data-ans');
  window.document.getElementById('panelNo.' + answer).click();
  assert.equal(cell.getAttribute('data-value'), null);

  // カバーのタップ（再開ボタン経由）で解除され、入力できるようになる
  window.document.getElementById('startTime').click();
  assert.ok(!window.document.body.classList.contains('board-paused'));
  window.document.getElementById('panelNo.' + answer).click();
  assert.equal(cell.getAttribute('data-value'), answer);
});

test('置き切った数字キーは空白にならず exhausted クラスで薄く表示される', () => {
  // demo（除去1マス）は読み込み時点で8つの数字が置き切り状態になる
  const window = loadGame('value=1');
  const exhausted = window.document.querySelectorAll('.panel.exhausted');
  assert.equal(exhausted.length, 8);
  exhausted.forEach((panel) => {
    assert.notEqual(panel.textContent, '');
  });
});

test('使い切った数字キーを押してもミスにならない', () => {
  const window = loadGame('value=1');
  const cell = emptyCells(window)[ 0 ];
  cell.click();
  const usedPanel = window.document.querySelector('.panel.exhausted');
  usedPanel.click();
  assert.equal(window.document.getElementById('miss').textContent, '');
  assert.equal(cell.getAttribute('data-value'), null);
});

test('クリアすると紙吹雪と完了ダイアログが出て、統計が記録される', () => {
  const window = loadGame('value=1');
  const cell = fillSelectedCell(window);
  assert.equal(cell.getAttribute('data-value'), cell.getAttribute('data-ans'));

  const dialog = window.document.getElementById('finish-dialog');
  assert.equal(dialog.hidden, false);
  assert.equal(
    window.document.getElementById('finish-difficulty').textContent,
    'demo'
  );
  assert.equal(window.document.getElementById('finish-miss').textContent, '0');
  assert.match(
    window.document.getElementById('finish-time').textContent,
    /^\d{2}:\d{2}:\d{2}$/
  );
  // 紙吹雪の Canvas が生成されている（桜の petal は出ない）
  assert.ok(window.document.querySelector('canvas.confetti-canvas'));
  assert.equal(window.document.querySelector('.petal'), null);
  // 全ての数字キーが exhausted になり、数字は残っている
  const panels = window.document.querySelectorAll('.panel');
  assert.equal(panels.length, 9);
  panels.forEach((panel) => {
    assert.ok(panel.classList.contains('exhausted'));
    assert.notEqual(panel.textContent, '');
  });
  // 統計と途中保存の後片付け
  const stats = JSON.parse(window.localStorage.getItem('sudoku-stats'));
  assert.equal(stats.clears[ '1' ], 1);
  assert.equal(window.localStorage.getItem('sudoku-progress'), null);
});

test('完了ダイアログに「次の問題」ボタンとトップへのリンクがある', () => {
  const window = loadGame('value=30');
  assert.ok(window.document.getElementById('finish-next'));
  const top = window.document.getElementById('finish-top');
  assert.ok(top.getAttribute('href').endsWith('index.html'));
});

test('レイアウトCSS：ゲームエリア幅の統一とボタンの折り返し防止', () => {
  const css = fs.readFileSync(path.join(SRC, 'css', 'sudoku.css'), 'utf8');
  assert.match(css, /--game-width/);
  assert.match(css, /#subPanel-container\s*\{[^}]*width:\s*var\(--game-width\)/);
  assert.match(css, /#inputPanel-container\s*\{[^}]*width:\s*var\(--game-width\)/);
  assert.match(css, /\.subPanel\s*\{[^}]*white-space:\s*nowrap/);
  assert.match(css, /\.panel\.exhausted/);
  assert.match(css, /body\.board-paused #pause-cover/);
  const finishCss = fs.readFileSync(path.join(SRC, 'css', 'finish.css'), 'utf8');
  assert.match(finishCss, /\.confetti-canvas/);
  assert.match(finishCss, /\.finish-dialog/);
  assert.ok(!fs.existsSync(path.join(SRC, 'js', 'cherryBlossom.js')));
  assert.ok(!HTML.includes('cherryBlossom'));
  assert.ok(HTML.includes('confetti.js'));
});
