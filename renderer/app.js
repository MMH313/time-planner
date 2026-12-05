'use strict';

const BLOCKS_PER_DAY = 96;
const DAY_NAMES = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const faNum = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const pad2 = (n) => String(n).padStart(2, '0');

let data = { activities: [], days: {}, templates: {} };
let view = 'day';
let currentDate = new Date();
let selection = null;
let dragging = false;
let dragAnchor = null;
let saveTimer = null;

const $main = document.getElementById('main');
const $picker = document.getElementById('picker');
const $backdrop = document.getElementById('modal-backdrop');
const $modalTitle = document.getElementById('modal-title');
const $modalBody = document.getElementById('modal-body');

/* ---------- helpers ---------- */

function dateKey(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function startOfWeek(d) {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 1) % 7));
  return s;
}

function addDays(d, n) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + n);
  return r;
}

function isToday(d) {
  return dateKey(d) === dateKey(new Date());
}

function formatFullDate(d) {
  return new Intl.DateTimeFormat('fa-IR', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  }).format(d);
}

function formatShortDate(d) {
  return new Intl.DateTimeFormat('fa-IR', { month: 'long', day: 'numeric' }).format(d);
}

function blockTime(i) {
  const h = Math.floor(i / 4);
  const q = (i % 4) * 15;
  return `${pad2(h)}:${pad2(q)}`;
}

function faTime(t) {
  const [h, m] = t.split(':');
  return `${faNum(h)}:${faNum(m)}`;
}

function blocksFor(key) {
  if (!data.days[key]) data.days[key] = { blocks: {} };
  if (!data.days[key].blocks) data.days[key].blocks = {};
  return data.days[key].blocks;
}

function activityById(id) {
  return data.activities.find((a) => a.id === id) || null;
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => window.api.saveData(JSON.parse(JSON.stringify(data))), 150);
}

function currentBlockIndex() {
  const now = new Date();
  return now.getHours() * 4 + Math.floor(now.getMinutes() / 15);
}

/* ---------- rendering ---------- */

function render() {
  $picker.classList.add('hidden');
  if (view === 'day') renderDay();
  else renderWeek();
  document.getElementById('date-title').textContent =
    view === 'day'
      ? formatFullDate(currentDate)
      : `هفته ${formatShortDate(startOfWeek(currentDate))} تا ${formatShortDate(addDays(startOfWeek(currentDate), 6))}`;
  document.getElementById('view-day').classList.toggle('active', view === 'day');
  document.getElementById('view-week').classList.toggle('active', view === 'week');
}

function renderDay() {
  const key = dateKey(currentDate);
  const blocks = blocksFor(key);
  const nowIdx = isToday(currentDate) ? currentBlockIndex() : -1;
  const grid = document.createElement('div');
  grid.className = 'day-grid';

  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.textContent = 'برای اختصاص کار، روی بلوک کلیک کنید یا با کشیدن ماوس چند بلوک را انتخاب و سپس فعالیت را برگزینید. کلیک راست = خالی کردن.';
  grid.appendChild(hint);

  for (let h = 0; h < 24; h++) {
    const row = document.createElement('div');
    row.className = 'day-row';

    const label = document.createElement('div');
    label.className = 'hour-label';
    label.textContent = `${pad2(h)}:00`;
    row.appendChild(label);

    const q = document.createElement('div');
    q.className = 'quarters';
    for (let s = 0; s < 4; s++) {
      const i = h * 4 + s;
      const cell = document.createElement('div');
      cell.className = 'block';
      cell.dataset.index = i;
      const act = activityById(blocks[i]);
      if (act) {
        cell.style.background = act.color;
        cell.textContent = act.name;
        cell.title = `${faTime(blockTime(i))} – ${act.name}`;
      } else {
        cell.classList.add('empty-label');
        cell.textContent = '۱۵';
      }
      if (i === nowIdx) cell.classList.add('now');
      if (selection && i >= selection[0] && i <= selection[1]) cell.classList.add('selected');
      q.appendChild(cell);
    }
    row.appendChild(q);
    grid.appendChild(row);
  }
  $main.innerHTML = '';
  $main.appendChild(grid);
}

