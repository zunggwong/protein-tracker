(() => {
  const STORAGE_KEY = 'protein_calorie_tracker_v1';

  const todayISO = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

  const loadState = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.foods && parsed.settings && parsed.logs) {
          return { ...deepClone(window.DEFAULT_DATA), ...parsed };
        }
      }
    } catch (e) {
      console.warn('Could not load saved state, using defaults.', e);
    }
    return deepClone(window.DEFAULT_DATA);
  };

  let state = loadState();
  let selectedDate = todayISO();
  let activeCategory = 'all';
  let searchQuery = '';
  let fileSyncEnabled = false;
  let syncTimer = null;

  const setSyncBadge = (text) => {
    const el = $('syncStatus');
    if (el) el.textContent = text;
  };

  const pushToFile = async () => {
    if (!fileSyncEnabled) return;
    try {
      const res = await fetch('/api/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state, null, 2)
      });
      if (res.ok) {
        setSyncBadge('Auto-saved to protein-data.json');
      }
    } catch (e) {
      setSyncBadge('File sync offline · Saved in browser');
    }
  };

  const initFileSync = async () => {
    if (!location.protocol.startsWith('http')) return;
    try {
      const health = await fetch('/api/health', { cache: 'no-store' });
      if (!health.ok) return;
      fileSyncEnabled = true;

      const dataRes = await fetch('/api/data', { cache: 'no-store' });
      if (dataRes.ok) {
        const disk = await dataRes.json();
        if (disk && disk.foods && disk.settings && disk.logs) {
          state = { ...deepClone(window.DEFAULT_DATA), ...disk };
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
          renderAll();
        }
        setSyncBadge('Auto-saved to protein-data.json');
      } else if (dataRes.status === 404) {
        // First run with file-sync launcher: create protein-data.json from current state
        await pushToFile();
      }
    } catch (_) {
      fileSyncEnabled = false;
      setSyncBadge('Offline · Saved in browser');
    }
  };

  const registerPWA = () => {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  };

  const saveState = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not save state.', e);
    }
    if (fileSyncEnabled) {
      clearTimeout(syncTimer);
      setSyncBadge('Saving to protein-data.json...');
      syncTimer = setTimeout(pushToFile, 180);
    }
  };

  const $ = (id) => document.getElementById(id);

  const fmt = (n, decimals = 1) => {
    const val = Number(n) || 0;
    return decimals === 0 ? Math.round(val).toString() : val.toFixed(decimals).replace(/\.0$/, '');
  };

  const currency = () => state.settings.currency || 'CHF';

  const toast = (msg) => {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2200);
  };

  const getFood = (id) => state.foods.find((f) => f.id === id);

  const calcEntry = (entry) => {
    const food = getFood(entry.foodId);
    if (!food) return { protein: 0, calories: 0, carbs: 0, fat: 0, cost: 0 };
    const ratio = (Number(entry.qty) || 0) / (food.baseQty || 100);
    return {
      protein: (food.protein || 0) * ratio,
      calories: (food.calories || 0) * ratio,
      carbs: (food.carbs || 0) * ratio,
      fat: (food.fat || 0) * ratio,
      cost: (food.costPerBase || 0) * ratio
    };
  };

  const getDayTotals = (dateStr) => {
    const entries = state.logs[dateStr] || [];
    return entries.reduce(
      (acc, entry) => {
        const m = calcEntry(entry);
        acc.protein += m.protein;
        acc.calories += m.calories;
        acc.carbs += m.carbs;
        acc.fat += m.fat;
        acc.cost += m.cost;
        acc.count += 1;
        return acc;
      },
      { protein: 0, calories: 0, carbs: 0, fat: 0, cost: 0, count: 0 }
    );
  };

  const applyTheme = () => {
    document.documentElement.setAttribute('data-theme', state.settings.theme || 'light');
    $('themeToggleBtn').textContent = state.settings.theme === 'dark' ? '☀️' : '🌙';
  };

  const updateCurrencyLabels = () => {
    document.querySelectorAll('.currency-label').forEach((el) => {
      el.textContent = currency();
    });
  };

  // --- SVG Progress Ring ---
  const ringSVG = (pct, color) => {
    const r = 34;
    const c = 2 * Math.PI * r;
    const clamped = Math.max(0, Math.min(100, pct));
    const offset = c * (1 - clamped / 100);
    return `
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--border)" stroke-width="8" />
        <circle cx="42" cy="42" r="${r}" fill="none" stroke="${color}" stroke-width="8"
          stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />
      </svg>
    `;
  };

  // --- Render Summary Cards ---
  const renderSummary = () => {
    const t = getDayTotals(selectedDate);
    const pTarget = state.settings.proteinTarget || 158;
    const cTarget = state.settings.calorieTarget || 2200;
    const carbTarget = state.settings.carbTarget || 220;
    const fatTarget = state.settings.fatTarget || 70;

    const pPct = (t.protein / pTarget) * 100;
    const pDiff = t.protein - pTarget;
    const pHit = pDiff >= 0;

    const calRounded = Math.round(t.calories);
    const cPct = (calRounded / cTarget) * 100;
    const cDiff = calRounded - cTarget;

    const carbPct = Math.min(100, carbTarget ? (t.carbs / carbTarget) * 100 : 0);
    const fatPct = Math.min(100, fatTarget ? (t.fat / fatTarget) * 100 : 0);

    $('summaryCards').innerHTML = `
      <div class="card ring-card">
        <div class="ring-wrap">
          ${ringSVG(pPct, pHit ? 'var(--success)' : 'var(--protein)')}
          <div class="ring-center">${Math.round(pPct)}%</div>
        </div>
        <div class="ring-meta">
          <div class="label">Protein</div>
          <div class="value">${fmt(t.protein)}g <span class="muted">/ ${pTarget}g</span></div>
          <div class="sub">
            <span class="pill ${pHit ? 'pill-success' : 'pill-danger'}">
              ${pHit ? `+${fmt(pDiff)}g Hit target!` : `${fmt(pDiff)}g remaining`}
            </span>
          </div>
        </div>
      </div>

      <div class="card ring-card">
        <div class="ring-wrap">
          ${ringSVG(cPct, cDiff > 150 ? 'var(--danger)' : 'var(--calories)')}
          <div class="ring-center">${Math.round(cPct)}%</div>
        </div>
        <div class="ring-meta">
          <div class="label">Calories</div>
          <div class="value">${calRounded} <span class="muted">/ ${cTarget}</span></div>
          <div class="sub">
            <span class="pill ${cDiff <= 0 ? 'pill-neutral' : 'pill-danger'}">
              ${cDiff <= 0 ? `${Math.abs(cDiff)} kcal left` : `+${cDiff} kcal over`}
            </span>
          </div>
        </div>
      </div>

      <div class="card" style="display:grid; align-content:center; gap:10px;">
        <div class="macro-bars">
          <div class="macro-row">
            <div class="macro-row-head"><span>Carbs</span><span>${fmt(t.carbs)}g / ${carbTarget}g</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${carbPct}%; background:var(--carbs);"></div></div>
          </div>
          <div class="macro-row">
            <div class="macro-row-head"><span>Fat</span><span>${fmt(t.fat)}g / ${fatTarget}g</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${fatPct}%; background:var(--fat);"></div></div>
          </div>
        </div>
        <div class="muted" style="display:flex; justify-content:space-between; font-size:0.8rem;">
          <span>Tracked est. cost:</span>
          <strong>${currency()} ${t.cost.toFixed(2)}</strong>
        </div>
      </div>
    `;
  };

  // --- Render Category Chips & Quick Add List ---
  const renderCategories = () => {
    const chips = [
      { id: 'all', name: 'All' },
      ...state.categories
    ];
    $('categoryChips').innerHTML = chips
      .map(
        (c) =>
          `<button class="chip ${activeCategory === c.id ? 'active' : ''}" data-cat="${c.id}">${c.icon ? c.icon + ' ' : ''}${c.name}</button>`
      )
      .join('');

    $('categoryChips').querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.cat;
        renderCategories();
        renderQuickAdd();
      });
    });
  };

  const renderQuickAdd = () => {
    const q = searchQuery.trim().toLowerCase();
    const list = state.foods.filter((f) => {
      const catOk = activeCategory === 'all' || f.category === activeCategory;
      const qOk = !q || f.name.toLowerCase().includes(q) || (f.note || '').toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (!list.length) {
      $('quickAddList').innerHTML = `<div class="empty-state">No foods match "${q}". Try adding a custom food!</div>`;
      return;
    }

    $('quickAddList').innerHTML = list
      .map((f) => {
        const ratio = f.defaultPortion / (f.baseQty || 100);
        const p = f.protein * ratio;
        const cal = f.calories * ratio;
        return `
          <div class="food-item">
            <div class="food-info">
              <div class="food-name">${escapeHtml(f.name)}</div>
              <div class="food-stats">
                <span class="p-tag">${fmt(p)}g protein</span>
                <span class="c-tag">${fmt(cal, 0)} kcal</span>
                <span>per ${fmt(f.defaultPortion)}${f.unit === 'egg' ? (f.defaultPortion === 1 ? ' egg' : ' eggs') : f.unit}</span>
              </div>
            </div>
            <div class="food-actions">
              <input type="number" class="input qty-input" min="0.1" step="any" value="${f.defaultPortion}" data-qty-for="${f.id}" aria-label="Quantity for ${escapeHtml(f.name)}" />
              <span class="muted" style="font-size:0.75rem;">${f.unit}</span>
              <button class="btn btn-primary btn-sm" data-add-food="${f.id}">+ Add</button>
            </div>
          </div>
        `;
      })
      .join('');

    $('quickAddList').querySelectorAll('[data-add-food]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.addFood;
        const qtyInput = $('quickAddList').querySelector(`[data-qty-for="${id}"]`);
        const qty = parseFloat(qtyInput.value);
        if (!qty || qty <= 0) return;
        addLogEntry(id, qty, $('mealSelect').value);
      });
    });
  };

  const addLogEntry = (foodId, qty, meal) => {
    if (!state.logs[selectedDate]) state.logs[selectedDate] = [];
    state.logs[selectedDate].push({
      id: 'e_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      foodId,
      qty,
      meal
    });
    saveState();
    const food = getFood(foodId);
    toast(`Added ${fmt(qty)}${food ? food.unit : ''} ${food ? food.name : ''}`);
    renderAll();
  };

  // --- Render Daily Log ---
  const renderDailyLog = () => {
    const isToday = selectedDate === todayISO();
    $('loggedHeading').textContent = isToday ? 'Logged Today' : `Logged on ${selectedDate}`;

    const entries = state.logs[selectedDate] || [];
    if (!entries.length) {
      $('dailyLogList').innerHTML = `<div class="empty-state">Nothing logged yet for ${selectedDate}. Pick a food on the left to start tracking!</div>`;
      return;
    }

    const mealOrder = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
    const grouped = {};
    entries.forEach((e) => {
      const m = e.meal || 'Snack';
      if (!grouped[m]) grouped[m] = [];
      grouped[m].push(e);
    });

    const html = mealOrder
      .filter((m) => grouped[m] && grouped[m].length)
      .map((meal) => {
        const rows = grouped[meal]
          .map((e) => {
            const food = getFood(e.foodId);
            const m = calcEntry(e);
            if (!food) return '';
            const unitLabel = food.unit === 'egg' ? (e.qty === 1 ? 'egg' : 'eggs') : food.unit;
            return `
              <div class="log-row">
                <div class="log-row-main">
                  <div class="log-row-name">${escapeHtml(food.name)}</div>
                  <div class="log-row-sub">${fmt(e.qty)} ${unitLabel} ${m.cost > 0 ? `· ${currency()} ${m.cost.toFixed(2)}` : ''}</div>
                </div>
                <div class="log-row-right">
                  <div class="log-macros">
                    <div class="prot">${fmt(m.protein)}g P</div>
                    <div class="kcal">${fmt(m.calories, 0)} kcal</div>
                  </div>
                  <button class="icon-btn" data-edit-qty="${e.id}" title="Edit quantity">✎</button>
                  <button class="icon-btn" data-del-entry="${e.id}" title="Remove">✕</button>
                </div>
              </div>
            `;
          })
          .join('');
        return `<div style="margin-bottom:8px;"><div class="muted" style="font-size:0.74rem; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; margin:6px 0 4px;">${meal}</div>${rows}</div>`;
      })
      .join('');

    $('dailyLogList').innerHTML = html;

    $('dailyLogList').querySelectorAll('[data-del-entry]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delEntry;
        state.logs[selectedDate] = (state.logs[selectedDate] || []).filter((x) => x.id !== id);
        if (!state.logs[selectedDate].length) delete state.logs[selectedDate];
        saveState();
        renderAll();
      });
    });

    $('dailyLogList').querySelectorAll('[data-edit-qty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.editQty;
        const entry = (state.logs[selectedDate] || []).find((x) => x.id === id);
        if (!entry) return;
        const food = getFood(entry.foodId);
        const next = prompt(`New quantity (${food ? food.unit : ''}) for ${food ? food.name : 'item'}:`, entry.qty);
        const val = parseFloat(next);
        if (!isNaN(val) && val > 0) {
          entry.qty = val;
          saveState();
          renderAll();
        }
      });
    });
  };

  // --- Render My Foods Table ---
  const renderFoodsTable = () => {
    const catName = (id) => (state.categories.find((c) => c.id === id) || {}).name || id;
    $('foodsTableBody').innerHTML = state.foods
      .map((f) => {
        const baseLabel = f.baseQty === 1 ? `1 ${f.unit}` : `${f.baseQty}${f.unit}`;
        return `
          <tr>
            <td>
              <strong>${escapeHtml(f.name)}</strong>
              ${f.note ? `<div class="muted" style="font-size:0.74rem;">${escapeHtml(f.note)}</div>` : ''}
            </td>
            <td>${escapeHtml(catName(f.category))}</td>
            <td>${fmt(f.defaultPortion)} ${f.unit}</td>
            <td><strong style="color:var(--protein)">${fmt(f.protein)}g</strong> <span class="muted">/ ${baseLabel}</span></td>
            <td>${fmt(f.calories, 0)} kcal <span class="muted">/ ${baseLabel}</span></td>
            <td class="muted">${fmt(f.carbs)}g / ${fmt(f.fat)}g</td>
            <td>${f.costPerBase > 0 ? `${currency()} ${Number(f.costPerBase).toFixed(2)} / ${baseLabel}` : '—'}</td>
            <td style="white-space:nowrap;">
              <button class="btn btn-sm" data-edit-food="${f.id}">Edit</button>
              <button class="btn btn-sm btn-danger" data-delete-food="${f.id}">Del</button>
            </td>
          </tr>
        `;
      })
      .join('');

    $('foodsTableBody').querySelectorAll('[data-edit-food]').forEach((btn) => {
      btn.addEventListener('click', () => openFoodModal(btn.dataset.editFood));
    });
    $('foodsTableBody').querySelectorAll('[data-delete-food]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.deleteFood;
        const food = getFood(id);
        if (!confirm(`Delete "${food ? food.name : id}" from your food library?`)) return;
        state.foods = state.foods.filter((x) => x.id !== id);
        saveState();
        renderAll();
        toast('Food deleted');
      });
    });
  };

  // --- History & Chart ---
  const renderHistory = () => {
    const dates = Object.keys(state.logs)
      .filter((d) => (state.logs[d] || []).length > 0)
      .sort();

    const pTarget = state.settings.proteinTarget || 158;
    const totals = dates.map((d) => ({ date: d, ...getDayTotals(d) }));
    const avgP = totals.length ? totals.reduce((a, x) => a + x.protein, 0) / totals.length : 0;
    const avgC = totals.length ? totals.reduce((a, x) => a + x.calories, 0) / totals.length : 0;
    const hitCount = totals.filter((x) => x.protein >= pTarget).length;

    $('historyStats').innerHTML = `
      <div class="card stat-tile"><div class="k">Days Logged</div><div class="v">${totals.length}</div></div>
      <div class="card stat-tile"><div class="k">Avg Protein</div><div class="v" style="color:var(--protein)">${fmt(avgP)}g</div></div>
      <div class="card stat-tile"><div class="k">Avg Calories</div><div class="v" style="color:var(--calories)">${fmt(avgC, 0)} kcal</div></div>
      <div class="card stat-tile"><div class="k">Target Hit Rate</div><div class="v" style="color:var(--success)">${totals.length ? Math.round((hitCount / totals.length) * 100) : 0}% <span class="muted" style="font-size:0.85rem;">(${hitCount}/${totals.length})</span></div></div>
    `;

    // Chart
    const range = $('chartRangeSelect').value;
    const slice = range === 'all' ? totals : totals.slice(-parseInt(range, 10));
    if (!slice.length) {
      $('proteinChart').innerHTML = `<div class="empty-state">No logged days yet.</div>`;
    } else {
      const maxVal = Math.max(pTarget * 1.15, ...slice.map((x) => x.protein), 50);
      const barW = 46;
      const gap = 14;
      const padL = 42;
      const padT = 18;
      const padB = 34;
      const chartH = 200;
      const width = Math.max(520, padL + slice.length * (barW + gap) + 20);
      const targetY = padT + chartH - (pTarget / maxVal) * chartH;

      const bars = slice
        .map((d, i) => {
          const x = padL + i * (barW + gap);
          const h = (d.protein / maxVal) * chartH;
          const y = padT + chartH - h;
          const color = d.protein >= pTarget ? 'var(--success)' : 'var(--protein)';
          const shortDate = d.date.slice(5);
          return `
            <g>
              <rect x="${x}" y="${y}" width="${barW}" height="${Math.max(2, h)}" rx="6" fill="${color}" opacity="0.9">
                <title>${d.date}: ${fmt(d.protein)}g protein · ${fmt(d.calories, 0)} kcal</title>
              </rect>
              <text x="${x + barW / 2}" y="${y - 5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text)" style="paint-order:stroke; stroke:var(--surface); stroke-width:3px; stroke-linejoin:round;">${Math.round(d.protein)}</text>
              <text x="${x + barW / 2}" y="${padT + chartH + 16}" text-anchor="middle" font-size="10" fill="var(--text-muted)">${shortDate}</text>
            </g>
          `;
        })
        .join('');

      $('proteinChart').innerHTML = `
        <svg viewBox="0 0 ${width} ${padT + chartH + padB}" width="100%" style="min-width:${Math.min(width, 640)}px; max-height:260px;">
          <line x1="${padL}" y1="${padT + chartH}" x2="${width - 10}" y2="${padT + chartH}" stroke="var(--border)" />
          <line x1="${padL}" y1="${targetY}" x2="${width - 10}" y2="${targetY}" stroke="var(--calories)" stroke-dasharray="5 4" stroke-width="2" />
          <text x="${padL - 6}" y="${targetY + 4}" text-anchor="end" font-size="10" font-weight="700" fill="var(--calories)">${pTarget}g</text>
          ${bars}
        </svg>
      `;
    }

    // History table (newest first)
    $('historyTableBody').innerHTML = totals
      .slice()
      .reverse()
      .map((d) => {
        const diff = d.protein - pTarget;
        const hit = diff >= 0;
        return `
          <tr>
            <td><strong>${d.date}</strong></td>
            <td>${d.count}</td>
            <td><strong style="color:var(--protein)">${fmt(d.protein)}g</strong></td>
            <td><span class="pill ${hit ? 'pill-success' : 'pill-danger'}">${hit ? '+' : ''}${fmt(diff)}g</span></td>
            <td>${fmt(d.calories, 0)} kcal</td>
            <td>${d.cost > 0 ? `${currency()} ${d.cost.toFixed(2)}` : '—'}</td>
            <td><button class="btn btn-sm" data-open-date="${d.date}">Open</button></td>
          </tr>
        `;
      })
      .join('');

    $('historyTableBody').querySelectorAll('[data-open-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDate = btn.dataset.openDate;
        $('datePicker').value = selectedDate;
        switchTab('today');
        renderAll();
      });
    });
  };

  // --- Cost & Budget (Sheet2) ---
  const renderBudget = () => {
    const pc = state.powderCalc;
    $('calcBagGrams').value = pc.bagGrams;
    $('calcUnitCost').value = pc.unitCost;
    $('calcDailyGrams').value = pc.dailyGrams;

    const days = pc.dailyGrams > 0 ? pc.bagGrams / pc.dailyGrams : 0;
    const costPerDay = days > 0 ? pc.unitCost / days : 0;
    const costPerMonth = costPerDay * 30;

    $('powderCalcResults').innerHTML = `
      <div class="stat-tile"><div class="k">Days per Bag</div><div class="v">${fmt(days, 1)}</div></div>
      <div class="stat-tile"><div class="k">Cost / Day</div><div class="v">${currency()} ${costPerDay.toFixed(2)}</div></div>
      <div class="stat-tile"><div class="k">Est. 30 Days</div><div class="v">${currency()} ${costPerMonth.toFixed(2)}</div></div>
    `;

    const comparisons = [40, 60, 80, 100];
    $('powderCompareBody').innerHTML = comparisons
      .map((g) => {
        const d = pc.bagGrams / g;
        const c = pc.unitCost / d;
        return `
          <tr>
            <td><strong>${g}g / day</strong></td>
            <td>${fmt(d, 1)} days</td>
            <td>${currency()} ${c.toFixed(2)}</td>
            <td>${currency()} ${(c * 30).toFixed(2)}</td>
          </tr>
        `;
      })
      .join('');

    // Monthly budget list
    let total = 0;
    $('budgetList').innerHTML = state.budget
      .map((item) => {
        total += Number(item.amount) || 0;
        return `
          <div style="display:flex; gap:8px; align-items:center;">
            <input type="text" class="input grow" value="${escapeHtml(item.name)}" data-b-name="${item.id}" />
            <input type="number" class="input" style="width:105px;" step="1" min="0" value="${item.amount}" data-b-amt="${item.id}" />
            <button class="icon-btn" data-b-del="${item.id}" title="Remove">✕</button>
          </div>
        `;
      })
      .join('');
    $('budgetTotal').textContent = `${currency()} ${total.toFixed(2)}`;

    $('budgetList').querySelectorAll('[data-b-name]').forEach((el) => {
      el.addEventListener('change', () => {
        const item = state.budget.find((x) => x.id === el.dataset.bName);
        if (item) { item.name = el.value; saveState(); }
      });
    });
    $('budgetList').querySelectorAll('[data-b-amt]').forEach((el) => {
      el.addEventListener('input', () => {
        const item = state.budget.find((x) => x.id === el.dataset.bAmt);
        if (item) {
          item.amount = parseFloat(el.value) || 0;
          saveState();
          const newTotal = state.budget.reduce((a, x) => a + (Number(x.amount) || 0), 0);
          $('budgetTotal').textContent = `${currency()} ${newTotal.toFixed(2)}`;
        }
      });
    });
    $('budgetList').querySelectorAll('[data-b-del]').forEach((el) => {
      el.addEventListener('click', () => {
        state.budget = state.budget.filter((x) => x.id !== el.dataset.bDel);
        saveState();
        renderBudget();
      });
    });
  };

  // --- Settings ---
  const renderSettings = () => {
    $('setProtein').value = state.settings.proteinTarget;
    $('setCalories').value = state.settings.calorieTarget;
    $('setCarbs').value = state.settings.carbTarget;
    $('setFat').value = state.settings.fatTarget;
    $('setCurrency').value = state.settings.currency || 'CHF';
  };

  // --- Food Modal ---
  const openFoodModal = (foodId = null) => {
    $('fCategory').innerHTML = state.categories
      .map((c) => `<option value="${c.id}">${c.name}</option>`)
      .join('');

    if (foodId) {
      const f = getFood(foodId);
      if (!f) return;
      $('foodModalTitle').textContent = 'Edit Food';
      $('fId').value = f.id;
      $('fName').value = f.name;
      $('fCategory').value = f.category;
      $('fUnit').value = f.unit;
      $('fDefaultPortion').value = f.defaultPortion;
      $('fProtein').value = f.protein;
      $('fCalories').value = f.calories;
      $('fCarbs').value = f.carbs || 0;
      $('fFat').value = f.fat || 0;
      $('fCost').value = f.costPerBase || 0;
      $('fNote').value = f.note || '';
    } else {
      $('foodModalTitle').textContent = 'Add Custom Food';
      $('fId').value = '';
      $('fName').value = '';
      $('fCategory').value = 'custom';
      $('fUnit').value = 'g';
      $('fDefaultPortion').value = 100;
      $('fProtein').value = '';
      $('fCalories').value = '';
      $('fCarbs').value = 0;
      $('fFat').value = 0;
      $('fCost').value = 0;
      $('fNote').value = '';
    }
    $('foodModal').classList.add('open');
  };

  const closeFoodModal = () => $('foodModal').classList.remove('open');

  // --- Helpers ---
  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const switchTab = (tabId) => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabId}`));
    if (tabId === 'history') renderHistory();
    if (tabId === 'budget') renderBudget();
    if (tabId === 'foods') renderFoodsTable();
    if (tabId === 'settings') renderSettings();
  };

  const shiftDate = (deltaDays) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + deltaDays);
    selectedDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    $('datePicker').value = selectedDate;
    renderAll();
  };

  const renderAll = () => {
    applyTheme();
    updateCurrencyLabels();
    renderSummary();
    renderCategories();
    renderQuickAdd();
    renderDailyLog();
    renderFoodsTable();
    renderHistory();
    renderBudget();
    renderSettings();
  };

  // --- Event Wiring ---
  $('datePicker').value = selectedDate;
  $('datePicker').addEventListener('change', (e) => {
    if (e.target.value) {
      selectedDate = e.target.value;
      renderAll();
    }
  });
  $('prevDayBtn').addEventListener('click', () => shiftDate(-1));
  $('nextDayBtn').addEventListener('click', () => shiftDate(1));
  $('todayBtn').addEventListener('click', () => {
    selectedDate = todayISO();
    $('datePicker').value = selectedDate;
    renderAll();
  });

  $('themeToggleBtn').addEventListener('click', () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    saveState();
    applyTheme();
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('foodSearch').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderQuickAdd();
  });

  $('openNewFoodFromToday').addEventListener('click', () => openFoodModal());
  $('addFoodBtn').addEventListener('click', () => openFoodModal());
  $('closeFoodModal').addEventListener('click', closeFoodModal);
  $('cancelFoodModal').addEventListener('click', closeFoodModal);
  $('foodModal').addEventListener('click', (e) => {
    if (e.target === $('foodModal')) closeFoodModal();
  });

  $('foodForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = $('fId').value;
    const unit = $('fUnit').value;
    const baseQty = unit === 'g' || unit === 'ml' ? 100 : 1;
    const payload = {
      id: id || 'f_' + Date.now(),
      name: $('fName').value.trim(),
      category: $('fCategory').value,
      unit,
      baseQty,
      defaultPortion: parseFloat($('fDefaultPortion').value) || baseQty,
      protein: parseFloat($('fProtein').value) || 0,
      calories: parseFloat($('fCalories').value) || 0,
      carbs: parseFloat($('fCarbs').value) || 0,
      fat: parseFloat($('fFat').value) || 0,
      costPerBase: parseFloat($('fCost').value) || 0,
      note: $('fNote').value.trim()
    };

    if (id) {
      const idx = state.foods.findIndex((x) => x.id === id);
      if (idx !== -1) state.foods[idx] = payload;
      toast('Food updated');
    } else {
      state.foods.push(payload);
      toast('Custom food added');
    }
    saveState();
    closeFoodModal();
    renderAll();
  });

  $('copyYesterdayBtn').addEventListener('click', () => {
    const prevDates = Object.keys(state.logs)
      .filter((d) => d < selectedDate && (state.logs[d] || []).length > 0)
      .sort();
    if (!prevDates.length) {
      toast('No earlier logged day found');
      return;
    }
    const lastDate = prevDates[prevDates.length - 1];
    const copied = state.logs[lastDate].map((item) => ({
      ...item,
      id: 'e_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)
    }));
    state.logs[selectedDate] = [...(state.logs[selectedDate] || []), ...copied];
    saveState();
    renderAll();
    toast(`Copied ${copied.length} items from ${lastDate}`);
  });

  $('clearDayBtn').addEventListener('click', () => {
    if (!(state.logs[selectedDate] || []).length) return;
    if (!confirm(`Clear all logged foods for ${selectedDate}?`)) return;
    delete state.logs[selectedDate];
    saveState();
    renderAll();
    toast('Day cleared');
  });

  $('chartRangeSelect').addEventListener('change', renderHistory);

  // Calculator inputs
  ['calcBagGrams', 'calcUnitCost', 'calcDailyGrams'].forEach((id) => {
    $(id).addEventListener('input', () => {
      state.powderCalc.bagGrams = parseFloat($('calcBagGrams').value) || 0;
      state.powderCalc.unitCost = parseFloat($('calcUnitCost').value) || 0;
      state.powderCalc.dailyGrams = parseFloat($('calcDailyGrams').value) || 0;
      saveState();
      renderBudget();
    });
  });

  $('addBudgetBtn').addEventListener('click', () => {
    state.budget.push({ id: 'b_' + Date.now(), name: 'New Item', amount: 0 });
    saveState();
    renderBudget();
  });

  $('saveSettingsBtn').addEventListener('click', () => {
    state.settings.proteinTarget = parseFloat($('setProtein').value) || 158;
    state.settings.calorieTarget = parseFloat($('setCalories').value) || 2200;
    state.settings.carbTarget = parseFloat($('setCarbs').value) || 0;
    state.settings.fatTarget = parseFloat($('setFat').value) || 0;
    state.settings.currency = $('setCurrency').value;
    saveState();
    renderAll();
    toast('Targets saved');
  });

  $('exportJsonBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `protein-tracker-backup-${todayISO()}.json`;
    a.click();
    toast('JSON backup downloaded');
  });

  $('importJsonInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed.foods || !parsed.settings || !parsed.logs) throw new Error('Invalid format');
        state = { ...deepClone(window.DEFAULT_DATA), ...parsed };
        saveState();
        renderAll();
        toast('Backup imported successfully');
      } catch (err) {
        alert('Could not import file: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  $('exportCsvBtn').addEventListener('click', () => {
    const rows = [['Date', 'Meal', 'Food', 'Quantity', 'Unit', 'Protein_g', 'Calories_kcal', 'Carbs_g', 'Fat_g', `Cost_${currency()}`]];
    Object.keys(state.logs)
      .sort()
      .forEach((date) => {
        (state.logs[date] || []).forEach((e) => {
          const f = getFood(e.foodId);
          if (!f) return;
          const m = calcEntry(e);
          rows.push([
            date,
            e.meal || 'Snack',
            `"${f.name.replace(/"/g, '""')}"`,
            fmt(e.qty, 2),
            f.unit,
            fmt(m.protein, 1),
            fmt(m.calories, 0),
            fmt(m.carbs, 1),
            fmt(m.fat, 1),
            m.cost.toFixed(2)
          ]);
        });
      });
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `protein-tracker-logs-${todayISO()}.csv`;
    a.click();
    toast('CSV exported');
  });

  $('resetDataBtn').addEventListener('click', () => {
    if (!confirm('Reset everything back to your original Excel defaults? This replaces your current saved changes.')) return;
    state = deepClone(window.DEFAULT_DATA);
    saveState();
    renderAll();
    toast('Reset to defaults');
  });

  // Initial render + enable file sync & PWA
  renderAll();
  registerPWA();
  initFileSync();
})();
