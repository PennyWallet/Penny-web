/**
 * The live site's Content-Security-Policy (vercel.json). Penny pays any shop, so the policy must not list shops;
 * bought pages inherit it, so their images, fonts and styles must load; scripts stay Penny's own.
 *
 * Roadmap: R9.44, R9.46 · Design: Decision.md D41
 */
import { describe, expect, it } from 'vitest';
import vercel from '../../vercel.json';

const csp = vercel.headers
  .flatMap((h) => h.headers)
  .find((h) => h.key === 'Content-Security-Policy')?.value;
const directives = new Map(
  (csp ?? '').split(';').map((d) => {
    const [name = '', ...sources] = d.trim().split(/\s+/);
    return [name, sources] as const;
  }),
);

describe('Content-Security-Policy', () => {
  it('lets the wallet call any https shop, a local shop, and the terminal waiting on this machine', () => {
    expect(directives.get('connect-src')).toEqual(
      expect.arrayContaining(["'self'", 'https:', 'http://localhost:*', 'http://127.0.0.1:*']),
    );
  });

  it.each(['img-src', 'font-src', 'style-src', 'media-src'])(
    'lets a bought page load its %s',
    (name) => {
      expect(directives.get(name)).toContain('https:');
    },
  );

  it("runs only Penny's own scripts, and nobody can frame the wallet", () => {
    expect(directives.get('script-src')).toEqual(["'self'"]);
    expect(directives.get('object-src')).toEqual(["'none'"]);
    expect(directives.get('frame-ancestors')).toEqual(["'none'"]);
  });
});
