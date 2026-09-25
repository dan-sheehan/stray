'use strict';

const $ = (id) => document.getElementById(id);
const note = $('note');
const project = $('project');
const date = $('date');
const msg = $('msg');
const tagButtons = [...document.querySelectorAll('.tags button')];

let tag = null;
let saving = false;

function setTag(next) {
  tag = next;
  for (const b of tagButtons) b.setAttribute('aria-checked', String(b.dataset.tag === tag));
  project.placeholder = tag === 'idea' ? 'project (optional)' : 'project';
}

function say(text) {
  msg.textContent = text;
  msg.title = text;
}

async function loadProjects() {
  const data = await window.stray.load();
  $('projects').replaceChildren(
    ...data.projects.map((p) => {
      const o = document.createElement('option');
      o.value = p.name;
      return o;
    }),
  );
  if (data.problems.length) {
    const first = data.problems[0];
    say(`feedback.md has ${data.problems.length} problem(s), saving paused. Line ${first.line}: ${first.reason}`);
  }
}

function markInvalid(errors) {
  date.setAttribute('aria-invalid', String(errors.some((e) => e.includes('M/D'))));
  project.setAttribute('aria-invalid', String(errors.some((e) => /project|reserved/i.test(e))));
}

async function save() {
  if (saving) return;
  saving = true;
  try {
    const result = await window.stray.save({ note: note.value, tag, project: project.value, date: date.value });
    if (result.ok) {
      note.value = '';
      project.value = '';
      date.value = '';
      setTag(null);
      markInvalid([]);
      say('');
      return;
    }
    if (result.problems) {
      const first = result.problems[0];
      say(`Not saved. feedback.md has ${result.problems.length} problem(s). Line ${first.line}: ${first.reason}`);
      return;
    }
    markInvalid(result.errors);
    say(result.errors.join(' '));
  } catch (err) {
    say(`Not saved: ${err.message}`);
  } finally {
    saving = false;
  }
}

for (const b of tagButtons) b.addEventListener('click', () => setTag(b.dataset.tag));

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  save();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    window.stray.hideCapture();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && /^[1-4]$/.test(e.key)) {
    e.preventDefault();
    setTag(tagButtons[Number(e.key) - 1].dataset.tag);
    return;
  }
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    save();
  }
});

// A draft you closed with Esc stays here until you save it.
window.stray.onCaptureShown(() => {
  note.focus();
  say('');
  loadProjects();
});

loadProjects();
