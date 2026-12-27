# DevTools

Developer tools that run entirely in the browser. See [PLAN.md](PLAN.md) for the plan.

## Setup

Needs Node 24 (see `.nvmrc`) and Google Chrome for the browser tests.

```sh
nvm install
npm ci
npm run dev
```

## Commands

| Command            | What it does                                            |
| ------------------ | ------------------------------------------------------- |
| `npm run dev`      | Start the development server                            |
| `npm run build`    | Type check and build into `dist/`                       |
| `npm run preview`  | Serve the production build                              |
| `npm test`         | Run unit tests                                          |
| `npm run test:e2e` | Run browser tests against `dist/` (build first)         |
| `npm run lint`     | Run ESLint                                              |
| `npm run format`   | Format all files                                        |
| `npm run check`    | Format check, lint, unit tests, build and browser tests |

## Adding a tool

Create `src/tools/<tool-id>/` with its logic, tests and page, then add it to `src/tools/registry.ts`.
The sidebar, search, routes and "Open in..." menus are built from that list.
