# Dushyant Pratap Singh | Portfolio

[![Deploy](https://github.com/singhdushyant-13/singhdushyant-13.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/singhdushyant-13/singhdushyant-13.github.io/actions/workflows/deploy.yml)

My portfolio of generative AI, machine learning, LLM evaluation and analytics work.

**[Visit the site](https://singhdushyant-13.github.io/)**

[![Dushyant Pratap Singh: Data Science, Machine Learning and Generative AI](public/share-card.jpg)](https://singhdushyant-13.github.io/)

## What's on the site

- **Projects:** five case studies covering AI assistants, document search, fare prediction and data exploration.
- **Research:** MRM-Bench, with an interactive example of how one lending rule changes whether the same code is correct.
- **Experience, résumé and skills:** choosing a skill shows where it fits in my work.
- **Ask Dushyant:** a question box that answers from the site's own content. It runs in the browser, sends nothing to a server, and says so when it doesn't know.

## How it's built

- [Astro](https://astro.build) and TypeScript, published as static HTML with very little JavaScript.
- Content lives in YAML files and is checked against a schema on every build.
- Fonts, logos and images are served from the site itself. The only outside request is the map in the contact section.
- [Playwright](https://playwright.dev) tests run on simulated phones, tablets and laptops, with [axe](https://github.com/dequelabs/axe-core) accessibility checks.
- GitHub Actions builds, checks and deploys every push to `main`.

| Folder | What it holds |
|---|---|
| `content/` | All text on the site |
| `images/`, `public/` | Photos, screenshots, résumé and share card |
| `src/components/` | Page sections, plus the project illustrations in `figures/` |
| `src/lib/ask/` | The Ask Dushyant search |
| `tests/` | Browser and content tests |

## Run it locally

Requires Node.js 24.

```sh
npm ci
npm run dev
```

`npm test` builds the site and runs every check. It needs Google Chrome and WebKit (`npx playwright install webkit`).

To change text, photos or projects, see the [editing guide](docs/EDITING.md).

## Credits

Project illustrations, photos and text © Dushyant Pratap Singh. Technology logos belong to their owners and appear only to identify each tool. Their sources are listed in [src/icons/README.md](src/icons/README.md).
