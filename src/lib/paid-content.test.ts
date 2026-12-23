import { describe, expect, it } from 'vitest';
import { attachmentName, readPaidContent } from './paid-content.js';

describe('attachmentName', () => {
  it('reads the filename and strips path tricks', () => {
    expect(attachmentName('attachment; filename="paid-web-sample.csv"', 'x')).toBe(
      'paid-web-sample.csv',
    );
    expect(attachmentName("attachment; filename*=UTF-8''a%20b.txt", 'x')).toBe('a b.txt');
    expect(attachmentName('attachment; filename="../../etc/passwd"', 'x')).toBe('....etcpasswd');
    expect(attachmentName(null, 'fallback.bin')).toBe('fallback.bin');
    expect(attachmentName('attachment; filename=""', 'f')).toBe('f');
    expect(attachmentName('attachment; filename="100%.csv"', 'f')).toBe('100%.csv');
  });
});

describe('readPaidContent', () => {
  const url = 'http://localhost:8787/files/paid-web-sample.csv';
  it('HTML stays HTML (for the sandboxed iframe), text is text, attachments are files', async () => {
    const html = await readPaidContent(
      new Response('<h1>Hi</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      url,
    );
    expect(html).toEqual({ kind: 'html', html: '<h1>Hi</h1>' });
    const text = await readPaidContent(
      new Response('a,b', { headers: { 'Content-Type': 'text/plain' } }),
      url,
    );
    expect(text).toEqual({ kind: 'text', text: 'a,b' });
    const file = await readPaidContent(
      new Response('a,b', {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="s.csv"',
        },
      }),
      url,
    );
    expect(file).toMatchObject({ kind: 'file', filename: 's.csv' });
  });
});
