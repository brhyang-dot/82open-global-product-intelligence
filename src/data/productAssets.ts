/**
 * Reference imagery shipped from /public/media.
 *
 * Every product picture is an in-house reference render made for 82SHOPS, not a
 * manufacturer photograph: no logos, no retail packaging. Paths are plain
 * strings (served from /public) so the same value works in the browser bundle,
 * in server-rendered metadata, and in the Firestore seed records.
 */
export const PRODUCT_VISUALS = {
  heroWorkbench: '/media/hero-workbench.jpg',
  omronSensor: '/media/product-omron-sensor.jpg',
  flukeMultimeter: '/media/product-fluke-multimeter.jpg',
  makitaDrill: '/media/product-makita-drill.jpg',
  skfBearing: '/media/product-skf-bearing.jpg',
  /** Transparent emblem cut from the designer's logo plate (see scripts/brand). */
  brandLogo: '/media/brand-emblem.png',
} as const;

export const IMAGE_DISCLOSURE_KO =
  '이미지는 제조사 실물 사진이 아닌 82SHOPS 자체 제작 참조 렌더이며, 상표·디자인 권리는 각 제조사에 있습니다.';
export const IMAGE_DISCLOSURE_EN =
  'Images are in-house 82SHOPS reference renders, not manufacturer photographs. Trademark and design rights remain with each manufacturer.';
