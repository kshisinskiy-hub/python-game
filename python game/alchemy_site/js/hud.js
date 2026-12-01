// Динамический HUD: значения приходят из движка, обновляются существующие узлы
const MAX_ON_FIELD = 12;
const fill = document.querySelector('#meter-fill');
const label = document.querySelector('#hud-label');
const active = document.querySelector('#hud-active');
const crafted = document.querySelector('#hud-crafted');

export function updateHud(widget) {
  const level = Math.min(1, widget.field.elements.length / MAX_ON_FIELD);
  fill.style.width = `${Math.round(level * 100)}%`;
  fill.className = 'meter-fill ' + (level < 0.33 ? 'low' : level < 0.66 ? 'mid' : 'high');
  label.textContent = level < 0.33 ? 'СПОКОЙНО' : level < 0.66 ? 'ПОВЫШЕНА' : 'КРИТИЧНО';
  active.textContent = widget.activeElement ? widget.activeElement.name : '—';
  crafted.textContent = widget.craftedCount;
}
