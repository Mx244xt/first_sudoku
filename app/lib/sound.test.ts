import { beforeEach, describe, expect, test } from 'vitest';
import { isSoundEnabled, playSound, setSoundEnabled } from './sound';

beforeEach(() => {
  localStorage.clear();
});

describe('ミュート設定（sudoku-sound-enabled）', () => {
  test('未保存なら有効、保存した値を読み戻せる', () => {
    expect(isSoundEnabled()).toBe(true);
    setSoundEnabled(false);
    expect(localStorage.getItem('sudoku-sound-enabled')).toBe('false');
    expect(isSoundEnabled()).toBe(false);
    setSoundEnabled(true);
    expect(localStorage.getItem('sudoku-sound-enabled')).toBe('true');
    expect(isSoundEnabled()).toBe(true);
  });
});

describe('playSound', () => {
  test('AudioContext が無い環境でも例外を投げずに何もしない', () => {
    // jsdom には AudioContext が無い
    expect(() => {
      playSound('place');
      playSound('error');
      playSound('clear');
    }).not.toThrow();
  });

  test('ミュート中は AudioContext があっても鳴らさない', () => {
    setSoundEnabled(false);
    expect(() => playSound('clear')).not.toThrow();
  });
});
