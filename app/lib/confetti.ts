// クリア時の紙吹雪。旧版の src/js/confetti.js をそのまま移植。
// 外部ライブラリは使わず、Canvas にカラフルな紙片を舞わせるだけの
// 軽量な自前実装。数秒で全ての紙片が落ちきり、Canvas は消える。
export function confetti(): void {
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti-canvas';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const COLORS = [
    '#f94144',
    '#f3722c',
    '#f9c74f',
    '#90be6d',
    '#43aa8b',
    '#577590',
    '#b565d8',
  ];
  interface Piece {
    x: number;
    y: number;
    width: number;
    height: number;
    color: string;
    velocityY: number;
    velocityX: number;
    angle: number;
    angleVelocity: number;
    flip: number;
    flipVelocity: number;
  }
  const pieces: Piece[] = [];
  for (let i = 0; i < 160; i++) {
    pieces.push({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.5,
      width: 6 + Math.random() * 6,
      height: 8 + Math.random() * 8,
      color: COLORS[i % COLORS.length],
      velocityY: 2 + Math.random() * 3,
      velocityX: -1 + Math.random() * 2,
      angle: Math.random() * Math.PI * 2,
      angleVelocity: -0.1 + Math.random() * 0.2,
      flip: Math.random() * Math.PI * 2,
      flipVelocity: 0.05 + Math.random() * 0.1,
    });
  }

  const start = performance.now();
  const DURATION = 6000;

  function frame(now: number): void {
    const elapsed = now - start;
    ctx!.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i];
      piece.y += piece.velocityY;
      piece.x += piece.velocityX + Math.sin(elapsed / 300 + piece.flip) * 0.6;
      piece.angle += piece.angleVelocity;
      piece.flip += piece.flipVelocity;
      if (piece.y < canvas.height + 30) {
        alive = true;
      }
      ctx!.save();
      ctx!.translate(piece.x, piece.y);
      ctx!.rotate(piece.angle);
      // 紙片がひらひら回る見た目を、縦方向の潰れで表現する
      ctx!.scale(1, Math.abs(Math.cos(piece.flip)));
      ctx!.fillStyle = piece.color;
      ctx!.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
      ctx!.restore();
    }
    if (alive && elapsed < DURATION) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  }
  requestAnimationFrame(frame);
}
