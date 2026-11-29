import { afterEach, beforeEach, expect, test } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import TopPage from './TopPage';
import { generateProblem } from '../lib/generator';
import type { ProgressData } from '../lib/storage';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

test('難易度ボタンと demo リンクが表示される', () => {
  const { container } = render(<TopPage />);
  expect(container.querySelector('#easy')?.textContent).toBe('イージー');
  expect(container.querySelector('#normal')?.textContent).toBe('ノーマル');
  expect(container.querySelector('#hard')?.textContent).toBe('ハード');
  expect(container.querySelector('#expert')?.textContent).toBe('エキスパート');
  expect(container.querySelector('#demo')?.getAttribute('href')).toBe(
    './sudoku.html?value=1'
  );
  // 保存がなければ再開リンク・統計は出ない
  expect(container.querySelector('#resumeInfo a')).toBeNull();
  expect(container.querySelector('#statsInfo')?.textContent).toBe('');
});

test('デイリーチャレンジボタンが表示される', () => {
  const { container } = render(<TopPage />);
  const daily = container.querySelector('#daily') as HTMLButtonElement;
  expect(daily).not.toBeNull();
  expect(daily.textContent).toContain('デイリーチャレンジ');
  // 記録がなければストリーク表示は出ない
  expect(container.querySelector('#dailyInfo')?.textContent).toBe('');
});

test('デイリーのクリア記録があればストリークが表示される', () => {
  const today = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  localStorage.setItem(
    'sudoku-daily-record',
    JSON.stringify({ lastClearedDate: todayKey, streak: 3, bestTime: 300 })
  );
  const { container } = render(<TopPage />);
  expect(container.querySelector('#dailyInfo')?.textContent).toBe(
    '本日クリア済み・連続 3 日'
  );
});

test('途中保存があれば再開リンク、統計があれば記録が表示される', () => {
  const progress: ProgressData = {
    values: { 'No.1': '5', 'No.2': '3' },
    memos: {},
    miss: 0,
    difficulty: '40',
    board: generateProblem(1),
    elapsed: 10,
  };
  localStorage.setItem('sudoku-progress', JSON.stringify(progress));
  localStorage.setItem(
    'sudoku-stats',
    JSON.stringify({ clears: { '40': 2 }, bestTimes: { '40': 754 } })
  );

  const { container } = render(<TopPage />);
  const link = container.querySelector('#resumeInfo a') as HTMLAnchorElement;
  expect(link).not.toBeNull();
  expect(link.getAttribute('href')).toBe('./sudoku.html?value=40');
  expect(link.textContent).toBe('つづきからプレイ（ノーマル・入力済み 2 マス）');
  expect(container.querySelector('#statsInfo')?.textContent).toBe(
    'ノーマル：クリア 2 回／ベスト 00:12:34'
  );
});
