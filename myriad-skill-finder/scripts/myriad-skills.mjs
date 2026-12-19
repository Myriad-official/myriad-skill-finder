#!/usr/bin/env node
// myriad-skills.mjs - fast skill search and preview for any coding agent.
// No dependencies. Needs Node 18+.
//
//   node myriad-skills.mjs search "react performance"
//   node myriad-skills.mjs preview vercel-labs/agent-skills@react-best-practices
//   node myriad-skills.mjs preview https://github.com/owner/repo
//
// Options: --json (machine output), --limit N (max skills, default 8).

import process from 'node:process';
import { execSync } from 'node:child_process';

const USAGE = `Usage:
  node myriad-skills.mjs search "<query>" [--limit N] [--json]
  node myriad-skills.mjs preview <owner/repo@skill | owner/repo | github url> [--json]

Search asks skills.sh and GitHub at the same time, then ranks results in tiers.
Preview prints the SKILL.md from the GitHub repo so you can check it before install.
Set GITHUB_TOKEN or GH_TOKEN, or log in with gh auth login, to raise GitHub limits.`;

const TRUSTED_OWNERS = new Set([
  'vercel-labs', 'vercel', 'anthropics', 'microsoft', 'openai', 'google',
  'google-labs-code', 'cloudflare', 'github', 'supabase', 'stripe', 'expo',
  'astro', 'remix-run', 'angular', 'vuejs', 'sveltejs', 'nodejs', 'oven-sh',
  'panniantong', 'kalil0321',
]);

function parseArgs(args) {
  const positional = [];
  const opts = { json: false, limit: 8 };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--json') opts.json = true;
    else if (a === '--limit') opts.limit = Math.max(1, Number(args[++i]) || 8);
    else if (a === '-h' || a === '--help') opts.help = true;
    else positional.push(a);
  }
  return { positional, opts };
}

let cachedGhToken;
function ghToken() {
  if (cachedGhToken !== undefined) return cachedGhToken;
  let token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
  if (!token) {
    try {
      token = execSync('gh auth token', { stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }).toString().trim();
    } catch {
      token = '';
    }
  }
  cachedGhToken = token;
  return token;
}

function ghHeaders() {
  const token = ghToken();
  const h = { Accept: 'application/vnd.github+json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function fetchJson(url, { timeout = 9000, headers = {} } = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'myriad-skill-finder', Accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json();
}

async function fetchText(url, { timeout = 9000, headers = {} } = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'myriad-skill-finder', ...headers },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.text();
}

function fmtCount(n) {
  if (!n || n <= 0) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(n);
}

function tierForInstalls(n) {
  if (n >= 10_000) return 'S';
  if (n >= 1_000) return 'A';
  if (n >= 100) return 'B';
  return 'C';
}

function tierForStars(n) {
  if (n >= 5_000) return 'S';
  if (n >= 500) return 'A';
  if (n >= 50) return 'B';
  return 'C';
}

function ownerOf(source) {
  return String(source || '').split('/')[0]?.toLowerCase() || '';
}

function skillsShEndpoint() {
  return (process.env.SKILLS_API_URL || 'https://skills.sh').replace(/\/$/, '');
}

async function fetchSkillsShMatches(query, timeout = 8000) {
  const params = new URLSearchParams({ q: query });
  const data = await fetchJson(`${skillsShEndpoint()}/api/search?${params}`, { timeout });
  return (data.skills || []).map((s) => {
    const slug = String(s.id || '');
    const parts = slug.split('/');
    return {
      name: String(s.name || ''),
      source: String(s.source || '') || (parts.length >= 2 ? parts.slice(0, 2).join('/') : slug),
      installs: Number(s.installs) || 0,
      slug,
    };
  });
}

