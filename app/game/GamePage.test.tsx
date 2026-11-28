import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import GamePage from './GamePage';
import { generateProblem } from '../lib/generator';
import { generateDailyProblem, todayDateKey } from '../lib/daily';
import type { ProgressData } from '../lib/storage';

// jsdom には Canvas 実装がないため、紙吹雪の描画先だけスタブする
// （現行 tests/sudoku.test.js と同じ方法）
function stubCanvas() {
  HTMLCanvasElement.prototype.getContext = function () {
    return {
      fillStyle: '',
      clearRect() {},
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      scale() {},
      fillRect() {},
    };
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
  // 紙吹雪のアニメーションは1フレームだけ進める（無限ループ防止）
  let rafUsed = false;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    if (!rafUsed) {
      rafUsed = true;
      cb(window.performance.now());
    }
    return 1;
  };
}

function renderGame(query: string) {
  window.history.replaceState(null, '', `/sudoku.html?${query}`);
  return render(<GamePage />);
}

function cells(container: HTMLElement) {
  return Array.from(container.querySelectorAll('.cell'));
}

function emptyCells(container: HTMLElement) {
  return cells(container).filter((c) => !c.getAttribute('data-value'));
}

function fillFirstEmpty(container: HTMLElement) {
  const cell = emptyCells(container)[0];
  fireEvent.click(cell);
  const answer = cell.getAttribute('data-ans') as string;
  fireEvent.click(document.getElementById(`panelNo.${answer}`) as HTMLElement);
  return cell;
}

beforeEach(() => {
  localStorage.clear();
  stubCanvas();
});

afterEach(() => {
  cleanup();
  document.body.classList.remove('board-paused');
  document.documentElement.classList.remove('dark');
  vi.restoreAllMocks();
});

test('盤面が81マス生成され、初期表示セルに data-given が付く', () => {
  const { container } = renderGame('value=30');
  expect(cells(container)).toHaveLength(81);
  const givens = container.querySelectorAll('.cell[data-given="true"]');
  expect(givens.length).toBeGreaterThan(0);
  expect(emptyCells(container).length).toBeGreaterThan(0);
});

test('正解を入力するとセルに値が入り、途中保存される', () => {
  const { container } = renderGame('value=30');
  const cell = fillFirstEmpty(container);
  expect(cell.getAttribute('data-value')).toBe(cell.getAttribute('data-ans'));
  const save = JSON.parse(
    localStorage.getItem('sudoku-progress') as string
  ) as ProgressData;
  expect(save.values[cell.getAttribute('id') as string]).toBe(
    cell.getAttribute('data-ans')
  );
  expect(save.difficulty).toBe('30');
});

test('間違った数字を入れるとミスになり、セルには残らない', () => {
  const { container } = renderGame('value=30');
  const cell = emptyCells(container)[0];
  fireEvent.click(cell);
  const answer = Number(cell.getAttribute('data-ans'));
  const wrong = answer === 9 ? 1 : answer + 1;
  fireEvent.click(
    document.getElementById(`panelNo.${wrong}`) as HTMLElement
  );
  expect(document.getElementById('miss')?.textContent).toBe('miss: 1');
  expect(cell.getAttribute('data-value')).toBeNull();
  // ミスした数字が一時的にセルへ表示される
  expect(cell.textContent).toBe(String(wrong));
});

test('メモモードでは数字がメモとして表示される', () => {
  const { container } = renderGame('value=30');
  fireEvent.click(document.getElementById('memoToggle') as HTMLElement);
  const cell = emptyCells(container)[0];
  fireEvent.click(cell);
  fireEvent.click(document.getElementById('panelNo.5') as HTMLElement);
  expect(cell.getAttribute('data-value')).toBeNull();
  expect(cell.querySelector('.memo-grid')).not.toBeNull();
  // 途中保存にもメモが入る
  const save = JSON.parse(
    localStorage.getItem('sudoku-progress') as string
  ) as ProgressData;
  expect(save.memos[cell.getAttribute('id') as string]).toEqual([5]);
});

test('Undoで入力が巻き戻り、消しゴムでも消える', () => {
  const { container } = renderGame('value=30');
  const cell = fillFirstEmpty(container);
  fireEvent.click(document.getElementById('undoButton') as HTMLElement);
  expect(cell.getAttribute('data-value')).toBeNull();

  const cell2 = fillFirstEmpty(container);
  fireEvent.click(cell2);
  fireEvent.click(document.getElementById('eraseButton') as HTMLElement);
  expect(cell2.getAttribute('data-value')).toBeNull();
});

test('ヒントで選択中の空きマスに正解が入る', () => {
  const { container } = renderGame('value=30');
  const cell = emptyCells(container)[0];
  fireEvent.click(cell);
  fireEvent.click(document.getElementById('hintButton') as HTMLElement);
  expect(cell.getAttribute('data-value')).toBe(cell.getAttribute('data-ans'));
});

