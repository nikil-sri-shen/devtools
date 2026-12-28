/**
 * The security headers of the live site. `npm run preview` sends them too, so the browser tests run
 * with them.
 */
export const securityHeaders = {
  'Content-Security-Policy': [
    "default-src 'none'",
    // The hash allows the theme script in index.html, and changes with every edit of that script.
    // The browser console then shows the new value.
    "script-src 'self' 'sha256-58qIQXnQ0uHYpCn8lwgU9wLCygx+a7f5W5DPKBUwg1Q='",
    // Monaco and the JSON viewer set styles on elements. This does not allow scripts.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'none'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
  // One day at first. Browsers ignore it on http://localhost.
  'Strict-Transport-Security': 'max-age=86400',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}
