// Динамическая таблица рынка: цены стартуют от basePrice (LocalStorage), обновление каждые 10 с
import { loadInventory } from './hotbar.js';
const PERIOD = 10;
const prices = new Map(); // id -> текущая цена

// Текущая рыночная цена записи инвентаря (для продажи)
export function getPrice(item) {
  return prices.get(item.id) ?? (Number(item.basePrice) || 0);
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function tick() {
  return loadInventory().map((it) => {
    const base = Number(it.basePrice) || 0;
    const prev = prices.get(it.id) ?? base;
    // случайный шаг ±8% с лёгким возвратом к базовой цене
    const next = Math.max(0.01, prev * (1 + (Math.random() - 0.5) * 0.16) + (base - prev) * 0.05);
    prices.set(it.id, next);
    return { it, price: next, delta: next - prev, prev };
  });
}

function draw(rows, tbody) {
  tbody.innerHTML = rows.map(({ it, price, delta, prev }) => {
    const cls = delta > 0 ? 'up' : delta < 0 ? 'down' : '';
    const arrow = delta > 0 ? '▲' : delta < 0 ? '▼' : '•';
    const pct = prev ? (delta / prev) * 100 : 0;
    return `<tr class="${cls}"><td>${esc(it.name)}</td><td>${price.toFixed(2)}</td><td>${arrow} ${Math.abs(pct).toFixed(1)}%</td><td><button type="button" class="sell" data-id="${esc(it.id)}">Продать</button></td></tr>`;
  }).join('') || '<tr><td colspan="4" class="empty">Нет данных</td></tr>';
}

export function initMarket(tbody, timerEl, onSell) {
  tbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button.sell');
    const item = btn && loadInventory().find((i) => i.id === btn.dataset.id);
    if (item) onSell(item);
  });
  let left = PERIOD;
  const update = () => draw(tick(), tbody);
  update();
  setInterval(() => {
    left--;
    if (left <= 0) { update(); left = PERIOD; }
    timerEl.textContent = left;
  }, 1000);
}
