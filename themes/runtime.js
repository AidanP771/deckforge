/* DeckForge browser runtime: renders diagrams and charts, then starts Reveal.
   Reveal does the presenting (transitions, fragments, auto-animate, plugins);
   this file only prepares content and adds small enter effects on top. */
(async function () {
  window.__deckErrors = [];
  const deck = window.__deck || {};

  // A deck can start while it isn't laid out at all: inside an iframe on a slide that
  // isn't showing yet (reveal.js keeps far-away slides out of layout). Nothing can be
  // measured then, so Mermaid fails ("svg element not in render tree"). Wait until the
  // page has a size; the iframe gets one, and a resize event, when its slide is shown.
  const laidOut = () => innerWidth > 0 && innerHeight > 0 && document.documentElement.getClientRects().length > 0;
  if (!laidOut()) {
    await new Promise(resolve => {
      const check = () => { if (laidOut()) { removeEventListener('resize', check); clearInterval(poll); resolve(); } };
      addEventListener('resize', check);
      const poll = setInterval(check, 250); // in case no resize event arrives
    });
  }
  // ?snap is set by `deckforge snap`: final state of every slide, no motion.
  const snap = /[?&]snap\b/.test(location.search);
  // ?print-pdf is reveal.js's print layout (used by `deckforge pdf`). It also shows
  // final states; add &steps to give every click its own page.
  const print = /[?&]print-pdf\b/.test(location.search);
  const printSteps = print && /[?&]steps\b/.test(location.search);
  const still = snap || print;
  if (still) document.documentElement.classList.add('snap');
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const font = css('--font');
  const slideNo = el => Number(el.closest('section[data-index]')?.dataset.index) + 1;

  // Mermaid measures text, so the theme fonts must be loaded first.
  await Promise.all([font, css('--display')].filter(Boolean)
    .map(f => document.fonts.load(`600 18px ${f}`).catch(() => {})));

  // 1. Mermaid. Render offscreen with mermaid.render (hidden slides have no size).
  if (window.mermaid) {
    const border = css('--node-border') || css('--ink');
    const edge = css('--edge') || css('--ink-2');
    mermaid.initialize({
      startOnLoad: false, theme: 'base', securityLevel: 'loose',
      fontFamily: font,
      er: { fontSize: 18, entityPadding: 18 },
      themeVariables: {
        fontFamily: font, fontSize: '18px', darkMode: document.documentElement.dataset.mode === 'dark',
        background: css('--paper'), mainBkg: css('--panel'), nodeBorder: border, clusterBkg: css('--paper'),
        primaryColor: css('--panel'), primaryTextColor: css('--ink'), primaryBorderColor: border,
        lineColor: edge, textColor: css('--ink'), edgeLabelBackground: css('--panel'),
        secondaryColor: css('--paper'), tertiaryColor: css('--paper'),
        noteBkgColor: css('--panel'), noteTextColor: css('--ink'), noteBorderColor: css('--accent'),
        actorBkg: css('--panel'), actorBorder: border, actorTextColor: css('--ink'), signalColor: edge, signalTextColor: css('--ink'),
        labelBoxBkgColor: css('--panel'), labelTextColor: css('--ink'), loopTextColor: css('--ink'),
        attributeBackgroundColorOdd: css('--panel'), attributeBackgroundColorEven: css('--paper'),
        critBkgColor: css('--blocked'), activeTaskBkgColor: css('--accent'), doneTaskBkgColor: css('--done'),
        taskBkgColor: css('--panel'), taskBorderColor: border, sectionBkgColor: css('--panel')
      }
    });
    let n = 0;
    for (const el of document.querySelectorAll('[data-mermaid]')) {
      try {
        const { svg } = await mermaid.render('mmd' + (++n), el.dataset.mermaid);
        el.innerHTML = svg;
      } catch (e) {
        window.__deckErrors.push({ slide: slideNo(el), kind: 'mermaid', message: String(e.message || e) });
        el.innerHTML = '<pre class="viz-error">Mermaid error: ' + String(e.message || e).replace(/</g, '&lt;') + '</pre>';
      }
    }
  }

  // Fit every diagram to its box, but never upscale past 1.6x so text stays sane.
  for (const svg of document.querySelectorAll('.viz svg')) {
    let vb = svg.viewBox && svg.viewBox.baseVal;
    let w = vb && vb.width, h = vb && vb.height;
    if (!w) {
      w = parseFloat(svg.getAttribute('width')); h = parseFloat(svg.getAttribute('height'));
      if (w && h) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }
    svg.removeAttribute('width'); svg.removeAttribute('height');
    svg.style.maxWidth = w ? `min(100%, ${w * 1.6}px)` : '100%';
    svg.style.maxHeight = h ? `min(100%, ${h * 1.6}px)` : '100%';
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  }

  // "draw": edges (unfilled strokes) draw themselves when the slide opens. Dashed
  // edges keep their dashes and simply fade in with the diagram.
  for (const svg of document.querySelectorAll('.draw .viz svg')) {
    let i = 0;
    for (const el of svg.querySelectorAll('path, line, polyline')) {
      if (el.closest('marker, defs')) continue;
      const st = getComputedStyle(el);
      const fill = el.getAttribute('fill') || st.fill;
      // Mermaid writes "stroke-dasharray: 0" on solid edges, so only a non-zero length counts
      const dashed = /[1-9]/.test(el.getAttribute('stroke-dasharray') || st.strokeDasharray || '');
      if ((fill === 'none' || fill === 'transparent') && st.stroke !== 'none' && !dashed) {
        el.setAttribute('pathLength', '1');
        el.classList.add('draw-edge');
        el.style.setProperty('--i', i++);
      }
    }
  }

  // 2. Charts. Created when their slide is first shown, replayed on every visit.
  const palette = () => {
    const themed = [1, 2, 3, 4, 5, 6].map(i => css(`--chart-${i}`)).filter(Boolean);
    return themed.length ? themed : [css('--ink'), css('--accent'), css('--info'), css('--done'), css('--blocked'), css('--ink-2')];
  };
  function makeChart(canvas) {
    if (!window.Chart) return;
    if (canvas.__chart) {
      if (!still) { canvas.__chart.reset(); canvas.__chart.update(); }
      return;
    }
    try {
      const spec = JSON.parse(canvas.dataset.chart);
      const colors = palette();
      const type = spec.type || 'bar';
      const round = type === 'doughnut' || type === 'pie';
      Chart.defaults.font.family = font;
      Chart.defaults.font.size = 18;
      Chart.defaults.color = css('--ink-2');
      canvas.__chart = new Chart(canvas, {
        type,
        data: {
          labels: spec.labels,
          datasets: (spec.series || []).map((s, i) => ({
            label: s.name, data: s.values,
            backgroundColor: round ? s.values.map((_, j) => colors[j % colors.length]) : (s.color || colors[i % colors.length]),
            borderColor: round ? css('--paper') : (s.color || colors[i % colors.length]),
            borderWidth: type === 'line' ? 3 : (round ? 3 : 0),
            borderRadius: type === 'bar' ? 8 : 0,
            borderDash: s.dashed ? [8, 6] : undefined,
            pointRadius: type === 'line' ? 4 : undefined,
            tension: 0.2, fill: false
          }))
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          animation: still ? false : { duration: 1100, easing: 'easeOutQuart' },
          indexAxis: spec.horizontal ? 'y' : 'x',
          plugins: { legend: { display: (spec.series || []).length > 1 || round, position: 'bottom', labels: { boxWidth: 16 } } },
          scales: round ? {} : {
            x: { stacked: !!spec.stacked, grid: { display: false }, border: { color: css('--ink-2') }, title: { display: !!spec.xLabel, text: spec.xLabel } },
            y: { stacked: !!spec.stacked, grid: { color: css('--rule') }, border: { display: false }, beginAtZero: true, title: { display: !!spec.yLabel, text: spec.yLabel } }
          }
        }
      });
    } catch (e) {
      window.__deckErrors.push({ slide: slideNo(canvas), kind: 'chart', message: String(e.message || e) });
    }
  }
  const chartsIn = slide => slide && slide.querySelectorAll('canvas[data-chart]').forEach(makeChart);

  // 3. Metric values count up when they appear (on slide enter, or with their fragment).
  function countUp(el) {
    if (still) return;
    const to = +el.dataset.count, dp = +el.dataset.dp || 0, t0 = performance.now(), dur = 1300;
    const fmt = v => el.dataset.prefix + v.toLocaleString('en', { minimumFractionDigits: dp, maximumFractionDigits: dp }) + el.dataset.suffix;
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur);
      el.textContent = fmt(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  const countsIn = slide => slide && slide.querySelectorAll('[data-count]').forEach(el => {
    if (!el.closest('.fragment')) countUp(el);
  });

  // 4. Reveal: theme defaults and deck settings arrive in window.__deck.reveal.
  const enter = e => { chartsIn(e.currentSlide); countsIn(e.currentSlide); };
  Reveal.on('ready', e => { enter(e); window.__deckReady = true; });
  Reveal.on('slidechanged', enter);
  Reveal.on('fragmentshown', e => (e.fragments || [e.fragment]).forEach(f => {
    f.querySelectorAll?.('[data-count]').forEach(countUp);
    if (f.matches?.('[data-count]')) countUp(f);
  }));

  const plugins = [window.RevealNotes, window.RevealHighlight, window.RevealZoom, window.RevealSearch].filter(Boolean);
  const config = {
    width: 1280, height: 720, margin: 0.04, center: false, hash: true,
    controls: true, progress: true, slideNumber: 'c/t',
    transition: 'slide', backgroundTransition: 'fade',
    autoAnimateDuration: 1.0, autoAnimateEasing: 'cubic-bezier(.7,0,.2,1)',
    ...(deck.reveal || {}),
    plugins
  };
  if (snap) Object.assign(config, {
    margin: 0, hash: false, controls: false, progress: false, slideNumber: false,
    transition: 'none', backgroundTransition: 'none', fragments: false, autoAnimate: false
  });
  if (print && !printSteps) Object.assign(config, { fragments: false, pdfSeparateFragments: false });
  // ?embed: this deck is shown inside another slide, so leave the chrome to the outer deck
  const embedded = /[?&]embed\b/.test(location.search);
  if (embedded) Object.assign(config, { controls: false, progress: false, slideNumber: false, hash: false });
  await Reveal.initialize(config);
  if (!still) linkEmbeddedDecks();
  // print-pdf mode shows every slide at once
  if (/print-pdf/.test(location.search)) document.querySelectorAll('canvas[data-chart]').forEach(makeChart);

  // 5. Embedded decks. When a slide shows another deckforge deck in an iframe, "next"
  // and "previous" (arrow keys, Page Up/Down, space, or a presentation clicker) step
  // through the embedded deck first and move on when it reaches its end. Up and down
  // still move through vertical stacks as usual.
  function linkEmbeddedDecks() {
    const NEXT = new Set(['ArrowRight', 'PageDown', 'n', 'N']);
    const PREV = new Set(['ArrowLeft', 'PageUp', 'p', 'P']);
    const direction = e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return 0;
      if (e.key === ' ') return e.shiftKey ? -1 : 1;
      return NEXT.has(e.key) ? 1 : PREV.has(e.key) ? -1 : 0;
    };
    const typing = e => e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
    // An embedded deck is any same-origin iframe on the current slide (or its
    // background) whose page is a ready reveal.js deck.
    const innerDeck = () => {
      const slide = Reveal.getCurrentSlide();
      const frames = [...(slide?.querySelectorAll('iframe') || []), ...(Reveal.getSlideBackground(slide)?.querySelectorAll('iframe') || [])];
      for (const f of frames) {
        try { const w = f.contentWindow; if (w && w.Reveal && w.__deckReady) return { win: w, R: w.Reveal }; } catch { /* other origin */ }
      }
      return null;
    };
    const atEnd = R => R.isLastSlide() && !R.availableFragments().next;
    const atStart = R => R.isFirstSlide() && !R.availableFragments().prev;
    const toEnd = R => { R.slide(R.getHorizontalSlides().length - 1, 0); while (R.availableFragments().next) R.nextFragment(); };

    // Outer deck: hand next/previous to the embedded deck while it has somewhere to go.
    window.addEventListener('keydown', e => {
      const d = direction(e);
      if (!d || typing(e) || Reveal.isOverview()) return;
      const inner = innerDeck();
      if (!inner || (d > 0 ? atEnd(inner.R) : atStart(inner.R))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      d > 0 ? inner.R.next() : inner.R.prev();
    }, true);

    // Arriving on a slide with an embedded deck: start it from the beginning, or from
    // the end when coming back from a later slide.
    let last = Reveal.getIndices();
    const enter = () => {
      const now = Reveal.getIndices(), inner = innerDeck();
      const back = now.h < last.h || (now.h === last.h && (now.v || 0) < (last.v || 0));
      last = now;
      if (!inner) return;
      if (back) toEnd(inner.R); else inner.R.slide(0, 0, -1);
    };
    // A deck that is still loading when its slide appears starts at its first slide anyway.
    Reveal.on('slidechanged', enter);

    // Inner deck: if the presenter clicked into this embedded deck, keys arrive here.
    // At either end, pass control back to the outer deck so a clicker never gets stuck.
    if (window.parent !== window) {
      let outer = null;
      try { outer = window.parent.Reveal ? window.parent : null; } catch { /* other origin */ }
      if (outer) {
        window.addEventListener('keydown', e => {
          const d = direction(e);
          if (!d || typing(e) || Reveal.isOverview()) return;
          if (d > 0 ? !atEnd(Reveal) : !atStart(Reveal)) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          outer.focus();
          d > 0 ? outer.Reveal.next() : outer.Reveal.prev();
        }, true);
      }
    }
  }
})();
