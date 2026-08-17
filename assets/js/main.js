/* ==========================================================================
   Mama Made Meal Prep
   Scroll reveals + the weekly order builder.
   Rebuilt in plain JavaScript, no framework, no build step.
   ========================================================================== */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- scroll reveals ---------------- */
  var panels = document.querySelectorAll('.mm');
  if (reduced || !('IntersectionObserver' in window)) {
    panels.forEach(function (el) { el.classList.add('in'); });
  } else {
    panels.forEach(function (el, i) {
      el.classList.add('armed');
      el.style.transitionDelay = (i % 4) * 85 + 'ms';
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    panels.forEach(function (el) { io.observe(el); });
    // safety: never leave content hidden if the observer misses
    setTimeout(function () { panels.forEach(function (el) { el.classList.add('in'); }); }, 2600);
  }

  /* ---------------- order builder ---------------- */
  var order = document.getElementById('order');
  if (!order) return;

  var MEALS = [
    { key: 'tikka',   name: 'Chicken Tikka Masala',        price: 19 },
    { key: 'pork',    name: 'Lao Pork Belly with Jeow Som', price: 18 },
    { key: 'shrimp',  name: 'Creamy Chipotle Shrimp Bowl',  price: 20 },
    { key: 'beef',    name: 'Beef Tips & Gravy',            price: 19 },
    { key: 'lasagna', name: 'Mama Made Lasagna Soup',       price: 20 }
  ];

  var state = {
    qty: { tikka: 0, pork: 0, shrimp: 0, beef: 0, lasagna: 0 },
    fulfill: 'Pick up',
    city: 'Temecula',
    slot: 'Mon 10 AM to 12 PM',
    status: 'building'
  };

  var DELIVERY_FEE = 8;

  /* ---- find the pieces in the rendered markup ---- */
  var rows = [];
  order.querySelectorAll('button').forEach(function (b) {
    var t = (b.textContent || '').trim();
    if (t !== '+' && t !== '\u2212' && t !== '-') return;
    var group = b.parentElement;
    var row = group.parentElement;
    if (rows.indexOf(row) === -1) rows.push(row);
  });

  // pair each row with a meal, in DOM order
  rows.forEach(function (row, i) {
    if (!MEALS[i]) return;
    var meal = MEALS[i];
    var btns = row.querySelectorAll('button');
    var count = row.querySelector('span span') || row.querySelector('span');
    // the quantity readout sits between the two buttons
    var group = btns[0] ? btns[0].parentElement : null;
    if (group) {
      var spans = group.querySelectorAll('span');
      if (spans.length) count = spans[spans.length - 1];
    }
    meal.el = { row: row, count: count };
    if (btns[0]) btns[0].addEventListener('click', function () { bump(meal.key, -1); });
    if (btns[1]) btns[1].addEventListener('click', function () { bump(meal.key, 1); });
  });

  function bump(key, d) {
    state.qty[key] = Math.max(0, Math.min(20, (state.qty[key] || 0) + d));
    render();
  }

  /* ---- the pill selectors: fulfillment, city, time slot ---- */
  var pillGroups = { fulfill: [], city: [], slot: [] };
  var CITIES = ['Temecula', 'Menifee', 'Wildomar', 'Lake Elsinore', 'Hemet', 'Murrieta'];
  var SLOTS  = ['Mon 10 AM to 12 PM', 'Mon 12 to 3 PM', 'Mon 3 to 6 PM'];

  order.querySelectorAll('button').forEach(function (b) {
    var t = (b.textContent || '').trim();
    if (t === '+' || t === '\u2212' || t === '-') return;

    if (t.indexOf('Pick up') === 0)   { pillGroups.fulfill.push({ el: b, val: 'Pick up' }); }
    else if (t.indexOf('Delivery') === 0) { pillGroups.fulfill.push({ el: b, val: 'Delivery' }); }
    else if (CITIES.indexOf(t) !== -1)    { pillGroups.city.push({ el: b, val: t }); }
    else if (SLOTS.indexOf(t) !== -1)     { pillGroups.slot.push({ el: b, val: t }); }
  });

  Object.keys(pillGroups).forEach(function (k) {
    pillGroups[k].forEach(function (p) {
      p.el.addEventListener('click', function () { state[k] = p.val; render(); });
    });
  });

  var ON  = { border: '1px solid #E8A9B4', background: 'rgba(232,169,180,.2)', color: '#FFF3F4' };
  var OFF = { border: '1px solid rgba(255,243,244,.24)', background: 'transparent', color: 'rgba(255,243,244,.76)' };

  /* ---- the summary panel ---- */
  var summary = null;
  order.querySelectorAll('div').forEach(function (d) {
    if (summary) return;
    if ((d.textContent || '').trim().indexOf('Your order') === 0 && d.children.length > 1) summary = d;
  });
  if (!summary) {
    var yo = Array.prototype.filter.call(order.querySelectorAll('div'), function (d) {
      return (d.textContent || '').trim() === 'Your order';
    })[0];
    summary = yo ? yo.parentElement : null;
  }

  var emptyMsg = summary ? summary.querySelector('p') : null;
  var placeBtn = null;
  order.querySelectorAll('button').forEach(function (b) {
    if ((b.textContent || '').trim().toUpperCase().indexOf('PLACE ORDER') !== -1) placeBtn = b;
  });

  // the four summary rows and the total
  var sumRows = [];
  if (summary) {
    summary.querySelectorAll('div').forEach(function (d) {
      var sp = d.children;
      if (sp.length === 2 && sp[0].tagName === 'SPAN' && sp[1].tagName === 'SPAN') sumRows.push(d);
    });
  }

  // a cart list we insert ourselves, above the summary rows
  var cartBox = null;
  if (summary && sumRows.length) {
    cartBox = document.createElement('div');
    cartBox.style.cssText = 'display:none;margin:14px 0 4px;padding-bottom:12px;' +
      'border-bottom:1px solid rgba(196,88,106,.18);font-size:14px;';
    sumRows[0].parentElement.insertBefore(cartBox, sumRows[0]);
  }

  function money(n) { return '$' + n; }

  function render() {
    var count = 0, subtotal = 0, lines = [];

    MEALS.forEach(function (m) {
      var q = state.qty[m.key] || 0;
      if (m.el && m.el.count) m.el.count.textContent = q;
      if (!q) return;
      count += q;
      subtotal += q * m.price;
      lines.push({ label: q + ' \u00d7 ' + m.name, amount: money(q * m.price) });
    });

    var fee = (state.fulfill === 'Delivery' && count) ? DELIVERY_FEE : 0;
    if (fee) lines.push({ label: 'Delivery fee', amount: money(fee) });

    // pill states
    Object.keys(pillGroups).forEach(function (k) {
      pillGroups[k].forEach(function (p) {
        var st = (state[k] === p.val) ? ON : OFF;
        p.el.style.border = st.border;
        p.el.style.background = st.background;
        p.el.style.color = st.color;
      });
    });

    // cart lines
    if (cartBox) {
      if (lines.length) {
        cartBox.style.display = 'block';
        cartBox.innerHTML = lines.map(function (l) {
          return '<div style="display:flex;justify-content:space-between;gap:14px;padding:4px 0;' +
                 'color:#6B5459"><span>' + l.label +
                 '</span><span style="white-space:nowrap">' + l.amount + '</span></div>';
        }).join('');
      } else {
        cartBox.style.display = 'none';
        cartBox.innerHTML = '';
      }
    }
    if (emptyMsg) emptyMsg.style.display = lines.length ? 'none' : '';

    // summary rows: meals / fulfillment / city / window, then total
    if (sumRows[0]) sumRows[0].children[1].textContent = count;
    if (sumRows[1]) {
      sumRows[1].children[0].textContent = state.fulfill;
      sumRows[1].children[1].textContent =
        state.fulfill === 'Delivery' ? (fee ? money(fee) : 'Fee by location') : 'Free';
    }
    if (sumRows[2]) sumRows[2].children[1].textContent = state.city;
    if (sumRows[3]) sumRows[3].children[1].textContent = state.slot;
    if (sumRows[4]) sumRows[4].children[1].textContent = money(subtotal + fee);

    // the total sits outside the row list in some renders
    if (!sumRows[4] && summary) {
      var tot = Array.prototype.filter.call(summary.querySelectorAll('span'), function (sp) {
        return /^\$\d/.test((sp.textContent || '').trim());
      }).pop();
      if (tot) tot.textContent = money(subtotal + fee);
    }

    if (placeBtn) {
      placeBtn.disabled = !count && state.status === 'building';
      placeBtn.style.opacity = placeBtn.disabled ? '.55' : '1';
      placeBtn.style.cursor = placeBtn.disabled ? 'not-allowed' : 'pointer';
    }
  }

  if (placeBtn) {
    placeBtn.addEventListener('click', function () {
      var count = MEALS.reduce(function (a, m) { return a + (state.qty[m.key] || 0); }, 0);
      if (!count) return;
      var original = placeBtn.textContent;
      placeBtn.textContent = 'SENDING\u2026';
      placeBtn.disabled = true;
      setTimeout(function () {
        placeBtn.textContent = 'ORDER RECEIVED \u2713';
        setTimeout(function () {
          placeBtn.textContent = original;
          state.qty = { tikka: 0, pork: 0, shrimp: 0, beef: 0, lasagna: 0 };
          state.status = 'building';
          render();
        }, 2600);
      }, 1100);
    });
  }

  render();
})();
