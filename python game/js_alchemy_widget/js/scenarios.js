import { Element } from '../../alchemy_js/js/element.js';
import { STATE } from '../../alchemy_js/js/constants.js';

const BASE_TYPES = ['fire', 'water', 'earth', 'air'];

export function createScenarios(widget) {
    return {
        // 1. Призвать случайный или заданный базовый элемент на поле
        spawnRandom(type = null, x = null, y = null) {
            // Пул случайных элементов: по умолчанию базовые; сайт (ЛР 7) подставляет свой через widget.spawnPool
            const pool = widget.spawnPool ? widget.spawnPool() : BASE_TYPES;
            const chosenType = type || pool[Math.floor(Math.random() * pool.length)];
            const spawnX = x !== null ? x : Math.floor(80 + Math.random() * 640);
            const spawnY = y !== null ? y : Math.floor(80 + Math.random() * 440);

            // строка — базовый тип ядра; объект — запись инвентаря (ЛР 6)
            const el = typeof chosenType === 'string'
                ? new Element(chosenType, spawnX, spawnY)
                : widget.createCustomElement(chosenType, spawnX, spawnY);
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
                // Используем метод ядра  (расстояние + экспоненциальное затухание >= порога)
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
            const pool = widget.spawnPool ? widget.spawnPool() : null;
            const list = pool
                ? Array.from({ length: 5 }, () => pool[Math.floor(Math.random() * pool.length)])
                : BASE_TYPES;
            for (const t of list) {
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