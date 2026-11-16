import { GameField } from '../../alchemy_js/js/game_field.js';
import { STATE } from '../../alchemy_js/js/constants.js';
import { createScenarios } from './scenarios.js';

const FRAME_MS = 1000 / 60; // фиксированный шаг симуляции (~16.67 мс)
const VISIBLE_RADIUS = 260; // радиус ограниченной видимости («туман»)
const BASE_SPEED = 4;       // px за шаг симуляции

const ELEMENT_COLORS = {
    fire: { fill: '#f7768e', stroke: '#ff9e64', rgb: '247, 118, 142' },
    water: { fill: '#7aa2f7', stroke: '#7dcfff', rgb: '122, 162, 247' },
    earth: { fill: '#9ece6a', stroke: '#73daca', rgb: '158, 206, 106' },
    air: { fill: '#bb9af7', stroke: '#c0caf5', rgb: '187, 154, 247' },
    steam: { fill: '#c0caf5', stroke: '#ffffff', rgb: '192, 202, 245' },
    lava: { fill: '#ff9e64', stroke: '#f7768e', rgb: '255, 158, 100' },
    mud: { fill: '#a98467', stroke: '#d4a373', rgb: '169, 132, 103' },
    energy: { fill: '#e0af68', stroke: '#ffff00', rgb: '224, 175, 104' },
    rain: { fill: '#2ac3de', stroke: '#7aa2f7', rgb: '42, 195, 222' }
};

class AlchemyWidgetApp {
    constructor(canvas, config) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.config = config;

        // Состояние симуляции
        this.paused = false;
        this.fogEnabled = true;
        this.steps = 0;
        this.craftedCount = 0;
        this.effects = []; // визуальные волны эффектов

        // Ввод с клавиатуры (массив-флаги)
        this.keys = {};
        this.spaceLock = false;

        // Ввод с мыши
        this.isMouseDragging = false;
        this.dragOffsetX = 0;
        this.dragOffsetY = 0;

