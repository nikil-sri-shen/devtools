# Security

What can go wrong with this site, what already protects it, and what still has to be done.
Checked on 27 December 2026 against commit `4d3f665`.

## Summary

The site has no server code, database, login or AI. Pasted text stays in the visitor's own browser,
so bad input can only affect the tab of the person who pasted it. It cannot reach a server or
another visitor.

The risks that matter are:

1. Pasted text running as code in the page (XSS). People paste tokens and secrets here, so this
   would be serious.
2. A bad dependency, or changed files on the server. Either could read everything that is pasted.
3. Input that freezes the visitor's own tab.

## To do

### Now

- [x] Fix the slow pattern in the Base64 decoder. 80,000 `=` followed by a letter froze it for 2.4
      seconds, and longer text for minutes.
- [x] Add injection tests: `e2e/injection.spec.ts`. Add every new tool to them.
- [x] Ignore secret files: `.env*`, `*.pem` and `*.key` are in `.gitignore`.

### Before the site is public

- [ ] **HTTPS only.** Redirect HTTP to HTTPS. JWT verification, UUIDs and Copy need it too.
- [ ] **Send the security headers** in [Server settings](#server-settings). The content security
      policy is the most important one: even if hostile code got into the page, it blocks inline
      scripts and requests to other sites.
- [ ] **Run the browser tests with these headers**, so the policy cannot break a tool unnoticed.
- [ ] **Publish only `dist/`.** Never the repository, `.git` or `node_modules`.
- [ ] **Lock down the server.** Open only ports 80 and 443. Allow SSH only from your own IP address
      or use AWS Session Manager. Use keys, not passwords. Turn on automatic security updates.
- [ ] **Protect the accounts** that can change the site: two-factor login for GitHub, AWS and the
      domain. Do not use the AWS root account for daily work.
- [ ] **Turn off query strings in server logs**, or keep logs for a short time. The site never puts
      input in the URL, but a visitor could.

### Regularly

- [ ] Run `npm audit` every month and before each release. Turn on Dependabot once the code is on
      GitHub.
- [ ] Install with `npm ci`, so the exact versions in `package-lock.json` are used.
- [ ] Before adding a dependency, check that it is needed, maintained and spelled correctly.
- [ ] Look at the `dompurify` override in `package.json` when Monaco is updated. Remove it when
      Monaco brings a safe version itself.

## Attacks and how they apply

| Attack                       | Possible now?                | Why, or what to do                                                        |
| ---------------------------- | ---------------------------- | ------------------------------------------------------------------------- |
| Script injection (XSS)       | None found                   | React shows input as text. The policy adds a second layer                 |
| SQL or command injection     | No                           | There is no database or server code. See [phase 2](#phase-2-the-backend)  |
| Prompt injection             | No                           | The site does not use an AI model                                         |
| Prototype pollution          | None found                   | JSON is read into lists of entries, and `__proto__` is only a name        |
| Freezing the tab             | Yes, only the visitor's own  | The tools are tested with 5 MB, and the formatter with 12 MB              |
| Forged JWT                   | Not shown as valid           | `alg: none` is never valid, and a public key is refused as an HMAC secret |
| Stealing pasted text         | Only through XSS or bad code | No tool sends requests. `connect-src 'none'` enforces that                |
| Site shown in a hostile page | Yes, until the headers exist | `frame-ancestors 'none'`                                                  |
| Bad dependency               | Always possible              | Lock file, `npm audit`, few dependencies                                  |
| Traffic flood (DDoS)         | Yes, once public             | Put CloudFront or a similar CDN in front                                  |

## What was checked

- HTML, script tags, `javascript:` links and `__proto__` keys were put into every tool that takes
  text, and into the URL and a file name. Nothing ran, and nothing was requested from another site.
- The code has no `innerHTML`, `dangerouslySetInnerHTML`, `eval`, `fetch` or third-party scripts.
- Input is not written to storage, the URL or the console. Browser tests cover this for the text
  tools.
- `npm audit` found 0 known vulnerabilities, and all 232 packages have valid registry signatures.
- The policy below was tried in Chrome with every tool, and blocked nothing that the site needs.

This was a review by the developer's tools, not a professional penetration test. Get one before the
backend holds other people's data.

## Rules for new code

1. Show input only as text. Never use `dangerouslySetInnerHTML`, `innerHTML` or `eval`.
2. Never turn input into a link without allowing only `https:` and `http:`.
3. Never send, log or store input. This includes error reports and analytics.
4. Do not load scripts, fonts or styles from other sites.
5. Avoid patterns such as `/x+$/` on input. Test new patterns with 100,000 repeated characters.
6. Give slow work a size limit, or do it in a Web Worker.

## Server settings

For nginx. The policy itself was tested, but this whole file was not, so run `nginx -t` first.

```nginx
server {
    listen 443 ssl;
    server_name example.com;
    # ssl_certificate and ssl_certificate_key: for example from Let's Encrypt.

    root /var/www/devtools/dist;
    server_tokens off;

    # Keep all add_header lines here. One inside a location block removes all of these for it.
    add_header Content-Security-Policy "default-src 'none'; script-src 'self' 'sha256-58qIQXnQ0uHYpCn8lwgU9wLCygx+a7f5W5DPKBUwg1Q='; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'none'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" always;
    add_header Strict-Transport-Security "max-age=31536000" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;

    location / {
        try_files $uri /index.html;
    }
}

server {
    listen 80;
    server_name example.com;
    return 301 https://$host$request_uri;
}
```

- The `sha256-` value allows the small theme script in `index.html`. **It changes whenever that
  script changes, even by a space.** The browser console then shows the new value.
- `style-src 'unsafe-inline'` is there because Monaco and the JSON viewer set styles on elements.
  It does not allow scripts.
- Phase 2 needs `connect-src 'self'` to reach its own backend.

## Test inputs

Expected result for all of them: shown as text or as an error, with no pop-up and no freeze.

```text
<script>alert(1)</script>
<img src=x onerror=alert(1)>
<a href="javascript:alert(1)">click</a>
{"__proto__":{"admin":true},"constructor":{"prototype":{"admin":true}}}
{"<img src=x onerror=alert(1)>":"<script>alert(1)</script>"}
https://example.com/?q=%3Cscript%3Ealert(1)%3C/script%3E
```

Also try 200,000 `[` characters in the JSON tools, and 100,000 `=` followed by `a` in Base64.

## Phase 2: the backend

A server changes the picture: bad input can then reach shared data. Plan these from the start.

- **Input:** check type and size on the server for every request. Checks in the browser can be
  skipped by an attacker.
- **Database:** use parameterised queries only. Never build SQL from text.
- **Login:** use a proven library or service. Keep sessions in `HttpOnly`, `Secure`, `SameSite`
  cookies, not in localStorage.
- **Access:** check on every request that the data belongs to the signed-in user.
- **Limits:** limit the request size and the number of requests, most of all for login.
- **Webhook inspector and mock API:** these store and show content from strangers. Show it as text
  only, and serve mock responses from a separate domain, so they cannot act as this site.
- **Requests made by the server:** if it ever opens a URL from a user, block internal addresses,
  including the AWS metadata address `169.254.169.254`.
- **Secrets:** keep them in AWS Secrets Manager or Parameter Store, never in the code or in `dist/`.
- **Tool input:** keep it in the browser, as now. Data that is never sent cannot leak from a server.
