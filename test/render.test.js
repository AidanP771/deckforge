import test from 'node:test';
import assert from 'node:assert/strict';
import { layouts, renderDeck, renderSlide, flatten, visual } from '../src/render.js';
import { blankSlide } from '../src/schema.js';
import { inline, esc } from '../src/util.js';

test('every layout renders its blank slide without throwing', () => {
  for (const layout of Object.keys(layouts)) {
    const html = renderSlide(blankSlide(layout), { title: 'T' }, 0, 1);
    assert.match(html, new RegExp(`layout-${layout}`), layout);
  }
});

test('unknown layouts fail with a helpful message', () => {
  assert.throws(() => renderSlide({ layout: 'nope' }, {}, 0, 1), /unknown layout "nope"/);
});

test('text is escaped, inline markdown is applied', () => {
  assert.equal(esc('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
  assert.equal(inline('**bold** and `code`'), '<strong>bold</strong> and <code>code</code>');
  assert.equal(inline('[site](https://example.com)'), '<a href="https://example.com">site</a>');
  assert.equal(inline('[bad](javascript:alert(1))'), '[bad](javascript:alert(1))');
  const html = renderSlide({ layout: 'statement', headline: '<script>alert(1)</script>' }, {}, 0, 1);
  assert.ok(!html.includes('<script>'));
});

test('steps turn items into reveal.js fragments', () => {
  const html = layouts.points({ headline: 'H', steps: true, points: ['a', { text: 'b', step: false }, { text: 'c', step: 'pop' }] });
  assert.match(html, /class="fragment fade-up"/);
  assert.match(html, /class="fragment pop"/);
  assert.equal((html.match(/fragment/g) || []).length, 2);
});

test('slide options become reveal.js data attributes', () => {
  const html = renderSlide({ layout: 'statement', headline: 'H', transition: 'zoom', autoAnimate: 'pair', background: '#123456', visibility: 'uncounted' }, {}, 0, 1);
  assert.match(html, /data-transition="zoom"/);
  assert.match(html, /data-auto-animate data-auto-animate-id="pair"/);
  assert.match(html, /data-background-color="#123456"/);
  assert.match(html, /data-visibility="uncounted"/);
  assert.match(renderSlide({ layout: 'statement', headline: 'H', background: 'images/a.jpg' }, {}, 0, 1), /data-background-image="images\/a.jpg"/);
});

test('stacks render as nested sections and count every leaf', () => {
  const slides = [{ layout: 'statement', headline: 'A' }, { stack: [{ layout: 'statement', headline: 'B' }, { layout: 'statement', headline: 'C' }] }];
  assert.equal(flatten(slides).length, 3);
  const html = renderDeck({ slides });
  assert.match(html, /03 of 03/);
  assert.equal((html.match(/<section/g) || []).length, 4);
});

test('speaker notes include sources', () => {
  const html = renderSlide({ layout: 'statement', headline: 'H', notes: 'Say this', sources: ['docs/a.md'] }, {}, 0, 1);
  assert.match(html, /<aside class="notes">Say this\n\nSources: docs\/a.md<\/aside>/);
});

test('visuals emit placeholders for the browser and build step', () => {
  assert.match(visual({ mermaid: 'flowchart LR\n A-->B' }), /data-mermaid="flowchart LR/);
  assert.match(visual({ plantuml: 'actor A' }), /data-plantuml="actor A"/);
  assert.match(visual({ chart: { type: 'bar', series: [] } }), /data-chart=/);
  assert.match(visual({ image: 'images/x.png', alt: 'X' }), /<img src="images\/x.png" alt="X">/);
});
