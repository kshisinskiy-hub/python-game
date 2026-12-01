// Бургер-меню: общее для всех страниц
const burger = document.querySelector('#burger');
const menu = document.querySelector('#mobile-menu');
if (burger && menu) {
  burger.addEventListener('click', () => menu.classList.toggle('open'));
  menu.querySelectorAll('.mobile-link').forEach((a) => a.addEventListener('click', () => menu.classList.remove('open')));
}
