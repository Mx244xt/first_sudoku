let answer;
let cellNo;
let missCounter = 0;
let init = true;
let saveCell;
let areaHighlightOff = true;
let highlightSameNumberOff = true;
let json = localStorage.getItem('board');
let board = JSON.parse(json);
let clickedElement;

// ハイライト色はダークモードに合わせて切り替える
let LINE_COLOR = "#E4E6F3";
let CELL_COLOR = "#B9DEF8";
const MISS_COLOR = '#f7c1ca';
const MISS_TEXT_COLOR = '#FF0000';
let ANSWER_COLOR = '#4f7ca1';

function applyThemeColors() {
  const dark = document.documentElement.classList.contains('dark');
  LINE_COLOR = dark ? "#3a4157" : "#E4E6F3";
  CELL_COLOR = dark ? "#2f5d7d" : "#B9DEF8";
  ANSWER_COLOR = dark ? '#8fc3e8' : '#4f7ca1';
}

const targetElements = document.getElementsByClassName('cell');

// セルに入力済みの数字（初期表示・正解入力）は data-value で管理する。
// メモ表示を子要素として描画しても textContent に混ざらないようにするため。
function getCellValue(element) {
  return element.getAttribute('data-value') || '';
}

// メモ機能の状態（セルID -> メモ数字のSet）
let memoMode = false;
const memoMap = {};

function renderMemos(cell) {
  const old = cell.querySelector('.memo-grid');
  if (old) old.remove();
  const memos = memoMap[ cell.getAttribute('id') ];
  if (!memos || memos.size === 0 || getCellValue(cell) !== '') return;
  const grid = document.createElement('div');
  grid.classList.add('memo-grid');
  for (let i = 1; i <= 9; i++) {
    const slot = document.createElement('span');
    slot.textContent = memos.has(i) ? i : '';
    grid.appendChild(slot);
  }
  cell.appendChild(grid);
}

function toggleMemo(cell, num) {
  num = Number(num);
  const id = cell.getAttribute('id');
  if (!memoMap[ id ]) memoMap[ id ] = new Set();
  if (memoMap[ id ].has(num)) {
    memoMap[ id ].delete(num);
  } else {
    memoMap[ id ].add(num);
  }
  renderMemos(cell);
}

function clearMemos(cell) {
  delete memoMap[ cell.getAttribute('id') ];
  renderMemos(cell);
}

// 正解が入った数字を、同じ行・列・ブロックのメモから取り除く
function removeMemoFromPeers(cell, num) {
  num = Number(num);
  const CLASS_LIST = cell.classList;
  for (let i = 0; i < targetElements.length; i++) {
    const ELEMENT = targetElements[ i ];
    if (ELEMENT === cell) continue;
    let sameArea = false;
    for (let k = 1; k <= 3; k++) {
      if (ELEMENT.classList.contains(CLASS_LIST[ k ])) sameArea = true;
    }
    if (!sameArea) continue;
    const memos = memoMap[ ELEMENT.getAttribute('id') ];
    if (memos && memos.has(num)) {
      memos.delete(num);
      renderMemos(ELEMENT);
    }
  }
}

// Undo用に、操作直前の盤面（入力値・メモ・ミス数）を丸ごと控える。
// 1手ごとの差分管理より単純で、メモの自動消去なども確実に巻き戻せる。
const historyStack = [];
const HISTORY_LIMIT = 200;

function captureState() {
  const values = {};
  for (let i = 0; i < targetElements.length; i++) {
    const ELEMENT = targetElements[ i ];
    const VALUE = getCellValue(ELEMENT);
    // 初期表示の数字は盤面データ側で持っているので、控えには含めない
    if (VALUE !== '' && ELEMENT.getAttribute('data-given') !== 'true') {
      values[ ELEMENT.getAttribute('id') ] = VALUE;
    }
  }
  const memos = {};
  for (const ID in memoMap) {
    memos[ ID ] = Array.from(memoMap[ ID ]);
  }
  return { values: values, memos: memos, miss: missCounter };
}

