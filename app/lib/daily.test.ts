import { beforeEach, describe, expect, test } from 'vitest';
import {
  DAILY_REMOVE_COUNT,
  dateKeyOf,
  formatDateKey,
  generateDailyProblem,
  isDailyClearedToday,
  loadDailyRecord,
  mulberry32,
  recordDailyClear,
  seedFromDateKey,
  shiftDateKey,
  todayDateKey,
} from './daily';
import { countSolutions } from './generator';

beforeEach(() => {
  localStorage.clear();
});

describe('日付キー', () => {
  test('dateKeyOf はローカル日付を YYYY-MM-DD で返す', () => {
    // 月・日が1桁でもゼロ埋めされる
    expect(dateKeyOf(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(dateKeyOf(new Date(2026, 10, 29))).toBe('2026-11-29');
  });

  test('shiftDateKey は月・年またぎに対応する', () => {
    expect(shiftDateKey('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDateKey('2026-02-28', 1)).toBe('2026-03-01');
    expect(shiftDateKey('2026-11-29', 1)).toBe('2026-11-30');
  });

  test('todayDateKey は今日の日付キーと一致する', () => {
    expect(todayDateKey()).toBe(dateKeyOf(new Date()));
  });

  test('formatDateKey は M/D（曜）で表示する', () => {
    expect(formatDateKey('2026-11-29')).toBe('11/29（日）');
  });
});

describe('シード付き乱数', () => {
  test('同じ日付キーからは同じシード、違う日は違うシード', () => {
    expect(seedFromDateKey('2026-11-29')).toBe(seedFromDateKey('2026-11-29'));
    expect(seedFromDateKey('2026-11-29')).not.toBe(seedFromDateKey('2026-11-30'));
  });

  test('mulberry32 は同じシードで同じ数列を返す', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    const seqA = [a(), a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(mulberry32(12346)()).not.toBe(mulberry32(12345)());
  });
});

describe('generateDailyProblem', () => {
  test('同じ日は同じ問題、違う日は違う問題になる', () => {
    const [solA, puzA] = generateDailyProblem('2026-11-29');
    const [solB, puzB] = generateDailyProblem('2026-11-29');
    expect(solA).toEqual(solB);
    expect(puzA).toEqual(puzB);
    const [, puzC] = generateDailyProblem('2026-11-30');
    expect(puzC).not.toEqual(puzA);
  });

  test('デイリー問題は解が1つだけで、除去数は目標以下', () => {
    const [, puzzle] = generateDailyProblem('2026-11-29');
    expect(countSolutions(puzzle, 2)).toBe(1);
    const empties = puzzle.flat().filter((v) => v === 0).length;
    expect(empties).toBeGreaterThan(0);
    expect(empties).toBeLessThanOrEqual(DAILY_REMOVE_COUNT);
  });
});

describe('クリア記録とストリーク（sudoku-daily-record）', () => {
  test('初回クリアでストリークは1、同じ日の2回目は増えない', () => {
    const first = recordDailyClear('2026-11-29', 300);
    expect(first.streak).toBe(1);
    expect(first.lastClearedDate).toBe('2026-11-29');
    expect(first.bestTime).toBe(300);
    expect(isDailyClearedToday(first, '2026-11-29')).toBe(true);
    expect(isDailyClearedToday(first, '2026-11-30')).toBe(false);

    const again = recordDailyClear('2026-11-29', 400);
    expect(again.streak).toBe(1);
    expect(again.bestTime).toBe(300); // 遅いのでベストは更新されない
    const faster = recordDailyClear('2026-11-29', 200);
    expect(faster.streak).toBe(1);
    expect(faster.bestTime).toBe(200);
  });

  test('翌日もクリアするとストリークが伸び、日が空くと1に戻る', () => {
    recordDailyClear('2026-11-29', 300);
    const next = recordDailyClear('2026-11-30', 300);
    expect(next.streak).toBe(2);
    const afterGap = recordDailyClear('2026-12-02', 300);
    expect(afterGap.streak).toBe(1);
  });

  test('記録がなければ空で返る', () => {
    expect(loadDailyRecord()).toEqual({
      lastClearedDate: null,
      streak: 0,
      bestTime: null,
    });
  });

  test('壊れた JSON は空の記録として扱う', () => {
    localStorage.setItem('sudoku-daily-record', '{invalid');
    expect(loadDailyRecord().streak).toBe(0);
  });
});
