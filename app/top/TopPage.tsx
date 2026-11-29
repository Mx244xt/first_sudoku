import { useState } from 'react';
import { loadProgress, loadStats, type ProgressData, type StatsData } from '../lib/storage';
import {
  formatDateKey,
  isDailyClearedToday,
  loadDailyRecord,
  todayDateKey,
} from '../lib/daily';
import { difficultyName, formatElapsedTime } from '../lib/format';

// トップ画面。現行 index.html + indexInfo.js の表示をそのまま再現する。
export default function TopPage() {
  const [progress] = useState<ProgressData | null>(() => loadProgress());
  const [stats] = useState<StatsData>(() => loadStats());
  const [dailyRecord] = useState(() => loadDailyRecord());
  const dailyDateKey = todayDateKey();
  const dailyCleared = isDailyClearedToday(dailyRecord, dailyDateKey);

  const go = (value: number) => {
    window.location.href = `./sudoku.html?value=${value}`;
  };

  const goDaily = () => {
    window.location.href = `./sudoku.html?value=40&mode=daily`;
  };

  const statLines: string[] = [];
  for (const key of ['30', '40', '50', '55']) {
    const clears = stats.clears[key];
    if (clears) {
      let line = `${difficultyName(key)}：クリア ${clears} 回`;
      if (stats.bestTimes[key]) {
        line += `／ベスト ${formatElapsedTime(stats.bestTimes[key])}`;
      }
      statLines.push(line);
    }
  }

  const filledCount = progress?.values
    ? Object.keys(progress.values).length
    : 0;

  return (
    <>
      <div className="container">
        <img src="./image/244.png" alt="244" />
        <h1>数独アプリ</h1>
        <h3>難易度を選択してください。</h3>
        <button onClick={() => go(30)} id="easy">
          イージー
        </button>
        <button onClick={() => go(40)} id="normal">
          ノーマル
        </button>
        <button onClick={() => go(50)} id="hard">
          ハード
        </button>
        <button onClick={() => go(55)} id="expert">
          エキスパート
        </button>
        <button onClick={goDaily} id="daily">
          デイリーチャレンジ（{formatDateKey(dailyDateKey)}）
        </button>
        <div
          id="dailyInfo"
          style={
            dailyCleared || dailyRecord.streak > 0
              ? { display: 'block' }
              : undefined
          }
        >
          {dailyCleared
            ? `本日クリア済み・連続 ${dailyRecord.streak} 日`
            : dailyRecord.streak > 0
              ? `連続 ${dailyRecord.streak} 日・今日の問題に挑戦しよう`
              : ''}
        </div>
        <div id="resumeInfo" style={progress ? { display: 'block' } : undefined}>
          {progress && (
            <a href={`./sudoku.html?value=${progress.difficulty}`}>
              {`つづきからプレイ（${difficultyName(progress.difficulty)}・入力済み ${filledCount} マス）`}
            </a>
          )}
        </div>
        <div
          id="statsInfo"
          style={statLines.length > 0 ? { display: 'block' } : undefined}
        >
          {statLines.join('　')}
        </div>
      </div>
      <a id="demo" href="./sudoku.html?value=1">
        demo
      </a>
    </>
  );
}
