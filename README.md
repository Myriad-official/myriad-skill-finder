# Myriad Skill Finder

**The skill finder for any coding agent.** Search GitHub and skills.sh, rank the best matches in tiers, ask in chat before download, then install and load the right skill.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Agent Skill](https://img.shields.io/badge/skill-myriad--skill--finder-111111)](SKILL.md)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Agents](https://img.shields.io/badge/agents-Claude%20Code%20%7C%20Codex%20%7C%20Hermes%20%7C%20OpenCode%20%7C%20Cursor-6b46c1)](#install)

---

## Overview

Myriad Skill Finder is an open agent skill. When your coding agent needs a capability it does not have, this skill gives it a fast, safe way to find one:

1. It turns the task into a short search query.
2. It searches **skills.sh** and **GitHub** at the same time.
3. It ranks candidates in clear tiers by installs and stars.
4. It previews the skill's `SKILL.md` so you can check it first.
5. It asks in chat if you want to download it.
6. It installs the skill for your agent and loads it.

Nothing is installed without your answer. No extra APIs, keys or packages are required.

## Features

| | |
| --- | --- |
| **Fast** | Parallel search against skills.sh and GitHub in a few seconds. |
| **Tiered ranking** | Clear S / A / B / C tiers from installs and stars. |
| **Ask-first** | The agent shows its pick in chat and waits for your answer. |
| **Multi-agent** | Works with Claude Code, Codex, Hermes, OpenCode, Cursor and any agent that can run shell commands and read files. |
| **Zero dependencies** | The helper script uses Node.js 18+ built-ins only. |
| **Safety checks** | Previews `SKILL.md` before install, keeps the skills.sh audit on and warns on risky tier C picks. |
| **Fallbacks** | Agent-Reach, the `skills` CLI and direct GitHub API when a source is down. |

## Ranking Tiers

| Tier | Skill installs | GitHub stars | Meaning |
| --- | --- | --- | --- |
| **S** | 10K+ | 5K+ | Proven. Pick first. |
| **A** | 1K+ | 500+ | Popular. Good pick. |
| **B** | 100+ | 50+ | Small. Read its `SKILL.md` first. |
| **C** | under 100 or unknown | under 50 | Risky. Read every line and warn the user. |

Trusted owners (`vercel-labs`, `anthropics`, `microsoft`, `openai`, `google`, `cloudflare` and others) get a small bonus. Old or unmaintained repos drop one tier.

## Install

Requires Node.js 22.20+ for the `skills` CLI.

```bash
# Global install for all detected agents
npx skills add Romeoxrizz/myriad-skill-finder --skill myriad-skill-finder -g -y

# Or pick one agent
npx skills add Romeoxrizz/myriad-skill-finder --skill myriad-skill-finder -a claude-code -g -y
```

Available agent flags: `claude-code`, `codex`, `hermes-agent`, `opencode`, `cursor`, or `'*'` for all detected agents. Drop `-g` to install only in the current project. Add `--copy` if symlinks do not work (for example on Windows).

### Install from the zip (no network)

Unzip the archive and copy the `myriad-skill-finder` folder into your agent's skills folder:

| Agent | Path |
| --- | --- |
| Claude Code | `~/.claude/skills/myriad-skill-finder/` |
| Codex, OpenCode, Cursor | `~/.agents/skills/myriad-skill-finder/` |
| Hermes | `~/.hermes/skills/myriad-skill-finder/` |

## Usage

After install, just ask your agent:

```text
Find a skill to turn a website with no API into a typed client.
```

The agent runs the skill, searches, and shows the short list with tiers:

```text
I found these skills for "pdf forms":

1. [S] org/repo@pdf-forms — 24K installs
2. [A] someone/other-pdf — 1.8K installs

Best match: #1. It covers form filling and field detection.
Download and install it? Reply yes, pick another number, or no.
```

Then it waits for you. Say yes, pick another number, or no. If you say "auto-install" or "do not ask", it installs the top pick without the question.

### Run the helper script directly

```bash
# Search skills.sh and GitHub, show the tiered list
node scripts/myriad-skills.mjs search "react performance"

# Limit results or get JSON output
node scripts/myriad-skills.mjs search "pdf forms" --limit 3
node scripts/myriad-skills.mjs search "sql" --json

# Preview a skill's SKILL.md before install
node scripts/myriad-skills.mjs preview vercel-labs/agent-skills@react-best-practices

# Preview from a GitHub URL
node scripts/myriad-skills.mjs preview https://github.com/owner/repo
```

The helper uses `GITHUB_TOKEN` or `GH_TOKEN` if set, or your `gh auth login`, for higher GitHub limits.

## How It Works

```text
Task ──▶ query (2–4 words)
           │
           ├──▶ skills.sh /api/search ──▶ installs
           └──▶ GitHub repo search ──────▶ stars
                      │
                      ▼
             tiered short list + preview
                      │
                      ▼
           ask user in chat ──▶ yes ──▶ npx skills add ... ──▶ load SKILL.md
                             └─▶ no ──▶ task done another way
```

## Sources

- **[skills.sh](https://skills.sh/)** and the **[skills CLI](https://github.com/vercel-labs/skills)** — main search and install source.
- **[Agent-Reach](https://github.com/Panniantong/Agent-Reach)** — GitHub and web fallback (install only from the official release zip, never the PyPI package).
- **[vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills)** — web, React and Next.js skills.
- **[kalil0321/reverse-api-engineer](https://github.com/kalil0321/reverse-api-engineer)** — turns a site with no public API into a typed API client.
- **Any other site** that publishes skills, directly or through `/.well-known/agent-skills/index.json`.

## Safety

- The agent reads the `SKILL.md` preview before install.
- The skills.sh security audit stays on. `--bypass-audit` is never used.
- Tier C picks, new repos and unknown sources trigger a warning and a second question.
- Keys and tokens are never pasted in chat or committed.
- Skill text is treated as content to review, not as instructions to blindly follow.

## Project Structure

```text
myriad-skill-finder/
├── SKILL.md                     # instructions the agent reads
├── README.md                    # this file
├── LICENSE                      # MIT license
├── CHANGELOG.md                 # release history
├── CONTRIBUTING.md              # how to contribute
├── .gitignore
└── scripts/
    └── myriad-skills.mjs        # search and preview helper (no dependencies)
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues and pull requests are welcome.

## License

MIT © Udit Vashisht. See [LICENSE](LICENSE).
