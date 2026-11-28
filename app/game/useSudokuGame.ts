import { useEffect, useRef, useState } from 'react';
import { generateProblem, type Board } from '../lib/generator';
import {
  generateDailyProblem,
  loadDailyRecord,
  recordDailyClear,
  todayDateKey,
  type DailyRecord,
} from '../lib/daily';
import { playSound } from '../lib/sound';
import {
  clearDailyProgress,
  clearProgress,
  loadDailyProgress,
  loadProgressFor,
  recordClear,
  saveBoard,
  saveDailyProgress,
  saveProgress,
} from '../lib/storage';
import { confetti } from '../lib/confetti';

// 盤面のセルは 0〜80 のインデックスで扱い、ID は現行と同じ 'No.1'〜'No.81'。
export const cellId = (index: number): string => `No.${index + 1}`;
export const rowOf = (index: number): number => Math.floor(index / 9);
export const colOf = (index: number): number => index % 9;

export function sameArea(a: number, b: number): boolean {
  return (
    rowOf(a) === rowOf(b) ||
    colOf(a) === colOf(b) ||
    (Math.floor(rowOf(a) / 3) === Math.floor(rowOf(b) / 3) &&
      Math.floor(colOf(a) / 3) === Math.floor(colOf(b) / 3))
  );
}

export interface Snapshot {
  values: Record<string, string>;
  memos: Record<string, number[]>;
  miss: number;
}

export interface GameState {
  solution: Board;
  puzzle: Board;
  // セルID → 入力した数字（初期表示セルは含まない。現行 captureState と同じ）
  values: Record<string, string>;
  // セルID → メモ数字
  memos: Record<string, number[]>;
  miss: number;
  selected: number;
  memoMode: boolean;
  history: Snapshot[];
  elapsed: number;
  running: boolean;
  paused: boolean;
  finished: boolean;
  missCell: { index: number; num: string } | null;
}

const HISTORY_LIMIT = 200;

function initState(
  difficulty: string,
  daily: boolean,
  dateKey: string
): GameState {
  // デイリーチャレンジの問題はその日の分を1回だけ生成して使い回す
  const dailyBoard: [Board, Board] | null = daily
    ? generateDailyProblem(dateKey)
    : null;
  let saved = null;
  if (daily) {
    // デイリーチャレンジの途中保存は、その日の問題と一致する場合だけ復元する
    // （日が変わって問題が入れ替わっていたら破棄して今日の問題から始める）
    const dailySaved = loadDailyProgress();
    if (
      dailySaved &&
      JSON.stringify(dailySaved.board) === JSON.stringify(dailyBoard)
    ) {
      saved = dailySaved;
    } else {
      clearDailyProgress();
    }
  } else {
    saved = loadProgressFor(difficulty);
  }
  let solution: Board;
  let puzzle: Board;
  let values: Record<string, string> = {};
  let memos: Record<string, number[]> = {};
  let miss = 0;
  let elapsed = 0;
  if (saved) {
    [solution, puzzle] = saved.board;
    values = saved.values || {};
    memos = saved.memos || {};
    miss = saved.miss || 0;
    elapsed = saved.elapsed || 0;
  } else if (daily) {
    [solution, puzzle] = dailyBoard as [Board, Board];
  } else {
    [solution, puzzle] = generateProblem(Number(difficulty));
  }
  // 現行 initialSetting.js と同じく、盤面は 'board' キーにも保存する
  saveBoard([solution, puzzle]);
  // 初期選択は最初の空きマス（現行 cellSelectionEvent と同じ）
  let selected = puzzle.flat().findIndex((v) => v === 0);
  if (selected < 0) selected = 0;
  return {
    solution,
    puzzle,
    values,
    memos,
    miss,
    selected,
    memoMode: false,
    history: [],
    elapsed,
    running: true,
    paused: false,
    finished: false,
    missCell: null,
  };
}

// セルに表示される数字（初期表示 or 入力済み）。空なら ''
export function displayValue(state: GameState, index: number): string {
  const given = state.puzzle[rowOf(index)][colOf(index)];
  if (given !== 0) return String(given);
  return state.values[cellId(index)] || '';
}

export function isGiven(state: GameState, index: number): boolean {
  return state.puzzle[rowOf(index)][colOf(index)] !== 0;
}

// 数字ごとの表示数（入力パネルの exhausted 判定とクリア判定に使う）
export function countByDigit(state: GameState): number[] {
  const counts = Array(10).fill(0) as number[];
  for (let i = 0; i < 81; i++) {
    const v = displayValue(state, i);
    if (v !== '') counts[Number(v)]++;
  }
  return counts;
}

