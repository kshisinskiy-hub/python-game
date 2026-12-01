// Хотбар: карточки из LocalStorage (ключ ЛР6), клик — выбор и призыв элемента в котёл
const STORAGE_KEY = 'alchemy_elements';
export const TYPE_BY_NAME = { 'огонь': 'fire', 'вода': 'water', 'земля': 'earth', 'воздух': 'air',
  'пар': 'steam', 'лава': 'lava', 'грязь': 'mud', 'энергия': 'energy', 'дождь': 'rain' };

export function loadInventory() {
  try {
    const arr = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (e) { console.error('Ошибка парсинга LocalStorage:', e); return []; }
}
export const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(String(c)) ? c : null);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initHotbar(container, onPick) {
  let selectedId = null, lastRaw = null;
  function render() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === lastRaw) return;
    lastRaw = raw;
    container.innerHTML = loadInventory().map((it) => `
      <div class="hotbar-card${it.id === selectedId ? ' selected' : ''}" data-id="${esc(it.id)}" style="border-left:5px solid ${safeColor(it.color) || 'var(--border)'}">
        <div class="card-name">${esc(it.name)}</div>
        <div class="card-stats">★${esc(it.rarity)} · ${esc(it.basePrice)}з</div>
      </div>`).join('') || '<div class="empty">Инвентарь пуст — добавьте элементы на странице CRUD</div>';
  }
  container.addEventListener('click', (e) => {
    const card = e.target.closest('.hotbar-card');
    if (!card) return;
    selectedId = card.dataset.id;
    const item = loadInventory().find((i) => i.id === selectedId);
    lastRaw = null; render();
    if (item) onPick(item);
  });
  window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) render(); });
  setInterval(render, 1000);
  render();
}
