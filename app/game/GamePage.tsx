import { useEffect, useRef, useState } from 'react';
import {
  cellId,
  colOf,
  countByDigit,
  displayValue,
  isGiven,
  rowOf,
  sameArea,
  useSudokuGame,
  type GameState,
} from './useSudokuGame';
import { loadTheme, saveTheme } from '../lib/storage';
import { formatDateKey } from '../lib/daily';
import {
  isSoundEnabled,
  setSoundEnabled as saveSoundEnabled,
} from '../lib/sound';
import { difficultyName, formatElapsedTime } from '../lib/format';

// ハイライト色はダークモードに合わせて切り替える（現行 clickEvent.js と同じ値）
const COLORS = {
  light: { line: '#E4E6F3', cell: '#B9DEF8', answer: '#4f7ca1' },
  dark: { line: '#3a4157', cell: '#2f5d7d', answer: '#8fc3e8' },
};
const MISS_COLOR = '#f7c1ca';
const MISS_TEXT_COLOR = '#FF0000';

function cellClassName(index: number): string {
  const row = rowOf(index) + 1;
  const col = colOf(index) + 1;
  const box =
    Math.floor((row - 1) / 3) * 3 + Math.floor((col - 1) / 3) + 1;
  return `cell col${row} row${col} box${box}`;
}

interface CellColors {
  line: string;
  cell: string;
  answer: string;
}

function cellBackground(
  state: GameState,
  index: number,
  highlightSame: boolean,
  areaHighlight: boolean,
  colors: CellColors
): string {
  if (state.finished) return colors.line;
  if (state.missCell && state.missCell.index === index) return MISS_COLOR;
  const selectedValue = displayValue(state, state.selected);
  let bg = '';
  if (
    highlightSame &&
    selectedValue !== '' &&
    displayValue(state, index) === selectedValue
  ) {
    bg = colors.cell;
  }
  if (areaHighlight && sameArea(index, state.selected)) {
    bg = colors.line;
  }
  if (index === state.selected) {
    bg = colors.cell;
  }
  return bg;
}

function SwitchRow(props: {
  label: string;
  description: string;
  inputId: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <>
      <ul className="side_menu_list">
        <li>{props.label}</li>
        <label className="switch__label">
          <input
            id={props.inputId}
            type="checkbox"
            className="switch__input"
            checked={props.checked}
            onChange={(e) => props.onChange(e.target.checked)}
          />
          <span className="switch__content"></span>
          <span className="switch__circle"></span>
        </label>
      </ul>
      <div className="feature_description">{props.description}</div>
    </>
  );
}

