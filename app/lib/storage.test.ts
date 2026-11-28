import { beforeEach, describe, expect, test } from 'vitest';
import {
  clearProgress,
  loadBoard,
  loadProgress,
  loadProgressFor,
  loadStats,
  loadTheme,
  recordClear,
  saveBoard,
  saveProgress,
  saveTheme,
  type ProgressData,
} from './storage';
import { generateProblem } from './generator';

function sampleProgress(): ProgressData {
  return {
    values: { 'No.1': '5', 'No.20': '3' },
    memos: { 'No.2': [1, 2] },
    miss: 2,
    difficulty: '30',
    board: generateProblem(1),
    elapsed: 65,
  };
}

beforeEach(() => {
  localStorage.clear();
});

describe('途中保存（sudoku-progress）', () => {
  test('保存した形式のまま読み戻せる（現行形式と互換）', () => {
    const data = sampleProgress();
    saveProgress(data);
    const raw = JSON.parse(localStorage.getItem('sudoku-progress') as string);
    // 現行 clickEvent.js が書いているキー構成と同一であること
    expect(Object.keys(raw).sort()).toEqual(
      ['board', 'difficulty', 'elapsed', 'memos', 'miss', 'values'].sort()
    );
    expect(loadProgress()).toEqual(data);
  });

  test('難易度が一致する保存だけを loadProgressFor が返す', () => {
    saveProgress(sampleProgress());
    expect(loadProgressFor('30')).not.toBeNull();
    expect(loadProgressFor('40')).toBeNull();
  });

  test('保存がなければ null、clearProgress で消える', () => {
    expect(loadProgress()).toBeNull();
    saveProgress(sampleProgress());
    clearProgress();
    expect(loadProgress()).toBeNull();
  });

  test('壊れた JSON は null として扱う', () => {
    localStorage.setItem('sudoku-progress', '{invalid');
    expect(loadProgress()).toBeNull();
  });
});

describe('クリア統計（sudoku-stats）', () => {
  test('recordClear が回数を増やし、ベストタイムを保つ', () => {
    recordClear('30', 300);
    recordClear('30', 400); // 遅いのでベストは更新されない
    recordClear('30', 200); // 速いのでベスト更新
    const stats = loadStats();
    expect(stats.clears['30']).toBe(3);
    expect(stats.bestTimes['30']).toBe(200);
    const raw = JSON.parse(localStorage.getItem('sudoku-stats') as string);
    expect(Object.keys(raw).sort()).toEqual(['bestTimes', 'clears'].sort());
  });

  test('統計がなければ空で返る', () => {
    expect(loadStats()).toEqual({ clears: {}, bestTimes: {} });
  });
});

describe('テーマ（sudoku-theme）', () => {
  test('未保存なら light、保存した値を読み戻せる', () => {
    expect(loadTheme()).toBe('light');
    saveTheme('dark');
    expect(localStorage.getItem('sudoku-theme')).toBe('dark');
    expect(loadTheme()).toBe('dark');
  });
});

describe('board キー（現行互換）', () => {
  test('[解答, 問題] を保存・復元できる', () => {
    const board = generateProblem(1);
    saveBoard(board);
    expect(loadBoard()).toEqual(board);
  });
});
