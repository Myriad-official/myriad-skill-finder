# Changelog

All notable changes to Myriad Skill Finder are listed here. This project follows [Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-12-19

### Added
- Professional `README.md` with install steps, usage examples and tier table.
- `CONTRIBUTING.md` and `CHANGELOG.md`.
- MIT `LICENSE`.
- `gh auth token` fallback in `myriad-skills.mjs`. The helper now uses the local `gh` CLI login when `GITHUB_TOKEN` and `GH_TOKEN` are not set.

### Changed
- `SKILL.md` now notes that `gh auth login` raises GitHub search limits.

## [1.0.0] - 2026-12-19

### Added
- `SKILL.md` with the search, rank, ask and install flow for any coding agent.
- `scripts/myriad-skills.mjs` with `search` and `preview` commands.
- Parallel search on skills.sh and GitHub with tiered ranking.
- Tier S / A / B / C scale, trusted owner bonus and unmaintained repo penalty.
- Agent-Reach, skills CLI and direct GitHub API fallbacks.
