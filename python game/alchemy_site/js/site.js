import './nav.js';
import { createWidget } from './widget-integration.js';
import { initHotbar } from './hotbar.js';
import { initMarket, getPrice } from './market.js';
import { spend, earn, say, resetWallet, SCENARIO_COSTS } from './wallet.js';
import { updateHud } from './hud.js';

const widget = await createWidget(document.querySelector('#game'), document.querySelector('#canvas-box'), updateHud);
// Платные сценарии: списание золота до выполнения, внутренние вызовы (шторм -> призыв) не списывают повторно
const raw = widget.scenarios;
const spawnFree = raw.spawnRandom.bind(raw); // хотбар (инвентарь) бесплатен
let inside = false;
for (const [name, cost] of Object.entries(SCENARIO_COSTS)) {
  const orig = raw[name];
  raw[name] = (...args) => {
    if (inside) return orig.apply(raw, args);
    if (!spend(cost)) { say(`Не хватает золота: нужно ${cost}з`, false); return false; }
    inside = true;
    try { return orig.apply(raw, args); } finally { inside = false; }
  };
  document.querySelector(`[data-scenario="${name}"]`)?.insertAdjacentHTML('beforeend', `<span class="cost">${cost}з</span>`);
}

// Рестарт (кнопка и клавиша R) возвращает кошелёк к стартовой сумме
const origReset = raw.resetGame;
raw.resetGame = (...args) => {
  const result = origReset.apply(raw, args);
  resetWallet();
  say('Игра перезапущена, кошелёк сброшен');
  return result;
};

// Продажа: убираем элемент с поля и получаем текущую рыночную цену из таблицы
function sell(item) {
  const els = widget.field.elements;
  const same = (e) => String(e.name).toLowerCase() === String(item.name).toLowerCase();
  const el = widget.activeElement && same(widget.activeElement) ? widget.activeElement : els.find(same);
  if (!el) { say(`На поле нет элемента «${item.name}»`, false); return; }
  const price = getPrice(item);
  widget.field.elements = els.filter((e) => e !== el);
  if (widget.activeElement === el) widget.activeElement = widget.field.elements.at(-1) ?? null;
  widget.spawnEffect(el.rect.centerx, el.rect.centery, '#e0af68', 90);
  earn(price);
  say(`Продано «${item.name}» за ${price.toFixed(2)}з`);
}

initHotbar(document.querySelector('#hotbar'), (item) => spawnFree(item));
initMarket(document.querySelector('#market-table tbody'), document.querySelector('#market-timer'), sell);
