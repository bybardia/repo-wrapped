# Repo Wrapped

Turn a public GitHub repository's activity into a shareable, nine-card story.

## Live demo

[Try Repo Wrapped](https://bybardia.github.io/repo-wrapped/)

<img src="docs/preview.png" alt="Repo Wrapped summary card" width="320">

## How it works

Paste a public repository URL. Repo Wrapped reads GitHub's public stats API in
your browser, plays a nine-card story, and exports a shareable card. There is no
backend or token, and nothing is stored except a session cache.

## Limits

Repo Wrapped uses GitHub's unauthenticated API, which allows about 60 requests
per hour per IP (a scan uses about five). GitHub may need a minute to compute
statistics for a repository for the first time. Times shown in the persona card
are reported by GitHub.

## Built with GitHub Copilot Fusion in the GitHub Copilot app

The project was scaffolded first, then built with three parallel agent sessions
for data, cards, and sharing/deployment, followed by an integration session.

## Tech stack

Vite, React, TypeScript, Vitest, and html-to-image.

## Development

```sh
npm install
npm run dev
npm run preview:cards
npm test
npm run build
```