        this.reset();
        this.scenarios = createScenarios(this);
        this._bindEvents();
    }

    reset() {
        this.field = new GameField(
            this.config.level ?? 1,
            this.config.initial_elements,
            this.config.recipes
        );
        this.effects = [];
        this.steps = 0;
        this.craftedCount = 0;
        this.paused = false;
        this.activeElement = this.field.elements[0] ?? null;
    }

    selectElement(el) {
        if (this.activeElement && this.activeElement !== el) {
            this.activeElement.transitionTo(STATE.IDLE);
        }
        this.activeElement = el;
    }

    spawnEffect(x, y, hexOrRgb = '122, 162, 247', maxRadius = 110) {
        // Преобразуем hex в rgb при необходимости
        let rgb = hexOrRgb;
        if (hexOrRgb.startsWith('#')) {
            const num = parseInt(hexOrRgb.slice(1), 16);
            rgb = `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
        }
        this.effects.push({
            x,
            y,
            radius: 10,
            maxRadius,
            rgb,
            get alpha() {
                return Math.max(0, 1 - this.radius / this.maxRadius);
            }
        });
    }

    _bindEvents() {
        // Клавиатура: только фиксация флагов 
        window.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            this.keys[key] = true;

            if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
                e.preventDefault();
            }
            if (key === 'r') {
                this.scenarios.resetGame();
            }
        });

        window.addEventListener('keyup', (e) => {
            const key = e.key.toLowerCase();
            this.keys[key] = false;
            if (key === ' ') this.spaceLock = false;
        });

        // Мышь: выбор и перетаскивание элементов на Canvas
        this.canvas.addEventListener('mousedown', (e) => {
            const { x, y } = this._getMousePos(e);
            for (let i = this.field.elements.length - 1; i >= 0; i--) {
                const el = this.field.elements[i];
                if (el.rect.collidepoint(x, y)) {
                    this.selectElement(el);
                    el.transitionTo(STATE.DRAGGING);
                    this.isMouseDragging = true;
                    this.dragOffsetX = el.rect.x - x;
                    this.dragOffsetY = el.rect.y - y;

                    // Поднимаем элемент на передний план
                    this.field.elements.splice(i, 1);
                    this.field.elements.push(el);
                    break;
                }
            }
        });

        this.canvas.addEventListener('mousemove', (e) => {
            if (!this.isMouseDragging || !this.activeElement) return;
            const { x, y } = this._getMousePos(e);
            const newX = Math.max(0, Math.min(this.canvas.width - this.activeElement.rect.w, x + this.dragOffsetX));
            const newY = Math.max(0, Math.min(this.canvas.height - this.activeElement.rect.h, y + this.dragOffsetY));
            this.activeElement.rect = this.activeElement.rect.move(
                newX - this.activeElement.rect.x,
                newY - this.activeElement.rect.y
            );
        });

        window.addEventListener('mouseup', () => {
            if (!this.isMouseDragging || !this.activeElement) return;
            this.isMouseDragging = false;
            this.activeElement.transitionTo(STATE.IDLE);
            this._checkCollisionsForActive();
        });

        // Кнопки сценариев в интерфейсе
        for (const btn of document.querySelectorAll('[data-scenario]')) {
            btn.addEventListener('click', () => {
                const name = btn.dataset.scenario;
                if (this.scenarios[name]) {
                    this.scenarios[name]();
                }
            });
        }
    }

    _getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    _readInput() {
        return {
            up: Boolean(this.keys['w'] || this.keys['arrowup']),
            down: Boolean(this.keys['s'] || this.keys['arrowdown']),
            left: Boolean(this.keys['a'] || this.keys['arrowleft']),
            right: Boolean(this.keys['d'] || this.keys['arrowright']),
            sprint: Boolean(this.keys['shift']),
            craft: Boolean(this.keys[' '])
        };
    }

    // Один фиксированный шаг логики симуляции
    step() {
        // Обновляем эффекты (даже если нет движения, волны затухают)
        for (const eff of this.effects) {
            eff.radius += 2.8;
        }
        this.effects = this.effects.filter((eff) => eff.radius < eff.maxRadius);

        if (this.paused) return;
        this.steps++;

        const input = this._readInput();
        const active = this.activeElement;

        if (active && !this.isMouseDragging) {
            let dx = 0;
            let dy = 0;
            if (input.left) dx -= 1;
            if (input.right) dx += 1;
            if (input.up) dy -= 1;
            if (input.down) dy += 1;

            if (dx !== 0 || dy !== 0) {
                // Нормализация диагонального вектора
                const len = Math.hypot(dx, dy);
                const speed = BASE_SPEED * (input.sprint ? 1.8 : 1.0);
                const stepX = (dx / len) * speed;
                const stepY = (dy / len) * speed;

                // Иммутабельный move() с проверкой границ холста
                const candidate = active.rect.move(stepX, stepY);
                if (
                    candidate.x >= 0 &&
                    candidate.y >= 0 &&
                    candidate.x + candidate.w <= this.canvas.width &&
                    candidate.y + candidate.h <= this.canvas.height
                ) {
                    active.rect = candidate;
                    active.transitionTo(STATE.DRAGGING);
                }
            } else if (active.state === STATE.DRAGGING) {
                active.transitionTo(STATE.IDLE);
            }
        }

        // Действие по клавише Space (одно нажатие — одна попытка крафта)
        if (input.craft && !this.spaceLock) {
            this.spaceLock = true;
            this._checkCollisionsForActive(true);
        }
    }

    _checkCollisionsForActive(allowThreshold = false) {
        const active = this.activeElement;
        if (!active) return;

        for (const other of [...this.field.elements]) {
            if (other === active) continue;

            const collided = active.rect.colliderect(other.rect);
            const inThreshold = allowThreshold && active.checkThreshold(other, 0.15, 0.02);

            if (collided || inThreshold) {
                const crafted = this.attemptCombine(active, other);
                if (crafted) break;
            }
        }
    }

    attemptCombine(elem1, elem2) {
        const newElem = this.field.tryCraft(elem1, elem2);
        if (!newElem) {
            // Визуальный импульс неудачной реакции
            this.spawnEffect(elem1.rect.centerx, elem1.rect.centery, '247, 118, 142', 65);
            return null;
        }

        elem1.transitionTo(STATE.CRAFTED);
        elem2.transitionTo(STATE.CRAFTED);

        this.field.elements = this.field.elements.filter((e) => e !== elem1 && e !== elem2);
        this.field.elements.push(newElem);
        this.selectElement(newElem);
        this.craftedCount++;

        const palette = ELEMENT_COLORS[newElem.typeId] || { rgb: '158, 206, 106' };
        this.spawnEffect(newElem.rect.centerx, newElem.rect.centery, palette.rgb, 140);
        return newElem;
    }

    // Отрисовка кадра на Canvas
    render() {
        const { ctx, canvas } = this;

        // 1. Очистка и заливка фона
        ctx.fillStyle = '#16161e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // 2. Алхимическая сетка поля (с учётом радиуса видимости)
        this._drawGrid();

        // 3. Отрисовка эффектов (расширяющиеся кольца с затуханием alpha)
        for (const eff of this.effects) {
            ctx.strokeStyle = `rgba(${eff.rgb}, ${eff.alpha.toFixed(3)})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(eff.x, eff.y, eff.radius, 0, Math.PI * 2);
            ctx.stroke();
        }

        // 4. Отрисовка элементов
        for (const el of this.field.elements) {
            this._drawElement(el);
        }

        // 5. Отрисовка границы радиуса видимости («туман»)
        if (this.fogEnabled && this.activeElement) {
            const [cx, cy] = this.activeElement.rect.center;
            ctx.strokeStyle = 'rgba(122, 162, 247, 0.25)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.arc(cx, cy, VISIBLE_RADIUS, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // 6. Обновление HUD в DOM без пересоздания узлов
        this._updateHUD();
    }

    _drawGrid() {
        const { ctx, canvas } = this;
        const tileSize = 40;
        const center = this.activeElement ? this.activeElement.rect.center : [canvas.width / 2, canvas.height / 2];

        for (let y = 0; y < canvas.height; y += tileSize) {
            for (let x = 0; x < canvas.width; x += tileSize) {
                const dist = Math.hypot(x + tileSize / 2 - center[0], y + tileSize / 2 - center[1]);
                if (this.fogEnabled && dist > VISIBLE_RADIUS) continue;

                ctx.strokeStyle = 'rgba(65, 72, 104, 0.25)';
                ctx.lineWidth = 1;
                ctx.strokeRect(x, y, tileSize, tileSize);
            }
        }
    }

    _drawElement(el) {
        const { ctx } = this;
        const isActive = el === this.activeElement;

        // Проверка видимости (неактивные элементы за пределами радиуса скрываются в «тумане»)
        if (this.fogEnabled && this.activeElement && !isActive) {
            const dist = this.activeElement.distanceTo(el);
            if (dist > VISIBLE_RADIUS) return;
        }

        const palette = ELEMENT_COLORS[el.typeId] || { fill: '#565f89', stroke: '#a9b1d6' };
        const { x, y, w, h } = el.rect;

        // Тело элемента (примитивы Canvas)
        ctx.fillStyle = palette.fill;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 12);
        ctx.fill();

        // Рамка (у активного или перетаскиваемого элемента подсвечивается)
        ctx.strokeStyle = isActive ? '#ffffff' : palette.stroke;
        ctx.lineWidth = isActive ? 3 : 1.5;
        ctx.stroke();

        // Внутренний алхимический символ (круг)
        ctx.fillStyle = 'rgba(22, 22, 30, 0.35)';
        ctx.beginPath();
        ctx.arc(el.rect.centerx, el.rect.centery - 6, 18, 0, Math.PI * 2);
        ctx.fill();

        // Подпись названия элемента
        ctx.fillStyle = '#16161e';
        ctx.font = 'bold 13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(el.name, el.rect.centerx, y + h - 10);

        // Индикатор состояния конечного автомата над элементом
        if (isActive || el.state !== STATE.IDLE) {
            const badgeColor = el.state === STATE.DRAGGING ? '#e0af68' : '#7aa2f7';
            ctx.fillStyle = badgeColor;
            ctx.beginPath();
            ctx.arc(el.rect.centerx, y - 10, 5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    _updateHUD() {
        document.querySelector('#hud-status').textContent = this.paused ? 'Пауза' : 'Активна';
        document.querySelector('#hud-active').textContent = this.activeElement ? this.activeElement.name : '—';
        document.querySelector('#hud-state').textContent = this.activeElement ? this.activeElement.state : '—';
        document.querySelector('#hud-count').textContent = this.field.elements.length;
        document.querySelector('#hud-crafted').textContent = this.craftedCount;
        document.querySelector('#hud-steps').textContent = this.steps;
        document.querySelector('#hud-fog').textContent = this.fogEnabled ? `${VISIBLE_RADIUS} px` : 'Откл.';
    }
}

// Инициализация приложения
async function init() {
    let config;
    try {
        const response = await fetch('../alchemy_js/recipes.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        config = await response.json();
    } catch (err) {
        console.warn('Не удалось загрузить recipes.json, используются значения по умолчанию:', err);
        config = {
            level: 1,
            initial_elements: [
                { type: 'fire', x: 100, y: 100 },
                { type: 'water', x: 220, y: 100 },
                { type: 'earth', x: 340, y: 100 },
                { type: 'air', x: 460, y: 100 }
            ],
            recipes: {
                'fire+water': 'steam',
                'earth+fire': 'lava',
                'earth+water': 'mud',
                'air+fire': 'energy',
                'air+water': 'rain'
            }
        };
    }

    const canvas = document.querySelector('#game');
    const widget = new AlchemyWidgetApp(canvas, config);

    window.AlchemyWidget = {
        widget,
        scenarios: widget.scenarios
    };

    let last = performance.now();
    let accumulator = 0;

    function loop(now) {
        const deltaMs = Math.min(now - last, 100);
        last = now;
        accumulator += deltaMs;

        while (accumulator >= FRAME_MS) {
            widget.step();
            accumulator -= FRAME_MS;
        }

        widget.render();
        requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
}

init();