function copyMemos(
  memos: Record<string, number[]>
): Record<string, number[]> {
  const copy: Record<string, number[]> = {};
  for (const id in memos) {
    copy[id] = [...memos[id]];
  }
  return copy;
}

export function useSudokuGame(
  difficulty: string,
  options?: { daily?: boolean; dateKey?: string }
) {
  const daily = options?.daily ?? false;
  const dateKey = options?.dateKey ?? todayDateKey();
  const [state, setState] = useState<GameState>(() =>
    initState(difficulty, daily, dateKey)
  );
  const [dailyRecord, setDailyRecord] = useState<DailyRecord | null>(() =>
    daily ? loadDailyRecord() : null
  );
  const stateRef = useRef(state);
  const missTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 最新の state を ref に同期し、ハンドラからは ref 経由で読み書きする
  // （現行の手続き的なイベント処理と挙動を揃えるため）
  function update(patch: Partial<GameState>, save = false): GameState {
    const next = { ...stateRef.current, ...patch };
    stateRef.current = next;
    setState(next);
    if (save && !next.finished) {
      const progress = {
        values: next.values,
        memos: next.memos,
        miss: next.miss,
        difficulty: daily ? 'daily' : difficulty,
        board: [next.solution, next.puzzle] as [Board, Board],
        elapsed: next.elapsed,
      };
      if (daily) {
        saveDailyProgress(progress);
      } else {
        saveProgress(progress);
      }
    }
    return next;
  }

  function snapshotOf(s: GameState): Snapshot {
    return {
      values: { ...s.values },
      memos: copyMemos(s.memos),
      miss: s.miss,
    };
  }

  // 操作直前の盤面を履歴に積んだ patch を返す（現行 pushHistory と同じ）
  function withHistory(s: GameState): Partial<GameState> {
    const history = [...s.history, snapshotOf(s)].slice(-HISTORY_LIMIT);
    return { history };
  }

  // 正解が入った数字を、同じ行・列・ブロックのメモから取り除く
  function removeMemoFromPeers(
    memos: Record<string, number[]>,
    index: number,
    num: string
  ): Record<string, number[]> {
    const next = copyMemos(memos);
    for (let i = 0; i < 81; i++) {
      if (i === index || !sameArea(i, index)) continue;
      const list = next[cellId(i)];
      if (list && list.includes(Number(num))) {
        next[cellId(i)] = list.filter((n) => n !== Number(num));
      }
    }
    return next;
  }

  // 正解の入力（数字入力・ヒント共通）
  function placeAnswer(s: GameState, index: number): void {
    const num = String(s.solution[rowOf(index)][colOf(index)]);
    const id = cellId(index);
    let memos = copyMemos(s.memos);
    delete memos[id];
    memos = removeMemoFromPeers(memos, index, num);
    playSound('place');
    update(
      {
        ...withHistory(s),
        selected: index,
        values: { ...s.values, [id]: num },
        memos,
      },
      true
    );
  }

  function inputNumber(num: string): void {
    const s = stateRef.current;
    if (s.paused || s.finished) return;
    const index = s.selected;
    const id = cellId(index);
    const answer = String(s.solution[rowOf(index)][colOf(index)]);
    const current = displayValue(s, index);

    // メモモード中は、未入力セルへの数字タップをメモの付け外しとして扱う
    if (s.memoMode && current === '') {
      const memos = copyMemos(s.memos);
      const list = memos[id] || [];
      memos[id] = list.includes(Number(num))
        ? list.filter((n) => n !== Number(num))
        : [...list, Number(num)];
      update({ ...withHistory(s), memos }, true);
      return;
    }

    if (num === answer) {
      placeAnswer(s, index);
    } else if (current === '') {
      // ミス：数字を1秒間だけ赤く表示し、ミス数を増やす
      // （現行はミス単体では途中保存しない）
      if (missTimeoutRef.current) {
        clearTimeout(missTimeoutRef.current);
      }
      playSound('error');
      update({ miss: s.miss + 1, missCell: { index, num } });
      missTimeoutRef.current = setTimeout(() => {
        update({ missCell: null });
      }, 1000);
    }
  }

  function hint(): void {
    const s = stateRef.current;
    if (s.paused || s.finished) return;
    let index = s.selected;
    if (displayValue(s, index) !== '') {
      index = -1;
      for (let i = 0; i < 81; i++) {
        if (displayValue(s, i) === '') {
          index = i;
          break;
        }
      }
    }
    if (index < 0) return;
    placeAnswer(stateRef.current, index);
  }

  function erase(): void {
    const s = stateRef.current;
    if (s.paused || s.finished) return;
    const index = s.selected;
    if (isGiven(s, index)) return;
    const id = cellId(index);
    const hasValue = s.values[id] !== undefined;
    const hasMemo = (s.memos[id] || []).length > 0;
    if (!hasValue && !hasMemo) return;
    const values = { ...s.values };
    delete values[id];
    const memos = copyMemos(s.memos);
    delete memos[id];
    update({ ...withHistory(s), values, memos }, true);
  }

  function undo(): void {
    const s = stateRef.current;
    if (s.paused || s.finished) return;
    if (s.history.length === 0) return;
    const last = s.history[s.history.length - 1];
    update(
      {
        values: { ...last.values },
        memos: copyMemos(last.memos),
        miss: last.miss,
        history: s.history.slice(0, -1),
      },
      true
    );
  }

  function toggleMemoMode(): void {
    const s = stateRef.current;
    update({ memoMode: !s.memoMode });
  }

  function select(index: number): void {
    update({ selected: index });
  }

  function moveSelection(key: string): void {
    const s = stateRef.current;
    let row = rowOf(s.selected);
    let col = colOf(s.selected);
    if (key === 'ArrowUp') row = Math.max(0, row - 1);
    if (key === 'ArrowDown') row = Math.min(8, row + 1);
    if (key === 'ArrowLeft') col = Math.max(0, col - 1);
    if (key === 'ArrowRight') col = Math.min(8, col + 1);
    update({ selected: row * 9 + col });
  }

  function pause(): void {
    update({ running: false, paused: true });
  }

  function resume(): void {
    update({ running: true, paused: false });
  }

  function reset(): void {
    // リセットは新しい問題でやり直す操作なので、途中保存を消してから読み直す
    // （デイリーチャレンジは日付シードのため、同じ日の問題でやり直しになる）
    if (daily) {
      clearDailyProgress();
    } else {
      clearProgress();
    }
    window.location.reload();
  }

  // タイマー（現行 timerEvent.js：読み込み直後から自動で進む）
  useEffect(() => {
    if (!state.running) return;
    const timer = setInterval(() => {
      const next = { ...stateRef.current, elapsed: stateRef.current.elapsed + 1 };
      stateRef.current = next;
      setState(next);
    }, 1000);
    return () => clearInterval(timer);
  }, [state.running]);

  // ポーズ中は body のクラスで盤面カバーを出す（現行と同じ CSS の仕組み）
  useEffect(() => {
    document.body.classList.toggle('board-paused', state.paused);
    return () => {
      document.body.classList.remove('board-paused');
    };
  }, [state.paused]);

  // クリア判定：全ての数字が9マスずつ置かれたら完了
  // （正解しか入力できない仕様のため、盤面が埋まれば正解と等しい）
  useEffect(() => {
    if (state.finished) return;
    const counts = countByDigit(state);
    const cleared = counts.slice(1).every((c) => c === 9);
    if (cleared) {
      if (daily) {
        setDailyRecord(recordDailyClear(dateKey, state.elapsed));
        clearDailyProgress();
      } else {
        recordClear(difficulty, state.elapsed);
        clearProgress();
      }
      update({ finished: true, running: false });
      playSound('clear');
      confetti();
    }
    // values が変わったときだけ判定すれば十分
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.values]);

  // ミス表示時のセルの揺れアニメーション（現行 missAnimetion と同じ）
  useEffect(() => {
    if (!state.missCell) return;
    const el = document.getElementById(cellId(state.missCell.index));
    if (el && typeof el.animate === 'function') {
      el.animate(
        [
          { offset: 0.0, transform: 'translate(0, 0)' },
          { offset: 0.05, transform: 'translate(-10%, 0)' },
          { offset: 0.1, transform: 'translate(10%, 0)' },
          { offset: 0.15, transform: 'translate(-10%, 0)' },
          { offset: 0.2, transform: 'translate(10%, 0)' },
          { offset: 0.25, transform: 'translate(-10%, 0)' },
          { offset: 0.3, transform: 'translate(0, 0)' },
          { offset: 1.0, transform: 'translate(0, 0)' },
        ],
        { duration: 3000 }
      );
    }
  }, [state.missCell]);

  // アンマウント時にミスのタイムアウトを片付ける
  useEffect(() => {
    return () => {
      if (missTimeoutRef.current) {
        clearTimeout(missTimeoutRef.current);
      }
    };
  }, []);

  return {
    state,
    daily,
    dateKey,
    dailyRecord,
    inputNumber,
    hint,
    erase,
    undo,
    toggleMemoMode,
    select,
    moveSelection,
    pause,
    resume,
    reset,
  };
}
