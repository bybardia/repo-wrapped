# Repo Wrapped

Repo Wrapped turns a public GitHub repository's last 12 months into a
Spotify-Wrapped-style story: a year of commit rhythms, milestones, languages,
and contributors. This Vite + React + TypeScript starter has no backend; the
repository data loader is an intentionally unimplemented contract, and the app
currently renders a local sample fixture.

## Team ownership

- `src/data/` — Session A: GitHub data loading and aggregation
- `src/cards/` — Session B: story cards and visualizations
- `src/share/` and deployment — Session C: sharing and deployment

## Development

```sh
npm install
npm run dev
npm test
npm run build
```