export default function GamePage() {
  const params = new URLSearchParams(window.location.search);
  const difficulty = params.get('value') ?? '30';
  const daily = params.get('mode') === 'daily';
  const game = useSudokuGame(difficulty, { daily });
  const { state } = game;

  const [menuOpen, setMenuOpen] = useState(false);
  const [decorSwitchOn, setDecorSwitchOn] = useState(false);
  const [highlightSame, setHighlightSame] = useState(true);
  const [areaHighlight, setAreaHighlight] = useState(true);
  const [dark, setDark] = useState<boolean>(() => loadTheme() === 'dark');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    isSoundEnabled()
  );

  const toggleSound = (enabled: boolean) => {
    setSoundEnabled(enabled);
    saveSoundEnabled(enabled);
  };

  const colors = dark ? COLORS.dark : COLORS.light;
  const counts = countByDigit(state);

  // ダークモード：html のクラスと保存を同期する（現行 darkModeEvent と同じ）
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    saveTheme(dark ? 'dark' : 'light');
  }, [dark]);

  // キーボード操作（現行 keyboardEvent と同じ割り当て）
  const handlersRef = useRef(game);
  handlersRef.current = game;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const g = handlersRef.current;
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z' || e.key === 'Z') {
          e.preventDefault();
          g.undo();
        }
        return;
      }
      if (/^[1-9]$/.test(e.key)) {
        g.inputNumber(e.key);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        g.erase();
      } else if (e.key === 'm' || e.key === 'M') {
        g.toggleMemoMode();
      } else if (e.key === 'h' || e.key === 'H') {
        g.hint();
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        g.moveSelection(e.key);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleMenu = () => setMenuOpen((open) => !open);

  return (
    <>
      <div
        className={menuOpen ? 'modal modal_open' : 'modal'}
        onClick={toggleMenu}
      ></div>
      <div className={menuOpen ? 'side_menu' : 'side_menu close'}>
        <div
          className={decorSwitchOn ? 'switch_outer active' : 'switch_outer'}
          onClick={() => setDecorSwitchOn((on) => !on)}
        >
          <div
            className={decorSwitchOn ? 'toggle_switch active' : 'toggle_switch'}
          ></div>
        </div>
        <nav>
          <div className="close_button">
            <button onClick={toggleMenu}>
              <img
                className="side_menu_icon"
                src="./image/icon/back_button.png"
                alt="閉じる"
              />
            </button>
          </div>
          <SwitchRow
            label="同じ数字をハイライト"
            description="数字付きマスを選択する時、同じ数字をハイライト"
            inputId="highlightSameNumber"
            checked={highlightSame}
            onChange={setHighlightSame}
          />
          <SwitchRow
            label="エリアをハイライト"
            description="選んだマスが所在する行、列、ブロックをハイライト"
            inputId="areaHighlight"
            checked={areaHighlight}
            onChange={setAreaHighlight}
          />
          <SwitchRow
            label="ダークモード"
            description="画面を暗い配色にする（トップ画面にも反映）"
            inputId="darkMode"
            checked={dark}
            onChange={setDark}
          />
          <SwitchRow
            label="サウンド"
            description="数字の配置・エラー・クリア時の効果音を鳴らす"
            inputId="soundEnabled"
            checked={soundEnabled}
            onChange={toggleSound}
          />
        </nav>
      </div>
      <div className="header">
        <div className="close_button">
          <button onClick={toggleMenu}>
            <img
              className="side_menu_icon"
              src="./image/icon/setting_button.png"
              alt="設定"
            />
          </button>
        </div>
      </div>
      <div id="container">
        <h1 id="title">
          {daily
            ? `デイリーチャレンジ ${formatDateKey(game.dateKey)}`
            : '初めての数独'}
        </h1>
        <section>
          <a id="back_page" href="./index.html">
            戻る
          </a>
          <div id="miss">{state.miss > 0 ? `miss: ${state.miss}` : ''}</div>
          <div id="haed">
            <button id="resetTime" hidden={state.running} onClick={game.reset}>
              <img
                className="timerIcon"
                src="./image/icon/reset_button.png"
                alt="リセット"
              />
            </button>
            <button id="startTime" hidden={state.running} onClick={game.resume}>
              <img
                className="timerIcon"
                src="./image/icon/play_button.png"
                alt="再生"
              />
            </button>
            <button id="pauseTime" hidden={!state.running} onClick={game.pause}>
              <img
                className="timerIcon"
                src="./image/icon/pause_button.png"
                alt="一時停止"
              />
            </button>
            <img className="timerIcon" src="./image/icon/clock.png" alt="Timer" />
            <div id="timer">{formatElapsedTime(state.elapsed)}</div>
          </div>
        </section>
        <div id="board-wrap">
          <div id="grid-container">
            {Array.from({ length: 81 }, (_, index) => {
              const value = displayValue(state, index);
              const given = isGiven(state, index);
              const memos = state.memos[cellId(index)] || [];
              const isMissCell =
                state.missCell && state.missCell.index === index;
              return (
                <div
                  key={index}
                  className={cellClassName(index)}
                  id={cellId(index)}
                  data-ans={state.solution[rowOf(index)][colOf(index)]}
                  {...(value !== '' ? { 'data-value': value } : {})}
                  {...(given ? { 'data-given': 'true' } : {})}
                  style={{
                    backgroundColor: cellBackground(
                      state,
                      index,
                      highlightSame,
                      areaHighlight,
                      colors
                    ),
                    ...(value !== '' && !given
                      ? { color: colors.answer }
                      : {}),
                    ...(isMissCell ? { color: MISS_TEXT_COLOR } : {}),
                  }}
                  onClick={() => game.select(index)}
                >
                  {isMissCell
                    ? state.missCell!.num
                    : value !== ''
                      ? value
                      : memos.length > 0 && (
                          <div className="memo-grid">
                            {Array.from({ length: 9 }, (_, i) => (
                              <span key={i}>
                                {memos.includes(i + 1) ? i + 1 : ''}
                              </span>
                            ))}
                          </div>
                        )}
                </div>
              );
            })}
          </div>
          <div
            id="pause-cover"
            aria-hidden="true"
            onClick={() => game.resume()}
          >
            <span className="pause-cover-title">一時停止中</span>
            <span className="pause-cover-hint">タップで再開</span>
          </div>
        </div>
        <div id="inputPanel-container">
          {Array.from({ length: 9 }, (_, i) => {
            const num = i + 1;
            const exhausted = counts[num] === 9;
            return (
              <button
                key={num}
                className={exhausted ? 'panel exhausted' : 'panel'}
                id={`panelNo.${num}`}
                onClick={() => {
                  if (!exhausted) game.inputNumber(String(num));
                }}
              >
                {num}
              </button>
            );
          })}
        </div>
        <div id="subPanel-container">
          <button
            id="memoToggle"
            className={state.memoMode ? 'subPanel active' : 'subPanel'}
            aria-pressed={state.memoMode}
            onClick={game.toggleMemoMode}
          >
            {state.memoMode ? 'メモ：ON' : 'メモ：OFF'}
          </button>
          <button id="hintButton" className="subPanel" onClick={game.hint}>
            ヒント
          </button>
          <button
            id="undoButton"
            className="subPanel"
            disabled={state.history.length === 0}
            onClick={game.undo}
          >
            もどす
          </button>
          <button id="eraseButton" className="subPanel" onClick={game.erase}>
            消しゴム
          </button>
        </div>
      </div>
      <div id="finish-dialog" className="finish-dialog" hidden={!state.finished}>
        <div className="finish-dialog-box">
          <h2 className="finish-dialog-title">クリア！</h2>
          <dl className="finish-stats">
            <div className="finish-stat">
              <dt>難易度</dt>
              <dd id="finish-difficulty">
                {daily ? 'デイリーチャレンジ' : difficultyName(difficulty)}
              </dd>
            </div>
            <div className="finish-stat">
              <dt>タイム</dt>
              <dd id="finish-time">{formatElapsedTime(state.elapsed)}</dd>
            </div>
            <div className="finish-stat">
              <dt>ミス</dt>
              <dd id="finish-miss">{state.miss}</dd>
            </div>
            {daily && game.dailyRecord && (
              <div className="finish-stat">
                <dt>連続記録</dt>
                <dd id="finish-streak">{game.dailyRecord.streak} 日連続</dd>
              </div>
            )}
          </dl>
          <div className="finish-buttons">
            <button
              id="finish-next"
              className="finish-button primary"
              onClick={() => window.location.reload()}
            >
              {daily ? 'もう一度プレイ' : '次の問題'}
            </button>
            <a id="finish-top" className="finish-button" href="./index.html">
              トップへ戻る
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