function applyState(state) {
  for (const ID in memoMap) {
    delete memoMap[ ID ];
  }
  for (const ID in state.memos) {
    memoMap[ ID ] = new Set(state.memos[ ID ]);
  }
  for (let i = 0; i < targetElements.length; i++) {
    const ELEMENT = targetElements[ i ];
    if (ELEMENT.getAttribute('data-given') !== 'true') {
      const VALUE = state.values[ ELEMENT.getAttribute('id') ] || '';
      if (VALUE !== '') {
        ELEMENT.textContent = VALUE;
        ELEMENT.setAttribute('data-value', VALUE);
        ELEMENT.style.color = ANSWER_COLOR;
      } else {
        ELEMENT.textContent = '';
        ELEMENT.removeAttribute('data-value');
        ELEMENT.style.color = '';
      }
    }
    renderMemos(ELEMENT);
  }
  missCounter = state.miss;
  document.getElementById('miss').textContent = missCounter > 0 ? "miss: " + missCounter : "";
}

function pushHistory() {
  historyStack.push(captureState());
  if (historyStack.length > HISTORY_LIMIT) {
    historyStack.shift();
  }
  updateUndoButton();
}

function updateUndoButton() {
  const undoButton = document.getElementById('undoButton');
  if (undoButton) {
    undoButton.disabled = historyStack.length === 0;
  }
}

function undoLastAction() {
  if (document.body.classList.contains('board-paused')) {
    return;
  }
  if (historyStack.length === 0) {
    return;
  }
  const state = historyStack.pop();
  applyState(state);
  if (clickedElement) {
    colorizeSelection(clickedElement);
  }
  targetCount();
  updateUndoButton();
  saveProgress();
}

// 消しゴム：選択中のセルに入れた数字やメモを取り消す（初期表示の数字は消せない）
function eraseCell() {
  if (document.body.classList.contains('board-paused')) {
    return;
  }
  if (!clickedElement) {
    return;
  }
  if (clickedElement.getAttribute('data-given') === 'true') {
    return;
  }
  const ID = clickedElement.getAttribute('id');
  const hasValue = getCellValue(clickedElement) !== '';
  const hasMemo = memoMap[ ID ] && memoMap[ ID ].size > 0;
  if (!hasValue && !hasMemo) {
    return;
  }
  pushHistory();
  if (hasValue) {
    clickedElement.textContent = '';
    clickedElement.removeAttribute('data-value');
    clickedElement.style.color = '';
  }
  clearMemos(clickedElement);
  colorizeSelection(clickedElement);
  targetCount();
  saveProgress();
}

// ===== 途中保存（localStorage）とクリア統計 =====
const SAVE_KEY = 'sudoku-progress';
const STATS_KEY = 'sudoku-stats';
let statsRecorded = false;

// 操作のたびに、問題・入力値・メモ・ミス数・経過時間を保存する
function saveProgress() {
  if (statsRecorded) {
    return;
  }
  try {
    const state = captureState();
    state.difficulty = difficulty;
    state.board = board;
    state.elapsed = elapsedTime;
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    // 保存に失敗してもゲーム自体は続行する
  }
}

function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {
    // 何もしない
  }
}

