'use strict';

// Reads and writes feedback.md. The Markdown is the source of truth: this
// module only parses it into a view and inserts new items. It never rewrites,
// reorders, or "fixes" existing lines.

const TAGS = ['bug', 'feature', 'feedback', 'idea']; // order of sections inside a project
const HEADINGS = { bug: 'Bugs', feature: 'Features', feedback: 'Feedback', idea: 'Ideas' };
const TAG_BY_HEADING = { bugs: 'bug', features: 'feature', feedback: 'feedback', ideas: 'idea' };
const DATE_RE = /^(1[0-2]|[1-9])\/(3[01]|[12]\d|[1-9])$/;
const ITEM_RE = /^- (\S+) [—–-] (.*)$/;
const DEFAULT_TITLE = '# Stray';

function parse(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const doc = { eol, lines, title: null, ideas: null, projects: [], problems: [] };

  let top = null; // doc.ideas or a project
  let sub = null; // a tag section inside a project
  let list = null; // where items currently go, or null if items aren't allowed here
  let last = null; // last item, for continuation lines

  const problem = (i, reason) => doc.problems.push({ line: i + 1, text: lines[i], reason });
  const touch = (i) => {
    if (top) top.end = i;
    if (sub) sub.end = i;
  };

  lines.forEach((raw, i) => {
    const line = raw.replace(/\s+$/, '');
    let m;

    if (line === '') {
      last = null;
      return;
    }

    if ((m = line.match(/^# (.+)$/))) {
      last = null;
      if (doc.title !== null || top) return problem(i, 'Extra top-level heading');
      doc.title = m[1].trim();
      return;
    }

    if ((m = line.match(/^## (.+)$/))) {
      last = null;
      sub = null;
      const name = m[1].trim();
      if (name.toLowerCase() === 'ideas') {
        if (doc.ideas) {
          top = null;
          list = null;
          return problem(i, 'Second "## Ideas" section');
        }
        doc.ideas = top = { line: i, end: i, items: [] };
        list = top.items;
        return;
      }
      if (doc.projects.some((p) => p.name === name)) {
        top = null;
        list = null;
        return problem(i, `Second "## ${name}" project heading`);
      }
      top = { name, line: i, end: i, sections: {} };
      doc.projects.push(top);
      list = null;
      return;
    }

    if ((m = line.match(/^### (.+)$/))) {
      last = null;
      sub = null;
      list = null;
      if (!top || top === doc.ideas) return problem(i, 'Tag heading that is not inside a project');
      const tag = TAG_BY_HEADING[m[1].trim().toLowerCase()];
      if (!tag) return problem(i, 'Unknown tag heading (use Bugs, Features, Feedback, or Ideas)');
      if (top.sections[tag]) return problem(i, `Second "### ${HEADINGS[tag]}" in ${top.name}`);
      sub = top.sections[tag] = { line: i, end: i, items: [] };
      list = sub.items;
      touch(i);
      return;
    }

    if ((m = line.match(ITEM_RE))) {
      last = null;
      if (!list) return problem(i, 'Item that is not under a section');
      if (!DATE_RE.test(m[1])) return problem(i, 'Date is not in M/D format');
      if (m[2].trim() === '') return problem(i, 'Item has no note');
      last = { date: m[1], note: m[2].trim(), line: i + 1 };
      list.push(last);
      touch(i);
      return;
    }

    if (last && /^\s{2,}\S/.test(line)) {
      last.note += '\n' + line.trim();
      touch(i);
      return;
    }

    last = null;
    if (line.startsWith('- ')) return problem(i, 'Item should look like "- M/D — note"');
    problem(i, "Can't read this line");
  });

  return doc;
}

// A plain, serializable view of the file for the UI.
function view(text) {
  const doc = parse(text);
  const strip = (items) => items.map(({ date, note, line }) => ({ date, note, line }));
  return {
    title: doc.title,
    ideas: doc.ideas ? strip(doc.ideas.items) : [],
    projects: doc.projects.map((p) => ({
      name: p.name,
      sections: Object.fromEntries(TAGS.map((t) => [t, p.sections[t] ? strip(p.sections[t].items) : []])),
    })),
    problems: doc.problems,
  };
}

function validate(input) {
  const errors = [];
  const tag = input.tag;
  const date = String(input.date ?? '').trim();
  const project = String(input.project ?? '').trim();
  const note = String(input.note ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== '')
    .join('\n');

  if (!TAGS.includes(tag)) errors.push('Pick a tag: bug, idea, feature, or feedback.');
  if (!DATE_RE.test(date)) errors.push('Enter the date as M/D, like 10/4.');
  if (tag !== 'idea' && TAGS.includes(tag) && project === '') errors.push(`A ${tag} needs a project.`);
  if (/[\r\n]/.test(project)) errors.push('Project name must be one line.');
  if (project.toLowerCase() === 'ideas') errors.push('"Ideas" is reserved for standalone ideas. Leave project empty.');
  if (note === '') errors.push('Write a note.');

  return { errors, item: { tag, date, project, note } };
}

// Inserts at `at`, adding a blank line on either side only if one is missing.
function spliceBlock(lines, at, block) {
  const out = [...block];
  if (at > 0 && lines[at - 1].trim() !== '') out.unshift('');
  if (at < lines.length && lines[at].trim() !== '') out.push('');
  lines.splice(at, 0, ...out);
}

function insertIntoList(lines, section, itemLines) {
  if (section.items.length) lines.splice(section.end + 1, 0, ...itemLines);
  else spliceBlock(lines, section.line + 1, itemLines);
}

// Returns { ok: true, text } or { ok: false, errors } / { ok: false, problems }.
function addItem(text, input) {
  const { errors, item } = validate(input);
  if (errors.length) return { ok: false, errors };

  const doc = parse(text);
  if (doc.problems.length) return { ok: false, problems: doc.problems };

  const lines = doc.lines.slice();
  const endsWithNewline = text === '' || /\r?\n$/.test(text);
  if (endsWithNewline && text !== '') lines.pop();
  if (lines.every((l) => l.trim() === '')) lines.splice(0, lines.length, DEFAULT_TITLE);

  const [first, ...rest] = item.note.split('\n');
  const itemLines = [`- ${item.date} — ${first}`, ...rest.map((l) => `  ${l}`)];

  if (item.tag === 'idea' && item.project === '') {
    if (doc.ideas) insertIntoList(lines, doc.ideas, itemLines);
    else {
      const at = doc.projects.length ? doc.projects[0].line : lines.length;
      spliceBlock(lines, at, ['## Ideas', '', ...itemLines]);
    }
  } else {
    const heading = `### ${HEADINGS[item.tag]}`;
    const project = doc.projects.find((p) => p.name === item.project);
    if (!project) {
      spliceBlock(lines, lines.length, [`## ${item.project}`, '', heading, '', ...itemLines]);
    } else if (project.sections[item.tag]) {
      insertIntoList(lines, project.sections[item.tag], itemLines);
    } else {
      // Put a new tag section before the first one that comes after it in Bugs/Features/Feedback/Ideas order.
      const later = TAGS.slice(TAGS.indexOf(item.tag) + 1)
        .map((t) => project.sections[t])
        .filter(Boolean)
        .sort((a, b) => a.line - b.line)[0];
      spliceBlock(lines, later ? later.line : project.end + 1, [heading, '', ...itemLines]);
    }
  }

  return { ok: true, text: lines.join(doc.eol) + (endsWithNewline ? doc.eol : '') };
}

module.exports = { TAGS, HEADINGS, parse, view, validate, addItem };
