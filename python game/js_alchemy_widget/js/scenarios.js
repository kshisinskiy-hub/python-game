import { Element } from '../../alchemy_js/js/element.js';
import { STATE } from '../../alchemy_js/js/constants.js';

const BASE_TYPES = ['fire', 'water', 'earth', 'air'];

export function createScenarios(widget) {
    return {
        // 1. Призвать случайный или заданный базовый элемент на поле
        spawnRandom(type = null, x = null, y = null) {
            const chosenType = type || BASE_TYPES[Math.floor(Math.random() * BASE_TYPES.length)];
            const spawnX = x !== null ? x : Math.floor(80 + Math.random() * 640);
            const spawnY = y !== null ? y : Math.floor(80 + Math.random() * 440);

            const el = new Element(chosenType, spawnX, spawnY);
            widget.field.elements.push(el);
            widget.selectElement(el);
            widget.spawnEffect(el.rect.centerx, el.rect.centery, '#7aa2f7', 90);
            return el;
        },

        // 2. Вспышка реакций: проверяет пороговое затухание от активного элемента ко всем остальным
        craftPulse() {
            const active = widget.activeElement;
            if (!active) return false;

            widget.spawnEffect(active.rect.centerx, active.rect.centery, '#ff9e64', 180);

            for (const other of [...widget.field.elements]) {
                if (other === active) continue;
                // Используем метод ядра из ЛР 4 (расстояние + экспоненциальное затухание >= порога)
                if (active.checkThreshold(other, 0.15, 0.02)) {
                    const crafted = widget.attemptCombine(active, other);
                    if (crafted) return true;
                }
            }
            return false;
        },

        // 3. Включение / отключение ограниченной видимости («туман войны»)
        toggleFog() {
            widget.fogEnabled = !widget.fogEnabled;
            return widget.fogEnabled;
        },

        // 4. Алхимический шторм: призывает 4 элемента и запускает импульс
        alchemyStorm() {
            for (const t of BASE_TYPES) {
                this.spawnRandom(t);
            }
            this.craftPulse();
        },

        // 5. Пауза симуляции
        togglePause() {
            widget.paused = !widget.paused;
            return widget.paused;
        },

        // 6. Сброс партии к начальному состоянию
        resetGame() {
            widget.reset();
        }
    };
}