async function searchSkillsSh(query, limit) {
  const exact = await fetchSkillsShMatches(query);
  const terms = [...new Set(query.trim().split(/\s+/).filter(Boolean))];

  if (exact.length >= 10 || terms.length < 2 || terms.length > 6) {
    return { skills: exact.slice(0, limit), exactCount: exact.length };
  }

  const subqueries = terms.map((_, i) => terms.filter((_, j) => j !== i).join(' '));
  const lists = await Promise.all(
    subqueries.map((q) => fetchSkillsShMatches(q, 6000).catch(() => []))
  );
  const seen = new Set(exact.map((s) => s.slug));
  const extra = new Map();
  for (const list of lists) {
    list.forEach((s, rank) => {
      if (seen.has(s.slug)) return;
      const hit = extra.get(s.slug);
      if (hit) {
        hit.hits += 1;
        hit.bestRank = Math.min(hit.bestRank, rank);
      } else {
        extra.set(s.slug, { skill: s, hits: 1, bestRank: rank });
      }
    });
  }
  const partial = [...extra.values()]
    .sort((a, b) =>
      b.hits - a.hits ||
      a.bestRank - b.bestRank ||
      (b.skill.installs || 0) - (a.skill.installs || 0)
    )
    .map((e) => e.skill);

  return { skills: [...exact, ...partial].slice(0, limit), exactCount: exact.length };
}

