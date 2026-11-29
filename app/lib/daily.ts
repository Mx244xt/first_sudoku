// デイリーチャレンジ。日付をシードにした決定論的な問題生成と、
// クリア記録・連続記録（ストリーク）の localStorage 管理。
// 同じ日は全ユーザー共通の1問になる（サーバー不要・費用ゼロ）。
import { generateProblem, type Board, type RandomFn } from './generator';

// デイリーチャレンジの難易度（除去数）。ノーマル（40）相当に固定する。
export const DAILY_REMOVE_COUNT = 40;

// 日付キー 'YYYY-MM-DD'（ローカル日付）。タイムゾーンは端末のローカル時刻。
export function dateKeyOf(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayDateKey(): string {
  return dateKeyOf(new Date());
}

// 日付キーから1日進めた／戻した日付キーを返す（月・年またぎ対応）
export function shiftDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d + days);
  return dateKeyOf(date);
}

// 日付キーを見やすく表示する（'2026-11-29' → '11/29（日）'）
export function formatDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = ['日', '月', '火', '水', '木', '金', '土'][date.getDay()];
  return `${m}/${d}（${weekday}）`;
}

// 文字列を 32bit の符号なし整数シードへ変換する（FNV-1a ハッシュ）
export function seedFromDateKey(dateKey: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// シード付き乱数（mulberry32）。同じシードからは同じ数列を返す。
export function mulberry32(seed: number): RandomFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// その日のデイリーチャレンジ問題を生成する。同じ日付キーからは
// 常に同じ [完成盤面, 問題盤面] が返る。
export function generateDailyProblem(dateKey: string): [Board, Board] {
  return generateProblem(
    DAILY_REMOVE_COUNT,
    mulberry32(seedFromDateKey(dateKey))
  );
}

// デイリーチャレンジのクリア記録（sudoku-daily-record）。
export interface DailyRecord {
  // 最後にクリアした日の日付キー。未クリアなら null
  lastClearedDate: string | null;
  // 連続クリア日数。今日クリア済みなら今日までの連続日数
  streak: number;
  // デイリーチャレンジのベストタイム（秒）。未クリアなら null
  bestTime: number | null;
}

export const DAILY_RECORD_KEY = 'sudoku-daily-record';

export function loadDailyRecord(): DailyRecord {
  try {
    const raw = localStorage.getItem(DAILY_RECORD_KEY);
    if (raw) {
      const record = JSON.parse(raw) as DailyRecord;
      return {
        lastClearedDate: record.lastClearedDate ?? null,
        streak: record.streak || 0,
        bestTime: record.bestTime ?? null,
      };
    }
  } catch (e) {
    // 読み込めなければ空の記録として扱う
  }
  return { lastClearedDate: null, streak: 0, bestTime: null };
}

export function saveDailyRecord(record: DailyRecord): void {
  try {
    localStorage.setItem(DAILY_RECORD_KEY, JSON.stringify(record));
  } catch (e) {
    // 保存に失敗してもゲーム自体は続行する
  }
}

// その日にクリアしたことを記録し、ストリークを更新する。
// 前日もクリア済みなら +1、日が空いていれば 1 にリセットする。
// 同じ日の2回目以降はストリークを増やさない。
export function recordDailyClear(dateKey: string, elapsed: number): DailyRecord {
  const record = loadDailyRecord();
  if (record.lastClearedDate === dateKey) {
    if (record.bestTime === null || elapsed < record.bestTime) {
      record.bestTime = elapsed;
    }
    saveDailyRecord(record);
    return record;
  }
  const yesterday = shiftDateKey(dateKey, -1);
  record.streak = record.lastClearedDate === yesterday ? record.streak + 1 : 1;
  record.lastClearedDate = dateKey;
  if (record.bestTime === null || elapsed < record.bestTime) {
    record.bestTime = elapsed;
  }
  saveDailyRecord(record);
  return record;
}

// その日のデイリーチャレンジをクリア済みかどうか
export function isDailyClearedToday(
  record: DailyRecord,
  dateKey: string
): boolean {
  return record.lastClearedDate === dateKey;
}
