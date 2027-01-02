'use strict';

const controls = document.querySelector('#preview .switch');
const buttons = controls.querySelectorAll('button');
const dialog = document.querySelector('#preview dialog');
const original = dialog.querySelector('.original');

function showShot(selected) {
  for (const button of buttons) {
    const active = button === selected;
    button.setAttribute('aria-pressed', String(active));
    document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
  }
}

for (const button of buttons) {
  button.addEventListener('click', () => showShot(button));
}
showShot(buttons[0]);
controls.hidden = false;

// The image links remain usable without JavaScript or native dialog support.
if (typeof dialog.showModal === 'function') {
  for (const link of document.querySelectorAll('.shots a')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      dialog.querySelector('#shot-title').textContent = link.nextElementSibling.querySelector('strong').textContent;
      original.replaceChildren(link.querySelector('img').cloneNode());
      dialog.showModal();
      // The login form is centered within a wide screenshot.
      const overflow = original.scrollWidth - original.clientWidth;
      dialog.querySelector('.pan-hint').hidden = overflow <= 0;
      original.scrollTo(link.closest('figure').id === 'login' ? overflow / 2 : 0, 0);
    });
  }
}