test('ポーズ中は盤面カバーが有効になり、入力を受け付けない', () => {
  const { container } = renderGame('value=30');
  fireEvent.click(document.getElementById('pauseTime') as HTMLElement);
  expect(document.body.classList.contains('board-paused')).toBe(true);

  const cell = emptyCells(container)[0];
  fireEvent.click(cell);
  const answer = cell.getAttribute('data-ans') as string;
  fireEvent.click(
    document.getElementById(`panelNo.${answer}`) as HTMLElement
  );
  expect(cell.getAttribute('data-value')).toBeNull();

  fireEvent.click(document.getElementById('startTime') as HTMLElement);
  expect(document.body.classList.contains('board-paused')).toBe(false);
  fireEvent.click(
    document.getElementById(`panelNo.${answer}`) as HTMLElement
  );
  expect(cell.getAttribute('data-value')).toBe(answer);
});

test('置き切った数字キーは空白にならず exhausted クラスで薄く表示される', () => {
  const { container } = renderGame('value=1');
  const exhausted = container.querySelectorAll('.panel.exhausted');
  expect(exhausted).toHaveLength(8);
  exhausted.forEach((panel) => {
    expect(panel.textContent).not.toBe('');
  });
});

test('使い切った数字キーを押してもミスにならない', () => {
  const { container } = renderGame('value=1');
  const cell = emptyCells(container)[0];
  fireEvent.click(cell);
  const usedPanel = container.querySelector('.panel.exhausted') as HTMLElement;
  fireEvent.click(usedPanel);
  expect(document.getElementById('miss')?.textContent).toBe('');
  expect(cell.getAttribute('data-value')).toBeNull();
});

test('クリアすると紙吹雪と完了ダイアログが出て、統計が記録される', () => {
  const { container } = renderGame('value=1');
  const cell = fillFirstEmpty(container);
  expect(cell.getAttribute('data-value')).toBe(cell.getAttribute('data-ans'));

  const dialog = document.getElementById('finish-dialog') as HTMLElement;
  expect(dialog.hidden).toBe(false);
  expect(document.getElementById('finish-difficulty')?.textContent).toBe(
    'demo'
  );
  expect(document.getElementById('finish-miss')?.textContent).toBe('0');
  expect(document.getElementById('finish-time')?.textContent).toMatch(
    /^\d{2}:\d{2}:\d{2}$/
  );
  // 紙吹雪の Canvas は body 直下に生成される
  expect(document.querySelector('canvas.confetti-canvas')).not.toBeNull();
  const panels = container.querySelectorAll('.panel');
  expect(panels).toHaveLength(9);
  panels.forEach((panel) => {
    expect(panel.classList.contains('exhausted')).toBe(true);
    expect(panel.textContent).not.toBe('');
  });
  const stats = JSON.parse(localStorage.getItem('sudoku-stats') as string);
  expect(stats.clears['1']).toBe(1);
  expect(localStorage.getItem('sudoku-progress')).toBeNull();
});

test('完了ダイアログに「次の問題」ボタンとトップへのリンクがある', () => {
  renderGame('value=30');
  expect(document.getElementById('finish-next')).not.toBeNull();
  const top = document.getElementById('finish-top') as HTMLAnchorElement;
  expect(top.getAttribute('href')).toBe('./index.html');
});

test('途中保存があれば、入力値・メモ・ミス数・経過時間が復元される', () => {
  const board = generateProblem(30);
  const puzzle = board[1];
  // 最初の空きマスを特定し、そこへ入力済みの状態を作る
  let targetId = '';
  outer: for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (puzzle[r][c] === 0) {
        targetId = `No.${r * 9 + c + 1}`;
        break outer;
      }
    }
  }
  const idx = Number(targetId.replace('No.', '')) - 1;
  const progress: ProgressData = {
    values: { [targetId]: String(board[0][Math.floor(idx / 9)][idx % 9]) },
    memos: {},
    miss: 3,
    difficulty: '30',
    board,
    elapsed: 65,
  };
  localStorage.setItem('sudoku-progress', JSON.stringify(progress));

  const { container } = renderGame('value=30');
  const cell = document.getElementById(targetId) as HTMLElement;
  expect(cell.getAttribute('data-value')).toBe(progress.values[targetId]);
  expect(document.getElementById('miss')?.textContent).toBe('miss: 3');
  expect(document.getElementById('timer')?.textContent).toBe('00:01:05');
  expect(cells(container)).toHaveLength(81);
});

