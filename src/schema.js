// A description of every layout's fields. The visual editor builds its forms
// from this, and a test checks it stays in step with the renderers in render.js.
//
// Field types:
//   text, textarea, number, bool    plain inputs
//   select                          `options` is [{ value, label }]; values can be any JSON
//   list                            a list of strings
//   items                           a list of objects, each edited with `fields`;
//                                   `stringable` items are saved as a plain string when
//                                   only `text` is filled in
//   code                            monospace text area (`lang` hints the language)
//   table                           { columns, rows } stored as two keys on the slide
//   chart                           a chart object (type, labels, series)
//   visual                          the split layout's visual (diagram, chart, image or code)

import { STEP_STYLES } from './render.js';

const headline = { key: 'headline', type: 'text', label: 'Headline', hint: 'Write the point of the slide as a sentence, not a topic.' };
const caption = { key: 'caption', type: 'text', label: 'Caption', hint: 'One line under the content that says what to take away.' };
const points = {
  key: 'points', type: 'items', label: 'Points', stringable: true, add: 'Add point',
  fields: [{ key: 'text', type: 'text', label: 'Point' }, { key: 'sub', type: 'text', label: 'Detail (optional)' }]
};
const boardItem = [
  { key: 'text', type: 'text', label: 'Item' },
  { key: 'owner', type: 'text', label: 'Owner' },
  { key: 'ref', type: 'text', label: 'Reference', hint: 'Issue or PR number, e.g. #42' }
];

