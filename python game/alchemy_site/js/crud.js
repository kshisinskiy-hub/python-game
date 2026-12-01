const STORAGE_KEY = 'alchemy_elements';
const MAX_PRICE = 1000000;
function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getDefaultElements() {
    return [
        { id: generateId(), name: 'Огонь', color: '#f7768e', rarity: 1, basePrice: 15, reactionRadius: 75 },
        { id: generateId(), name: 'Вода', color: '#7aa2f7', rarity: 1, basePrice: 15, reactionRadius: 75 },
        { id: generateId(), name: 'Земля', color: '#9ece6a', rarity: 1, basePrice: 15, reactionRadius: 70 },
        { id: generateId(), name: 'Воздух', color: '#bb9af7', rarity: 1, basePrice: 15, reactionRadius: 85 },
        { id: generateId(), name: 'Пар', color: '#c0caf5', rarity: 2, basePrice: 40, reactionRadius: 95 },
        { id: generateId(), name: 'Лава', color: '#ff9e64', rarity: 3, basePrice: 85, reactionRadius: 110 },
        { id: generateId(), name: 'Энергия', color: '#e0af68', rarity: 4, basePrice: 150, reactionRadius: 140 }
    ];
}

const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(String(c)) ? c : '#7aa2f7');
let editingId = null;
let sortState = { key: null, dir: 'asc' };

function loadItems() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
        const defaults = getDefaultElements();
        saveItems(defaults);
        return defaults;
    }
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveItems(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

// Экранирование спецсимволов HTML (защита от XSS)
function escapeHtml(str) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };
    return String(str).replace(/[&<>"']/g, (ch) => map[ch]);
}

function validateElement(data) {
    const errors = {};
    const name = String(data.name ?? '').trim();

    if (!name) {
        errors.name = 'Название обязательно';
    } else if (name.length > 40) {
        errors.name = 'Максимум 40 символов';
    }

    const rarity = Number(data.rarity);
    if (!Number.isInteger(rarity) || rarity < 1 || rarity > 10) {
        errors.rarity = 'Целое число от 1 до 10';
    }

    const basePrice = Number(data.basePrice);
    if (!Number.isFinite(basePrice) || basePrice < 0 || basePrice > MAX_PRICE) {
        errors.basePrice = `Цена от 0 до ${MAX_PRICE.toLocaleString('ru-RU')}`;
    }

    const reactionRadius = Number(data.reactionRadius);
    if (!Number.isFinite(reactionRadius) || reactionRadius < 10 || reactionRadius > 1000) {
        errors.reactionRadius = 'Радиус от 10 до 1000 px';
    }

    const color = String(data.color ?? '#7aa2f7');
    if (!/^#[0-9a-f]{6}$/i.test(color)) {
        errors.color = 'Некорректный цвет';
    }

    return {
        valid: Object.keys(errors).length === 0,
        errors,
        cleaned: { name, rarity, basePrice, reactionRadius, color }
    };
}

function getFilteredItems(items) {
    const searchInput = document.querySelector('#search-name');
    const priceInput = document.querySelector('#filter-price');

    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const maxPrice = priceInput ? Number(priceInput.value) : Infinity;

    return items.filter((item) => {
        const matchesName = String(item.name).toLowerCase().includes(query);
        const matchesPrice = Number(item.basePrice) <= maxPrice;
        return matchesName && matchesPrice;
    });
}

// Сортировка работает на копии массива, данные в LocalStorage не меняются
function sortItems(items) {
    const { key, dir } = sortState;
    if (!key) return items;
    const k = dir === 'asc' ? 1 : -1;

    return [...items].sort((a, b) => {
        if (key === 'name') {
            return k * String(a.name).localeCompare(String(b.name), 'ru', { sensitivity: 'base' });
        }
        return k * (Number(a[key]) - Number(b[key]));
    });
}

function updateSortIndicators() {
    document.querySelectorAll('#elements-table th[data-sort]').forEach((th) => {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.sort === sortState.key) {
            th.classList.add(sortState.dir === 'asc' ? 'sort-asc' : 'sort-desc');
        }
    });
}

function render() {
    const allItems = loadItems();
    const slider = document.querySelector('#filter-price');
    if (slider) {
        const wasAtMax = Number(slider.value) >= Number(slider.max);
        const highest = Math.max(0, ...allItems.map((i) => Number(i.basePrice) || 0));
        const newMax = Math.max(1000, Math.ceil(highest / 10) * 10);
        slider.max = newMax;
        if (wasAtMax) slider.value = newMax;
        const output = document.querySelector('#price-output');
        if (output) output.textContent = slider.value;
    }
    const filtered = sortItems(getFilteredItems(allItems));
    updateSortIndicators();

    const tbody = document.querySelector('#elements-table tbody');
    if (!tbody) return;

    const countEl = document.querySelector('#records-count');
    if (countEl) {
        countEl.textContent = `${filtered.length} из ${allItems.length}`;
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-row">Записи не найдены</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map((item) => {
        if (item.id === editingId) {
            return makeEditRow(item);
        }
        return `
            <tr data-id="${escapeHtml(item.id)}">
                <td><b>${escapeHtml(item.name)}</b></td>
                <td><span class="swatch" style="background:${safeColor(item.color)}"></span></td>
                <td>${escapeHtml(item.rarity)} / 10</td>
                <td>${escapeHtml(item.basePrice)}</td>
                <td>${escapeHtml(item.reactionRadius)} px</td>
                <td class="uuid-cell" title="${escapeHtml(item.id)}">${escapeHtml(String(item.id).slice(0, 8))}…</td>
                <td class="actions-col">
                    <button type="button" class="btn-edit" data-id="${escapeHtml(item.id)}" title="Редактировать">✎</button>
                    <button type="button" class="btn-delete" data-id="${escapeHtml(item.id)}" title="Удалить">✕</button>
                </td>
            </tr>
        `;
    }).join('');
}

