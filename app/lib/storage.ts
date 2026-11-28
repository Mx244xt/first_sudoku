// localStorage まわり。現行の clickEvent.js / initialSetting.js /
// indexInfo.js / theme.js が読み書きしているキーと形式をそのまま保ち、
// 移行前後で「続きから遊べる・記録が引き継がれる」ことを保証する。
import type { Board } from './generator';

export const PROGRESS_KEY = 'sudoku-progress';
export const DAILY_PROGRESS_KEY = 'sudoku-daily-progress';
export const STATS_KEY = 'sudoku-stats';
export const THEME_KEY = 'sudoku-theme';
export const BOARD_KEY = 'board';

// 途中保存（sudoku-progress）の形式。現行 captureState() + saveProgress()
// が保存しているものと同一。
export interface ProgressData {
  // セルID（'No.1'〜'No.81'）→ 入力した数字（文字列）。初期表示セルは含まない
  values: Record<string, string>;
  // セルID → メモ数字の配列
  memos: Record<string, number[]>;
  miss: number;
  // URLパラメータ value の文字列（'30' など）
  difficulty: string;
  // [完成盤面, 問題盤面]
  board: [Board, Board];
  elapsed: number;
}

// クリア統計（sudoku-stats）の形式。現行 recordStats() と同一。
export interface StatsData {
  clears: Record<string, number>;
  bestTimes: Record<string, number>;
}

export function loadProgress(): ProgressData | null {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) {
      return null;
    }
    const data = JSON.parse(raw) as ProgressData;
    if (!data || !data.board) {
      return null;
    }
    return data;
  } catch (e) {
    return null;
  }
}

// 指定した難易度の途中保存だけを返す（現行 loadSaveData と同じ判定）
export function loadProgressFor(difficulty: string): ProgressData | null {
  const data = loadProgress();
  if (!data || String(data.difficulty) !== String(difficulty)) {
    return null;
  }
  return data;
}

export function saveProgress(data: ProgressData): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(data));
  } catch (e) {
    // 保存に失敗してもゲーム自体は続行する
  }
}

export function clearProgress(): void {
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch (e) {
    // 何もしない
  }
}

// デイリーチャレンジの途中保存（sudoku-daily-progress）。通常モードの
// 途中保存（sudoku-progress）とは別キーで、日が変われば破棄する。
// 形式は ProgressData と同一（difficulty は 'daily'）。
export function loadDailyProgress(): ProgressData | null {
  try {
    const raw = localStorage.getItem(DAILY_PROGRESS_KEY);
    if (!raw) {
      return null;
    }
    const data = JSON.parse(raw) as ProgressData;
    if (!data || !data.board) {
      return null;
    }
    return data;
  } catch (e) {
    return null;
  }
}

export function saveDailyProgress(data: ProgressData): void {
  try {
    localStorage.setItem(DAILY_PROGRESS_KEY, JSON.stringify(data));
  } catch (e) {
    // 保存に失敗してもゲーム自体は続行する
  }
}

export function clearDailyProgress(): void {
  try {
    localStorage.removeItem(DAILY_PROGRESS_KEY);
  } catch (e) {
    // 何もしない
  }
}

export function loadStats(): StatsData {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) {
      const stats = JSON.parse(raw) as StatsData;
      return {
        clears: stats.clears || {},
        bestTimes: stats.bestTimes || {},
      };
    }
  } catch (e) {
    // 読み込めなければ空の統計として扱う
  }
  return { clears: {}, bestTimes: {} };
}

export function saveStats(stats: StatsData): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch (e) {
    // 保存に失敗してもゲーム自体は続行する
  }
}

// クリア時に統計（クリア回数とベストタイム）を記録する。現行 recordStats と同じ。
export function recordClear(difficulty: string, elapsed: number): StatsData {
  const stats = loadStats();
  const key = String(difficulty);
  stats.clears[key] = (stats.clears[key] || 0) + 1;
  if (!stats.bestTimes[key] || elapsed < stats.bestTimes[key]) {
    stats.bestTimes[key] = elapsed;
  }
  saveStats(stats);
  return stats;
}

export type Theme = 'dark' | 'light';

export function loadTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch (e) {
    return 'light';
  }
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {
    // 保存できなくても切替自体は行う
  }
}

// 現行 initialSetting.js が 'board' キーへ [完成盤面, 問題盤面] を
// 保存している互換のための読み書き。
export function saveBoard(board: [Board, Board]): void {
  try {
    localStorage.setItem(BOARD_KEY, JSON.stringify(board, undefined, 1));
  } catch (e) {
    // 何もしない
  }
}

export function loadBoard(): [Board, Board] | null {
  try {
    const raw = localStorage.getItem(BOARD_KEY);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as [Board, Board];
  } catch (e) {
    return null;
  }
}
