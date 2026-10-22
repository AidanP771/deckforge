/* deckforge browser runtime: renders diagrams and charts, then starts Reveal. */
(async function () {
  window.__deckErrors = [];
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const font = css('--font');

  // 1. Mermaid. Render offscreen with mermaid.render (hidden slides have no size).
  if (window.mermaid) {
    mermaid.initialize({
      startOnLoad: false, theme: 'base', securityLevel: 'loose',
      fontFamily: font,
      themeVariables: {
        fontFamily: font, fontSize: '18px',
        primaryColor: css('--panel'), primaryTextColor: css('--ink'), primaryBorderColor: css('--ink'),
        lineColor: css('--ink-2'), secondaryColor: css('--paper'), tertiaryColor: css('--paper'),
        noteBkgColor: css('--paper'), noteBorderColor: css('--accent'),
        actorBkg: css('--panel'), actorBorder: css('--ink'), signalColor: css('--ink'),
        critBkgColor: css('--blocked'), activeTaskBkgColor: css('--accent'), doneTaskBkgColor: css('--done'),
        taskBkgColor: css('--panel'), taskBorderColor: css('--ink'), sectionBkgColor: css('--panel')
      }
    });
    let n = 0;
    for (const el of document.querySelectorAll('[data-mermaid]')) {
      try {
        const { svg } = await mermaid.render('mmd' + (++n), el.dataset.mermaid);
        el.innerHTML = svg;
      } catch (e) {
        const idx = el.closest('section')?.dataset.index;
        window.__deckErrors.push({ slide: Number(idx) + 1, kind: 'mermaid', message: String(e.message || e) });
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

  // 2. Charts. Created lazily when their slide is shown.
  const palette = () => [css('--ink'), css('--accent'), css('--info'), css('--done'), css('--blocked'), css('--ink-2')];
  function makeChart(canvas) {
    if (canvas.__chart || !window.Chart) return;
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
            borderDash: s.dashed ? [8, 6] : undefined,
            pointRadius: type === 'line' ? 4 : undefined,
            tension: 0.2, fill: false
          }))
        },
        options: {
          responsive: true, maintainAspectRatio: false, animation: false,
          indexAxis: spec.horizontal ? 'y' : 'x',
          plugins: { legend: { display: (spec.series || []).length > 1 || round, position: 'bottom', labels: { boxWidth: 16 } } },
          scales: round ? {} : {
            x: { stacked: !!spec.stacked, grid: { display: false }, border: { color: css('--ink') }, title: { display: !!spec.xLabel, text: spec.xLabel } },
            y: { stacked: !!spec.stacked, grid: { color: css('--rule') }, border: { display: false }, beginAtZero: true, title: { display: !!spec.yLabel, text: spec.yLabel } }
          }
        }
      });
    } catch (e) {
      const idx = canvas.closest('section')?.dataset.index;
      window.__deckErrors.push({ slide: Number(idx) + 1, kind: 'chart', message: String(e.message || e) });
    }
  }
  const chartsIn = slide => slide && slide.querySelectorAll('canvas[data-chart]').forEach(makeChart);

  // 3. Reveal
  Reveal.on('ready', e => { chartsIn(e.currentSlide); window.__deckReady = true; });
  Reveal.on('slidechanged', e => chartsIn(e.currentSlide));
  await Reveal.initialize({
    width: 1280, height: 720, margin: 0, center: false, hash: true,
    transition: 'fade', transitionSpeed: 'fast', backgroundTransition: 'none',
    controls: false, progress: false, slideNumber: false,
    plugins: window.RevealNotes ? [RevealNotes] : []
  });
  // print-pdf mode shows every slide at once
  if (/print-pdf/.test(location.search)) document.querySelectorAll('canvas[data-chart]').forEach(makeChart);
})();
