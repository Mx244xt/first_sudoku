import { describe, expect, test } from 'vitest';
import {
  countSolutions,
  deepCopyBoard,
  generateProblem,
  generateSolution,
  isValidMove,
  type Board,
} from './generator';

function isCompleteValidSolution(board: Board): boolean {
  const expected = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const sort = (nums: number[]) => [...nums].sort((a, b) => a - b);
  for (let i = 0; i < 9; i++) {
    if (JSON.stringify(sort(board[i])) !== JSON.stringify(expected)) return false;
    const col = board.map((row) => row[i]);
    if (JSON.stringify(sort(col)) !== JSON.stringify(expected)) return false;
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const box: number[] = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          box.push(board[br * 3 + r][bc * 3 + c]);
        }
      }
      if (JSON.stringify(sort(box)) !== JSON.stringify(expected)) return false;
    }
  }
  return true;
}

describe('generateSolution', () => {
  test('完成盤面は数独のルールを満たす', () => {
    const solution = generateSolution();
    expect(isCompleteValidSolution(solution)).toBe(true);
  });
});

describe('generateProblem', () => {
  test('イージー（除去30）: 解は1つだけ、問題は解答の部分集合', () => {
    const [solution, puzzle] = generateProblem(30);
    expect(isCompleteValidSolution(solution)).toBe(true);
    let removed = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (puzzle[r][c] === 0) {
          removed++;
        } else {
          expect(puzzle[r][c]).toBe(solution[r][c]);
        }
      }
    }
    // 一意性を保てないセルは戻されるため、除去数は目標以下になり得る
    expect(removed).toBeGreaterThan(0);
    expect(removed).toBeLessThanOrEqual(30);
    expect(countSolutions(puzzle, 2)).toBe(1);
  });

  test('demo（除去1）: 空きは1マスだけ', () => {
    const [, puzzle] = generateProblem(1);
    const empties = puzzle.flat().filter((v) => v === 0).length;
    expect(empties).toBe(1);
  });
});

describe('countSolutions', () => {
  test('完成盤面の解は1つ', () => {
    const solution = generateSolution();
    expect(countSolutions(solution, 2)).toBe(1);
  });

  test('空盤面は limit で打ち切られる', () => {
    const empty: Board = Array.from({ length: 9 }, () => Array(9).fill(0));
    expect(countSolutions(empty, 2)).toBe(2);
  });

  test('渡した盤面を変更しない', () => {
    const [, puzzle] = generateProblem(30);
    const before = deepCopyBoard(puzzle);
    countSolutions(puzzle, 2);
    expect(puzzle).toEqual(before);
  });
});

describe('isValidMove', () => {
  test('行・列・ブロックの重複を判定する', () => {
    const board: Board = Array.from({ length: 9 }, () => Array(9).fill(0));
    board[0][0] = 5;
    expect(isValidMove(board, 0, 5, 5)).toBe(false); // 同じ行
    expect(isValidMove(board, 5, 0, 5)).toBe(false); // 同じ列
    expect(isValidMove(board, 1, 1, 5)).toBe(false); // 同じブロック
    expect(isValidMove(board, 4, 4, 5)).toBe(true);
  });
});