export const SCHEMA = {
  title: {
    label: 'Title', description: 'The opening slide: a short label, the title and one supporting line.',
    fields: [
      { key: 'kicker', type: 'text', label: 'Kicker', hint: 'Small text above the title, such as the course, event or date.' },
      { key: 'title', type: 'text', label: 'Title' },
      { key: 'subtitle', type: 'textarea', label: 'Subtitle' },
      { key: 'people', type: 'list', label: 'People', hint: 'Names shown in the footer. Leave empty to use the deck\'s team.' }
    ]
  },
  section: {
    label: 'Section', description: 'A divider between parts of the talk.',
    fields: [headline, caption]
  },
  statement: {
    label: 'Statement', description: 'One big sentence: the problem, the main claim, or the closing line.',
    fields: [{ ...headline, type: 'textarea' }, { key: 'sub', type: 'textarea', label: 'Supporting line' }]
  },
  points: {
    label: 'Points', description: 'A short list. Up to five points reads well.',
    fields: [headline, points, caption]
  },
  split: {
    label: 'Split', description: 'Points on one side, a diagram, chart, image or code on the other.',
    fields: [
      headline, points,
      { key: 'visual', type: 'visual', label: 'Visual' },
      { key: 'flip', type: 'bool', label: 'Put the visual on the left' },
      caption
    ]
  },
  diagram: {
    label: 'Diagram', description: 'A full-size diagram drawn from text: flowcharts, sequences, ER and use case diagrams.',
    fields: [
      headline,
      { key: 'mermaid', type: 'code', lang: 'mermaid', label: 'Mermaid source', hint: 'Fill in either this or PlantUML. See mermaid.js.org for the syntax.' },
      { key: 'plantuml', type: 'code', lang: 'plantuml', label: 'PlantUML source', hint: 'No @startuml needed. Rendered when the deck is built.' },
      caption
    ]
  },
  chart: {
    label: 'Chart', description: 'A bar, line or doughnut chart. Colors come from the theme.',
    fields: [headline, { key: 'chart', type: 'chart', label: 'Chart' }, caption]
  },
  metrics: {
    label: 'Metrics', description: 'Two to four big numbers. Numbers count up when the slide opens.',
    fields: [headline, {
      key: 'metrics', type: 'items', label: 'Metrics', add: 'Add metric',
      fields: [
        { key: 'value', type: 'text', label: 'Value', hint: 'e.g. 14, 92%, $1.2k' },
        { key: 'label', type: 'text', label: 'Label' },
        { key: 'delta', type: 'text', label: 'Change', hint: 'e.g. +3 or -10%' }
      ]
    }, caption]
  },
  cards: {
    label: 'Cards', description: 'Two to six side-by-side cards for options, features or problems.',
    fields: [headline, {
      key: 'cards', type: 'items', label: 'Cards', add: 'Add card',
      fields: [
        { key: 'kicker', type: 'text', label: 'Kicker' },
        { key: 'title', type: 'text', label: 'Title' },
        { key: 'text', type: 'textarea', label: 'Text' }
      ]
    }, caption]
  },
  board: {
    label: 'Board', description: 'A status board with Done, In progress and Blocked columns.',
    fields: [
      headline,
      { key: 'done', type: 'items', label: 'Done', stringable: true, add: 'Add item', fields: boardItem },
      { key: 'doing', type: 'items', label: 'In progress', stringable: true, add: 'Add item', fields: boardItem },
      { key: 'blocked', type: 'items', label: 'Blocked', stringable: true, add: 'Add item', fields: boardItem }
    ]
  },
  people: {
    label: 'People', description: 'What each person did, is doing next, and what blocks them. Up to six.',
    fields: [headline, {
      key: 'people', type: 'items', label: 'People', add: 'Add person',
      fields: [
        { key: 'name', type: 'text', label: 'Name' },
        { key: 'done', type: 'text', label: 'Did' },
        { key: 'next', type: 'text', label: 'Next' },
        { key: 'blockers', type: 'text', label: 'Blocked by' }
      ]
    }]
  },
  timeline: {
    label: 'Timeline', description: 'Milestones in order, each marked done, in progress or to do.',
    fields: [headline, {
      key: 'items', type: 'items', label: 'Milestones', add: 'Add milestone',
      fields: [
        { key: 'date', type: 'text', label: 'Date' },
        { key: 'label', type: 'text', label: 'Milestone' },
        { key: 'status', type: 'select', label: 'Status', options: [
          { value: 'done', label: 'Done' }, { value: 'doing', label: 'In progress' }, { value: 'todo', label: 'To do' }
        ] }
      ]
    }, caption]
  },
  table: {
    label: 'Table', description: 'A small table. Eight rows is about the readable limit.',
    fields: [headline, { key: 'table', type: 'table', label: 'Table' }, caption]
  },
  code: {
    label: 'Code', description: 'A short code snippet, under about 12 lines.',
    fields: [
      headline,
      { key: 'code', type: 'code', label: 'Code' },
      { key: 'lang', type: 'text', label: 'Language', hint: 'e.g. js, ts, python, sql' },
      { key: 'lines', type: 'text', label: 'Step through lines', hint: 'e.g. 1|2-3|4 highlights line 1, then 2 to 3, then 4, one click at a time.' },
      caption
    ]
  },
  html: {
    label: 'HTML', description: 'Raw HTML for anything the other layouts cannot do.',
    fields: [{ ...headline, hint: 'Optional.' }, { key: 'html', type: 'code', lang: 'html', label: 'HTML' }]
  }
};

// Fields every slide has, shown under the layout's own fields.
export const COMMON_FIELDS = [
  { key: 'eyebrow', type: 'text', label: 'Eyebrow', hint: 'A short label above the headline, e.g. "The problem".', skip: ['title'] },
  { key: 'notes', type: 'textarea', label: 'Speaker notes', hint: 'Only you see these, in speaker view (press S while presenting).' }
];

const off = { value: null, label: 'Off' };
const transitions = ['none', 'fade', 'slide', 'convex', 'concave', 'zoom'];

