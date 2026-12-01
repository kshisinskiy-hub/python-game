// Подключение Canvas-виджета ЛР5
import { AlchemyWidgetApp, loadConfig } from '../../js_alchemy_widget/js/widget.js';
import { Element } from '../../alchemy_js/js/element.js';
import { loadInventory, TYPE_BY_NAME, safeColor } from './hotbar.js';

const BASE_TYPES = ['fire', 'water', 'earth', 'air'];
const typeOf = (item) => TYPE_BY_NAME[String(item.name).toLowerCase()] ?? null;

const FRAME_MS = 1000 / 60;

export async function createWidget(canvas, box, onFrame) {
  const widget = new AlchemyWidgetApp(canvas, await loadConfig());
  widget.onFrame = onFrame;

  // Запись инвентаря -> элемент на поле. Известное имя (Огонь, Лава…) берёт тип ядра,
  // новое имя создаётся «пустым» элементом с названием и цветом из CRUD.
  widget.createCustomElement = (item, x, y) => {
    const known = typeOf(item);
    const el = new Element(known ?? 'fire', x, y);
    if (!known) {
      Object.defineProperty(el, 'name', { value: item.name, writable: true, configurable: true });
      Object.defineProperty(el, 'typeId', { value: `custom:${item.id}`, writable: true, configurable: true });
    }
    const color = safeColor(item.color);
    if (color) el.color = color;
    return el;
  };

  // Пул «Призвать элемент» и «Алхимический шторм»: все записи инвентаря + базовые типы, которых в нём нет
  widget.spawnPool = () => {
    const inv = loadInventory();
    const rest = BASE_TYPES.filter((t) => !inv.some((i) => typeOf(i) === t));
    return [...inv, ...rest];
  };

  // Холст вписывается в контейнер с сохранением 4:3 — поле целиком, без прокрутки
  const fit = () => {
    const k = Math.min(box.clientWidth / canvas.width, box.clientHeight / canvas.height);
    canvas.style.width = `${Math.floor(canvas.width * k)}px`;
    canvas.style.height = `${Math.floor(canvas.height * k)}px`;
  };
  new ResizeObserver(fit).observe(box);
  fit();

  let last = performance.now(), acc = 0;
  (function loop(now) {
    acc += Math.min(now - last, 100); last = now;
    while (acc >= FRAME_MS) { widget.step(); acc -= FRAME_MS; }
    widget.render();
    requestAnimationFrame(loop);
  })(last);
  window.AlchemyWidget = { widget, scenarios: widget.scenarios };
  return widget;
}
