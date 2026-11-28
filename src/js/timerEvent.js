let elapsedTime = 0;
let timerInterval;
const startButton = document.getElementById('startTime');
const pauseButton = document.getElementById('pauseTime');
const resetButton = document.getElementById('resetTime');

window.addEventListener('DOMContentLoaded', function () {
  timerStrat();
});
startButton.addEventListener('click', () => {
  document.body.classList.remove('board-paused');
  timerStrat();
});
pauseButton.addEventListener('click', () => {
  // ポーズ中は盤面をカバーで隠す（body のクラスで CSS が切り替わる）
  document.body.classList.add('board-paused');
  timerPause();
});
// カバーをタップしても再開できる
const pauseCover = document.getElementById('pause-cover');
if (pauseCover) {
  pauseCover.addEventListener('click', () => {
    startButton.click();
  });
}
resetButton.addEventListener('click', () => {
  // リセットは新しい問題でやり直す操作なので、途中保存を消してから読み直す
  try {
    localStorage.removeItem('sudoku-progress');
  } catch (e) {
    // 何もしない
  }
  location.reload();
});

function timerStrat() {
  startButton.setAttribute('hidden', 'ture');
  pauseButton.removeAttribute('hidden');
  resetButton.setAttribute('hidden', 'ture');
  timerInterval = setInterval(() => {
    elapsedTime++;
    displayTime(elapsedTime);
  }, 1000);
}

function timerPause() {
  pauseButton.setAttribute('hidden', 'ture');
  startButton.removeAttribute('hidden');
  resetButton.removeAttribute('hidden');
  clearInterval(timerInterval);
}

function displayTime(elapsedTime) {
  const hours = Math.floor(elapsedTime / 3600);
  const minutes = Math.floor((elapsedTime % 3600) / 60);
  const seconds = elapsedTime % 60;
  let CurrentTime = `${padZero(hours)}:${padZero(minutes)}:${padZero(seconds)}`;
  timer.textContent = CurrentTime;
}

function padZero(num) {
  return num.toString().padStart(2, '0');
}