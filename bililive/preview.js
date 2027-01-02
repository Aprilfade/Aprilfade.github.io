// This is a silent illustration. Position the sample comments on one shared clock.
const preview = document.querySelector('.preview');
const controls = preview.querySelector('.controls');
const play = controls.querySelector('.play');
const toggle = controls.querySelector('.toggle');
const comments = preview.querySelector('.comments');
const seek = controls.querySelector('input');
const clock = controls.querySelector('.time');
const duration = Number(seek.max);
const initialTime = Number(seek.defaultValue);
let frame;
let start;

function render(seconds) {
  const time = Math.min(seconds, duration);
  const whole = Math.floor(time);
  seek.value = time;
  seek.setAttribute('aria-valuetext', time.toFixed(1) + ' 秒，共 ' + duration + ' 秒');
  seek.style.setProperty('--progress', (time / duration) * 100 + '%');
  clock.firstChild.data = '00:' + String(whole).padStart(2, '0') + ' ';
  // The CSS offsets also give the static preview its initial composition.
  comments.style.setProperty('--travel', (initialTime - time) * 10 + '%');
}

function pause() {
  cancelAnimationFrame(frame);
  frame = null;
  play.classList.remove('playing');
  play.setAttribute('aria-label', '播放弹幕示意');
}

function tick(now) {
  const time = Math.max(0, (now - start) / 1000);
  render(time);
  if (time >= duration) pause();
  else frame = requestAnimationFrame(tick);
}

play.addEventListener('click', () => {
  if (frame) return pause();
  if (Number(seek.value) === duration) render(0);
  if (comments.hidden) toggle.click();
  start = performance.now() - Number(seek.value) * 1000;
  play.classList.add('playing');
  play.setAttribute('aria-label', '暂停弹幕示意');
  frame = requestAnimationFrame(tick);
});
seek.addEventListener('input', () => {
  render(Number(seek.value));
  start = performance.now() - Number(seek.value) * 1000;
});
toggle.addEventListener('click', () => {
  comments.hidden = !comments.hidden;
  toggle.setAttribute('aria-pressed', String(!comments.hidden));
  if (comments.hidden) pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
render(initialTime);
controls.hidden = false;