function renderWeek() {
  const start = startOfWeek(currentDate);
  const nowIdx = currentBlockIndex();
  const wrap = document.createElement('div');
  wrap.className = 'week-grid';

  const head = document.createElement('div');
  head.className = 'week-hours-head';
  for (let h = 0; h < 24; h++) {
    const sp = document.createElement('span');
    sp.textContent = h % 2 === 0 ? `${pad2(h)}` : '';
    head.appendChild(sp);
  }
  wrap.appendChild(head);

  for (let d = 0; d < 7; d++) {
    const dayDate = addDays(start, d);
    const key = dateKey(dayDate);
    const blocks = blocksFor(key);
    const row = document.createElement('div');
    row.className = 'week-row';

    const label = document.createElement('div');
    label.className = 'week-day-label' + (isToday(dayDate) ? ' today' : '');
    label.innerHTML = `<span class="wd-name">${DAY_NAMES[d]}</span><span class="wd-date">${formatShortDate(dayDate)}</span>`;
    label.title = 'رفتن به نمای روز';
    label.addEventListener('click', () => {
      currentDate = dayDate;
      view = 'day';
      render();
    });
    row.appendChild(label);

    const cells = document.createElement('div');
    cells.className = 'week-cells';
    for (let h = 0; h < 24; h++) {
      const hour = document.createElement('div');
      hour.className = 'week-hour';
      for (let s = 0; s < 4; s++) {
        const i = h * 4 + s;
        const strip = document.createElement('div');
        strip.className = 'week-strip';
        const act = activityById(blocks[i]);
        if (act) {
          strip.style.background = act.color;
          strip.title = `${DAY_NAMES[d]} ${faTime(blockTime(i))} – ${act.name}`;
        } else {
          strip.title = `${DAY_NAMES[d]} ${faTime(blockTime(i))} – خالی`;
        }
        if (isToday(dayDate) && i === nowIdx) {
          strip.style.boxShadow = '0 0 0 2px #ff9f43 inset';
        }
        strip.addEventListener('click', () => {
          currentDate = dayDate;
          view = 'day';
          selection = [i, i];
          render();
          const el = document.querySelector(`.block[data-index="${i}"]`);
          if (el) {
            const r = el.getBoundingClientRect();
            openPicker(r.left + r.width / 2, r.bottom + 6);
          }
        });
        hour.appendChild(strip);
      }
      cells.appendChild(hour);
    }
    row.appendChild(cells);
    wrap.appendChild(row);
  }
  $main.innerHTML = '';
  $main.appendChild(wrap);
}

/* ---------- selection & picker ---------- */

function setSelection(a, b) {
  selection = [Math.min(a, b), Math.max(a, b)];
  renderDay();
}

function openPicker(x, y) {
  if (!selection) return;
  $picker.innerHTML = '';

  const title = document.createElement('div');
  title.className = 'picker-title';
  title.textContent = `${faTime(blockTime(selection[0]))} تا ${faTime(blockTime(selection[1] + 1))}`;
  $picker.appendChild(title);

  for (const act of data.activities) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'picker-item';
    btn.innerHTML = `<span class="picker-dot" style="background:${act.color}"></span><span>${act.name}</span>`;
    btn.addEventListener('click', () => {
      assignSelection(act.id);
      selection = null;
      render();
    });
    $picker.appendChild(btn);
  }

  if (data.activities.length === 0) {
    const note = document.createElement('div');
    note.className = 'picker-title';
    note.textContent = 'اول از بخش «فعالیت‌ها» یک فعالیت بسازید.';
    $picker.appendChild(note);
  }

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'picker-item picker-clear';
  clearBtn.textContent = 'خالی کردن';
  clearBtn.addEventListener('click', () => {
    assignSelection(null);
    selection = null;
    render();
  });
  $picker.appendChild(clearBtn);

  $picker.classList.remove('hidden');
  const r = $picker.getBoundingClientRect();
  const px = Math.min(x, window.innerWidth - r.width - 10);
  const py = Math.min(y, window.innerHeight - r.height - 10);
  $picker.style.left = Math.max(8, px) + 'px';
  $picker.style.top = Math.max(8, py) + 'px';
}

