# Working on @hugocxl/icons

Rounded icons in Duotone, Solid and Stroke, published as one npm package
(`packages/icons`: JS, React, React Native) and as the `Icons` Swift library
(`Sources/Icons`, declared in the root `Package.swift`). Previously part of hugocxl/stack.

## Where things come from

```
scripts/icons/draw.py (+ full/, sf_*.py)  →  icons/*.svg, icons/styles/{solid,stroke}/*.svg, catalog.json
icons/ + catalog.json  →  scripts/generate.py  →  packages/icons/dist, Sources/Icons, docs/CATALOG.md
```

- Draw original artwork in the recipes, never by editing an SVG. The contract (one stroke
  width, one corner radius, selective duotone) is in [docs/DESIGN.md](docs/DESIGN.md) and
  [scripts/icons/STYLE.md](scripts/icons/STYLE.md).
- Everything under `packages/icons/dist`, `Sources/Icons/Resources`, the Swift files marked
  `// Generated` in `Sources/Icons` and `docs/CATALOG.md` is generated and committed. Run
  `pnpm run generate`; never edit it by hand.
- Assigned icon colors come from the `@hugocxl/design-system` color tokens, pinned at 0.3.20 as a dev
  dependency so generation is reproducible. Bumping it regenerates the hue assets. The pin stays
  because its successor `@hugocxl/design` (replaces design-system, now deprecated) does not ship
  the hue tokens (red, orange, green, blue, ...) the generator reads; move off it only once
  `@hugocxl/design` provides them.
- `docs/audit.json` binds a visual verdict to the hash of every SVG. Changed artwork fails
  validation until you render it, inspect it and update its entry. Never rehash without looking.
- Kind colors live in `scripts/icons/default-hues.json`.

## Check before you commit

```sh
pnpm install
python3 -m pip install -r scripts/icons/requirements.txt
pnpm run validate        # artwork, review hashes, coverage, generation drift, tests, types, packing
swift test               # macOS only
```

Enable the commit hook once per clone: `git config core.hooksPath .githooks`. Commit
messages are `<Added|Changed|Removed|Improved|Fixed>: <One user-facing sentence.>`.

## The agent skill

`packages/icons/skills/icons/` is what agents in other projects read: `SKILL.md` and
`scripts/search.mjs`. It ships in the npm package. When you change an import path, a prop,
a style or a name the skill mentions, update the skill in the same commit;
`tests/skill.test.mjs` checks every name and import in it.

## The website

`website/` builds https://hugocxl.github.io/icons/ (`.github/workflows/pages.yml`, through
`reusable-pages.yml` in hugocxl/workflows, on pushes that touch the site, the artwork, the
catalog or `docs/USAGE.md`). Plain HTML templates and partials in `@hugocxl/design` 0.8.0
markup, no CSS of its own. The icons on it are this repository's `icons/` artwork and the docs
page is `docs/USAGE.md`, so keep that file plain Markdown (headings, paragraphs, code, tables).

```sh
cd website && npm ci && npm run build:site && npm run check:site   # output in website/_site
```

It is not part of the npm package or `pnpm run validate`.

## Releases

Every push to `main` that passes `.github/workflows/release.yml` publishes a new npm version
(`0.2.<47 + run>`, via npm trusted publishing from `release.yml`), a GitHub release tagged
`icons-v<version>`, and a plain `1.0.<run>` tag for Swift Package Manager.
Older release notes are in [docs/HISTORY.md](docs/HISTORY.md).
