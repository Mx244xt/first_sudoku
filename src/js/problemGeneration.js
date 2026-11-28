function problemGeneration(difficulty) {
  let board = [];
  for (let i = 0; i < 9; i++) {
    board[ i ] = [];
    for (let j = 0; j < 9; j++) {
      board[ i ][ j ] = 0;
    }
  }
  backtrack(board, 0, 0);
  let board2 = JSON.parse(JSON.stringify(board));
  removeCells(board2, difficulty);
  let board3 = [ board, board2 ]
  return board3;
}

function backtrack(board, row, col) {
  if (row === 9) {
    return true;
  }
  let nextRow = col === 8 ? row + 1 : row;
  let nextCol = col === 8 ? 0 : col + 1;
  let numbers = shuffleArray([ 1, 2, 3, 4, 5, 6, 7, 8, 9 ]);
  for (let i = 0; i < numbers.length; i++) {
    let num = numbers[ i ];
    if (isValidMove(board, row, col, num)) {
      board[ row ][ col ] = num;
      if (backtrack(board, nextRow, nextCol)) {
        return true;
      }
      board[ row ][ col ] = 0;
    }
  }
  return false;
}

function isValidMove(board, row, col, num) {
  for (let i = 0; i < 9; i++) {
    if (board[ row ][ i ] === num) {
      return false;
    }
  }
  for (let j = 0; j < 9; j++) {
    if (board[ j ][ col ] === num) {
      return false;
    }
  }
  let startRow = Math.floor(row / 3) * 3;
  let startCol = Math.floor(col / 3) * 3;
  for (let x = 0; x < 3; x++) {
    for (let y = 0; y < 3; y++) {
      if (board[ startRow + x ][ startCol + y ] === num) {
        return false;
      }
    }
  }
  return true;
}

function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    let randomIndex = Math.floor(Math.random() * (i + 1));
    let temp = array[ i ];
    array[ i ] = array[ randomIndex ];
    array[ randomIndex ] = temp;
  }
  return array;
}

// 解の数を数える。limit に達したら打ち切る（解の一意性チェック用）。
// 候補が最も少ない空きセルから埋めると高速に数えられる。
function countSolutions(board, limit) {
  let count = 0;
  function solve() {
    if (count >= limit) {
      return;
    }
    let bestRow = -1;
    let bestCol = -1;
    let bestCandidates = null;
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (board[ row ][ col ] !== 0) {
          continue;
        }
        let candidates = [];
        for (let num = 1; num <= 9; num++) {
          if (isValidMove(board, row, col, num)) {
            candidates.push(num);
          }
        }
        if (candidates.length === 0) {
          return;
        }
        if (bestCandidates === null || candidates.length < bestCandidates.length) {
          bestRow = row;
          bestCol = col;
          bestCandidates = candidates;
        }
        if (candidates.length === 1) {
          break;
        }
      }
      if (bestCandidates !== null && bestCandidates.length === 1) {
        break;
      }
    }
    if (bestRow === -1) {
      count++;
      return;
    }
    for (let i = 0; i < bestCandidates.length; i++) {
      board[ bestRow ][ bestCol ] = bestCandidates[ i ];
      solve();
      board[ bestRow ][ bestCol ] = 0;
      if (count >= limit) {
        return;
      }
    }
  }
  solve();
  return count;
}

// 解が1つだけに定まることを保ちながらセルを取り除く。
// 取り除くと解が複数になるセルは元に戻す。全セルを1巡しても
// 目標数に届かない場合は、到達できたところまでで確定する。
function removeCells(board, difficulty) {
  let numToRemove = difficulty;
  let positions = [];
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      positions.push([ row, col ]);
    }
  }
  positions = shuffleArray(positions);
  for (let i = 0; i < positions.length && numToRemove > 0; i++) {
    let row = positions[ i ][ 0 ];
    let col = positions[ i ][ 1 ];
    let backup = board[ row ][ col ];
    board[ row ][ col ] = 0;
    let checkBoard = JSON.parse(JSON.stringify(board));
    if (countSolutions(checkBoard, 2) === 1) {
      numToRemove--;
    } else {
      board[ row ][ col ] = backup;
    }
  }
}
