/**
 * Pilot catalog entry point.
 *
 * The 17 curated seed dossiers now live in `seedProducts.ts` as plain data so
 * that the Express server can render their SEO metadata, sitemap entries and
 * GS1 lookups from the exact same records the browser shows. Firestore remains
 * the store for everything contributed by the community; seeds are protected
 * against ID takeover both in `firestore.rules` and in the client merge
 * (`resolveCatalog`).
 */
import { SEED_PRODUCTS, SEED_PRODUCT_IDS, SEED_PRODUCT_ID_SET, SEED_CURATOR_ID } from './seedProducts';

export const PILOT_CATALOG = SEED_PRODUCTS;
export { SEED_PRODUCT_IDS, SEED_PRODUCT_ID_SET, SEED_CURATOR_ID };