// クリア時に統計（クリア回数とベストタイム）を記録し、途中保存を消す
function recordStats() {
  if (statsRecorded) {
    return;
  }
  statsRecorded = true;
  try {
    const raw = localStorage.getItem(STATS_KEY);
    const stats = raw ? JSON.parse(raw) : { clears: {}, bestTimes: {} };
    const KEY = String(difficulty);
    stats.clears[ KEY ] = (stats.clears[ KEY ] || 0) + 1;
    if (!stats.bestTimes[ KEY ] || elapsedTime < stats.bestTimes[ KEY ]) {
      stats.bestTimes[ KEY ] = elapsedTime;
    }
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch (e) {
    // 保存に失敗してもゲーム自体は続行する
  }
  clearSave();
}

// 開き直したときは、保存済みの入力値・メモ・ミス数・経過時間を盤面に戻す
function restoreProgress() {
  const data = window.__sudokuRestore;
  if (!data) {
    return;
  }
  window.__sudokuRestore = null;
  applyState({
    values: data.values || {},
    memos: data.memos || {},
    miss: data.miss || 0
  });
  if (data.elapsed) {
    elapsedTime = data.elapsed;
  }
  if (clickedElement) {
    colorizeSelection(clickedElement);
  }
}
window.addEventListener('DOMContentLoaded', () => {
  restoreProgress();
});

const body = document.body;
const sideMenu = document.getElementsByClassName('side_menu');
const closeButton = document.getElementsByClassName("close_button");
const modal = document.querySelector(".modal");

function initialization() {
  window.addEventListener('DOMContentLoaded', () => {
    targetCount();
  });
}
initialization();

function sideMenuEvent() {
  for (let i = 0; i < closeButton.length; i++) {
    closeButton[ i ].addEventListener('click', () => {
      for (let i = 0; i < sideMenu.length; i++) {
        sideMenu[ i ].classList.toggle('close');
        modal.classList.toggle("modal_open");
      }
    });
  }
}
sideMenuEvent();

document.addEventListener("click", (e) => {
  if (e.target == modal) {
    modal.classList.toggle("modal_open");
    sideMenu[ 0 ].classList.toggle('close');
  }
});

const switchOuter = document.querySelector(".switch_outer");
const toggleSwitch = document.querySelector(".toggle_switch");

switchOuter.addEventListener("click", () => {
  switchOuter.classList.toggle("active");
  toggleSwitch.classList.toggle("active");
});

function highlightSameNumFlag() {
  let highlightSameNumFlag = document.getElementById('highlightSameNumber');
  highlightSameNumFlag.addEventListener('change', () => {
    console.log(highlightSameNumFlag.checked);
    if (highlightSameNumFlag.checked) {
      highlightSameNumberOff = true;
    } else {
      highlightSameNumberOff = false;
    }
    colorizeSelection(clickedElement);
  });
}
highlightSameNumFlag();

// ダークモード切替（設定は端末に保存され、トップ画面にも反映される）
function darkModeEvent() {
  const darkModeInput = document.getElementById('darkMode');
  if (!darkModeInput) return;
  darkModeInput.checked = document.documentElement.classList.contains('dark');
  applyThemeColors();
  darkModeInput.addEventListener('change', () => {
    document.documentElement.classList.toggle('dark', darkModeInput.checked);
    try {
      localStorage.setItem('sudoku-theme', darkModeInput.checked ? 'dark' : 'light');
    } catch (e) {
      // 保存できなくても切替自体は行う
    }
    applyThemeColors();
    // 入力済みの数字の色とハイライトを新しい配色で描き直す
    for (let i = 0; i < targetElements.length; i++) {
      const ELEMENT = targetElements[ i ];
      if (getCellValue(ELEMENT) !== '' && ELEMENT.getAttribute('data-given') !== 'true') {
        ELEMENT.style.color = ANSWER_COLOR;
      }
    }
    if (clickedElement) {
      colorizeSelection(clickedElement);
    }
  });
}
darkModeEvent();

function areaHighlightFlag() {
  let areaHighlightFlag = document.getElementById('areaHighlight');
  areaHighlightFlag.addEventListener('change', () => {
    if (areaHighlightFlag.checked) {
      areaHighlightOff = true;
    } else {
      areaHighlightOff = false;
    }
    colorizeSelection(clickedElement);
  });
}
areaHighlightFlag();

function cellSelectionEvent() {
  for (let i = 0; i < targetElements.length; i++) {
    if (getCellValue(targetElements[ i ]) === "" && init) {
      colorizeSelection(targetElements[ i ]);
      clickedElement = targetElements[ i ];
      init = false;
    }
    targetElements[ i ].addEventListener('click', (event) => {
      clickedElement = event.target;
      colorizeSelection(clickedElement);
    });
  }
}
cellSelectionEvent();

function colorizeSelection(clickedElement) {
  const SAME_NUMBER = getCellValue(clickedElement);
  saveCell = clickedElement
  answer = clickedElement.getAttribute('data-ans');
  cellNo = clickedElement.getAttribute('id');
  const CLASS_LIST = clickedElement.classList;
  for (let i = 0; i < targetElements.length; i++) {
    targetElements[ i ].style.backgroundColor = '';
  }
  for (let j = 0; j < targetElements.length; j++) {
    const ELEMENT = targetElements[ j ];
    highlightSameNumber(ELEMENT, SAME_NUMBER)
    areaHighlight(ELEMENT, CLASS_LIST)
  }
  clickedElement.style.backgroundColor = CELL_COLOR;
}

function areaHighlight(element, classList) {
  if (!areaHighlightOff) return;
  for (let k = 1; k <= 3; k++) {
    if (element.classList.contains(classList[ k ])) {
      element.style.backgroundColor = LINE_COLOR;
    }
  }
}

function highlightSameNumber(ELEMENT, SAME_NUMBER) {
  if (!highlightSameNumberOff) return;
  if (getCellValue(ELEMENT) == SAME_NUMBER && SAME_NUMBER != "") {
    ELEMENT.style.backgroundColor = CELL_COLOR;
  } else {
    ELEMENT.style.backgroundColor = '';
  }
}



let finishShown = false;

function targetCount() {
  const TARGET_ELEMENT = document.getElementsByClassName('cell');
  let allCount = 0;
  for (let i = 1; i <= 9; i++) {
    const COUNT = occurrences(TARGET_ELEMENT, i);
    const PANEL = document.getElementById('panelNo.' + i);
    if (COUNT < 9) {
      // 消しゴムやUndoで数が減ったら、入力パネルも使える状態に戻す
      PANEL.classList.remove('exhausted');
    }
    if (COUNT === 9) {
      // 置き切った数字は空白にせず、薄く表示して使い切りを示す
      PANEL.classList.add('exhausted');
      allCount++;
      if (allCount == 9 && !finishShown) {
        finishShown = true;
        const FINISH = document.querySelectorAll(".cell");
        FINISH.forEach(fin => fin.style.backgroundColor = LINE_COLOR);
        recordStats();
        timerPause();
        confetti();
        showFinishDialog();
      }
    }
  }
}

// クリア時の完了ダイアログ（難易度・タイム・ミス数を表示する）
const FINISH_DIFFICULTY_NAMES = {
  '1': 'demo',
  '30': 'イージー',
  '40': 'ノーマル',
  '50': 'ハード',
  '55': 'エキスパート'
};

function formatElapsedTime(sec) {
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  const pad = (n) => n.toString().padStart(2, '0');
  return pad(hours) + ':' + pad(minutes) + ':' + pad(seconds);
}

function showFinishDialog() {
  const dialog = document.getElementById('finish-dialog');
  if (!dialog) return;
  document.getElementById('finish-difficulty').textContent =
    FINISH_DIFFICULTY_NAMES[ String(difficulty) ] || difficulty;
  document.getElementById('finish-time').textContent =
    formatElapsedTime(elapsedTime);
  document.getElementById('finish-miss').textContent = missCounter;
  dialog.hidden = false;
}

// 「次の問題」：クリア済みの途中保存は recordStats() で消えているので、
// 読み直せば同じ難易度の新しい問題になる
function finishDialogEvent() {
  const nextButton = document.getElementById('finish-next');
  if (!nextButton) return;
  nextButton.addEventListener('click', () => {
    location.reload();
  });
}
finishDialogEvent();

function occurrences(matrix, num) {
  let count = 0;
  for (let i = 0; i < matrix.length; i++) {
    if (getCellValue(matrix[ i ]) == num) {
      count++;
    }
  }
  return count;
}

let panels = document.getElementsByClassName('panel');
for (let i = 0; i < panels.length; i++) {
  panels[ i ].addEventListener('click', (event) => {
    let panel = event.target;
    // 置き切った数字のキーは押しても反応しない
    if (panel.classList.contains('exhausted')) {
      return;
    }
    inputNumber(panel.textContent);
  });
}

function inputNumber(num) {
  console.log(clickedElement)
  // ポーズ中は盤面が見えないので、数字入力も受け付けない
  if (document.body.classList.contains('board-paused')) {
    return;
  }
  if (num) {
    // メモモード中は、未入力セルへの数字タップをメモの付け外しとして扱う
    if (memoMode && clickedElement && getCellValue(clickedElement) === '') {
      pushHistory();
      toggleMemo(clickedElement, num);
      saveProgress();
      return;
    }
    if (num == answer) {
      pushHistory();
      clickedElement.textContent = num;
      clickedElement.setAttribute('data-value', num);
      clickedElement.style.backgroundColor = CELL_COLOR;
      clickedElement.style.color = ANSWER_COLOR;
      clearMemos(clickedElement);
      removeMemoFromPeers(clickedElement, num);
      colorizeSelection(saveCell);
      targetCount();
      saveProgress();
    } else {
      if (!getCellValue(clickedElement)) {
        const missCell = clickedElement;
        missCell.textContent = num;
        missCell.style.backgroundColor = MISS_COLOR;
        missCell.style.color = MISS_TEXT_COLOR;
        missAnimetion();
        missCounter++;
        document.getElementById('miss').textContent = "miss: " + missCounter;
        setTimeout(() => {
          missCell.style.backgroundColor = CELL_COLOR;
          missCell.textContent = null;
          renderMemos(missCell);
        }, 1000);
      }
    }
  }
}

// メモモードの切り替えボタン
function memoToggleEvent() {
  const memoToggle = document.getElementById('memoToggle');
  if (!memoToggle) return;
  memoToggle.addEventListener('click', () => {
    memoMode = !memoMode;
    memoToggle.classList.toggle('active', memoMode);
    memoToggle.setAttribute('aria-pressed', memoMode);
    memoToggle.textContent = memoMode ? 'メモ：ON' : 'メモ：OFF';
  });
}
memoToggleEvent();

// ヒント：選択中の未入力セル（なければ最初の未入力セル）に正解を表示する
function hintEvent() {
  const hintButton = document.getElementById('hintButton');
  if (!hintButton) return;
  hintButton.addEventListener('click', () => {
    if (document.body.classList.contains('board-paused')) {
      return;
    }
    let cell = clickedElement;
    if (!cell || getCellValue(cell) !== '') {
      cell = null;
      for (let i = 0; i < targetElements.length; i++) {
        if (getCellValue(targetElements[ i ]) === '') {
          cell = targetElements[ i ];
          break;
        }
      }
    }
    if (!cell) return;
    pushHistory();
    clickedElement = cell;
    colorizeSelection(cell);
    const num = cell.getAttribute('data-ans');
    cell.textContent = num;
    cell.setAttribute('data-value', num);
    cell.style.backgroundColor = CELL_COLOR;
    cell.style.color = ANSWER_COLOR;
    clearMemos(cell);
    removeMemoFromPeers(cell, num);
    colorizeSelection(cell);
    targetCount();
    saveProgress();
  });
}
hintEvent();

// もどす（Undo）ボタン
function undoEvent() {
  const undoButton = document.getElementById('undoButton');
  if (!undoButton) return;
  undoButton.addEventListener('click', () => {
    undoLastAction();
  });
}
undoEvent();

// 消しゴムボタン
function eraseEvent() {
  const eraseButton = document.getElementById('eraseButton');
  if (!eraseButton) return;
  eraseButton.addEventListener('click', () => {
    eraseCell();
  });
}
eraseEvent();

// キーボード操作：1〜9で入力、Backspace/Deleteで消去、Ctrl+ZでUndo、
// Mでメモ切替、Hでヒント、矢印キーでセル移動
function keyboardEvent() {
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        undoLastAction();
      }
      return;
    }
    if (/^[1-9]$/.test(e.key)) {
      inputNumber(e.key);
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      eraseCell();
    } else if (e.key === 'm' || e.key === 'M') {
      const memoToggle = document.getElementById('memoToggle');
      if (memoToggle) memoToggle.click();
    } else if (e.key === 'h' || e.key === 'H') {
      const hintButton = document.getElementById('hintButton');
      if (hintButton) hintButton.click();
    } else if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      moveSelection(e.key);
    }
  });
}
keyboardEvent();

