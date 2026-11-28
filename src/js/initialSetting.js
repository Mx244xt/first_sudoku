const urlParams = new URLSearchParams(window.location.search);
const difficulty = urlParams.get('value');

// 途中保存（sudoku-progress）が同じ難易度で残っていれば、その問題を復元する。
// 保存データ自体は clickEvent.js が読み込んで盤面へ反映する。
function loadSaveData() {
  try {
    const raw = localStorage.getItem('sudoku-progress');
    if (!raw) {
      return null;
    }
    const data = JSON.parse(raw);
    if (!data || String(data.difficulty) !== String(difficulty) || !data.board) {
      return null;
    }
    return data;
  } catch (e) {
    return null;
  }
}

async function createBoard() {
  const gridContainer = document.getElementById("grid-container");
  const saveData = loadSaveData();
  let board;
  if (saveData) {
    board = saveData.board;
    window.__sudokuRestore = saveData;
  } else {
    board = problemGeneration(difficulty);
  }
  if(window.localStorage) {
    let json = JSON.stringify(board, undefined, 1);
    localStorage.setItem('board', json);
  }
  let count = 1;
  for (let row = 1; row <= 9; row++) {
    for (let col = 1; col <= 9; col++) {
      let cell = document.createElement('div');
      cell.classList.add('cell');
      cell.classList.add('col' + row);
      cell.classList.add('row' + col);
      let boxRow = Math.floor((row - 1) / 3);
      let boxCol = Math.floor((col - 1) / 3);
      cell.classList.add('box' + ((boxRow * 3 + boxCol) + 1));
      cell.setAttribute('id', 'No.' + count)
      cell.setAttribute('data-ans', (board[ 0 ][ row - 1 ][ col - 1 ]));
      if (board[ 1 ][ row - 1 ][ col - 1 ] != 0) {
        cell.textContent = board[ 1 ][ row - 1 ][ col - 1 ];
        cell.setAttribute('data-value', board[ 1 ][ row - 1 ][ col - 1 ]);
        // 最初から表示されているセル（消しゴムやUndoで消えないように印を付ける）
        cell.setAttribute('data-given', 'true');
      }
      gridContainer.appendChild(cell);
      count++;
    }
  }
}

function createPanel() {
  const panelContainr = document.getElementById("inputPanel-container");
  for (let i = 1; i <= 9; i++) {
    let panel = document.createElement('button');
    panel.classList.add('panel');
    panel.textContent = i;
    panel.setAttribute('id', 'panelNo.' + i)
    panelContainr.appendChild(panel);
  }
}
createBoard();
createPanel();

