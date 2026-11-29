// 問題生成ロジック。現行の src/js/problemGeneration.js を純粋関数として
// TypeScript に移植したもの。生成仕様（完成盤面の作り方、解の一意性を
// 保ちながらの除去、難易度ごとの除去数）は現行と同一。

export type Board = number[][];

function createEmptyBoard(): Board {
  const board: Board = [];
  for (let i = 0; i < 9; i++) {
    board[i] = [];
    for (let j = 0; j < 9; j++) {
      board[i][j] = 0;
    }
  }
  return board;
}

export function deepCopyBoard(board: Board): Board {
  return JSON.parse(JSON.stringify(board)) as Board;
}

export function isValidMove(
  board: Board,
  row: number,
  col: number,
  num: number
): boolean {
  for (let i = 0; i < 9; i++) {
    if (board[row][i] === num) {
      return false;
    }
  }
  for (let j = 0; j < 9; j++) {
    if (board[j][col] === num) {
      return false;
    }
  }
  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;
  for (let x = 0; x < 3; x++) {
    for (let y = 0; y < 3; y++) {
      if (board[startRow + x][startCol + y] === num) {
        return false;
      }
    }
  }
  return true;
}

// 乱数源。既定は Math.random。デイリーチャレンジのように決定論的な
// 生成が必要な場合はシード付き乱数を渡す。
export type RandomFn = () => number;

export function shuffleArray<T>(array: T[], random: RandomFn = Math.random): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const randomIndex = Math.floor(random() * (i + 1));
    const temp = array[i];
    array[i] = array[randomIndex];
    array[randomIndex] = temp;
  }
  return array;
}

function backtrack(
  board: Board,
  row: number,
  col: number,
  random: RandomFn
): boolean {
  if (row === 9) {
    return true;
  }
  const nextRow = col === 8 ? row + 1 : row;
  const nextCol = col === 8 ? 0 : col + 1;
  const numbers = shuffleArray([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
  for (let i = 0; i < numbers.length; i++) {
    const num = numbers[i];
    if (isValidMove(board, row, col, num)) {
      board[row][col] = num;
      if (backtrack(board, nextRow, nextCol, random)) {
        return true;
      }
      board[row][col] = 0;
    }
  }
  return false;
}

// 完成盤面（全マスが埋まった盤面）を生成する
export function generateSolution(random: RandomFn = Math.random): Board {
  const board = createEmptyBoard();
  backtrack(board, 0, 0, random);
  return board;
}

// 解の数を数える。limit に達したら打ち切る（解の一意性チェック用）。
// 候補が最も少ない空きセルから埋めると高速に数えられる。
// 渡された盤面は変更しない（内部でコピーして数える）。
export function countSolutions(input: Board, limit: number): number {
  const board = deepCopyBoard(input);
  let count = 0;
  function solve(): void {
    if (count >= limit) {
      return;
    }
    let bestRow = -1;
    let bestCol = -1;
    let bestCandidates: number[] | null = null;
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (board[row][col] !== 0) {
          continue;
        }
        const candidates: number[] = [];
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
    const candidates = bestCandidates as number[];
    for (let i = 0; i < candidates.length; i++) {
      board[bestRow][bestCol] = candidates[i];
      solve();
      board[bestRow][bestCol] = 0;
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
// 渡された盤面を直接書き換える（現行 removeCells と同じ）。
export function removeCells(
  board: Board,
  numToRemove: number,
  random: RandomFn = Math.random
): void {
  let remaining = numToRemove;
  const positions: [number, number][] = [];
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      positions.push([row, col]);
    }
  }
  shuffleArray(positions, random);
  for (let i = 0; i < positions.length && remaining > 0; i++) {
    const row = positions[i][0];
    const col = positions[i][1];
    const backup = board[row][col];
    board[row][col] = 0;
    if (countSolutions(board, 2) === 1) {
      remaining--;
    } else {
      board[row][col] = backup;
    }
  }
}

// 問題を生成する。現行 problemGeneration() と同じく
// [完成盤面, 問題盤面] のタプルを返す（保存データの board 形式と互換）。
// random を渡すと、その乱数源で決定論的に生成する。
export function generateProblem(
  removeCount: number,
  random: RandomFn = Math.random
): [Board, Board] {
  const solution = generateSolution(random);
  const puzzle = deepCopyBoard(solution);
  removeCells(puzzle, removeCount, random);
  return [solution, puzzle];
}