async function searchGitHubRepos(query, limit = 5) {
  const q = `"SKILL.md" ${query} in:readme`;
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=${limit}`;
  const data = await fetchJson(url, { timeout: 8000, headers: ghHeaders() });
  return (data.items || []).map((r) => ({
    repo: r.full_name,
    stars: Number(r.stargazers_count) || 0,
    description: String(r.description || '').replace(/\s+/g, ' ').trim(),
    url: r.html_url,
    pushedAt: String(r.pushed_at || '').slice(0, 10),
  }));
}

async function cmdSearch(args, opts) {
  const query = args.join(' ').trim();
  if (!query) {
    console.error('Error: give a search query, for example: search "react performance"');
    process.exitCode = 1;
    return;
  }

  const [skillsResult, reposResult] = await Promise.allSettled([
    searchSkillsSh(query, opts.limit),
    searchGitHubRepos(query, 5),
  ]);

  const skillsFound = skillsResult.status === 'fulfilled' ? skillsResult.value : { skills: [], exactCount: 0 };
  const skillsError = skillsResult.status === 'rejected' ? skillsResult.reason?.message : null;

  const skills = skillsFound.skills.map((s) => ({
    tier: tierForInstalls(s.installs),
    name: s.name,
    source: s.source,
    installs: s.installs,
    url: s.slug ? `${skillsShEndpoint()}/${s.slug}` : '',
    trusted: TRUSTED_OWNERS.has(ownerOf(s.source)),
    install: `npx skills add ${s.source}@${s.name} -g -y`,
  }));

  const skillSources = new Set(skills.map((s) => s.source.toLowerCase()));

  const repos =
    reposResult.status === 'fulfilled'
      ? reposResult.value
          .filter((r) => !skillSources.has(r.repo.toLowerCase()))
          .map((r) => ({
            tier: tierForStars(r.stars),
            repo: r.repo,
            stars: r.stars,
            description: r.description,
            pushedAt: r.pushedAt,
            trusted: TRUSTED_OWNERS.has(ownerOf(r.repo)),
            url: r.url,
            list: `npx skills add ${r.repo} --list`,
          }))
      : [];
  const reposError = reposResult.status === 'rejected' ? reposResult.reason?.message : null;

  // Best pick: highest tier, then installs, then trusted owner.
  const tierRank = { S: 0, A: 1, B: 2, C: 3 };
  const bestSkill = [...skills].sort(
    (a, b) =>
      tierRank[a.tier] - tierRank[b.tier] ||
      Number(b.trusted) - Number(a.trusted) ||
      b.installs - a.installs
  )[0];

  if (opts.json) {
    console.log(JSON.stringify({
      query,
      best: bestSkill
        ? {
            kind: 'skill', tier: bestSkill.tier, source: bestSkill.source, name: bestSkill.name,
            installs: bestSkill.installs, url: bestSkill.url, trusted: bestSkill.trusted,
            preview: `preview ${bestSkill.source}@${bestSkill.name}`,
          }
        : repos[0]
          ? { kind: 'repo', tier: repos[0].tier, repo: repos[0].repo, stars: repos[0].stars, url: repos[0].url }
          : null,
      skills,
      repos,
      notes: [skillsError && `skills.sh search failed: ${skillsError}`, reposError && `GitHub search failed: ${reposError}`].filter(Boolean),
    }, null, 2));
    return;
  }

  console.log(`Search: "${query}"`);
  console.log('');

  if (skills.length > 0) {
    console.log('Top skills (skills.sh, ranked by installs):');
    for (const [i, s] of skills.entries()) {
      const tag = s.trusted ? ' [trusted owner]' : '';
      console.log(`  ${i + 1}. [${s.tier}] ${s.source}@${s.name}${tag}`);
      console.log(`        Installs: ${fmtCount(s.installs)}${s.installs ? '' : ' (unknown)'}`);
      console.log(`        Install:  ${s.install}`);
      console.log(`        Preview:  node myriad-skills.mjs preview ${s.source}@${s.name}`);
      if (s.url) console.log(`        Page:     ${s.url}`);
    }
    console.log('');
  } else {
    console.log(skillsError
      ? `skills.sh search failed: ${skillsError}. Run: npx skills find "${query}"`
      : `No skills found on skills.sh for "${query}". Try other words.`);
    console.log('');
  }

  if (repos.length > 0) {
    console.log('GitHub repos that may contain skills:');
    for (const [i, r] of repos.entries()) {
      const tag = r.trusted ? ' [trusted owner]' : '';
      console.log(`  ${i + 1}. [${r.tier}] ${r.repo}${tag} - ${fmtCount(r.stars)} stars, updated ${r.pushedAt || 'unknown'}`);
      if (r.description) console.log(`        ${r.description}`);
      console.log(`        List skills: ${r.list}`);
      console.log(`        Preview:     node myriad-skills.mjs preview ${r.repo}`);
    }
    console.log('');
  } else if (reposError) {
    console.log(`GitHub repo search failed: ${reposError}`);
    console.log('');
  }

  if (bestSkill) {
    console.log(`Best match: [${bestSkill.tier}] ${bestSkill.source}@${bestSkill.name}`);
    console.log('Next: preview the SKILL.md, then ask the user in chat before install.');
  } else if (repos[0]) {
    console.log(`Best repo match: [${repos[0].tier}] ${repos[0].repo}`);
    console.log(`Next: list its skills with: npx skills add ${repos[0].repo} --list`);
  } else {
    console.log('No good match found. Try other words, or do the task directly.');
  }
}

function parseTarget(raw) {
  let target = String(raw || '').trim();
  const urlMatch = target.match(/^https?:\/\/github\.com\/([^/\s]+)\/([^/\s#?]+)(?:\/tree\/[^/\s]+\/(.+))?/i);
  if (urlMatch) {
    const owner = urlMatch[1];
    const repo = urlMatch[2].replace(/\.git$/, '');
    const subPath = (urlMatch[3] || '').replace(/\/$/, '');
    return { owner, repo, skill: '', subPath };
  }
  const m = target.match(/^([^/\s]+)\/([^@\s/]+)(?:@(.+))?$/);
  if (!m) return null;
  return { owner: m[1], repo: m[2].replace(/\.git$/, ''), skill: (m[3] || '').trim(), subPath: '' };
}

async function cmdPreview(args, opts) {
  const raw = args.join(' ').trim();
  const target = parseTarget(raw);
  if (!target) {
    console.error('Error: give <owner/repo@skill>, <owner/repo>, or a GitHub URL.');
    process.exitCode = 1;
    return;
  }
  const { owner, repo, skill, subPath } = target;
  const repoSlug = `${owner}/${repo}`;

  let branch = 'main';
  try {
    const info = await fetchJson(`https://api.github.com/repos/${repoSlug}`, { headers: ghHeaders(), timeout: 8000 });
    if (info.default_branch) branch = info.default_branch;
  } catch {
    // Keep "main"; raw URLs below try "master" if needed.
  }

  const tree = await fetchJson(
    `https://api.github.com/repos/${repoSlug}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers: ghHeaders(), timeout: 9000 }
  );
  const paths = (tree.tree || [])
    .filter((e) => e.type === 'blob' && /(^|\/)SKILL\.md$/i.test(e.path))
    .map((e) => e.path);

  if (paths.length === 0) {
    console.error(`No SKILL.md found in ${repoSlug} (branch ${branch}).`);
    process.exitCode = 1;
    return;
  }

  let chosen = null;
  if (skill) {
    const want = skill.toLowerCase();
    chosen = paths.find((p) => {
      const parts = p.toLowerCase().split('/');
      const dir = parts[parts.length - 2] || '';
      return dir === want;
    }) || paths.find((p) => p.toLowerCase().includes(want));
  }
  if (!chosen && subPath) {
    chosen = paths.find((p) => p.toLowerCase().startsWith((subPath + '/').toLowerCase()));
  }
  if (!chosen) {
    chosen = [...paths].sort((a, b) => a.split('/').length - b.split('/').length)[0];
  }

  const candidates = paths
    .map((p) => {
      const parts = p.split('/');
      const name = parts.length >= 2 ? parts[parts.length - 2] : repo;
      return { name, path: p, install: `npx skills add ${repoSlug}@${name} -g -y` };
    });

  if (!chosen) {
    console.error(`No SKILL.md matched "${skill}" in ${repoSlug}.`);
    console.error('Available skills:');
    for (const c of candidates) console.error(`  - ${c.name} (${c.path})\n    ${c.install}`);
    process.exitCode = 1;
    return;
  }

  let text = '';
  let usedBranch = branch;
  try {
    text = await fetchText(`https://raw.githubusercontent.com/${repoSlug}/${usedBranch}/${chosen}`);
  } catch {
    usedBranch = branch === 'main' ? 'master' : 'main';
    text = await fetchText(`https://raw.githubusercontent.com/${repoSlug}/${usedBranch}/${chosen}`);
  }

  const lines = text.split(/\r?\n/);
  const maxLines = 180;
  const body = lines.slice(0, maxLines).join('\n');
  const truncated = lines.length > maxLines;
  const skillName = chosen.split('/').slice(-2, -1)[0] || repo;
  const installCmd = skill && skill.toLowerCase() === skillName.toLowerCase()
    ? `npx skills add ${repoSlug}@${skillName} -g -y`
    : `npx skills add ${repoSlug}@${skillName} -g -y`;
  const rawUrl = `https://raw.githubusercontent.com/${repoSlug}/${usedBranch}/${chosen}`;

  if (opts.json) {
    console.log(JSON.stringify({
      repo: repoSlug, branch: usedBranch, path: chosen, skill: skillName,
      rawUrl, install: installCmd, truncated, lines: lines.length,
      available: candidates, content: body,
    }, null, 2));
    return;
  }

  console.log(`Repo:    ${repoSlug} (${usedBranch})`);
  console.log(`File:    ${chosen}`);
  console.log(`Raw:     ${rawUrl}`);
  console.log(`Install: ${installCmd}`);
  if (candidates.length > 1) {
    console.log(`Skills in ${repoSlug}: ${candidates.map((c) => c.name).join(', ')}`);
  }
  console.log('---');
  console.log(body);
  if (truncated) {
    console.log(`--- (truncated at ${maxLines} of ${lines.length} lines; read the raw URL for the rest)`);
  }
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { positional, opts } = parseArgs(rest);

  if (!cmd || cmd === '-h' || cmd === '--help' || opts.help) {
    console.log(USAGE);
    return;
  }
  if (cmd === 'search' || cmd === 'find') {
    await cmdSearch(positional, opts);
    return;
  }
  if (cmd === 'preview' || cmd === 'show') {
    await cmdPreview(positional, opts);
    return;
  }
  console.error(`Unknown command: ${cmd}`);
  console.error(USAGE);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(`Error: ${err?.message || err}`);
  process.exitCode = 1;
});
