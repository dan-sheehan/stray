'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, view, addItem } = require('../main/feedback-file');

// The example from plumbing.md.
const EXAMPLE = `# Stray

## Ideas

- 10/4 — Build a tiny way to capture feedback from anywhere.

## my-app

### Bugs

- 10/4 — Save button clips on smaller windows.

### Features

- 10/4 — Add a way to export the list as plain text.

### Feedback

- 10/5 — The settings page is hard to find.

### Ideas

- 10/5 — Maybe add a dark mode.
`;

const add = (text, input) => {
  const r = addItem(text, input);
  assert.equal(r.ok, true, JSON.stringify(r));
  return r.text;
};

test('parses the plumbing.md example', () => {
  const v = view(EXAMPLE);
  assert.deepEqual(v.problems, []);
  assert.equal(v.title, 'Stray');
  assert.deepEqual(v.ideas.map((i) => i.note), ['Build a tiny way to capture feedback from anywhere.']);
  assert.equal(v.projects.length, 1);
  const p = v.projects[0];
  assert.equal(p.name, 'my-app');
  assert.equal(p.sections.bug[0].note, 'Save button clips on smaller windows.');
  assert.equal(p.sections.feature[0].date, '10/4');
  assert.equal(p.sections.feedback[0].date, '10/5');
  assert.equal(p.sections.idea.length, 1);
});

test('appends to an existing section without touching other lines', () => {
  const out = add(EXAMPLE, { tag: 'bug', project: 'my-app', date: '10/6', note: 'Sidebar flickers on resize.' });
  assert.equal(
    out,
    EXAMPLE.replace(
      '- 10/4 — Save button clips on smaller windows.\n',
      '- 10/4 — Save button clips on smaller windows.\n- 10/6 — Sidebar flickers on resize.\n',
    ),
  );
});

test('standalone idea goes under ## Ideas', () => {
  const out = add(EXAMPLE, { tag: 'idea', project: '', date: '1/2', note: 'New thing' });
  assert.match(out, /from anywhere\.\n- 1\/2 — New thing\n\n## my-app/);
});

test('creates the whole file structure from an empty file', () => {
  const out = add('', { tag: 'feedback', project: 'other-app', date: '9/24', note: 'Feels fast.' });
  assert.equal(out, '# Stray\n\n## other-app\n\n### Feedback\n\n- 9/24 — Feels fast.\n');
  assert.deepEqual(parse(out).problems, []);
});

test('creates ## Ideas before the first project', () => {
  const text = '# Stray\n\n## app\n\n### Bugs\n\n- 1/1 — x\n';
  const out = add(text, { tag: 'idea', project: '', date: '1/2', note: 'y' });
  assert.equal(out, '# Stray\n\n## Ideas\n\n- 1/2 — y\n\n## app\n\n### Bugs\n\n- 1/1 — x\n');
});

test('creates a new project at the end of the file', () => {
  const out = add(EXAMPLE, { tag: 'feature', project: 'new-app', date: '2/3', note: 'z' });
  assert.equal(out, EXAMPLE + '\n## new-app\n\n### Features\n\n- 2/3 — z\n');
});

test('new tag section goes in Bugs/Features/Feedback/Ideas order', () => {
  const text = '# Stray\n\n## app\n\n### Bugs\n\n- 1/1 — a\n\n### Ideas\n\n- 1/1 — b\n\n## other\n';
  const out = add(text, { tag: 'feature', project: 'app', date: '1/2', note: 'c' });
  assert.equal(
    out,
    '# Stray\n\n## app\n\n### Bugs\n\n- 1/1 — a\n\n### Features\n\n- 1/2 — c\n\n### Ideas\n\n- 1/1 — b\n\n## other\n',
  );
  const out2 = add(out, { tag: 'feedback', project: 'other', date: '1/3', note: 'd' });
  assert.match(out2, /## other\n\n### Feedback\n\n- 1\/3 — d\n$/);
});

test('item into an empty existing section', () => {
  const text = '# Stray\n\n## app\n\n### Bugs\n\n### Ideas\n';
  const out = add(text, { tag: 'bug', project: 'app', date: '1/2', note: 'c' });
  assert.equal(out, '# Stray\n\n## app\n\n### Bugs\n\n- 1/2 — c\n\n### Ideas\n');
});

test('multi-line notes round-trip as indented continuation lines', () => {
  const note = 'Crash when saving.\nSteps: open settings, hit save twice.';
  const out = add(EXAMPLE, { tag: 'bug', project: 'my-app', date: '10/6', note });
  assert.match(out, /- 10\/6 — Crash when saving\.\n  Steps: open settings, hit save twice\.\n/);
  const bug = view(out).projects[0].sections.bug[1];
  assert.equal(bug.note, note);
});

test('preserves CRLF line endings and missing final newline', () => {
  const text = '# Stray\r\n\r\n## Ideas\r\n\r\n- 1/1 — a';
  const out = add(text, { tag: 'idea', project: '', date: '1/2', note: 'b' });
  assert.equal(out, '# Stray\r\n\r\n## Ideas\r\n\r\n- 1/1 — a\r\n- 1/2 — b');
});

test('validation', () => {
  const bad = (input, re) => {
    const r = addItem(EXAMPLE, input);
    assert.equal(r.ok, false);
    assert.ok(r.errors.some((e) => re.test(e)), r.errors.join(' | '));
  };
  bad({ tag: 'bug', project: '', date: '1/1', note: 'x' }, /needs a project/);
  bad({ tag: 'feature', project: 'p', date: '2026-01-01', note: 'x' }, /M\/D/);
  bad({ tag: 'feature', project: 'p', date: '13/1', note: 'x' }, /M\/D/);
  bad({ tag: 'feature', project: 'p', date: '', note: 'x' }, /M\/D/);
  bad({ tag: 'annoyance', project: 'p', date: '1/1', note: 'x' }, /Pick a tag/);
  bad({ tag: 'idea', project: 'Ideas', date: '1/1', note: 'x' }, /reserved/);
  bad({ tag: 'idea', project: '', date: '1/1', note: '  \n ' }, /Write a note/);
});

test('malformed files are reported and never written', () => {
  const cases = [
    ['# Stray\n\nsome loose text\n', "Can't read"],
    ['# Stray\n\n- 1/1 — orphan\n', 'not under a section'],
    ['# Stray\n\n## app\n\n### Chores\n', 'Unknown tag'],
    ['# Stray\n\n## Ideas\n\n### Bugs\n', 'not inside a project'],
    ['# Stray\n\n## app\n\n## app\n', 'Second'],
    ['# Stray\n\n## Ideas\n\n- Oct 4 — x\n', 'M/D'],
    ['# Stray\n\n## Ideas\n\n- 14/4 — x\n', 'M/D'],
  ];
  for (const [text, reason] of cases) {
    const doc = parse(text);
    assert.ok(doc.problems.some((p) => p.reason.includes(reason)), `${reason}: ${JSON.stringify(doc.problems)}`);
    const r = addItem(text, { tag: 'idea', project: '', date: '1/1', note: 'x' });
    assert.equal(r.ok, false);
    assert.ok(r.problems.length);
  }
});

test('problems carry 1-based line numbers', () => {
  const doc = parse('# Stray\n\n## Ideas\n\noops\n');
  assert.deepEqual(doc.problems, [{ line: 5, text: 'oops', reason: "Can't read this line" }]);
});
