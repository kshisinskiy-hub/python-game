// Кошелёк игрока: баланс в LocalStorage, цены сценариев, всплывающие сообщения
const KEY = 'alchemy_wallet';
const START_BALANCE = 500;
export const SCENARIO_COSTS = { spawnRandom: 20, craftPulse: 30, toggleFog: 10, alchemyStorm: 100 }; // цены вызова сценариев

const round2 = (n) => Math.round(n * 100) / 100;
let balance = START_BALANCE;
try {
  const saved = localStorage.getItem(KEY);
  if (saved !== null && Number.isFinite(Number(saved))) balance = Number(saved);
} catch {  }

const balanceEl = document.querySelector('#wallet-balance');
const msgEl = document.querySelector('#msg');
let msgTimer;

function show() {
  balanceEl.textContent = String(balance);
  try { localStorage.setItem(KEY, String(balance)); } catch {  }
}
export const getBalance = () => balance;
export function spend(cost) {
  if (balance < cost) return false;
  balance = round2(balance - cost); show(); return true;
}
export function resetWallet() { balance = START_BALANCE; show(); }
export function earn(sum) { balance = round2(balance + sum); show(); }
export function say(text, ok = true) {
  msgEl.textContent = text;
  msgEl.className = `msg ${ok ? 'ok' : 'bad'}`;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { msgEl.textContent = ''; }, 3500);
}
show();
