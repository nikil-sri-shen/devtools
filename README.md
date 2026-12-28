<div align="center">

<img src="docs/images/logo.svg" alt="DevTools" width="520" />

### Everyday developer tools that run entirely in your browser.<br />What you paste is never sent anywhere.

![Node 24.15+](https://img.shields.io/badge/node-%3E%3D24.15-3c873a)
![React 19](https://img.shields.io/badge/react-19-149eca)
![TypeScript strict](https://img.shields.io/badge/typescript-strict-3178c6)
[![License: MIT](https://img.shields.io/badge/license-MIT-64748b)](LICENSE)
![Tools: 10](https://img.shields.io/badge/tools-10-9fa1ff)

[Tools](#tools) · [Quickstart](#quickstart) · [Privacy](#privacy-and-safety) · [Development](#development) · [Plan](PLAN.md) · [Security](SECURITY.md)

</div>

---

**Formatting JSON or decoding a token often means pasting it into a website you know nothing about. DevTools does the same work without a server.**

It is one website with ten tools for the small jobs that come up every day: format and compare JSON, read a JWT, convert a timestamp, make a QR code. There is no backend, account, tracking or third-party script. The text you paste stays in the memory of your own tab, and is gone after a refresh.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/home-dark.png" />
  <img src="docs/images/home-light.png" alt="The home page, with a search box and a card for each tool" />
</picture>

## Tools

| Tool                    | What it does                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| **JSON formatter**      | Format, minify and sort keys. Errors are underlined while typing, and large numbers keep every digit |
| **JSON viewer**         | Explore JSON as a tree, search keys and values, copy a path or a value                               |
| **JSON compare**        | Find real changes, whatever the key order and spacing. Can ignore array order and chosen fields      |
| **Text compare**        | See the differences between two texts, and step through them                                         |
| **Base64**              | Encode and decode text, or encode a file. Standard and URL-safe                                      |
| **URL encode/decode**   | Encode or decode one value or a full URL, with a table of its query parameters                       |
| **QR code generator**   | Choose the shapes, colours, margin and logo. Save as PNG or SVG                                      |
| **JWT decoder**         | Read a token, see when it expires, and verify HS256, HS384, HS512, RS256 and ES256 signatures        |
| **Timestamp converter** | Convert Unix time and ISO 8601 dates, shown in IST, UTC and your local time                          |
| **UUID generator**      | Generate up to 1000 random (v4) IDs at once                                                          |

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/json-viewer-dark.png" />
        <img src="docs/images/json-viewer-light.png" alt="JSON viewer, with the text on the left and its tree on the right" />
      </picture>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/qr-code-dark.png" />
        <img src="docs/images/qr-code-light.png" alt="QR code generator, with style options and a code with a logo" />
      </picture>
    </td>
  </tr>
</table>

## Why DevTools

- **Private by design.** The tools send no requests with your input. Browser tests check this.
- **Made for large input.** The JSON, text, Base64 and URL tools are tested with 5 MB without freezing the tab.
- **Fast to reach.** Press <kbd>⌘K</kbd> or <kbd>Ctrl K</kbd> anywhere, type a few letters and press Enter.
- **Clear about mistakes.** Wrong input is underlined where the problem is. Point at it to see why.
- **Comfortable anywhere.** Light and dark themes, keyboard control, and a layout that works on phones.

## Quickstart

You need [Node.js](https://nodejs.org) 24.15 or newer. The version is in `.nvmrc`, for [nvm](https://github.com/nvm-sh/nvm).

```sh
git clone https://github.com/nikil-sri-shen/devtools.git
cd devtools
nvm install
npm ci
npm run dev
```

Then open the address that is printed, usually <http://localhost:5173>.

To run the production version instead:

```sh
npm run build
npm run preview
```

The build is a folder of static files, `dist/`, that any web server can host. Read the [server settings](SECURITY.md#server-settings) first: the site needs HTTPS for verifying tokens, UUIDs and copying.

### Shortcuts

| Keys                               | Action                         |
| ---------------------------------- | ------------------------------ |
| <kbd>⌘K</kbd> or <kbd>Ctrl K</kbd> | Search tools                   |
| <kbd>⌘B</kbd> or <kbd>Ctrl B</kbd> | Collapse or expand the sidebar |

## Privacy and safety

- **Input** is kept in memory only. It survives switching tools, and is gone after a refresh.
- **Saved in your browser:** preferences such as the theme, compare options and QR code style, and which tools you used last. Names typed in "ignore fields" are saved as one of these options.
- **Nothing is loaded from other sites.** Fonts, scripts and the editor are part of the build.
- **Pasted text is only ever shown as text.** Browser tests put hostile HTML and scripts into the tools.

[SECURITY.md](SECURITY.md) describes the risks, what was checked, and what to do before hosting the site.

## Development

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

The browser tests need Google Chrome.

### Built with

[React](https://react.dev), [TypeScript](https://www.typescriptlang.org) and [Vite](https://vite.dev), with [Monaco](https://microsoft.github.io/monaco-editor/) as the editor, [lossless-json](https://github.com/josdejong/lossless-json) for exact numbers, [jose](https://github.com/panva/jose) for JWT signatures and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) for QR codes. Tested with [Vitest](https://vitest.dev) and [Playwright](https://playwright.dev).

### Structure

```text
src/
  app/              layout, home page, sidebar, tool search
  shared/           editor, buttons, files, preferences
  tools/
    registry.ts     the list of all tools
    json-viewer/    one folder for each tool: logic, tests and page
e2e/                browser tests
public/             icons
docs/images/        logo and screenshots
```

### Adding a tool

1. Create `src/tools/<tool-id>/` with its logic, tests and page.
2. Add it to `src/tools/registry.ts`. The home page, sidebar, search and routes are built from that list.
3. Add it to the browser tests, including `e2e/injection.spec.ts`.
4. Run `npm run check`.

Keep to the [rules for new code](SECURITY.md#rules-for-new-code): above all, never send, log or store input.

## Documents

| File                       | Contents                                           |
| -------------------------- | -------------------------------------------------- |
| [PLAN.md](PLAN.md)         | What each tool must do, what is done, what is next |
| [SECURITY.md](SECURITY.md) | Risks, checks, and settings for hosting            |

## License

[MIT](LICENSE) © 2026 Nikil Sri Shen R
