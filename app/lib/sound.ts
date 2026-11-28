// 効果音。外部音声ファイルは使わず、Web Audio API のシンセサイズ音だけ
// で鳴らす（費用ゼロ・追加アセット不要）。ミュート設定は localStorage
// に永続化する。AudioContext が無い環境（テスト等）では無音で何もしない。

export type SoundKind = 'place' | 'error' | 'clear';

export const SOUND_ENABLED_KEY = 'sudoku-sound-enabled';

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_ENABLED_KEY) !== 'false';
  } catch (e) {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch (e) {
    // 保存に失敗しても切替自体は行う
  }
}

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextClass) {
    return null;
  }
  try {
    if (!audioContext) {
      audioContext = new AudioContextClass();
    }
    // 自動再生ポリシーで suspend されている場合は再開を試みる
    if (audioContext.state === 'suspended') {
      void audioContext.resume();
    }
    return audioContext;
  } catch (e) {
    return null;
  }
}

// 単音を鳴らす。type・周波数・長さ・開始遅延・音量を指定する。
function tone(
  ctx: AudioContext,
  type: OscillatorType,
  frequency: number,
  duration: number,
  delay: number,
  volume: number
): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  const start = ctx.currentTime + delay;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.05);
}

export function playSound(kind: SoundKind): void {
  if (!isSoundEnabled()) {
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  try {
    if (kind === 'place') {
      // 数字配置：短い高めのピッ
      tone(ctx, 'sine', 660, 0.09, 0, 0.15);
    } else if (kind === 'error') {
      // エラー：低めのブッという音
      tone(ctx, 'square', 160, 0.18, 0, 0.08);
    } else {
      // クリア：ドミソドの上行アルペジオ
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((frequency, i) => {
        tone(ctx, 'sine', frequency, 0.25, i * 0.11, 0.15);
      });
    }
  } catch (e) {
    // 音が鳴らなくてもゲーム自体は続行する
  }
}
