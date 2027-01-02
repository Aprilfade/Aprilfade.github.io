// 勾选项表示开播时的选择，暂停期间也能改。
const demo = document.querySelector('.simulator');
const switches = demo.querySelectorAll('input');
const button = demo.querySelector('button');
const status = demo.querySelector('[role="status"]');
let live = true;

function render(message) {
  demo.classList.toggle('paused', !live);
  demo.querySelector('#state').textContent = live ? '直播中' : '已下播';
  button.textContent = live ? '模拟下播' : '模拟开播';
  for (const input of switches) {
    input.nextElementSibling.textContent = live
      ? (input.checked ? '运行中' : '已关闭')
      : (input.checked ? '开播时开启' : '开播时关闭');
  }
  status.textContent = message;
}

button.addEventListener('click', () => {
  live = !live;
  render(live ? '已开播，按最新选择恢复。' : '已暂停，监听继续。可改开关。');
});

demo.addEventListener('change', () => {
  render(live ? '已更新本场设置。' : '已更新快照，下次开播生效。');
});

render('勾选功能，再模拟下播。');
demo.hidden = false;
