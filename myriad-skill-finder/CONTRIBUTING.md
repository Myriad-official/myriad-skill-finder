# Contributing to Myriad Skill Finder

Thanks for your interest. Small, focused changes are best.

## Ways to help

- Report a bug or a wrong ranking with an issue. Include the query, the output and what you expected.
- Suggest a new trusted owner or a new skill source.
- Improve the wording of `SKILL.md` so agents follow it more reliably.
- Fix a problem in `scripts/myriad-skills.mjs`.

## Development

The helper script has no dependencies and needs Node.js 18 or later.

```bash
node --check scripts/myriad-skills.mjs
node scripts/myriad-skills.mjs search "react performance" --limit 2
node scripts/myriad-skills.mjs preview vercel-labs/agent-skills@react-best-practices
```

## Pull requests

1. Keep the change small and in one area.
2. Keep the script dependency-free.
3. Do not add `--bypass-audit` or any step that installs without asking the user.
4. Update `CHANGELOG.md` under a new version heading.
5. Describe what you changed and how you checked it.

## Code style

- Use plain English in docs and comments.
- Use short sentences and the active voice.
- Keep the skill description in `SKILL.md` frontmatter clear about when to use the skill.