function assignSelection(id) {
  if (!selection) return;
  const blocks = blocksFor(dateKey(currentDate));
  for (let i = selection[0]; i <= selection[1]; i++) {
    if (id === null) delete blocks[i];
    else blocks[i] = id;
  }
  save();
}

/* ---------- modals ---------- */

function openModal(title, renderBody) {
  $modalTitle.textContent = title;
  $modalBody.innerHTML = '';
  renderBody($modalBody);
  $backdrop.classList.remove('hidden');
}

function closeModal() {
  $backdrop.classList.add('hidden');
  render();
}

function openActivitiesModal() {
  openModal('مدیریت فعالیت‌ها', (body) => {
    for (const act of data.activities) {
      const row = document.createElement('div');
      row.className = 'activity-row';

      const name = document.createElement('input');
      name.type = 'text';
      name.value = act.name;
      name.addEventListener('change', () => {
        act.name = name.value.trim() || act.name;
        save();
      });

      const color = document.createElement('input');
      color.type = 'color';
      color.value = act.color;
      color.addEventListener('input', () => {
        act.color = color.value;
        save();
      });

      const count = document.createElement('span');
      count.className = 'activity-count';
      let used = 0;
      for (const day of Object.values(data.days)) {
        for (const v of Object.values(day.blocks || {})) if (v === act.id) used++;
      }
      count.textContent = `${faNum(used * 15)} دقیقه ثبت‌شده`;

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn danger';
      del.textContent = 'حذف';
      del.addEventListener('click', () => {
        for (const day of Object.values(data.days)) {
          const b = day.blocks || {};
          for (const k of Object.keys(b)) if (b[k] === act.id) delete b[k];
        }
        data.activities = data.activities.filter((a) => a.id !== act.id);
        save();
        openActivitiesModal();
      });

      row.append(color, name, count, del);
      body.appendChild(row);
    }

    const addTitle = document.createElement('div');
    addTitle.className = 'section-title';
    addTitle.textContent = 'افزودن فعالیت جدید';
    body.appendChild(addTitle);

    const addRow = document.createElement('div');
    addRow.className = 'add-row';
    const newName = document.createElement('input');
    newName.type = 'text';
    newName.placeholder = 'نام فعالیت (مثلاً: مطالعه)';

    const palette = ['#4f8ef7', '#9b59b6', '#2ecc71', '#e67e22', '#e74c3c', '#1abc9c', '#f1c40f', '#34495e'];
    const newColor = document.createElement('input');
    newColor.type = 'color';
    newColor.value = palette[data.activities.length % palette.length];

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'icon-btn';
    addBtn.textContent = 'افزودن';
    addBtn.addEventListener('click', () => {
      const n = newName.value.trim();
      if (!n) return;
      data.activities.push({ id: 'a' + Date.now().toString(36), name: n, color: newColor.value });
      save();
      openActivitiesModal();
    });

    addRow.append(newName, newColor, addBtn);
    body.appendChild(addRow);
  });
}

