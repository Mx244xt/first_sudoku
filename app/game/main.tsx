import { createRoot } from 'react-dom/client';

// フェーズ1（土台）時点の仮エントリ。画面の React 実装はフェーズ2で行う。
function GamePagePlaceholder() {
  return <p>React 化フェーズ1（土台構築中）</p>;
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <GamePagePlaceholder />
);
