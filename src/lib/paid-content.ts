/**
 * What /pay shows after paying: HTML only inside a sandboxed iframe (no scripts, no same-origin), plain text
 * as text, anything else as a download. Merchant content never runs in the PWA's origin (Constraints.md §3.2).
 *
 * Roadmap: R5.06 · Req: PAY10
 */
export type PaidContent =
  | { kind: 'html'; html: string }
  | { kind: 'text'; text: string }
  | { kind: 'file'; blob: Blob; filename: string };

/** A site's malformed escape (`100%.csv`) must not turn a finished payment into an error. */
function decoded(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** `attachment; filename="x.csv"` → `x.csv`; path separators and quotes stripped. */
export function attachmentName(disposition: string | null, fallback: string): string {
  const m = disposition === null ? null : /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const raw = m?.[1] === undefined ? fallback : decoded(m[1]);
  const clean = raw.replace(/[/\\"]/g, '').trim();
  return clean === '' ? fallback : clean.slice(0, 120);
}

export async function readPaidContent(res: Response, url: string): Promise<PaidContent> {
  const type = (res.headers.get('Content-Type') ?? '').toLowerCase();
  const disposition = res.headers.get('Content-Disposition');
  if (disposition?.toLowerCase().startsWith('attachment') === true) {
    const fallback = new URL(url).pathname.split('/').pop() ?? 'download';
    return {
      kind: 'file',
      blob: await res.blob(),
      filename: attachmentName(disposition, fallback),
    };
  }
  if (type.startsWith('text/html')) return { kind: 'html', html: await res.text() };
  if (type.startsWith('text/') || type.includes('json'))
    return { kind: 'text', text: await res.text() };
  return {
    kind: 'file',
    blob: await res.blob(),
    filename: new URL(url).pathname.split('/').pop() ?? 'download',
  };
}
