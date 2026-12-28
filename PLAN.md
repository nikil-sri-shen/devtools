# DevTools website: phase 1 plan

An all-in-one developer tools website for personal daily use.
Phase 1 is the working website only, running locally. Function first, plain styling.

## Rules

1. Every tool works alone. No tool needs another tool to be used first.
2. Everything runs in the browser. Tool input is never sent over the network.
3. Tool input is kept in memory only: it survives switching tools and is gone after a refresh. It is never written to localStorage, the URL or logs.
4. localStorage holds only preferences (indent size, compare options, QR code style, recently used tools, theme, sidebar).
5. No third-party scripts, fonts or CDNs at runtime. Bundle everything locally, including Monaco and its workers.
6. Tool logic is plain TypeScript functions with unit tests. Pages only call them.

## Not in phase 1

Backend, login, database, AWS, Docker, saved history, visual design, animations, PWA, and any tool not listed below.

## Stack

- React + TypeScript (strict) + Vite
- React Router: one URL per tool
- Monaco: editor and diff view, loaded only on pages that use it
- `lossless-json`: keeps large numbers exact
- `jose`: JWT signature verification
- Vitest: unit tests. Playwright: a few browser tests
- ESLint + Prettier

## Structure

```
src/
  app/          layout, router, sidebar, tool search
  shared/       editor, copy button, error message, file open/save
  tools/
    registry.ts        list of all tools (id, name, path, category, keywords, page)
    json-formatter/
      logic.ts         pure functions
      logic.test.ts
      Page.tsx
    json-compare/ ...
```

Adding a tool = one new folder + one line in `registry.ts`. The sidebar, search and routes are all built from the registry.

## Common to every tool page

- Input, output, Copy, Clear, Load sample
- Open file and Download, where the tool works on text
- Bad input shows a clear message, never a blank page or a crash
- Empty input shows an empty output, not an error
- Wrong input is underlined in red while typing, and pointing at it shows why. There is no error message above it. Only problems without a place in the text, such as a file that cannot be read, show a message

## Tools

### 1. JSON formatter `/json-formatter`
- One editor: Format and Minify replace its text, and undo brings the old text back
- Format (2 spaces, 4 spaces, tab), minify, sort keys
- Invalid JSON is underlined while typing, and Format and Minify are off until it is fixed
- Done when: `{"id":12345678901234567890}` keeps every digit; a missing comma reports the right line

### 2. JSON viewer `/json-viewer`
- Collapsible tree, expand/collapse all, search keys and values, copy path, copy value
- Done when: a 5 MB file opens without freezing the tab

### 3. Text compare `/text-compare`
- Two editable sides, inline changes, next/previous difference, swap sides
- Options: ignore whitespace, ignore case
- Shows "No differences" when equal under the chosen options

### 4. JSON compare `/json-compare`
- Method: parse both, normalise both, then show in the same diff view as Text compare
- Always ignores formatting and key order
- Options: ignore array order, ignore fields by name (e.g. `timestamp, requestId`)
- Invalid JSON is underlined in its side while typing, and Compare is off until it is fixed
- Done when: same data with different key order and spacing shows "No differences"

### 5. JWT decoder `/jwt-decoder`
- Decode header and payload; show `iat`, `nbf`, `exp` in local time and UTC; show valid / expired / not yet valid
- Accept a pasted `Bearer ` prefix
- Verify HS256/384/512 with a secret, RS256 and ES256 with a public key (PEM or JWK)
- Always show one state: "Decoded, not verified", "Signature valid" or "Signature invalid"
- `alg: none` is never shown as valid
- Done when: a token with one changed payload character fails verification

### 6. Base64 `/base64`
- Encode and decode text, UTF-8 safe, standard and URL-safe, with or without padding
- File to Base64
- Done when: `नमस्ते 👋` survives encode then decode

### 7. URL encode/decode `/url`
- Component and full-URL modes; table of query parameters, including repeated ones

### 8. Timestamp converter `/timestamp`
- Unix seconds and milliseconds (auto-detected, can be overridden), ISO 8601, "Now" button
- Shows IST, UTC and browser local time

### 9. UUID generator `/uuid`
- v4, 1 to 1000 at once, uppercase and no-hyphen options, copy all

### 10. JSON minify
- Part of JSON formatter; also listed in search as "JSON minify"

### 11. QR code generator `/qr-code`
- Added after phase 1. Text or link to a QR code, updated while typing
- Style: shape of the dots and corner markers, colours, transparent background, margin, logo, presets. The style is remembered, but the text and the logo are not
- Download as PNG or SVG, copy as an image
- Warns when a style is hard to scan. A logo always uses the strongest error correction
- Done when: every combination of shapes, with and without a logo, is read back by a QR reader

## Build order

Finish, test and commit each step before starting the next.

- [x] 1. Project setup, lint, tests, git
- [x] 2. Layout, sidebar, routes, registry, Ctrl+K tool search
- [x] 3. Shared editor and buttons, then JSON formatter (this sets the pattern)
- [x] 4. Text compare
- [x] 5. JSON compare
- [x] 6. JWT decoder
- [x] 7. Base64, URL, Timestamp, UUID
- [x] 8. JSON viewer
- [x] 9. "Open in..." button: optional, copies an output into another tool (built, then removed as not needed)
- [x] 10. Large files: move heavy parsing to a Web Worker, test with 5 MB
- [ ] 11. Use it daily for a week, fix what annoys
- [x] 12. Theme switcher at the bottom of the sidebar: System (default), Light, Dark. The choice is remembered

## Phase 1 is finished when

- All tools meet their "Done when" checks
- Lint, type check, unit tests and production build all pass
- The browser network tab shows no request containing tool input
- `npm run build` gives a static `dist/` folder that works with `npm run preview`

## Phase 2: design

Calm and compact, like a code editor. Plain CSS, no component library.
Colours: [light](https://colorhunt.co/palette/9fa1ffb5baffaee2ffd9f9df) and [dark](https://colorhunt.co/palette/2900445000718a2a78eee3b0).

- [x] 1. Shared colours and controls for every tool, light and dark
- [x] 2. Sidebar that collapses to icons, and a home page at `/` with search and recently used tools
- [x] 3. JSON formatter: one panel that fills the window, status bar, dropping a file
- [x] 4. Review the look
- [x] 5. The same layout for the other tools. JSON compare: inputs shrink after comparing. JSON viewer: one toolbar row, coloured values. JWT decoder: coloured token parts, badges
- [x] 6. Final checks: phone, keyboard, contrast, large files

## Note for later hosting

The browser features used for JWT verification, UUIDs and the Copy button need HTTPS or localhost.
On EC2 over plain HTTP they will fail, so HTTPS is required, not optional.

## Later phases

2. Backend: login, synced settings, webhook inspector, mock API
3. Docker, AWS EC2, domain, HTTPS, CI/CD, backups, monitoring
