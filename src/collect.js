import fs from 'node:fs';
import path from 'node:path';
import { run, readJSON, writeJSON } from './util.js';

const statePath = root => path.join(root, '.deckforge', 'state.json');

export function lastMark(root) {
  return readJSON(statePath(root), {}).lastStandup || null;
}

export function mark(root, when = new Date().toISOString()) {
  const state = readJSON(statePath(root), {});
  writeJSON(statePath(root), { ...state, lastStandup: when });
  return when;
}

function gh(args, root) {
  const out = run('gh', args, { cwd: root });
  if (!out) return null;
  try { return JSON.parse(out); } catch { return null; }
}

function inventory(root, entries) {
  const files = [];
  const walk = p => {
    const abs = path.join(root, p);
    if (!fs.existsSync(abs)) return;
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      for (const f of fs.readdirSync(abs)) if (!f.startsWith('.')) walk(path.join(p, f));
    } else if (/\.(md|txt|puml|plantuml|mmd|json|csv|ya?ml)$/i.test(p)) {
      files.push({ path: p, bytes: st.size, modified: st.mtime.toISOString() });
    }
  };
  entries.forEach(walk);
  return files;
}

/**
 * Gather raw facts about the repo for status decks: commits, per-author totals,
 * GitHub pull requests, issues and milestones, and an inventory of the docs.
 * Deliberately no interpretation; you (or a script) decide what goes on a slide.
 */
export function collect(root, config, { since } = {}) {
  since = since || lastMark(root) || new Date(Date.now() - 7 * 864e5).toISOString();
  const day = since.slice(0, 10);

  const head = run('git', ['rev-parse', '--short', 'HEAD'], { cwd: root });
  const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root });
  const remote = run('git', ['config', '--get', 'remote.origin.url'], { cwd: root });

  const SEP = '\x1f';
  const log = run('git', ['log', `--since=${since}`, '--no-merges', '--shortstat',
    `--pretty=format:@@${['%h', '%an', '%aI', '%s'].join(SEP)}`], { cwd: root }) || '';
  const commits = log.split('@@').filter(Boolean).map(chunk => {
    const [line, stat = ''] = chunk.split('\n').filter(Boolean);
    const [sha, author, date, subject] = line.split(SEP);
    const n = re => Number((stat.match(re) || [])[1] || 0);
    return { sha, author, date, subject,
      files: n(/(\d+) files? changed/), insertions: n(/(\d+) insertions?/), deletions: n(/(\d+) deletions?/) };
  });

  const byAuthor = {};
  for (const c of commits) {
    const a = (byAuthor[c.author] ||= { commits: 0, insertions: 0, deletions: 0 });
    a.commits++; a.insertions += c.insertions; a.deletions += c.deletions;
  }

  const ghOK = run('gh', ['auth', 'status'], { cwd: root }) !== null;
  const github = ghOK ? {
    mergedPRs: gh(['pr', 'list', '--state', 'merged', '--search', `merged:>=${day}`, '--limit', '50',
      '--json', 'number,title,author,mergedAt,url'], root),
    openPRs: gh(['pr', 'list', '--state', 'open', '--limit', '50',
      '--json', 'number,title,author,isDraft,createdAt,url,reviewDecision'], root),
    closedIssues: gh(['issue', 'list', '--state', 'closed', '--search', `closed:>=${day}`, '--limit', '100',
      '--json', 'number,title,assignees,labels,closedAt,milestone'], root),
    openIssues: gh(['issue', 'list', '--state', 'open', '--limit', '100',
      '--json', 'number,title,assignees,labels,createdAt,milestone'], root),
    milestones: gh(['api', 'repos/{owner}/{repo}/milestones?state=all',
      '--jq', '[.[] | {title, state, due_on, open_issues, closed_issues}]'], root),
    projectItems: config.github?.project?.number ? gh(['project', 'item-list',
      String(config.github.project.number), '--owner', config.github.project.owner,
      '--format', 'json', '--limit', '200'], root) : null
  } : { note: 'gh CLI missing or not authenticated; GitHub data skipped. Run `gh auth login`.' };

  const context = {
    collectedAt: new Date().toISOString(),
    since,
    repo: { root: path.basename(root), head, branch, remote },
    team: config.team,
    commits,
    byAuthor,
    github,
    docs: inventory(root, config.docs)
  };

  const out = path.join(root, '.deckforge', 'context', 'latest.json');
  writeJSON(out, context);
  return { out, context };
}