test('キーボード：数字キーで入力、Ctrl+ZでUndoできる', () => {
  const { container } = renderGame('value=1');
  const cell = emptyCells(container)[0];
  fireEvent.click(cell);
  const answer = cell.getAttribute('data-ans') as string;
  fireEvent.keyDown(document, { key: answer });
  expect(cell.getAttribute('data-value')).toBe(answer);
  // クリア後は盤面が確定するので、Undo の確認は別の盤面で行う
  cleanup();
  localStorage.clear();
  const { container: container2 } = renderGame('value=30');
  const cell2 = fillFirstEmpty(container2);
  fireEvent.keyDown(document, { key: 'z', ctrlKey: true });
  expect(cell2.getAttribute('data-value')).toBeNull();
});

test('ダークモード切替が html のクラスと保存に反映される', () => {
  renderGame('value=30');
  const toggle = document.getElementById('darkMode') as HTMLInputElement;
  fireEvent.click(toggle);
  expect(document.documentElement.classList.contains('dark')).toBe(true);
  expect(localStorage.getItem('sudoku-theme')).toBe('dark');
  fireEvent.click(toggle);
  expect(document.documentElement.classList.contains('dark')).toBe(false);
  expect(localStorage.getItem('sudoku-theme')).toBe('light');
});

describe('デイリーチャレンジ', () => {
  test('同じ日は同じ問題が出る（決定論的）', () => {
    const { container } = renderGame('value=40&mode=daily');
    const answers = cells(container).map((c) => c.getAttribute('data-ans'));
    // タイトルにデイリーチャレンジと日付が出る
    expect(document.getElementById('title')?.textContent).toContain(
      'デイリーチャレンジ'
    );
    cleanup();
    localStorage.clear();
    const { container: container2 } = renderGame('value=40&mode=daily');
    const answers2 = cells(container2).map((c) =>
      c.getAttribute('data-ans')
    );
    expect(answers2).toEqual(answers);
  });

  test('クリアするとデイリー記録にストリークが残り、通常統計には入らない', () => {
    const board = generateDailyProblem(todayDateKey());
    const solution = board[0];
    const puzzle = board[1];
    // 最後の1マス以外を入力済みにした途中保存を作る
    const values: Record<string, string> = {};
    let lastId = '';
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (puzzle[r][c] === 0) {
          lastId = `No.${r * 9 + c + 1}`;
        }
      }
    }
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (puzzle[r][c] === 0) {
          const id = `No.${r * 9 + c + 1}`;
          if (id !== lastId) {
            values[id] = String(solution[r][c]);
          }
        }
      }
    }
    const progress: ProgressData = {
      values,
      memos: {},
      miss: 0,
      difficulty: 'daily',
      board,
      elapsed: 120,
    };
    localStorage.setItem('sudoku-daily-progress', JSON.stringify(progress));

    const { container } = renderGame('value=40&mode=daily');
    const cell = document.getElementById(lastId) as HTMLElement;
    fireEvent.click(cell);
    const answer = cell.getAttribute('data-ans') as string;
    fireEvent.click(
      document.getElementById(`panelNo.${answer}`) as HTMLElement
    );
    expect(document.getElementById('finish-difficulty')?.textContent).toBe(
      'デイリーチャレンジ'
    );
    expect(document.getElementById('finish-streak')?.textContent).toBe(
      '1 日連続'
    );
    const record = JSON.parse(
      localStorage.getItem('sudoku-daily-record') as string
    );
    expect(record.streak).toBe(1);
    expect(record.lastClearedDate).toBe(todayDateKey());
    // 通常のクリア統計には記録されない
    expect(localStorage.getItem('sudoku-stats')).toBeNull();
    expect(localStorage.getItem('sudoku-daily-progress')).toBeNull();
    expect(cells(container)).toHaveLength(81);
  });
});

test('サウンド切替が保存に反映される', () => {
  renderGame('value=30');
  const toggle = document.getElementById('soundEnabled') as HTMLInputElement;
  expect(toggle.checked).toBe(true);
  fireEvent.click(toggle);
  expect(localStorage.getItem('sudoku-sound-enabled')).toBe('false');
  fireEvent.click(toggle);
  expect(localStorage.getItem('sudoku-sound-enabled')).toBe('true');
});

describe('レイアウトCSS（現行から引き継いだ public/css を使う）', () => {
  test('ゲーム画面の HTML が現行と同じ CSS を読み込む', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const html = fs.readFileSync(
      path.join(__dirname, '..', 'sudoku.html'),
      'utf8'
    );
    expect(html).toContain('./css/sudoku.css');
    expect(html).toContain('./css/finish.css');
    const css = fs.readFileSync(
      path.join(__dirname, '..', 'public', 'css', 'sudoku.css'),
      'utf8'
    );
    expect(css).toMatch(/--game-width/);
    expect(css).toMatch(/\.subPanel\s*\{[^}]*white-space:\s*nowrap/);
    expect(css).toMatch(/body\.board-paused #pause-cover/);
  });
});
