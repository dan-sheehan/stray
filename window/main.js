'use strict';

const TAGS = [
  { tag: 'bug', label: 'Bugs', one: 'bug' },
  { tag: 'feature', label: 'Features', one: 'feature' },
  { tag: 'feedback', label: 'Feedback', one: 'feedback' },
  { tag: 'idea', label: 'Ideas', one: 'idea' },
];

const $ = (id) => document.getElementById(id);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}

function hotkeyKeys(accelerator) {
  const symbols = { CommandOrControl: '⌘', Command: '⌘', Control: '⌃', Shift: '⇧', Alt: '⌥', Option: '⌥' };
  return accelerator.split('+').map((k) => el('kbd', { text: symbols[k] ?? k }));
}

function itemList(items) {
  return el(
    'ul',
    { class: 'items' },
    ...items.map((i) =>
      el(
        'li',
        { class: 'item' },
        el('span', { class: 'date', text: i.date }),
        el('span', { class: 'note', text: i.note }),
        el('span', { class: 'line', text: `L${i.line}`, title: `Line ${i.line} in feedback.md` }),
      ),
    ),
  );
}

function tagBlock(t, items) {
  return el(
    'section',
    { class: 'tag-block', 'data-tag': t.tag },
    el('div', { class: 'tag-head' }, el('i', { class: 'dot' }), t.label, el('span', { text: String(items.length) })),
    itemList(items),
  );
}

function render(data) {
  const content = $('content');
  content.replaceChildren();

  // Counts are computed from the file on every render, never stored.
  const totals = Object.fromEntries(TAGS.map((t) => [t.tag, 0]));
  totals.idea += data.ideas.length;
  for (const p of data.projects) for (const t of TAGS) totals[t.tag] += p.sections[t.tag].length;
  $('counts').replaceChildren(
    ...TAGS.map((t) =>
      el('span', { class: 'count', 'data-tag': t.tag }, el('i', { class: 'dot' }), el('b', { text: String(totals[t.tag]) }), t.label.toLowerCase()),
    ),
  );

  const hk = $('hotkey');
  hk.className = data.hotkeyOk ? 'hotkey' : 'hotkey warn';
  hk.replaceChildren(...(data.hotkeyOk ? hotkeyKeys(data.hotkey) : [`${data.hotkey} is taken by another app`]));
  hk.title = data.hotkeyOk ? 'Capture from anywhere' : 'The global hotkey could not be registered';

  if (data.problems.length) {
    content.append(
      el(
        'div',
        { class: 'problems' },
        el('h3', { text: `feedback.md has ${data.problems.length} line${data.problems.length === 1 ? '' : 's'} the app can't read` }),
        el('p', { text: 'Saving is paused until you fix these by hand. Nothing has been changed.' }),
        el(
          'ol',
          {},
          ...data.problems.map((p) =>
            el(
              'li',
              {},
              el('span', { class: 'ln', text: `line ${p.line}` }),
              el('code', { text: p.text }),
              el('span', { class: 'why', text: p.reason }),
            ),
          ),
        ),
      ),
    );
  }

  if (data.ideas.length) {
    content.append(
      el(
        'section',
        { class: 'group' },
        el('h2', {}, 'Ideas', el('small', { text: 'standalone' })),
        el('div', { class: 'card' }, tagBlock(TAGS[3], data.ideas)),
      ),
    );
  }

  for (const p of data.projects) {
    const present = TAGS.filter((t) => p.sections[t.tag].length);
    const total = present.reduce((n, t) => n + p.sections[t.tag].length, 0);
    const blocks = present.map((t) => tagBlock(t, p.sections[t.tag]));
    content.append(
      el(
        'section',
        { class: 'group' },
        el('h2', {}, p.name, el('small', { text: `${total} item${total === 1 ? '' : 's'}` })),
        blocks.length ? el('div', { class: 'card' }, ...blocks) : null,
      ),
    );
  }

  const nothing = !data.ideas.length && data.projects.every((p) => TAGS.every((t) => !p.sections[t.tag].length));
  if (nothing && !data.problems.length) {
    const keys = data.hotkeyOk ? hotkeyKeys(data.hotkey) : [data.hotkey];
    content.append(
      el(
        'div',
        { class: 'empty' },
        el('p', { text: 'Nothing captured yet.' }),
        el('p', {}, 'Press ', ...keys, ' anywhere to capture a thought.'),
      ),
    );
  }
}

async function refresh() {
  render(await window.stray.load());
}

$('open').addEventListener('click', () => window.stray.openFile());
window.stray.onChanged(refresh);
window.addEventListener('focus', refresh);
refresh();
