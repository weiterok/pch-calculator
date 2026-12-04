(function (root) {
  'use strict';

  // Calculation mirrors the "Калькулятор ПЧ" sheet (B5:B28).
  function calc(inp, RATES) {
    var S = inp.amount, X = inp.free, Y = inp.payments, custom = !!inp.custom, limit = inp.limit;

    if (!(S > 0)) return { error: 'Введіть суму товару більше 0' };
    if (!Number.isInteger(Y) || Y < 2 || Y > 25) return { error: 'Кількість платежів: ціле число від 2 до 25' };
    if (Y > X && (!Number.isInteger(X) || X < 3 || X > 24))
      return { error: 'Кількість платежів без комісії: ціле число від 3 до 24' };
    if (custom && Y <= X && !(limit > 0 && limit < S))
      return { error: 'Ліміт клієнта має бути більшим за 0 і меншим за суму товару' };

    var free = Y <= X;
    var table = custom ? RATES.custom : RATES.std;
    var rate = free ? 0 : table[Y][X];
    var first = custom && free ? S - limit : S / Y;
    var rest = S - first;
    var n = Y - 1;
    var base = rest / n;
    var fee = custom ? rest * rate : S * rate;
    var monthly = base + fee;
    var totalFee = fee * (custom ? n : Y);

    return {
      type: custom
        ? (free ? 'Кастомний перший платіж (безкоштовний термін)' : 'Платна ПЧ з кастомним першим платежем')
        : (free ? 'ПЧ без комісії (безкоштовний термін)' : 'Стандартна платна ПЧ'),
      rate: rate, first: first, rest: rest, n: n, base: base, fee: fee, monthly: monthly,
      totalFee: totalFee, total: S + totalFee, overpay: totalFee / S,
      effRate: !custom && !free && RATES.eff[Y] ? RATES.eff[Y][X] : null
    };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { calc: calc }; }
  if (typeof document === 'undefined') return;

  var RATES = root.RATES;
  var $ = function (id) { return document.getElementById(id); };
  var state = { amount: 50000, free: 3, payments: 10, custom: false, limit: 25000 };

  var NBSP = ' ';
  function groupInt(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP); }
  function money(v) {
    var s = Math.abs(v).toFixed(2);
    var p = s.split('.');
    return groupInt(p[0]) + '.' + p[1] + ' ₴';
  }
  function moneyShort(v) {
    var r = Math.round(v * 100) / 100;
    var s = Number.isInteger(r) ? String(r) : r.toFixed(2);
    var p = s.split('.');
    return groupInt(p[0]) + (p[1] ? '.' + p[1] : '') + ' ₴';
  }
  function pct(v, d) { return (v * 100).toFixed(d).replace('.', ',') + '%'; }
  function plural(n) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'платіж';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'платежі';
    return 'платежів';
  }
  function parseNum(str) {
    var t = String(str).replace(/[\s  ]/g, '').replace(',', '.');
    var v = parseFloat(t);
    return isFinite(v) ? v : NaN;
  }
  function sanitizeMoney(el) {
    var v = el.value.replace(/[^\d.,\s]/g, '');
    if (v !== el.value) el.value = v;
  }
  function fitInput(el) { el.style.width = Math.max(2, el.value.length) + 'ch'; }

  function row(dt, dd, cls) {
    return '<div' + (cls ? ' class="' + cls + '"' : '') + '><dt>' + dt + '</dt><dd>' + dd + '</dd></div>';
  }

  function render() {
    var r = calc(state, RATES);
    var hero = document.querySelector('.hero');
    var big = $('monthly');

    $('count').textContent = state.payments;
    $('countLabel').textContent = plural(state.payments);
    $('minus').disabled = state.payments <= 2;
    $('plus').disabled = state.payments >= 25;
    $('xVal').textContent = state.free;
    $('xMinus').disabled = state.free <= 3;
    $('xPlus').disabled = state.free >= 24;
    $('limitRow').hidden = !state.custom;
    var ignored = state.custom && state.payments > state.free;
    $('limitNote').hidden = !ignored;
    $('limitNote').textContent = 'Ліміт діє, лише якщо платежів не більше ' + state.free + ' (безкоштовні від магазину).';

    hero.classList.toggle('invalid', !!r.error);
    $('error').hidden = !r.error;
    big.classList.toggle('dim', !!r.error);

    var sum = $('sum');
    if (r.error) {
      $('error').textContent = r.error;
      big.textContent = '— ₴';
      sum.innerHTML = '';
      return;
    }

    $('first').textContent = moneyShort(r.first);
    big.textContent = money(r.monthly);
    $('fee').textContent = moneyShort(r.fee);

    var html = '';
    html += row('Тип ПЧ', r.type);
    html += row('Ставка комісії за місяць', pct(r.rate, 2));
    if (r.effRate !== null && r.effRate !== undefined) html += row('Ефективна ставка', pct(r.effRate, 2));
    html += row('Перший платіж', moneyShort(r.first));
    html += row('Залишок після першого', moneyShort(r.rest));
    html += row('Платежів після першого', r.n);
    html += row('Щомісячний платіж без комісії', moneyShort(r.base));
    html += row('Комісія на місяць', moneyShort(r.fee));
    html += row('Щомісячний платіж', moneyShort(r.monthly));
    html += row('Комісія за весь термін', moneyShort(r.totalFee));
    html += row('Переплата від суми товару', pct(r.overpay, 1));
    html += row('Загалом до сплати', moneyShort(r.total), 'total');
    sum.innerHTML = html;
  }

  var Stats = root.PchStats || { send: function () {}, calc: function () {} };
  function track() { if (!calc(state, RATES).error) Stats.calc(state); }

  function set(key, v) { state[key] = v; render(); track(); }

  function bindMoney(el, key, fallback) {
    el.addEventListener('input', function () {
      sanitizeMoney(el);
      fitInput(el);
      state[key] = parseNum(el.value);
      render();
      track();
    });
    el.addEventListener('focus', function () { setTimeout(function () { el.select(); }, 0); });
    el.addEventListener('blur', function () {
      if (!(state[key] > 0)) state[key] = fallback;
      var p = String(state[key]).split('.');
      el.value = groupInt(p[0]) + (p[1] ? ',' + p[1] : '');
      fitInput(el);
      render();
    });
    fitInput(el);
  }

  function holdRepeat(btn, fn) {
    var t1, t2;
    function stop() { clearTimeout(t1); clearInterval(t2); }
    btn.addEventListener('pointerdown', function (e) {
      if (btn.disabled) return;
      e.preventDefault();
      fn();
      t1 = setTimeout(function () { t2 = setInterval(function () { if (btn.disabled) stop(); else fn(); }, 90); }, 400);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { btn.addEventListener(ev, stop); });
    btn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });
  }

  bindMoney($('amount'), 'amount', 50000);
  bindMoney($('limit'), 'limit', 25000);

  holdRepeat($('minus'), function () { if (state.payments > 2) set('payments', state.payments - 1); });
  holdRepeat($('plus'), function () { if (state.payments < 25) set('payments', state.payments + 1); });
  holdRepeat($('xMinus'), function () { if (state.free > 3) set('free', state.free - 1); });
  holdRepeat($('xPlus'), function () { if (state.free < 24) set('free', state.free + 1); });

  $('custom').addEventListener('change', function (e) {
    set('custom', e.target.checked);
    Stats.send('toggle_custom', { on: e.target.checked });
  });

  var sheet = $('sheet'), scrim = $('scrim');
  function openSheet() {
    Stats.send('open_sheet');
    scrim.hidden = false;
    requestAnimationFrame(function () { scrim.classList.add('show'); sheet.classList.add('show'); });
    sheet.setAttribute('aria-hidden', 'false');
  }
  function closeSheet() {
    scrim.classList.remove('show'); sheet.classList.remove('show');
    sheet.setAttribute('aria-hidden', 'true');
    setTimeout(function () { scrim.hidden = true; }, 250);
  }
  $('openSheet').addEventListener('click', openSheet);
  scrim.addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  // swipe-down to close
  var startY = null;
  sheet.addEventListener('touchstart', function (e) { if (sheet.scrollTop <= 0) startY = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchend', function (e) {
    if (startY !== null && e.changedTouches[0].clientY - startY > 80) closeSheet();
    startY = null;
  });

  render();
})(typeof window !== 'undefined' ? window : globalThis);
