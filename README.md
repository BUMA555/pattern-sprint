# Pattern Sprint

Pattern Sprint is an original, multilingual daily visual logic game. Each daily run contains three short pattern puzzles and creates a spoiler-free result card that can be shared or downloaded.

## Features

- Deterministic daily puzzles that are the same for everyone on a given day
- Practice runs with shareable challenge links
- 22 localized routes, language detection, `hreflang`, and an XML sitemap
- Local streak tracking; no account, analytics, or remote API
- Native share, copy-link fallback, and downloadable PNG result cards
- GitHub Pages deployment through Actions

## Local build

```sh
npm run build
npm run serve
```

Open `http://localhost:4173/`. The build defaults to a root path. GitHub Pages overrides `BASE_PATH` and `SITE_ORIGIN` in the workflow.

## Deployment

Push to `main`. The Pages workflow builds the site and publishes `dist` at:

`https://buma555.github.io/pattern-sprint/`

The existing custom domains in the account are left untouched. A custom domain can be attached later by configuring its DNS and adding a `CNAME` file.

## Privacy

The game does not create accounts or send gameplay data to a server. Streaks are stored in browser local storage. If analytics or advertising are added later, update the privacy information and configure the provider's policy requirements first.
