// 表示まわりの共通関数。現行の clickEvent.js / indexInfo.js の表記と同一。

export const DIFFICULTY_NAMES: Record<string, string> = {
  '1': 'demo',
  '30': 'イージー',
  '40': 'ノーマル',
  '50': 'ハード',
  '55': 'エキスパート',
};

export function difficultyName(difficulty: string): string {
  return DIFFICULTY_NAMES[String(difficulty)] || difficulty;
}

// 経過秒数を HH:MM:SS に整形する
export function formatElapsedTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return pad(hours) + ':' + pad(minutes) + ':' + pad(seconds);
}