// The reveal.js features. The editor shows them in a collapsed "Animation" section.
export const MOTION_FIELDS = [
  { key: 'steps', type: 'select', label: 'Reveal items one click at a time', hint: 'Works on points, split, metrics, cards, board, people, timeline and table.',
    options: [off, { value: true, label: 'On (fade up)' }, ...[...STEP_STYLES].filter(s => s !== 'fade-up').map(s => ({ value: s, label: s }))] },
  { key: 'autoAnimate', type: 'bool', label: 'Auto-animate into the next slide', hint: 'Turn this on for two slides in a row: matching headlines and items glide between them.' },
  { key: 'draw', type: 'bool', label: 'Draw diagram lines in', hint: 'Diagram and split slides only.' },
  { key: 'transition', type: 'select', label: 'Transition', hint: 'Overrides the deck transition for this slide.', options: [{ value: null, label: 'Deck default' }, ...transitions.map(t => ({ value: t, label: t }))] },
  { key: 'background', type: 'text', label: 'Background', hint: 'A color (#0b1020), a CSS gradient, or a path such as images/photo.jpg or media/clip.mp4.' },
  { key: 'particles', type: 'number', label: 'Particle strength (aurora theme)', hint: '0 to 1.', min: 0, max: 1, step: 0.1 },
  { key: 'visibility', type: 'select', label: 'Visibility', options: [{ value: null, label: 'Normal' }, { value: 'uncounted', label: 'Backup (not counted)' }, { value: 'hidden', label: 'Hidden' }] },
  { key: 'autoSlide', type: 'number', label: 'Advance automatically after (ms)', min: 0, step: 500 },
  { key: 'sources', type: 'list', label: 'Sources', hint: 'Where the facts came from. Added to the speaker notes.' },
  { key: 'id', type: 'text', label: 'Slide id', hint: 'Lets you link to this slide with #/id.' },
  { key: 'class', type: 'text', label: 'Extra CSS class' }
];

// A new slide of a given layout, with enough content to show something.
export function blankSlide(layout) {
  const base = { layout };
  switch (layout) {
    case 'title': return { ...base, title: 'Your title', subtitle: 'One line on what this talk is about' };
    case 'section': case 'statement': return { ...base, headline: 'Say one thing clearly' };
    case 'points': return { ...base, headline: 'Make the point of the slide here', points: ['First point', 'Second point'] };
    case 'split': return { ...base, headline: 'Explain it beside a picture', points: ['First point'], visual: { mermaid: 'flowchart LR\n  A[Idea] --> B[Slide]' } };
    case 'diagram': return { ...base, headline: 'How the pieces connect', mermaid: 'flowchart LR\n  A[Start] --> B[Finish]', caption: 'What this diagram shows' };
    case 'chart': return { ...base, headline: 'What the numbers show', chart: { type: 'bar', labels: ['A', 'B', 'C'], series: [{ name: 'Series', values: [3, 5, 2] }] }, caption: 'The takeaway' };
    case 'metrics': return { ...base, headline: 'The numbers that matter', metrics: [{ value: '42', label: 'Something counted' }, { value: '98%', label: 'Something measured' }] };
    case 'cards': return { ...base, headline: 'Options side by side', cards: [{ title: 'Option A', text: 'Why it fits' }, { title: 'Option B', text: 'Why it fits' }] };
    case 'board': return { ...base, headline: 'Where the work stands', done: ['Shipped thing'], doing: ['Current thing'], blocked: [] };
    case 'people': return { ...base, headline: 'Who is doing what', people: [{ name: 'Name', done: 'What they did', next: 'What is next' }] };
    case 'timeline': return { ...base, headline: 'The plan', items: [{ date: 'Week 1', label: 'Start', status: 'done' }, { date: 'Week 2', label: 'Finish', status: 'todo' }] };
    case 'table': return { ...base, headline: 'Compare at a glance', columns: ['Name', 'Value'], rows: [['A', '1'], ['B', '2']] };
    case 'code': return { ...base, headline: 'The key lines', code: 'console.log("hello");', lang: 'js' };
    case 'html': return { ...base, html: '<p>Custom HTML</p>' };
    default: return base;
  }
}
