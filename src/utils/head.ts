/**
 * Keeps the document head in step with the app's route.
 *
 * Every view has a real path and the server renders that path's tags, but the app
 * routes on the client: without this the tab kept the title of the page the reader
 * arrived on, and a shared link carried the previous page's title and canonical.
 * `/api/head` answers with exactly the tags the server would have rendered.
 */
export interface HeadMeta {
  lang?: string;
  title: string;
  description: string;
  canonical: string;
  robots: string;
  ogType: string;
  image?: string;
}

function setMeta(selector: string, attr: 'content' | 'href', value: string): void {
  let node = document.head.querySelector(selector) as HTMLMetaElement | HTMLLinkElement | null;
  if (!node) {
    if (selector.startsWith('link')) {
      node = document.createElement('link');
      node.setAttribute('rel', 'canonical');
    } else {
      node = document.createElement('meta');
      const nameMatch = selector.match(/\[(?:name|property)="([^"]+)"\]/);
      if (nameMatch) {
        const attrName = selector.includes('property=') ? 'property' : 'name';
        node.setAttribute(attrName, nameMatch[1]);
      }
    }
    document.head.appendChild(node);
  }
  node.setAttribute(attr, value);
}

export function applyHead(meta: HeadMeta): void {
  document.title = meta.title;
  setMeta('meta[name="title"]', 'content', meta.title);
  setMeta('meta[name="description"]', 'content', meta.description);
  setMeta('meta[name="robots"]', 'content', meta.robots);
  setMeta('link[rel="canonical"]', 'href', meta.canonical);
  setMeta('meta[property="og:type"]', 'content', meta.ogType);
  setMeta('meta[property="og:url"]', 'content', meta.canonical);
  setMeta('meta[property="og:title"]', 'content', meta.title);
  setMeta('meta[property="og:description"]', 'content', meta.description);
  setMeta('meta[name="twitter:title"]', 'content', meta.title);
  setMeta('meta[name="twitter:description"]', 'content', meta.description);
  if (meta.image) setMeta('meta[property="og:image"]', 'content', meta.image);
}

/** Tags for a path, or null when the server does not know the route. */
export async function fetchHead(path: string, signal?: AbortSignal): Promise<HeadMeta | null> {
  try {
    const res = await fetch(`/api/head?path=${encodeURIComponent(path)}`, { signal });
    if (!res.ok) return null;
    return (await res.json()) as HeadMeta;
  } catch {
    return null;
  }
}
