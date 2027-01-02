'use strict';

const gallery = document.querySelector('.gallery');
const topics = [...gallery.querySelectorAll('.topic')];
const desktop = window.matchMedia('(min-width: 801px)');
let current = 0;

function select(index) {
  current = index;
  topics.forEach((topic, position) => {
    const active = position === index;
    topic.classList.toggle('selected', active);
    topic.querySelector('button').setAttribute('aria-pressed', String(active));
    topic.nextElementSibling.hidden = !active;
  });
}

// Small screens and browsers without scripts show each screenshot with its description.
function arrange() {
  gallery.classList.toggle('interactive', desktop.matches);
  topics.forEach((topic, index) => {
    const title = topic.querySelector('h3');
    const figure = topic.nextElementSibling;
    if (desktop.matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-controls', figure.id);
      button.textContent = title.textContent;
      button.addEventListener('click', () => select(index));
      title.replaceChildren(button);
    } else {
      title.textContent = title.textContent;
      topic.classList.remove('selected');
      figure.hidden = false;
    }
  });
  if (desktop.matches) select(current);
}
arrange();
desktop.addEventListener('change', arrange);

const dialog = document.querySelector('dialog');
if (dialog.showModal) {
  const preview = dialog.querySelector('img');
  const caption = dialog.querySelector('#caption');
  gallery.addEventListener('click', event => {
    const link = event.target.closest('figure a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const image = link.querySelector('img');
    preview.setAttribute('width', image.getAttribute('width'));
    preview.setAttribute('height', image.getAttribute('height'));
    preview.src = link.href;
    preview.alt = link.querySelector('img').alt;
    caption.textContent = link.nextElementSibling.textContent;
    dialog.showModal();
    dialog.querySelector('.canvas').scrollTo(0, 0);
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}