function openTemplatesModal() {
  openModal('قالب‌های روز', (body) => {
    const saveTitle = document.createElement('div');
    saveTitle.className = 'section-title';
    saveTitle.textContent = 'ذخیره‌ی برنامه‌ی روز جاری به عنوان قالب';
    body.appendChild(saveTitle);

    const saveRow = document.createElement('div');
    saveRow.className = 'template-save';
    const tName = document.createElement('input');
    tName.type = 'text';
    tName.placeholder = 'نام قالب (مثلاً: روز کاری)';
    const tSave = document.createElement('button');
    tSave.type = 'button';
    tSave.className = 'icon-btn';
    tSave.textContent = 'ذخیره قالب';
    tSave.addEventListener('click', () => {
      const n = tName.value.trim();
      if (!n) return;
      const blocks = blocksFor(dateKey(currentDate));
      data.templates[n] = JSON.parse(JSON.stringify(blocks));
      save();
      openTemplatesModal();
    });
    saveRow.append(tName, tSave);
    body.appendChild(saveRow);

    const listTitle = document.createElement('div');
    listTitle.className = 'section-title';
    listTitle.textContent = 'قالب‌های ذخیره‌شده';
    body.appendChild(listTitle);

    const names = Object.keys(data.templates);
    if (names.length === 0) {
      const note = document.createElement('div');
      note.className = 'empty-note';
      note.textContent = 'هنوز قالبی ذخیره نشده است.';
      body.appendChild(note);
      return;
    }

    for (const n of names) {
      const blocks = data.templates[n] || {};
      const filled = Object.keys(blocks).length;
      const row = document.createElement('div');
      row.className = 'template-row';
      const info = document.createElement('div');
      info.innerHTML = `<div class="template-name">${n}</div>
        <div class="template-meta">${faNum(filled * 15)} دقیقه برنامه‌ریزی‌شده</div>`;
      const btns = document.createElement('div');
      btns.className = 'template-btns';

      const apply = document.createElement('button');
      apply.type = 'button';
      apply.className = 'icon-btn';
      apply.textContent = 'اعمال روی امروزِ نما';
      apply.addEventListener('click', () => {
        data.days[dateKey(currentDate)] = { blocks: JSON.parse(JSON.stringify(blocks)) };
        save();
        closeModal();
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn danger';
      del.textContent = 'حذف';
      del.addEventListener('click', () => {
        delete data.templates[n];
        save();
        openTemplatesModal();
      });

      btns.append(apply, del);
      row.append(info, btns);
      body.appendChild(row);
    }
  });
}

function openStatsModal() {
  let range = 'day';
  openModal('آمار و گزارش', (body) => {
    const rangeSwitch = document.createElement('div');
    rangeSwitch.className = 'stats-range';
    const bDay = document.createElement('button');
    bDay.type = 'button';
    bDay.className = 'switch-btn';
    bDay.textContent = 'این روز';
    const bWeek = document.createElement('button');
    bWeek.type = 'button';
    bWeek.className = 'switch-btn';
    bWeek.textContent = 'این هفته';
    rangeSwitch.append(bDay, bWeek);
    body.appendChild(rangeSwitch);

    function draw() {
      body.querySelectorAll('.stat-row, .stat-summary, .empty-note').forEach((e) => e.remove());
      bDay.classList.toggle('active', range === 'day');
      bWeek.classList.toggle('active', range === 'week');

      const keys = [];
      if (range === 'day') keys.push(dateKey(currentDate));
      else for (let d = 0; d < 7; d++) keys.push(dateKey(addDays(startOfWeek(currentDate), d)));

      const counts = {};
      let filled = 0;
      for (const k of keys) {
        const blocks = (data.days[k] && data.days[k].blocks) || {};
        for (const v of Object.values(blocks)) {
          counts[v] = (counts[v] || 0) + 1;
          filled++;
        }
      }
      const total = keys.length * BLOCKS_PER_DAY;
      const summary = document.createElement('div');
      summary.className = 'stat-summary';
      summary.innerHTML = `پر شده: <b>${faNum(Math.round((filled / total) * 100))}٪</b> &nbsp;•&nbsp; زمان برنامه‌ریزی‌شده: <b>${faNum(filled * 15)} دقیقه</b> از ${faNum(total * 15)} دقیقه`;
      body.appendChild(summary);

      const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      if (entries.length === 0) {
        const note = document.createElement('div');
        note.className = 'empty-note';
        note.textContent = 'در این بازه هیچ برنامه‌ای ثبت نشده است.';
        body.appendChild(note);
        return;
      }
      const max = entries[0][1];
      for (const [id, c] of entries) {
        const act = activityById(id);
        if (!act) continue;
        const rowEl = document.createElement('div');
        rowEl.className = 'stat-row';
        rowEl.innerHTML = `
          <div class="stat-line">
            <span class="name"><span class="picker-dot" style="background:${act.color}"></span>${act.name}</span>
            <span>${faNum(c * 15)} دقیقه (${faNum(Math.round((c / total) * 100))}٪)</span>
          </div>
          <div class="stat-bar-bg"><div class="stat-bar" style="width:${Math.round((c / max) * 100)}%;background:${act.color}"></div></div>`;
        body.appendChild(rowEl);
      }
    }

    bDay.addEventListener('click', () => { range = 'day'; draw(); });
    bWeek.addEventListener('click', () => { range = 'week'; draw(); });
    draw();
  });
}

/* ---------- events ---------- */

document.getElementById('view-day').addEventListener('click', () => { view = 'day'; selection = null; render(); });
document.getElementById('view-week').addEventListener('click', () => { view = 'week'; selection = null; render(); });

document.getElementById('prev').addEventListener('click', () => {
  currentDate = addDays(currentDate, view === 'day' ? -1 : -7);
  render();
});
document.getElementById('next').addEventListener('click', () => {
  currentDate = addDays(currentDate, view === 'day' ? 1 : 7);
  render();
});
document.getElementById('today-btn').addEventListener('click', () => { currentDate = new Date(); render(); });

document.getElementById('open-activities').addEventListener('click', openActivitiesModal);
document.getElementById('open-templates').addEventListener('click', openTemplatesModal);
document.getElementById('open-stats').addEventListener('click', openStatsModal);
document.getElementById('modal-close').addEventListener('click', closeModal);
$backdrop.addEventListener('click', (e) => { if (e.target === $backdrop) closeModal(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    $backdrop.classList.add('hidden');
    selection = null;
    render();
  }
});

$main.addEventListener('mousedown', (e) => {
  if (view !== 'day') return;
  const cell = e.target.closest('.block');
  if (!cell || e.button !== 0) return;
  const idx = Number(cell.dataset.index);
  dragging = true;
  dragAnchor = idx;
  setSelection(idx, idx);
});

$main.addEventListener('mouseover', (e) => {
  if (!dragging || view !== 'day') return;
  const cell = e.target.closest('.block');
  if (!cell) return;
  const idx = Number(cell.dataset.index);
  if (!selection || idx !== selection[0] && idx !== selection[1]) setSelection(dragAnchor, idx);
});

document.addEventListener('mouseup', (e) => {
  if (!dragging) return;
  dragging = false;
  if (view !== 'day' || !selection) return;
  if ($picker.classList.contains('hidden')) {
    openPicker(e.clientX, e.clientY + 8);
  }
});

$main.addEventListener('contextmenu', (e) => {
  if (view !== 'day') return;
  const cell = e.target.closest('.block');
  if (!cell) return;
  e.preventDefault();
  const idx = Number(cell.dataset.index);
  selection = [idx, idx];
  assignSelection(null);
  selection = null;
  render();
});

document.addEventListener('click', (e) => {
  if (!$picker.classList.contains('hidden') && !$picker.contains(e.target) && !e.target.closest('.block')) {
    $picker.classList.add('hidden');
    selection = null;
    if (view === 'day') render();
  }
});

/* ---------- init ---------- */

(async function init() {
  data = await window.api.loadData();
  render();
  setInterval(() => {
    if (view === 'day' && isToday(currentDate) && !selection) render();
    else if (view === 'week' && !selection) render();
  }, 60000);
})();
