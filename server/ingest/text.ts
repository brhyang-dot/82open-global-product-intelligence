/**
 * Tiny, dependency-free text helpers for the ingest adapters.
 *
 * The sources publish either well-formed XML with CDATA sections (EU Safety
 * Gate), JSON (CPSC, openFDA) or a server-rendered HTML table (safetykorea).
 * These helpers read exactly those shapes and never try to be a general parser:
 * a tag that is absent simply comes back as `undefined`.
 */

const ENTITY_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  middot: '·',
  bull: '•',
  times: '×',
  deg: '°',
  plusmn: '±',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
};

export function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (m, name: string) => ENTITY_MAP[name] ?? m);
}

/** Collapse runs of whitespace, including the indentation the XML writer adds. */
export function cleanText(value: string | undefined | null): string {
  if (!value) return '';
  return value.replace(/\s+/g, ' ').trim();
}

function unwrapCdata(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return match ? match[1] : trimmed;
}

/** Inner XML of every `<tag ...>...</tag>` block, in document order. */
export function extractBlocks(xml: string, tag: string): string[] {
  const out: string[] = [];
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const open = new RegExp(`<${escaped}(\\s[^>]*)?>`, 'g');
  let match: RegExpExecArray | null;
  while ((match = open.exec(xml)) !== null) {
    const openTag = match[0];
    if (openTag.endsWith('/>')) continue; // self-closing: no inner content
    const start = match.index + openTag.length;
    const closeIdx = xml.indexOf(`</${tag}>`, start);
    if (closeIdx === -1) break;
    out.push(xml.slice(start, closeIdx));
    open.lastIndex = closeIdx + tag.length + 3;
  }
  return out;
}

/**
 * Text of the first `<tag>` inside `block`.
 * Returns `undefined` for a missing tag and for `xsi:nil="true"` (the source's
 * way of saying "this field was not completed"), so callers can tell "absent"
 * from "empty string".
 */
export function elementText(block: string, tag: string): string | undefined {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<${escaped}(\\s[^>]*)?>([\\s\\S]*?)</${escaped}>`);
  const match = block.match(re);
  if (!match) return undefined;
  const attrs = match[1] || '';
  if (/xsi:nil\s*=\s*"true"/i.test(attrs)) return undefined;
  const text = cleanText(decodeEntities(unwrapCdata(match[2])));
  return text === '' ? undefined : text;
}

/** Every value of a repeated child tag (`<picture>` inside `<pictures>`). */
export function elementTexts(block: string, tag: string): string[] {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<${escaped}(\\s[^>]*)?>([\\s\\S]*?)</${escaped}>`, 'g');
  const out: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(block)) !== null) {
    const text = cleanText(decodeEntities(unwrapCdata(match[2])));
    if (text) out.push(text);
  }
  return out;
}

/** Strip tags from an HTML fragment and decode entities. */
export function stripHtml(value: string): string {
  return cleanText(
    decodeEntities(
      value
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    )
  );
}

/** `<tr>` inner HTML of every row in a table fragment. */
export function extractTableRows(html: string): string[] {
  return extractBlocks(html, 'tr');
}

/** Cell contents of one `<tr>`, in order (th or td). */
export function extractCells(rowHtml: string): string[] {
  const cells: string[] = [];
  const re = /<(td|th)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(rowHtml)) !== null) {
    cells.push(match[3]);
  }
  return cells;
}

/** First `src="..."` in a fragment, resolved against a base when relative. */
export function firstImageSrc(fragment: string, base?: string): string | undefined {
  // `\ssrc` (not bare `src`) so an inline handler such as
  // `onerror="this.src='/noimage.gif'"` is never mistaken for the real source.
  const match = fragment.match(/<img[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
  if (!match) return undefined;
  const src = decodeEntities(match[1]).trim();
  if (!src || /noimage\.gif$/i.test(src)) return undefined;
  if (/^https?:\/\//i.test(src)) return src;
  if (!base) return undefined;
  try {
    return new URL(src, base).toString();
  } catch {
    return undefined;
  }
}

/** First `alt="..."` in a fragment. */
export function firstImageAlt(fragment: string): string | undefined {
  const match = fragment.match(/<img[^>]+alt\s*=\s*["']([^"']*)["']/i);
  return match ? cleanText(decodeEntities(match[1])) || undefined : undefined;
}

/** `dd-MM-yyyy` (Safety Gate) -> `yyyy-MM-dd`. */
export function dmyToIso(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const match = value.trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) return undefined;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/** First 10 characters of any ISO-ish timestamp. */
export function isoDate(value: string | undefined | null): string {
  if (!value) return '';
  const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

/** `dd/MM/yyyy` as used inside Safety Gate measure text. */
export function slashDateToIso(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return undefined;
  return `${match[3]}-${match[2]}-${match[1]}`;
}