function makeEditRow(item) {
    return `
        <tr data-id="${escapeHtml(item.id)}" class="editing">
            <td><input name="name" type="text" value="${escapeHtml(item.name)}" required></td>
            <td><input name="color" type="color" value="${safeColor(item.color)}"></td>
            <td><input name="rarity" type="number" value="${escapeHtml(item.rarity)}" min="1" max="10" step="1" required></td>
            <td><input name="basePrice" type="number" value="${escapeHtml(item.basePrice)}" min="0" max="${MAX_PRICE}" step="any" required></td>
            <td><input name="reactionRadius" type="number" value="${escapeHtml(item.reactionRadius)}" min="10" max="1000" required></td>
            <td class="uuid-cell">${escapeHtml(String(item.id).slice(0, 8))}…</td>
            <td class="actions-col">
                <button type="button" class="btn-save" data-id="${escapeHtml(item.id)}" title="Сохранить">✓</button>
                <button type="button" class="btn-cancel" data-id="${escapeHtml(item.id)}" title="Отмена">✕</button>
            </td>
        </tr>
    `;
}

// Create
const createForm = document.querySelector('#create-form');
createForm?.addEventListener('submit', (e) => {
    e.preventDefault();

    for (const span of createForm.querySelectorAll('.error')) {
        span.textContent = '';
    }

    const formData = new FormData(createForm);
    const raw = Object.fromEntries(formData.entries());
    const { valid, errors, cleaned } = validateElement(raw);

    if (!valid) {
        for (const [field, msg] of Object.entries(errors)) {
            const errSpan = document.querySelector(`#err-${field}`);
            if (errSpan) errSpan.textContent = msg;
        }
        return;
    }

    const newItem = {
        id: generateId(),
        ...cleaned
    };

    const items = loadItems();
    items.push(newItem);
    saveItems(items);

    createForm.reset();
    render();
});

// Update / Delete (делегирование событий на <tbody>)
document.querySelector('#elements-table tbody')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;

    const id = btn.dataset.id;

    if (btn.classList.contains('btn-edit')) {
        editingId = id;
        render();
    } else if (btn.classList.contains('btn-cancel')) {
        editingId = null;
        render();
    } else if (btn.classList.contains('btn-delete')) {
        if (!confirm('Удалить этот алхимический элемент?')) return;
        const items = loadItems().filter((el) => el.id !== id);
        saveItems(items);
        if (editingId === id) editingId = null;
        render();
    } else if (btn.classList.contains('btn-save')) {
        const row = btn.closest('tr');
        const raw = {
            name: row.querySelector('input[name="name"]')?.value,
            rarity: row.querySelector('input[name="rarity"]')?.value,
            basePrice: row.querySelector('input[name="basePrice"]')?.value,
            reactionRadius: row.querySelector('input[name="reactionRadius"]')?.value,
            color: row.querySelector('input[name="color"]')?.value
        };

        const { valid, errors, cleaned } = validateElement(raw);
        if (!valid) {
            alert('Ошибка валидации:\n' + Object.values(errors).join('\n'));
            return;
        }

        const items = loadItems().map((el) => (el.id === id ? { ...el, ...cleaned } : el));
        saveItems(items);
        editingId = null;
        render();
    }
});

// Сортировка по клику на заголовок: asc → desc → сброс
document.querySelector('#elements-table thead')?.addEventListener('click', (e) => {
    const th = e.target.closest('th[data-sort]');
    if (!th) return;
    const key = th.dataset.sort;

    if (sortState.key !== key) {
        sortState = { key, dir: 'asc' };
    } else if (sortState.dir === 'asc') {
        sortState.dir = 'desc';
    } else {
        sortState = { key: null, dir: 'asc' };
    }
    render();
});

// Поиск и фильтр
document.querySelector('#search-name')?.addEventListener('input', render);

const priceSlider = document.querySelector('#filter-price');
priceSlider?.addEventListener('input', () => {
    const output = document.querySelector('#price-output');
    if (output) output.textContent = priceSlider.value;
    render();
});

// Сброс к стартовому набору
document.querySelector('#btn-seed')?.addEventListener('click', () => {
    if (!confirm('Заменить текущую таблицу стартовым набором элементов?')) return;
    editingId = null;
    saveItems(getDefaultElements());
    render();
});

render();