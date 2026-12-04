/* deckforge visual editor.
   Edits deck.json through forms built from the layout schema (src/schema.js),
   saves to the local deckforge server, and shows the built deck in a preview.
   No framework and no build step: this file is served as is. */
(() => {
  'use strict';

  let schema = null;        // from /api/schema
  let deck = null;          // the deck.json being edited
  let sel = 'deck';         // 'deck' for deck settings, or a flat slide index
  let issues = [];          // lint results
  let images = [];
  let saveTimer = null, saving = false, dirty = false, saveAgain = false;
  let syncingFromPreview = false;

  const $ = id => document.getElementById(id);

  // h('div', { class: 'x', onclick }, child, 'text', ...) builds DOM without innerHTML,
  // so text from deck.json is never parsed as HTML.
  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
    return el;
  }

  // ---------- data helpers ----------

  const isEmpty = v => v === '' || v == null || v === false || (Array.isArray(v) && !v.length);
  function set(obj, key, value) {
    if (isEmpty(value)) delete obj[key];
    else obj[key] = value;
  }

  // Slides in reading order, with where each one lives (top level or inside a stack)
  // and its position in the preview. reveal.js removes hidden slides from the page,
  // so they get no preview position.
  function entries() {
    const out = [];
    let ph = 0;
    deck.slides.forEach((s, i) => {
      if (Array.isArray(s.stack)) {
        let pv = 0, any = false;
        s.stack.forEach((c, j) => {
          const hidden = c.visibility === 'hidden';
          out.push({ slide: c, parent: s.stack, index: j, stack: s, ph: hidden ? null : ph, pv: hidden ? null : pv });
          if (!hidden) { pv++; any = true; }
        });
        if (any) ph++;
      } else {
        const hidden = s.visibility === 'hidden';
        out.push({ slide: s, parent: deck.slides, index: i, ph: hidden ? null : ph, pv: 0 });
        if (!hidden) ph++;
      }
    });
    return out;
  }
  const current = () => typeof sel === 'number' ? entries()[sel] : null;

  function summary(s) {
    const text = s.headline || s.title || s.kicker || (s.points && (typeof s.points[0] === 'string' ? s.points[0] : s.points[0]?.text)) || '';
    return String(text).replace(/[*`]/g, '') || '(empty)';
  }

  // ---------- saving ----------

  function status(text, kind = '') {
    const el = $('status');
    el.textContent = text;
    el.className = `status ${kind}`;
  }

  function changed({ list = true, json = true } = {}) {
    dirty = true;
    status('Unsaved changes');
    if (list) renderList();
    if (json) renderJSON();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 500);
  }

  async function save() {
    clearTimeout(saveTimer);
    if (saving) { saveAgain = true; return; }
    saving = true;
    status('Saving…');
    try {
      const res = await fetch('/api/deck', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(deck) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || res.statusText);
      dirty = false;
      issues = body.issues || [];
      status('Saved to deck.json', 'ok');
      renderList();
      renderLint();
    } catch (e) {
      status(`Could not save: ${e.message}`, 'error');
    } finally {
      saving = false;
      if (saveAgain) { saveAgain = false; save(); }
    }
  }

  // ---------- slide list ----------

  function flagFor(n) {
    const mine = issues.filter(i => i.slide === n + 1);
    if (!mine.length) return null;
    const err = mine.some(i => i.level === 'error');
    return h('span', { class: `flag ${err ? 'error' : 'warn'}`, title: mine.map(i => i.message).join('\n') }, err ? '●' : '○');
  }

  let dragFrom = null;
  function slideItem(e, n) {
    const layout = e.slide.layout || 'points';
    const li = h('li', {});
    const item = h('div', {
      class: `slide-item${sel === n ? ' selected' : ''}`, draggable: 'true', tabindex: '0', role: 'button',
      'aria-label': `Slide ${n + 1}: ${summary(e.slide)}`,
      onclick: () => select(n),
      onkeydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select(n); } },
      ondragstart: ev => { dragFrom = n; item.classList.add('dragging'); ev.dataTransfer.effectAllowed = 'move'; },
      ondragend: () => { dragFrom = null; item.classList.remove('dragging'); },
      ondragover: ev => {
        if (dragFrom == null || entries()[dragFrom].parent !== e.parent) return;
        ev.preventDefault();
        item.classList.add('drop-before');
      },
      ondragleave: () => item.classList.remove('drop-before'),
      ondrop: ev => {
        ev.preventDefault();
        item.classList.remove('drop-before');
        const from = entries()[dragFrom];
        if (!from || from.parent !== e.parent || from.index === e.index) return;
        const [moved] = e.parent.splice(from.index, 1);
        const to = from.index < e.index ? e.index - 1 : e.index;
        e.parent.splice(to, 0, moved);
        selectSlideObject(moved);
        changed();
      }
    },
      h('span', { class: 'n' }, n + 1),
      h('span', {},
        h('span', { class: 'layout' }, schema.layouts[layout]?.label || layout,
          e.slide.visibility === 'hidden' ? ' · hidden' : e.slide.visibility === 'uncounted' ? ' · backup' : ''),
        flagFor(n),
        h('span', { class: 'text' }, summary(e.slide)))
    );
    li.append(item);
    return li;
  }

  function renderList() {
    const list = $('slide-list');
    list.replaceChildren();
    $('deck-settings').classList.toggle('selected', sel === 'deck');
    const all = entries();
    let n = 0;
    deck.slides.forEach(s => {
      if (Array.isArray(s.stack)) {
        const li = h('li', {}, h('div', { class: 'muted small' }, 'Vertical stack (press down while presenting)'));
        const ol = h('ol', { class: 'stack-children' });
        s.stack.forEach(() => { ol.append(slideItem(all[n], n)); n++; });
        li.append(ol);
        list.append(li);
      } else {
        list.append(slideItem(all[n], n));
        n++;
      }
    });
  }

  function select(n, { fromPreview = false } = {}) {
    sel = n;
    renderList();
    renderForm();
    renderJSON();
    if (!fromPreview) goPreview();
  }
  function selectSlideObject(obj) {
    const i = entries().findIndex(e => e.slide === obj);
    select(i >= 0 ? i : 'deck');
  }

  // ---------- form fields ----------

  function fieldWrap(f, control, { id } = {}) {
    return h('div', { class: 'field' },
      f.type === 'bool' ? null : h('label', { for: id }, f.label),
      control,
      f.hint ? h('span', { class: 'hint' }, f.hint) : null);
  }

  let uid = 0;
  const nextId = () => `f${++uid}`;

  function textInput(value, oninput, props = {}) {
    return h('input', { type: 'text', value: value ?? '', oninput: e => oninput(e.target.value), ...props });
  }

  function codeArea(value, oninput, props = {}) {
    return h('textarea', {
      class: 'code', spellcheck: 'false', value: value ?? '', ...props,
      oninput: e => oninput(e.target.value),
      onkeydown: e => {
        if (e.key !== 'Tab' || e.shiftKey) return;
        e.preventDefault();
        const t = e.target, s = t.selectionStart;
        t.setRangeText('  ', s, t.selectionEnd, 'end');
        oninput(t.value);
      }
    });
  }

  function selectInput(options, value, onchange, props = {}) {
    const key = v => JSON.stringify(v ?? null);
    const el = h('select', { ...props, onchange: e => onchange(JSON.parse(e.target.value)) },
      options.map(o => h('option', { value: key(o.value) }, o.label)));
    el.value = key(value);
    if (el.value !== key(value)) {
      // A value the options do not list (set in JSON): show it rather than hide it.
      el.append(h('option', { value: key(value) }, String(value)));
      el.value = key(value);
    }
    return el;
  }

  // Re-render the form but keep the scroll position (used after adding or removing items).
  function refreshForm() {
    const pane = document.querySelector('.form-pane');
    const top = pane.scrollTop;
    renderForm();
    pane.scrollTop = top;
  }

  function field(f, obj, slide) {
    const id = nextId();
    const update = v => { set(obj, f.key, v); changed(); };
    switch (f.type) {
      case 'text':
        return fieldWrap(f, textInput(obj[f.key], update, { id }), { id });
      case 'textarea':
        return fieldWrap(f, h('textarea', { id, value: obj[f.key] ?? '', oninput: e => update(e.target.value) }), { id });
      case 'number':
        return fieldWrap(f, h('input', {
          id, type: 'number', value: obj[f.key] ?? '', min: f.min, max: f.max, step: f.step,
          oninput: e => update(e.target.value === '' ? null : Number(e.target.value))
        }), { id });
      case 'bool':
        return fieldWrap(f, h('label', { class: 'check' },
          h('input', { type: 'checkbox', checked: !!obj[f.key], onchange: e => update(e.target.checked) }), f.label));
      case 'select':
        return fieldWrap(f, selectInput(f.options, obj[f.key], update, { id }), { id });
      case 'code':
        return fieldWrap(f, codeArea(obj[f.key], update, { id }), { id });
      case 'list':
        return fieldWrap(f, listEditor(obj, f.key));
      case 'items':
        return fieldWrap(f, itemsEditor(obj, f));
      case 'table':
        return fieldWrap({ ...f, hint: f.hint || 'The first row holds the column headings.' }, tableEditor(obj));
      case 'chart':
        return fieldWrap(f, chartEditor(obj.chart || (obj.chart = { type: 'bar', labels: [], series: [] })));
      case 'visual':
        return fieldWrap(f, visualEditor(slide));
      default:
        return null;
    }
  }

  function listEditor(obj, key) {
    const arr = () => obj[key] || (obj[key] = []);
    const wrap = h('div', {});
    (obj[key] || []).forEach((v, i) => wrap.append(h('div', { class: 'list-row' },
      textInput(v, val => { arr()[i] = val; changed(); }),
      h('button', { class: 'btn icon danger', type: 'button', title: 'Remove', onclick: () => {
        arr().splice(i, 1); if (!arr().length) delete obj[key]; changed(); refreshForm();
      } }, '×'))));
    wrap.append(h('button', { class: 'btn small', type: 'button', onclick: () => { arr().push(''); changed(); refreshForm(); } }, '+ Add'));
    return wrap;
  }

  // Items are objects; "stringable" items (points, board items) are saved as a plain
  // string when only their text is set, which keeps deck.json short and readable.
  function itemsEditor(obj, f) {
    const arr = () => obj[f.key] || (obj[f.key] = []);
    const toObj = v => typeof v === 'string' ? { text: v } : (v || {});
    const compact = o => f.stringable && Object.keys(o).every(k => k === 'text') ? (o.text || '') : o;
    const wrap = h('div', { class: 'items' });
    (obj[f.key] || []).forEach((item, i) => {
      const o = toObj(item);
      const card = h('div', { class: 'item' },
        h('div', { class: 'item-head' },
          h('span', { class: 'muted' }, `${i + 1}`),
          h('span', { class: 'row' },
            h('button', { class: 'btn icon', type: 'button', title: 'Move up', disabled: i === 0, onclick: () => { const a = arr(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; changed(); refreshForm(); } }, '↑'),
            h('button', { class: 'btn icon', type: 'button', title: 'Move down', disabled: i === arr().length - 1, onclick: () => { const a = arr(); [a[i + 1], a[i]] = [a[i], a[i + 1]]; changed(); refreshForm(); } }, '↓'),
            h('button', { class: 'btn icon danger', type: 'button', title: 'Remove', onclick: () => { arr().splice(i, 1); if (!arr().length) delete obj[f.key]; changed(); refreshForm(); } }, '×'))));
      for (const sub of f.fields) {
        const id = nextId();
        const upd = v => { const cur = toObj(arr()[i]); set(cur, sub.key, v); arr()[i] = compact(cur); changed(); };
        let control;
        if (sub.type === 'select') control = selectInput(sub.options, o[sub.key], upd, { id });
        else if (sub.type === 'textarea') control = h('textarea', { id, value: o[sub.key] ?? '', oninput: e => upd(e.target.value) });
        else control = textInput(o[sub.key], upd, { id });
        card.append(fieldWrap(sub, control, { id }));
      }
      wrap.append(card);
    });
    wrap.append(h('div', {}, h('button', { class: 'btn small', type: 'button', onclick: () => {
      arr().push(f.stringable ? '' : f.key === 'items' ? { status: 'todo' } : {});
      changed(); refreshForm();
    } }, `+ ${f.add || 'Add'}`)));
    return wrap;
  }

  function tableEditor(s) {
    s.columns ||= [];
    s.rows ||= [];
    const cols = s.columns, rows = s.rows;
    const tbl = h('table', { class: 'grid-table' });
    const head = h('tr', {}, cols.map((c, j) => h('th', {},
      h('div', { class: 'row' },
        textInput(c, v => { cols[j] = v; changed(); }, { 'aria-label': `Column ${j + 1} heading` }),
        h('button', { class: 'btn icon danger', type: 'button', title: 'Remove column', onclick: () => {
          cols.splice(j, 1); rows.forEach(r => r.splice(j, 1)); changed(); refreshForm();
        } }, '×')))), h('th', {}));
    tbl.append(head);
    rows.forEach((r, i) => tbl.append(h('tr', {},
      cols.map((_, j) => h('td', {}, textInput(r[j], v => { r[j] = v; changed(); }, { 'aria-label': `Row ${i + 1}, column ${j + 1}` }))),
      h('td', {}, h('button', { class: 'btn icon danger', type: 'button', title: 'Remove row', onclick: () => { rows.splice(i, 1); changed(); refreshForm(); } }, '×')))));
    return h('div', {}, tbl, h('div', { class: 'row', style: 'margin-top:6px' },
      h('button', { class: 'btn small', type: 'button', onclick: () => { rows.push(cols.map(() => '')); changed(); refreshForm(); } }, '+ Row'),
      h('button', { class: 'btn small', type: 'button', onclick: () => { cols.push(`Column ${cols.length + 1}`); rows.forEach(r => r.push('')); changed(); refreshForm(); } }, '+ Column')));
  }

  const nums = s => s.split(',').map(x => x.trim()).filter(x => x !== '').map(Number).filter(Number.isFinite);

  function chartEditor(c) {
    c.series ||= [];
    const wrap = h('div', { class: 'item' });
    const sub = (f, control) => wrap.append(fieldWrap(f, control));
    sub({ label: 'Chart type' }, selectInput([{ value: 'bar', label: 'Bar' }, { value: 'line', label: 'Line' }, { value: 'doughnut', label: 'Doughnut' }],
      c.type || 'bar', v => { c.type = v; changed(); }));
    sub({ label: 'Labels', hint: 'Comma-separated, e.g. Sprint 1, Sprint 2, Sprint 3' },
      textInput((c.labels || []).join(', '), v => { c.labels = v.split(',').map(x => x.trim()).filter(Boolean); changed(); }));
    c.series.forEach((s, i) => {
      const box = h('div', { class: 'item' },
        h('div', { class: 'item-head' }, h('span', { class: 'muted' }, `Series ${i + 1}`),
          h('button', { class: 'btn icon danger', type: 'button', title: 'Remove series', onclick: () => { c.series.splice(i, 1); changed(); refreshForm(); } }, '×')),
        fieldWrap({ label: 'Name' }, textInput(s.name, v => { s.name = v; changed(); })),
        fieldWrap({ label: 'Values', hint: 'Comma-separated numbers, one per label' }, textInput((s.values || []).join(', '), v => { s.values = nums(v); changed(); })),
        fieldWrap({ type: 'bool' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!s.dashed, onchange: e => { set(s, 'dashed', e.target.checked); changed(); } }), 'Dashed line')));
      wrap.append(box);
    });
    wrap.append(h('div', { style: 'margin:8px 0' }, h('button', { class: 'btn small', type: 'button', onclick: () => { c.series.push({ name: `Series ${c.series.length + 1}`, values: [] }); changed(); refreshForm(); } }, '+ Series')));
    for (const [k, label] of [['stacked', 'Stack the series'], ['horizontal', 'Horizontal bars']]) {
      wrap.append(fieldWrap({ type: 'bool' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!c[k], onchange: e => { set(c, k, e.target.checked); changed(); } }), label)));
    }
    sub({ label: 'X axis title' }, textInput(c.xLabel, v => { set(c, 'xLabel', v); changed(); }));
    sub({ label: 'Y axis title' }, textInput(c.yLabel, v => { set(c, 'yLabel', v); changed(); }));
    return wrap;
  }

  const VISUAL_KINDS = {
    mermaid: () => ({ mermaid: 'flowchart LR\n  A[Idea] --> B[Slide]' }),
    plantuml: () => ({ plantuml: 'actor User\nUser --> (Make a deck)' }),
    chart: () => ({ chart: { type: 'bar', labels: ['A', 'B', 'C'], series: [{ name: 'Series', values: [3, 5, 2] }] } }),
    image: () => ({ image: images[0] || 'images/picture.png', alt: '' }),
    code: () => ({ code: 'console.log("hello");', lang: 'js' })
  };
  const visualKind = v => Object.keys(VISUAL_KINDS).find(k => v && k in v) || 'none';

  function visualEditor(s) {
    const v = s.visual || {};
    const kind = visualKind(v);
    const wrap = h('div', { class: 'item' });
    wrap.append(fieldWrap({ label: 'Show' }, selectInput([
      { value: 'none', label: 'Nothing' }, { value: 'mermaid', label: 'Mermaid diagram' }, { value: 'plantuml', label: 'PlantUML diagram' },
      { value: 'chart', label: 'Chart' }, { value: 'image', label: 'Image' }, { value: 'code', label: 'Code' }
    ], kind, k => { if (k === 'none') delete s.visual; else s.visual = VISUAL_KINDS[k](); changed(); refreshForm(); })));
    if (kind === 'mermaid' || kind === 'plantuml') {
      wrap.append(fieldWrap({ label: kind === 'mermaid' ? 'Mermaid source' : 'PlantUML source' }, codeArea(v[kind], val => { v[kind] = val; changed(); })));
    } else if (kind === 'chart') {
      wrap.append(chartEditor(v.chart));
    } else if (kind === 'image') {
      const pathInput = textInput(v.image, val => { v.image = val; changed(); });
      wrap.append(fieldWrap({ label: 'Image path', hint: images.length ? 'Pick one from images/ or type a path.' : 'Put image files in this deck\'s images/ folder, then refer to them as images/name.png.' },
        h('div', {}, images.length ? selectInput([{ value: '', label: 'Choose from images/…' }, ...images.map(i => ({ value: i, label: i }))], images.includes(v.image) ? v.image : '',
          val => { if (val) { v.image = val; pathInput.value = val; changed(); } }) : null, pathInput)));
      wrap.append(fieldWrap({ label: 'Alt text', hint: 'Describe the image for people who cannot see it.' }, textInput(v.alt, val => { set(v, 'alt', val); changed(); })));
    } else if (kind === 'code') {
      wrap.append(fieldWrap({ label: 'Code' }, codeArea(v.code, val => { v.code = val; changed(); })));
      wrap.append(fieldWrap({ label: 'Language' }, textInput(v.lang, val => { set(v, 'lang', val); changed(); })));
    }
    if (kind !== 'none') {
      wrap.append(fieldWrap({ type: 'bool' }, h('label', { class: 'check' },
        h('input', { type: 'checkbox', checked: !!s.visualStep, onchange: e => { set(s, 'visualStep', e.target.checked); changed(); } }),
        'Show the visual one click after the points')));
    }
    return wrap;
  }

  // ---------- forms ----------

  function renderForm() {
    const form = $('form');
    form.replaceChildren();
    if (sel === 'deck') return renderDeckForm(form);
    const e = current();
    if (!e) { sel = 'deck'; return renderDeckForm(form); }
    const s = e.slide;
    const layout = s.layout || 'points';
    const def = schema.layouts[layout];
    const n = sel;

    form.append(
      h('h2', { class: 'form-title' }, `Slide ${n + 1}`),
      h('p', { class: 'form-intro' }, def ? def.description : `"${layout}" is not a layout deckforge knows. Fix it in the JSON panel.`),
      h('div', { class: 'toolbar' },
        selectInput(Object.entries(schema.layouts).map(([k, d]) => ({ value: k, label: `Layout: ${d.label}` })), layout, l => {
          s.layout = l;
          for (const [k, v] of Object.entries(schema.blanks[l])) if (!(k in s)) s[k] = structuredClone(v);
          changed(); refreshForm();
        }, { 'aria-label': 'Layout', style: 'width:auto' }),
        h('button', { class: 'btn', type: 'button', disabled: e.index === 0, onclick: () => move(e, -1) }, '↑ Up'),
        h('button', { class: 'btn', type: 'button', disabled: e.index === e.parent.length - 1, onclick: () => move(e, 1) }, '↓ Down'),
        h('button', { class: 'btn', type: 'button', onclick: () => duplicate(e) }, 'Duplicate'),
        h('button', { class: 'btn danger', type: 'button', onclick: () => remove(e) }, 'Delete')));

    if (def) for (const f of def.fields) form.append(field(f, s, s));
    for (const f of schema.common) if (!(f.skip || []).includes(layout)) form.append(field(f, s, s));

    const motionKeys = schema.motion.map(f => f.key);
    const details = h('details', { class: 'section', open: motionKeys.some(k => k in s) || null },
      h('summary', {}, 'Animation and reveal.js'),
      h('p', {}, 'These switch on reveal.js features for this slide. Try "Reveal items one click at a time" on a list, then tick Play animations above the preview to see it. Each setting is one key in deck.json, shown in the JSON panel.'));
    for (const f of schema.motion) details.append(field(f, s, s));
    form.append(details);
  }

  function renderDeckForm(form) {
    // deck.reveal is created on first use and removed again when it is empty
    const r = deck.reveal ? deck.reveal : {};
    const theme = typeof deck.theme === 'string' ? { name: deck.theme } : (deck.theme || {});
    const setTheme = (k, v) => {
      set(theme, k, v);
      const keys = Object.keys(theme);
      if (!keys.length) delete deck.theme;
      else deck.theme = keys.length === 1 && keys[0] === 'name' ? theme.name : { ...theme };
      changed();
    };
    const tidyReveal = () => { if (Object.keys(r).length) deck.reveal = r; else delete deck.reveal; };
    const accentText = textInput(theme.accent, v => { setTheme('accent', v); picker.value = /^#[0-9a-f]{6}$/i.test(v) ? v : '#4f46e5'; });
    const picker = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(theme.accent || '') ? theme.accent : '#4f46e5', oninput: e => { accentText.value = e.target.value; setTheme('accent', e.target.value); } });

    form.append(
      h('h2', { class: 'form-title' }, 'Deck settings'),
      h('p', { class: 'form-intro' }, 'Settings for the whole deck. Pick a slide on the left to edit it, or add one below the list.'),
      field({ key: 'title', type: 'text', label: 'Title', hint: 'Shown in the browser tab and used as the PDF title.' }, deck),
      field({ key: 'project', type: 'text', label: 'Project', hint: 'Shown in each slide\'s footer.' }, deck),
      field({ key: 'team', type: 'list', label: 'Team', hint: 'Names shown on the title slide.' }, deck),
      fieldWrap({ label: 'Theme', hint: `Leave on the default to use the project setting (${schema.defaultTheme}).` },
        selectInput([{ value: null, label: `Default (${schema.defaultTheme})` }, ...schema.themes.map(t => ({ value: t, label: t }))], theme.name, v => setTheme('name', v))),
      fieldWrap({ label: 'Light or dark' }, selectInput([{ value: null, label: 'Theme default' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }], theme.mode, v => setTheme('mode', v))),
      fieldWrap({ label: 'Accent color', hint: 'A hex color such as #f59e0b. Leave empty for the theme color.' }, h('div', { class: 'row' }, picker, accentText)),
      fieldWrap({ label: 'Transition between slides' }, selectInput([{ value: null, label: 'Theme default' }, ...['none', 'fade', 'slide', 'convex', 'concave', 'zoom'].map(t => ({ value: t, label: t }))],
        r.transition, v => { set(r, 'transition', v); tidyReveal(); changed(); })),
      fieldWrap({ label: 'Slide numbers' }, selectInput([{ value: null, label: 'Theme default' }, { value: 'c/t', label: 'Current / total' }, { value: 'c', label: 'Current only' }, { value: false, label: 'Off' }],
        r.slideNumber, v => { if (v === null) delete r.slideNumber; else r.slideNumber = v; tidyReveal(); changed(); })),
      fieldWrap({ label: 'Extra CSS', hint: 'Applied to the whole deck, e.g. .headline { letter-spacing: -0.02em }' },
        codeArea(deck.css, v => { set(deck, 'css', v); changed(); }))
    );
  }

  // ---------- slide operations ----------

  function move(e, d) {
    const a = e.parent, i = e.index, j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    selectSlideObject(a[j]);
    changed();
  }

  function duplicate(e) {
    const copy = structuredClone(e.slide);
    delete copy.id;
    e.parent.splice(e.index + 1, 0, copy);
    selectSlideObject(copy);
    changed();
  }

  function remove(e) {
    if (!confirm(`Delete slide ${sel + 1} ("${summary(e.slide)}")?`)) return;
    e.parent.splice(e.index, 1);
    if (e.stack && !e.stack.stack.length) deck.slides.splice(deck.slides.indexOf(e.stack), 1);
    const total = entries().length;
    sel = total ? Math.min(sel, total - 1) : 'deck';
    changed();
    select(sel);
  }

  function addSlide() {
    const layout = $('add-layout').value;
    const slide = structuredClone(schema.blanks[layout]);
    const e = current();
    if (e) e.parent.splice(e.index + 1, 0, slide);
    else deck.slides.push(slide);
    selectSlideObject(slide);
    changed();
  }

  // ---------- JSON panel ----------

  function renderJSON() {
    const ta = $('json');
    if (document.activeElement === ta) return; // do not overwrite what someone is typing
    $('json-error').textContent = '';
    if (sel === 'deck') {
      const { slides, ...rest } = deck;
      ta.value = JSON.stringify(rest, null, 2);
    } else {
      const e = current();
      ta.value = e ? JSON.stringify(e.slide, null, 2) : '';
    }
  }

  function applyJSON() {
    let v;
    try { v = JSON.parse($('json').value); }
    catch (err) { $('json-error').textContent = `Not valid JSON: ${err.message}`; return; }
    if (!v || typeof v !== 'object' || Array.isArray(v)) { $('json-error').textContent = 'Expected a JSON object { … }.'; return; }
    if (sel === 'deck') {
      const slides = deck.slides;
      deck = { ...v, slides };
    } else {
      const e = current();
      e.parent[e.index] = v;
    }
    $('json').blur();
    changed();
    refreshForm();
  }

  // ---------- lint ----------

  function renderLint() {
    const ul = $('lint');
    ul.replaceChildren();
    $('lint-count').textContent = issues.length || '';
    if (!issues.length) { ul.append(h('li', { class: 'empty' }, 'No problems found.')); return; }
    for (const i of issues) {
      ul.append(h('li', { onclick: () => select(i.slide ? i.slide - 1 : 'deck') },
        h('span', { class: `lvl-${i.level}` }, i.level === 'error' ? 'Error' : 'Warning'),
        h('span', { class: 'muted' }, i.slide ? `Slide ${i.slide}` : 'Deck'),
        h('span', {}, i.message)));
    }
  }

  // ---------- preview ----------

  const frame = () => $('preview');
  function previewURL() { return `/deck/${$('play').checked ? '' : '?snap'}`; }

  function goPreview() {
    const win = frame().contentWindow;
    const e = current();
    if (!win || !win.Reveal || !win.__deckReady || !e || e.ph == null) return;
    const idx = win.Reveal.getIndices();
    if (idx.h !== e.ph || (idx.v || 0) !== e.pv) win.Reveal.slide(e.ph, e.pv);
  }

  function onPreviewLoad() {
    const win = frame().contentWindow;
    let tries = 0;
    const wait = () => {
      if (win.__deckReady && win.Reveal) {
        goPreview();
        win.Reveal.on('slidechanged', () => {
          if (syncingFromPreview) return;
          const { h: ph, v: pv } = win.Reveal.getIndices();
          const i = entries().findIndex(e => e.ph === ph && e.pv === (pv || 0));
          if (i >= 0 && i !== sel) { syncingFromPreview = true; select(i, { fromPreview: true }); syncingFromPreview = false; }
        });
      } else if (tries++ < 300) setTimeout(wait, 50);
    };
    wait();
  }

  // ---------- live updates from the server ----------

  function listen() {
    const es = new EventSource('/__events');
    es.addEventListener('build-error', e => status(`Build failed: ${JSON.parse(e.data).message}`, 'error'));
    es.addEventListener('reload', () => { if (!dirty && !saving) status('Saved and rebuilt', 'ok'); });
    es.addEventListener('deck-changed', async () => {
      if (dirty) {
        const b = $('banner');
        b.replaceChildren('deck.json changed on disk while you had unsaved edits here.',
          h('button', { class: 'btn small', type: 'button', onclick: async () => { b.hidden = true; await loadDeck(); } }, 'Load the file version'),
          h('button', { class: 'btn small', type: 'button', onclick: () => { b.hidden = true; save(); } }, 'Keep mine'));
        b.hidden = false;
      } else {
        await loadDeck();
        status('Reloaded deck.json (changed on disk)', 'ok');
      }
    });
    es.onerror = () => status('Lost connection to deckforge. Is `deckforge edit` still running?', 'error');
    es.onopen = () => { if ($('status').textContent.startsWith('Lost connection')) status('Connected', 'ok'); };
  }

  async function loadDeck() {
    deck = await (await fetch('/api/deck')).json();
    if (!Array.isArray(deck.slides)) deck.slides = [];
    const total = entries().length;
    if (typeof sel === 'number' && sel >= total) sel = total ? total - 1 : 'deck';
    const lint = await fetch('/api/lint', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(deck) });
    issues = (await lint.json()).issues || [];
    dirty = false;
    renderList(); renderForm(); renderJSON(); renderLint();
  }

  // ---------- start ----------

  async function start() {
    schema = await (await fetch('/api/schema')).json();
    images = (await (await fetch('/api/images')).json()).images || [];
    $('deck-name').textContent = schema.deckPath;
    document.title = `${schema.deckName} · deckforge editor`;

    const add = $('add-layout');
    for (const [k, d] of Object.entries(schema.layouts)) add.append(h('option', { value: k }, d.label));
    add.value = 'points';
    const help = () => { $('add-help').textContent = schema.layouts[add.value].description; };
    add.addEventListener('change', help);
    help();
    $('add').addEventListener('click', addSlide);
    $('deck-settings').addEventListener('click', () => select('deck'));
    $('json-apply').addEventListener('click', applyJSON);
    $('play').addEventListener('change', () => { frame().src = previewURL(); });
    frame().addEventListener('load', onPreviewLoad);
    for (const tab of document.querySelectorAll('.tab')) {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
        $('tab-json').hidden = tab.dataset.tab !== 'json';
        $('tab-lint').hidden = tab.dataset.tab !== 'lint';
      });
    }
    document.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); save(); }
    });
    addEventListener('beforeunload', e => { if (dirty || saving) { save(); e.preventDefault(); } });

    await loadDeck();
    sel = entries().length ? 0 : 'deck';
    renderList(); renderForm(); renderJSON();
    status('Ready. Changes save automatically.', 'ok');
    frame().src = previewURL();
    listen();
  }

  start().catch(e => status(`Could not start the editor: ${e.message}`, 'error'));
})();