function moveSelection(key) {
  if (!clickedElement) return;
  const NO = Number(clickedElement.getAttribute('id').replace('No.', ''));
  let row = Math.floor((NO - 1) / 9);
  let col = (NO - 1) % 9;
  if (key === 'ArrowUp') row = Math.max(0, row - 1);
  if (key === 'ArrowDown') row = Math.min(8, row + 1);
  if (key === 'ArrowLeft') col = Math.max(0, col - 1);
  if (key === 'ArrowRight') col = Math.min(8, col + 1);
  const NEXT = document.getElementById('No.' + (row * 9 + col + 1));
  if (NEXT) {
    clickedElement = NEXT;
    colorizeSelection(NEXT);
  }
}

function missAnimetion() {
  document.getElementById(cellNo).animate([
    {
      offset: 0.00,
      transform: 'translate(0, 0)'
    },
    {
      offset: 0.05,
      transform: 'translate(-10%, 0)'
    },
    {
      offset: 0.10,
      transform: 'translate(10%, 0)'
    },
    {
      offset: 0.15,
      transform: 'translate(-10%, 0)'
    },
    {
      offset: 0.20,
      transform: 'translate(10%, 0)'
    },
    {
      offset: 0.25,
      transform: 'translate(-10%, 0)'
    },
    {
      offset: 0.30,
      transform: 'translate(0, 0)'
    },
    {
      offset: 1.00,
      transform: 'translate(0, 0)'
    }
  ],
    {
      duration: 3000,
    }
  );
}
