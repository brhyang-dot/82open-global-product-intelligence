import { ProductDossier } from '../types';

/**
 * 82SHOPS open product dossiers (23 curated records: 17 industrial/technical
 * pilot entries plus 6 everyday IT, digital and home-appliance models).
 *
 * This file is the single source of truth shared by the browser bundle and the
 * Express server (SEO metadata, sitemap, GS1 lookup, first-boot Firestore seed).
 * It contains data only: no image imports, no JSX, no browser-only APIs.
 *
 * GTIN policy: a number is kept only when its GS1 Mod-10 check digit is valid and
 * the value is traceable to a published source; otherwise the field is omitted.
 * Product imagery is an in-house reference render served from this site's own
 * `/media` and `/images/products` folders, never a manufacturer photo or hotlink.
 *
 * Display order is editorial: industrial, instrument, tool, repair-part and
 * everyday consumer records are interleaved so the first screen shows a mixed
 * catalogue rather than a single trade.
 */
export const SEED_PRODUCTS: ProductDossier[] = [
  {
    "id": "omron-e2e-x2d1-n",
    "name": "E2E NEXT DC 2-Wire Inductive Proximity Sensor (M8)",
    "nameKo": "오므론 E2E NEXT DC 2선식 근접 센서 (M8)",
    "manufacturer": "OMRON Corporation",
    "brand": "OMRON",
    "modelNumber": "E2E-X2D1-N",
    "gtin": "4547648405829",
    "partNumbers": [
      "E2E-X2D1-N 2M",
      "E2E-X2D1-N 5M",
      "E2E-X2D1-M1GJ"
    ],
    "category": "industrial_components",
    "summaryEn": "Shielded M8 cylindrical inductive proximity sensor designed for ferrous metal detection on automated factory lines. Operates on 10–30 VDC 2-wire configuration with IP67 ingress protection and standard NO output.",
    "summaryKo": "자동화 생산 라인의 철계 금속 검출을 위해 설계된 실드형 M8 원통형 유도 근접 센서입니다. 10~30 VDC 2선식 배선, NO(Normal Open) 출력, IP67 방진·방수 등급을 지원합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Sensing Distance",
        "labelKo": "검출 거리",
        "value": "2",
        "unit": "mm (±10%)",
        "sourceRef": "OMRON E2E Datasheet Sec. 2"
      },
      {
        "labelEn": "Thread Size",
        "labelKo": "나사 규격",
        "value": "M8 × 1",
        "unit": "Shielded",
        "sourceRef": "OMRON E2E Datasheet Sec. 2"
      },
      {
        "labelEn": "Supply Voltage",
        "labelKo": "전원 전압",
        "value": "10–30",
        "unit": "VDC",
        "sourceRef": "OMRON E2E Datasheet Sec. 3"
      },
      {
        "labelEn": "Output Configuration",
        "labelKo": "출력 방식",
        "value": "DC 2-wire NO",
        "unit": "3–100 mA",
        "sourceRef": "OMRON E2E Datasheet Sec. 3"
      },
      {
        "labelEn": "Ingress Protection",
        "labelKo": "보호 등급",
        "value": "IP67",
        "unit": "IEC 60529",
        "sourceRef": "OMRON E2E Datasheet Sec. 4"
      },
      {
        "labelEn": "Operating Temp",
        "labelKo": "사용 온도",
        "value": "-25 to +70",
        "unit": "°C",
        "sourceRef": "OMRON E2E Datasheet Sec. 4"
      }
    ],
    "officialPageUrl": "https://www.ia.omron.com/products/family/3716/",
    "documents": [
      {
        "title": "E2E / E2E NEXT Inductive Proximity Sensor Datasheet",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://www.ia.omron.com/data_pdf/cat/e2e_next_ds_e_1_1_csm1012872.pdf",
        "version": "CSM1012872",
        "permissionStatus": "Link & Metadata Only"
      },
      {
        "title": "OMRON Proximity Sensor Installation & Wiring Precautions",
        "type": "Installation Guide",
        "language": "KO",
        "url": "https://www.ia.omron.co.kr/",
        "version": "Rev. 2025",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "OMRON Industrial Automation Official",
    "sourceUrl": "https://www.ia.omron.com/products/family/3716/",
    "licenseNote": "Bibliographic metadata & official outbound link only; datasheet copyright retained by OMRON.",
    "lastVerifiedDate": "2026-11-20",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-20",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "omron-e2e-x3d1-n",
      "smc-sy5120-5lzd-01",
      "siemens-logo8-24rce"
    ],
    "errorCodes": [
      {
        "code": "LED OFF",
        "meaningEn": "No target within 2mm or supply polarity reversed",
        "meaningKo": "검출 거리 내 금속 미감지 또는 전원 극성/부하 단선 확인"
      },
      {
        "code": "LED BLINK",
        "meaningEn": "Unstable sensing margin (0.8–1.0x Sn)",
        "meaningKo": "불안정 검출 영역 (온도 또는 공극 편차 점검 필요)"
      }
    ],
    "imageUrl": "/media/product-omron-sensor.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (M12 Proximity Sensor)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "sony-wh-1000xm5",
    "name": "Sony WH-1000XM5 Wireless Noise Cancelling Headphones",
    "nameKo": "소니 WH-1000XM5 무선 노이즈 캔슬링 헤드폰",
    "manufacturer": "Sony Corporation",
    "brand": "Sony",
    "modelNumber": "WH-1000XM5",
    "partNumbers": [
      "WH-1000XM5/B",
      "WH-1000XM5/S",
      "WH1000XM5"
    ],
    "category": "it_digital",
    "summaryEn": "Premium over-ear wireless headphones with an eight-microphone Auto NC Optimizer, a specially designed 30 mm carbon-composite driver and multipoint pairing. Rated for up to 30 hours of music playback with noise cancelling on (40 hours off) and a 3.5-hour full charge, with 3 hours of playback from a 3-minute USB-PD top-up.",
    "summaryKo": "8개 마이크 기반 Auto NC 옵티마이저와 30 mm 카본 컴포지트 드라이버를 갖춘 프리미엄 무선 오버이어 헤드폰입니다. 노이즈 캔슬링 켜짐 기준 음악 재생 최대 30시간(꺼짐 40시간), 완충 3.5시간이며 USB-PD로 3분 충전에 3시간 재생이 가능합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Driver Unit",
        "labelKo": "드라이버 유닛",
        "value": "30",
        "unit": "mm (carbon fibre composite dome)",
        "sourceRef": "Sony WH-1000XM5 Specifications"
      },
      {
        "labelEn": "Frequency Response",
        "labelKo": "재생 주파수 대역",
        "value": "4 Hz – 40,000",
        "unit": "Hz (JEITA)",
        "sourceRef": "Sony WH-1000XM5 Specifications"
      },
      {
        "labelEn": "Weight",
        "labelKo": "무게",
        "value": "Approx. 250",
        "unit": "g",
        "sourceRef": "Sony WH-1000XM5 Specifications"
      },
      {
        "labelEn": "Battery Life (Music, NC ON)",
        "labelKo": "배터리 재생 시간 (NC 켜짐)",
        "value": "Max. 30",
        "unit": "hours (AAC)",
        "sourceRef": "Sony WH-1000XM5 Specifications"
      },
      {
        "labelEn": "Battery Charge Time",
        "labelKo": "충전 시간",
        "value": "Approx. 3.5",
        "unit": "hours (USB)",
        "sourceRef": "Sony WH-1000XM5 Specifications"
      },
      {
        "labelEn": "Bluetooth / Codecs",
        "labelKo": "블루투스 / 코덱",
        "value": "5.2 / SBC, AAC, LDAC",
        "unit": "—",
        "sourceRef": "Sony WH-1000XM5 Specifications"
      },
      {
        "labelEn": "Impedance (wired, powered on)",
        "labelKo": "임피던스 (유선, 전원 켜짐)",
        "value": "48",
        "unit": "Ω (1 kHz)",
        "sourceRef": "Sony WH-1000XM5 Specifications"
      }
    ],
    "officialPageUrl": "https://electronics.sony.com/audio/headphones/headband/p/wh1000xm5-b",
    "documents": [
      {
        "title": "WH-1000XM5 Help Guide — Available Operating Time",
        "type": "User Manual",
        "language": "EN",
        "url": "https://helpguide.sony.net/mdr/wh1000xm5/v1/en/contents/TP1000534508.html",
        "version": "v1",
        "permissionStatus": "Link & Metadata Only"
      },
      {
        "title": "WH-1000XM5 Full Specifications",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://www.sony.co.in/electronics/headband-headphones/wh-1000xm5/specifications",
        "version": "2026",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Sony Electronics Official Product & Help Guide",
    "sourceUrl": "https://electronics.sony.com/audio/headphones/headband/p/wh1000xm5-b",
    "licenseNote": "Bibliographic metadata and official outbound links only; Sony retains all product photography and manual copyright.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-30",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "logitech-mx-master-3s",
      "samsung-t7-ssd-1tb"
    ],
    "errorCodes": [
      {
        "code": "Red LED blink",
        "meaningEn": "Charging error or temperature outside 5–35 °C range",
        "meaningKo": "충전 오류 또는 5~35 °C 범위를 벗어난 온도"
      },
      {
        "code": "No pairing tone",
        "meaningEn": "Headset not in pairing mode — hold Power for 7 seconds",
        "meaningKo": "페어링 모드 아님 — 전원 버튼 7초 길게 누름"
      }
    ],
    "imageUrl": "/images/products/sony-wh-1000xm5.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Over-ear Headphones)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "fluke-87v-multimeter",
    "name": "Fluke 87V Industrial True-RMS Digital Multimeter",
    "nameKo": "플루크 87V 산업용 True-RMS 디지털 멀티미터",
    "manufacturer": "Fluke Corporation",
    "brand": "Fluke",
    "modelNumber": "87V",
    "gtin": "0095969236324",
    "partNumbers": [
      "FLUKE-87-5",
      "FLUKE-87V/EUR",
      "TL75",
      "AC175"
    ],
    "category": "electronics_instruments",
    "summaryEn": "Industrial True-RMS handheld digital multimeter engineered for troubleshooting motor drives, plant automation, and high-energy electrical distribution up to CAT IV 600V / CAT III 1000V.",
    "summaryKo": "모터 드라이브(VFD), 공장 자동화 설비 및 고전압 배전반 정밀 진단을 위해 설계된 CAT IV 600V / CAT III 1000V 등급의 산업용 True-RMS 디지털 멀티미터입니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Max DC / AC Voltage",
        "labelKo": "최대 직류/교류 전압",
        "value": "1000",
        "unit": "V",
        "sourceRef": "Fluke 87V Users Manual p.56"
      },
      {
        "labelEn": "Basic DC Accuracy",
        "labelKo": "기본 직류 정확도",
        "value": "±(0.05% + 1)",
        "unit": "digits",
        "sourceRef": "Fluke 87V Users Manual p.56"
      },
      {
        "labelEn": "Max Current Range",
        "labelKo": "최대 전류 측정",
        "value": "10",
        "unit": "A (20A 30s)",
        "sourceRef": "Fluke 87V Users Manual p.58"
      },
      {
        "labelEn": "Safety Rating",
        "labelKo": "안전 등급",
        "value": "CAT IV 600V / CAT III 1000V",
        "unit": "IEC 61010-1",
        "sourceRef": "Fluke 87V Datasheet"
      },
      {
        "labelEn": "VFD Low-Pass Filter",
        "labelKo": "VFD 저역통과필터",
        "value": "800",
        "unit": "Hz (-3dB)",
        "sourceRef": "Fluke 87V Users Manual p.18"
      },
      {
        "labelEn": "Battery Type",
        "labelKo": "전원 배터리",
        "value": "9V Alkaline",
        "unit": "NEDA 1604A",
        "sourceRef": "Fluke 87V Users Manual p.55"
      }
    ],
    "officialPageUrl": "https://www.fluke.com/en-us/product/electrical-testing/digital-multimeters/fluke-87v",
    "documents": [
      {
        "title": "Fluke 80 Series V Users Manual (English)",
        "type": "User Manual",
        "language": "EN",
        "url": "https://dam-assets.fluke.com/s3fs-public/80V_____umeng0300.pdf",
        "version": "Rev. 3",
        "permissionStatus": "Link & Metadata Only"
      },
      {
        "title": "Fluke 87V Specifications & Safety Sheet",
        "type": "Datasheet",
        "language": "KO",
        "url": "https://www.fluke.com/ko-kr/product/electrical-testing/digital-multimeters/fluke-87v",
        "version": "KR-2025",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Fluke Official Technical Documentation",
    "sourceUrl": "https://www.fluke.com/en-us/product/electrical-testing/digital-multimeters/fluke-87v",
    "licenseNote": "Official outbound documentation links; safety ratings verified against manufacturer manual.",
    "lastVerifiedDate": "2026-11-22",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-22",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "keysight-dsox1204g",
      "rigol-ds1054z",
      "meanwell-lrs-350-24"
    ],
    "certifications": [
      {
        "body": "UL / CSA / TÜV",
        "certificateNumber": "IEC 61010-1 CAT IV 600V",
        "sourceUrl": "https://www.fluke.com/en-us/product/electrical-testing/digital-multimeters/fluke-87v"
      }
    ],
    "errorCodes": [
      {
        "code": "LEAD",
        "meaningEn": "Test lead plugged into A/mA jack while rotary switch is on Voltage",
        "meaningKo": "전압 측정 모드에서 전류 단자(A/mA)에 프로브가 꽂혀 있음 (경고음)"
      },
      {
        "code": "OL",
        "meaningEn": "Measurement exceeds selected range or open circuit",
        "meaningKo": "측정 범위 초과 또는 개방 회로(Open Loop)"
      }
    ],
    "imageUrl": "/media/product-fluke-multimeter.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Digital Multimeter)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "dyson-v15-detect",
    "name": "Dyson V15 Detect Cordless Stick Vacuum (SV22)",
    "nameKo": "다이슨 V15 디텍트 무선 청소기 (SV22)",
    "manufacturer": "Dyson Technology Limited",
    "brand": "Dyson",
    "modelNumber": "V15 Detect (SV22)",
    "partNumbers": [
      "SV22",
      "V15 Detect Absolute",
      "V15 Detect Extra"
    ],
    "category": "home_appliance",
    "summaryEn": "Cordless stick vacuum whose Hyperdymium motor produces 240 Air Watts, with a piezo dust sensor that counts particles up to 15,000 times a second, Fluffy Optic and Digital Motorbar cleaner heads, and up to 60 minutes of run time on one click-in battery.",
    "summaryKo": "240 AW 흡입력을 내는 하이퍼다이미움 모터와 초당 최대 15,000회 입자를 감지하는 먼지 센서, Fluffy Optic·Digital Motorbar 헤드를 갖춘 무선 스틱 청소기입니다. 클릭인 배터리 1개로 최대 60분 사용할 수 있습니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Suction Power (Boost)",
        "labelKo": "흡입력 (부스트)",
        "value": "240",
        "unit": "AW",
        "sourceRef": "Dyson V15 Detect Product Specifications"
      },
      {
        "labelEn": "Maximum Run Time",
        "labelKo": "최대 사용 시간",
        "value": "60",
        "unit": "min (Eco, hard floor)",
        "sourceRef": "Dyson V15 Detect Product Specifications"
      },
      {
        "labelEn": "Charge Time",
        "labelKo": "충전 시간",
        "value": "4.5",
        "unit": "hours",
        "sourceRef": "Dyson V15 Detect Product Specifications"
      },
      {
        "labelEn": "Bin Volume",
        "labelKo": "먼지통 용량",
        "value": "0.77",
        "unit": "L (0.2 gallon)",
        "sourceRef": "Dyson V15 Detect Product Specifications"
      },
      {
        "labelEn": "Weight",
        "labelKo": "무게",
        "value": "3.1",
        "unit": "kg (6.83 lb)",
        "sourceRef": "Dyson V15 Detect Product Specifications"
      },
      {
        "labelEn": "Filtration",
        "labelKo": "여과 성능",
        "value": "99.99% down to 0.3",
        "unit": "microns",
        "sourceRef": "Dyson V15 Detect Product Specifications"
      },
      {
        "labelEn": "Cyclone Count",
        "labelKo": "사이클론 수",
        "value": "14",
        "unit": "Root Cyclone",
        "sourceRef": "Dyson V15 Detect Product Specifications"
      }
    ],
    "officialPageUrl": "https://www.dyson.com/vacuum-cleaners/cordless/v15/detect-yellow",
    "documents": [
      {
        "title": "Dyson V15 Detect User Manual & Support Guides",
        "type": "User Manual",
        "language": "EN",
        "url": "https://www.dyson.com/support/vacuum-cleaners/cordless/v15-detect",
        "version": "SV22",
        "permissionStatus": "Link & Metadata Only"
      },
      {
        "title": "Dyson V15 Detect Safety and Compliance Information",
        "type": "Safety Sheet",
        "language": "EN",
        "url": "https://www.dyson.co.uk/support/vacuum-cleaners/cordless/v15-detect",
        "version": "SV22",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Dyson Official Product & Support Pages",
    "sourceUrl": "https://www.dyson.com/vacuum-cleaners/cordless/v15/detect-yellow",
    "licenseNote": "Run time varies by power mode, floor type and attachment; suction tested to ASTM F558-21 in Boost mode at the inlet.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-30",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "roborock-s8-pro-ultra"
    ],
    "errorCodes": [
      {
        "code": "Flashing red battery light",
        "meaningEn": "Battery too hot or cold — let it reach room temperature and retry",
        "meaningKo": "배터리 과열/저온 — 상온이 될 때까지 기다린 뒤 재시도"
      },
      {
        "code": "Pulsing / no suction",
        "meaningEn": "Airway blocked or filter needs washing (rinse and dry 24 h)",
        "meaningKo": "흡입 경로 막힘 또는 필터 세척 필요 (세척 후 24시간 건조)"
      }
    ],
    "imageUrl": "/images/products/dyson-v15-detect.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Cordless Stick Vacuum)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "makita-dhp486z-drill",
    "name": "Makita DHP486Z 18V LXT Brushless Hammer Driver Drill",
    "nameKo": "마끼다 DHP486Z 18V LXT 브러쉬리스 해머 드릴 드라이버",
    "manufacturer": "Makita Corporation",
    "brand": "Makita",
    "modelNumber": "DHP486Z",
    "gtin": "0088381740821",
    "partNumbers": [
      "DHP486Z",
      "XPH14Z (US)",
      "BL1850B",
      "197280-8"
    ],
    "category": "tools_maintenance",
    "summaryEn": "High-torque 18V LXT cordless brushless hammer driver drill delivering up to 130 Nm max lock torque, 2-speed mechanical gearbox, and 21 clutch settings for heavy masonry and wood drilling.",
    "summaryKo": "최대 토크 130 Nm를 제공하는 18V LXT 브러쉬리스 충전 해머 드릴 드라이버입니다. 2단 기어 변속, 21단 클러치 및 알루미늄 기어 하우징을 채택했습니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Nominal Battery Voltage",
        "labelKo": "정격 전압",
        "value": "18",
        "unit": "V (LXT Li-Ion)",
        "sourceRef": "Makita DHP486 Instruction Manual p.3"
      },
      {
        "labelEn": "Max Lock Torque",
        "labelKo": "최대 토크",
        "value": "130",
        "unit": "N·m",
        "sourceRef": "Makita DHP486 Datasheet"
      },
      {
        "labelEn": "No-Load Speed (High/Low)",
        "labelKo": "무부하 회전수",
        "value": "0–2,100 / 0–550",
        "unit": "min⁻¹",
        "sourceRef": "Makita DHP486 Instruction Manual p.3"
      },
      {
        "labelEn": "Impacts Per Minute",
        "labelKo": "분당 타격수",
        "value": "0–31,500 / 0–8,250",
        "unit": "ipm",
        "sourceRef": "Makita DHP486 Instruction Manual p.3"
      },
      {
        "labelEn": "Chuck Capacity",
        "labelKo": "척 수용 범위",
        "value": "1.5–13",
        "unit": "mm",
        "sourceRef": "Makita DHP486 Datasheet"
      },
      {
        "labelEn": "Tool Weight (with BL1860B)",
        "labelKo": "중량 (배터리 포함)",
        "value": "2.7",
        "unit": "kg",
        "sourceRef": "Makita DHP486 Datasheet"
      }
    ],
    "officialPageUrl": "https://www.makitauk.com/product/dhp486z.html",
    "documents": [
      {
        "title": "DHP486 Instruction Manual (Multilingual)",
        "type": "User Manual",
        "language": "EN / KO",
        "url": "https://www.makita.biz/product/manual.html",
        "version": "885858-A",
        "permissionStatus": "Link & Metadata Only"
      },
      {
        "title": "DHP486 Exploded Parts Diagram & Spare List",
        "type": "Parts List",
        "language": "EN",
        "url": "https://www.makitauk.com/product/dhp486z.html",
        "version": "Rev. 2024",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Makita Global Support Portal",
    "sourceUrl": "https://www.makitauk.com/product/dhp486z.html",
    "licenseNote": "Model cross-reference (DHP486Z = US XPH14Z) linked with official parts diagram metadata.",
    "lastVerifiedDate": "2026-11-18",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-18",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "bosch-gll-3-80-cg",
      "milwaukee-m18-fmtiw2f12",
      "skf-6205-2rsh"
    ],
    "imageUrl": "/media/product-makita-drill.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Brushless Hammer Drill)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "samsung-t7-ssd-1tb",
    "name": "Samsung Portable SSD T7 1TB (USB 3.2 Gen 2)",
    "nameKo": "삼성 포터블 SSD T7 1TB (USB 3.2 Gen 2)",
    "manufacturer": "Samsung Electronics Co., Ltd.",
    "brand": "Samsung",
    "modelNumber": "MU-PC1T0T",
    "partNumbers": [
      "MU-PC1T0T/AM",
      "MU-PC1T0T/WW"
    ],
    "category": "it_digital",
    "summaryEn": "Credit-card-sized external NVMe SSD with sequential read/write speeds of up to 1,050/1,000 MB/s over USB 3.2 Gen 2, AES 256-bit hardware encryption and a 58 g aluminium body.",
    "summaryKo": "신용카드 크기의 외장 NVMe SSD로, USB 3.2 Gen 2 환경에서 최대 1,050/1,000 MB/s 순차 읽기·쓰기와 256-bit AES 하드웨어 암호화, 58 g 알루미늄 바디를 제공합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Capacity",
        "labelKo": "용량",
        "value": "1",
        "unit": "TB (1,000,000,000,000 bytes)",
        "sourceRef": "Samsung T7 Product Specifications"
      },
      {
        "labelEn": "Interface",
        "labelKo": "인터페이스",
        "value": "USB 3.2 Gen 2 (10 Gbps)",
        "unit": "USB-C",
        "sourceRef": "Samsung T7 Product Specifications"
      },
      {
        "labelEn": "Sequential Read",
        "labelKo": "순차 읽기",
        "value": "Up to 1,050",
        "unit": "MB/s",
        "sourceRef": "Samsung T7 Product Specifications"
      },
      {
        "labelEn": "Sequential Write",
        "labelKo": "순차 쓰기",
        "value": "Up to 1,000",
        "unit": "MB/s",
        "sourceRef": "Samsung T7 Product Specifications"
      },
      {
        "labelEn": "Dimensions",
        "labelKo": "크기",
        "value": "85 × 57 × 8",
        "unit": "mm",
        "sourceRef": "Samsung T7 Product Specifications"
      },
      {
        "labelEn": "Weight",
        "labelKo": "무게",
        "value": "58",
        "unit": "g",
        "sourceRef": "Samsung T7 Product Specifications"
      },
      {
        "labelEn": "Encryption",
        "labelKo": "암호화",
        "value": "AES 256-bit",
        "unit": "hardware",
        "sourceRef": "Samsung T7 Product Specifications"
      }
    ],
    "officialPageUrl": "https://www.samsung.com/us/memory-storage/portable-ssd/portable-ssd-t7-usb-3-2-1tb-gray-sku-mu-pc1t0t-am/",
    "documents": [
      {
        "title": "Samsung Portable SSD T7 — Product Specifications",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://semiconductor.samsung.com/consumer-storage/portable-ssd/t7/",
        "version": "2026",
        "permissionStatus": "Link & Metadata Only"
      },
      {
        "title": "Samsung Portable SSD T7 Product Page & Warranty Terms",
        "type": "User Manual",
        "language": "EN",
        "url": "https://www.samsung.com/us/memory-storage/portable-ssd/portable-ssd-t7-usb-3-2-1tb-gray-sku-mu-pc1t0t-am/",
        "version": "3-year limited",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Samsung Semiconductor & Samsung US Official Pages",
    "sourceUrl": "https://semiconductor.samsung.com/consumer-storage/portable-ssd/t7/",
    "licenseNote": "Speeds are manufacturer ratings that require a USB 3.2 Gen 2 host and UASP; imagery is an in-house reference render.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-30",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "logitech-mx-master-3s",
      "anker-735-charger-65w"
    ],
    "errorCodes": [
      {
        "code": "Write speed ~400 MB/s",
        "meaningEn": "Host port negotiated USB 3.2 Gen 1 or cable is charge-only",
        "meaningKo": "호스트가 USB 3.2 Gen 1로 연결되었거나 충전 전용 케이블 사용"
      },
      {
        "code": "Password locked",
        "meaningEn": "Drive locked by Samsung Portable SSD Software 1.0",
        "meaningKo": "Samsung Portable SSD Software 1.0으로 잠금 설정됨"
      }
    ],
    "imageUrl": "/images/products/samsung-t7-ssd-1tb.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Portable SSD)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "skf-6205-2rsh",
    "name": "SKF 6205-2RSH Deep Groove Ball Bearing (25×52×15 mm)",
    "nameKo": "SKF 6205-2RSH 단열 깊은 홈 볼 베어링 (25×52×15 mm)",
    "manufacturer": "AB SKF",
    "brand": "SKF",
    "modelNumber": "6205-2RSH",
    "gtin": "07316577019806",
    "partNumbers": [
      "6205-2RSH",
      "6205-2RS1",
      "6205-2RSH/C3"
    ],
    "category": "repair_parts",
    "summaryEn": "Single-row deep groove ball bearing with NBR contact seals on both sides, pre-lubricated for life. Standard metric dimensions 25 mm bore, 52 mm outer diameter, 15 mm width.",
    "summaryKo": "양면 NBR 접촉 씰(2RSH)과 수명 윤활 그리스가 적용된 표준 단열 깊은 홈 볼 베어링입니다. 내경 25 mm, 외경 52 mm, 폭 15 mm 규격을 따릅니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Bore Diameter (d)",
        "labelKo": "내경 (d)",
        "value": "25",
        "unit": "mm",
        "sourceRef": "SKF Bearing Catalogue 6205-2RSH"
      },
      {
        "labelEn": "Outside Diameter (D)",
        "labelKo": "외경 (D)",
        "value": "52",
        "unit": "mm",
        "sourceRef": "SKF Bearing Catalogue 6205-2RSH"
      },
      {
        "labelEn": "Width (B)",
        "labelKo": "폭 (B)",
        "value": "15",
        "unit": "mm",
        "sourceRef": "SKF Bearing Catalogue 6205-2RSH"
      },
      {
        "labelEn": "Basic Dynamic Load (C)",
        "labelKo": "기본 동정격 하중 (C)",
        "value": "14.8",
        "unit": "kN",
        "sourceRef": "SKF Bearing Catalogue 6205-2RSH"
      },
      {
        "labelEn": "Basic Static Load (C0)",
        "labelKo": "기본 정정격 하중 (C0)",
        "value": "7.8",
        "unit": "kN",
        "sourceRef": "SKF Bearing Catalogue 6205-2RSH"
      },
      {
        "labelEn": "Limiting Speed",
        "labelKo": "한계 회전 속도",
        "value": "8,500",
        "unit": "r/min",
        "sourceRef": "SKF Bearing Catalogue 6205-2RSH"
      }
    ],
    "officialPageUrl": "https://www.skf.com/group/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings/productid-6205-2RSH",
    "documents": [
      {
        "title": "SKF 6205-2RSH Technical Datasheet (PDF)",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://www.skf.com/group/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings/productid-6205-2RSH",
        "version": "SKF-2025",
        "permissionStatus": "Link & Metadata Only"
      },
      {
        "title": "Rolling Bearing Mounting & Dismounting Handbook",
        "type": "Installation Guide",
        "language": "EN",
        "url": "https://www.skf.com/group/support/mounting-handbook",
        "version": "ISO-15",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "SKF Group Official Product Catalog",
    "sourceUrl": "https://www.skf.com/group/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings/productid-6205-2RSH",
    "licenseNote": "Official ISO metric datasheet reference; C3 internal clearance variant documented separately.",
    "lastVerifiedDate": "2026-11-24",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-24",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "skf-6205-2z",
      "makita-dhp486z-drill",
      "meanwell-lrs-350-24"
    ],
    "imageUrl": "/media/product-skf-bearing.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (6205-2RSH Ball Bearing)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "roborock-s8-pro-ultra",
    "name": "Roborock S8 Pro Ultra Robot Vacuum & Mop (Self-Emptying Dock)",
    "nameKo": "로보락 S8 Pro Ultra 로봇청소기·물걸레 (자동먼지비움 도크)",
    "manufacturer": "Beijing Roborock Technology Co., Ltd.",
    "brand": "Roborock",
    "modelNumber": "S8 Pro Ultra (S81USP)",
    "partNumbers": [
      "S81USP",
      "EWFD07HRR",
      "EWFD08HRR"
    ],
    "category": "home_appliance",
    "summaryEn": "Robot vacuum and sonic mop with a 6,000 Pa HyperForce suction system, dual rubber DuoRoller Riser brushes, VibraRise 2.0 mopping at up to 3,000 vibrations per minute, and a RockDock Ultra that washes the mop, refills water and empties dust for up to 7 weeks.",
    "summaryKo": "6,000 Pa 하이퍼포스 흡입과 듀얼 러버 브러시, 분당 최대 3,000회 진동의 VibraRise 2.0 물걸레를 갖춘 로봇청소기입니다. RockDock Ultra 도크가 물걸레 세척·급수·먼지 비움을 자동 처리해 최대 7주간 먼지봉투를 교체하지 않아도 됩니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Suction Power",
        "labelKo": "흡입력",
        "value": "6,000",
        "unit": "Pa (HyperForce, Max+)",
        "sourceRef": "Roborock S8 Pro Ultra Official Page"
      },
      {
        "labelEn": "Battery",
        "labelKo": "배터리",
        "value": "14.4 V / 5,200 mAh",
        "unit": "Li-ion (TYP)",
        "sourceRef": "Roborock S8 Pro Ultra User Manual"
      },
      {
        "labelEn": "Runtime",
        "labelKo": "사용 시간",
        "value": "Up to 3",
        "unit": "hours",
        "sourceRef": "Roborock S8 Pro Ultra Official Page"
      },
      {
        "labelEn": "Charging Time",
        "labelKo": "충전 시간",
        "value": "Approx. 4",
        "unit": "hours",
        "sourceRef": "Roborock S8 Pro Ultra User Manual"
      },
      {
        "labelEn": "Dustbin",
        "labelKo": "먼지통",
        "value": "350",
        "unit": "ml",
        "sourceRef": "Roborock S8 Pro Ultra Support FAQ"
      },
      {
        "labelEn": "Clean Water Tank",
        "labelKo": "정수 탱크",
        "value": "3.5",
        "unit": "L",
        "sourceRef": "Roborock S8 Pro Ultra Support FAQ"
      },
      {
        "labelEn": "Mop Vibration",
        "labelKo": "물걸레 진동",
        "value": "Up to 3,000",
        "unit": "vibrations/min",
        "sourceRef": "Roborock S8 Pro Ultra Official Page"
      }
    ],
    "officialPageUrl": "https://us.roborock.com/pages/roborock-s8-pro-ultra",
    "documents": [
      {
        "title": "Roborock S8 Pro Ultra User Manual (S81USP)",
        "type": "User Manual",
        "language": "EN / FR",
        "url": "https://support.roborock.com/hc/en-us/article_attachments/18342044174873",
        "version": "2023",
        "permissionStatus": "Link & Metadata Only"
      },
      {
        "title": "Roborock S8 Pro Ultra — Dock Specifications & FAQ",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://support.roborock.com/hc/en-us/articles/34342729254681-What-is-the-difference-among-of-S8-Pro-Ultra-S8-MaxUltra-and-S8-MaxV-Ultra",
        "version": "2024",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Roborock Official Store & Support Center",
    "sourceUrl": "https://us.roborock.com/pages/roborock-s8-pro-ultra",
    "licenseNote": "Suction tested to IEC 62885-2:2016 / 5.8 in Max+ mode; emptying interval depends on usage and environment.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-30",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "dyson-v15-detect"
    ],
    "errorCodes": [
      {
        "code": "Error 8",
        "meaningEn": "Moisture detected in the dustbin — dry the dustbin and filter",
        "meaningKo": "먼지통 내 습기 감지 — 먼지통과 필터를 건조"
      },
      {
        "code": "Error 18",
        "meaningEn": "Dock water tank empty or not seated — refill the clean water tank",
        "meaningKo": "도크 정수 탱크 비었거나 장착 불량 — 정수 탱크 급수/재장착"
      }
    ],
    "imageUrl": "/images/products/roborock-s8-pro-ultra.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Robot Vacuum & Dock)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "smc-sy5120-5lzd-01",
    "name": "SMC SY5120-5LZD-01 5-Port Solenoid Valve (24VDC)",
    "nameKo": "SMC SY5120-5LZD-01 5포트 전자밸브 (24VDC)",
    "manufacturer": "SMC Corporation",
    "brand": "SMC",
    "modelNumber": "SY5120-5LZD-01",
    "partNumbers": [
      "SY5120-5LZD-01",
      "SY5120-5LZD-C6",
      "SY5120-5DZ-01"
    ],
    "category": "industrial_components",
    "summaryEn": "Compact 5-port pilot-operated pneumatic solenoid valve with L-type plug connector, LED surge suppressor, 24 VDC coil, and 1/8\" Rc port size for manifold or body-ported pneumatic actuators.",
    "summaryKo": "공압 실린더 제어용 콤팩트 5포트 파일럿 전자밸브입니다. 24 VDC 코일, 서지 보호기 내장 L형 플러그 커넥터 및 1/8\" 포트를 지원합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Valve Configuration",
        "labelKo": "밸브 형식",
        "value": "5-Port 2-Position Single",
        "unit": "Internal Pilot",
        "sourceRef": "SMC SY3000/5000/7000 Catalog"
      },
      {
        "labelEn": "Rated Coil Voltage",
        "labelKo": "정격 코일 전압",
        "value": "24",
        "unit": "VDC",
        "sourceRef": "SMC SY Catalog p.14"
      },
      {
        "labelEn": "Operating Pressure",
        "labelKo": "사용 압력 범위",
        "value": "0.15–0.7",
        "unit": "MPa",
        "sourceRef": "SMC SY Catalog p.14"
      },
      {
        "labelEn": "Port Size",
        "labelKo": "배관 접속 구경",
        "value": "Rc 1/8",
        "unit": "Body Ported",
        "sourceRef": "SMC SY Ordering Code"
      },
      {
        "labelEn": "Power Consumption",
        "labelKo": "소비 전력",
        "value": "0.4",
        "unit": "W (with LED)",
        "sourceRef": "SMC SY Catalog p.14"
      }
    ],
    "officialPageUrl": "https://www.smcworld.com/webcatalog/en-jp/directional-control-valves/sy5000/",
    "documents": [
      {
        "title": "SMC Series SY3000/5000/7000 Valve Catalog",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://www.smcworld.com/assets/manual/en-jp/files/SY3000-5000-7000.pdf",
        "version": "CAT.EUS100",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "SMC Global Web Catalog",
    "sourceUrl": "https://www.smcworld.com/webcatalog/en-jp/directional-control-valves/sy5000/",
    "licenseNote": "Public technical catalog link & model-code decoder verified.",
    "lastVerifiedDate": "2026-11-19",
    "infoStatus": "public_source",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-19",
      "reviewStatus": "unreviewed_ai_draft",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "omron-e2e-x2d1-n",
      "siemens-logo8-24rce",
      "mitsubishi-fr-e800"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/smc-sy5120-5lzd-01.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (5-Port Solenoid Valve)"
  },
  {
    "id": "logitech-mx-master-3s",
    "name": "Logitech MX Master 3S Wireless Performance Mouse",
    "nameKo": "로지텍 MX Master 3S 무선 퍼포먼스 마우스",
    "manufacturer": "Logitech International S.A.",
    "brand": "Logitech",
    "modelNumber": "MX Master 3S",
    "partNumbers": [
      "MR0077"
    ],
    "category": "it_digital",
    "summaryEn": "Right-handed wireless productivity mouse with an 8,000 DPI Darkfield sensor that tracks on glass, MagSpeed electromagnetic scrolling, Quiet Click buttons and up to 70 days of use per charge over Logi Bolt or Bluetooth Low Energy.",
    "summaryKo": "유리 위에서도 추적되는 8,000 DPI 다크필드 센서, MagSpeed 전자식 스크롤, 저소음 클릭을 갖춘 오른손잡이용 무선 마우스입니다. Logi Bolt 또는 블루투스 LE 연결로 완충 시 최대 70일 사용할 수 있습니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Sensor Resolution",
        "labelKo": "센서 해상도",
        "value": "200 – 8,000",
        "unit": "DPI (Darkfield)",
        "sourceRef": "Logitech MX Master 3S Specification"
      },
      {
        "labelEn": "Weight",
        "labelKo": "무게",
        "value": "141",
        "unit": "g",
        "sourceRef": "Logitech MX Master 3S Specification"
      },
      {
        "labelEn": "Dimensions",
        "labelKo": "크기",
        "value": "124.9 × 84.3 × 51",
        "unit": "mm",
        "sourceRef": "Logitech MX Master 3S Specification"
      },
      {
        "labelEn": "Battery",
        "labelKo": "배터리",
        "value": "500 mAh Li-Po, up to 70 days",
        "unit": "per charge",
        "sourceRef": "Logitech MX Master 3S Specification"
      },
      {
        "labelEn": "Connection",
        "labelKo": "연결 방식",
        "value": "Logi Bolt / Bluetooth LE",
        "unit": "2.4 GHz",
        "sourceRef": "Logitech MX Master 3S Specification"
      },
      {
        "labelEn": "Buttons",
        "labelKo": "버튼",
        "value": "7",
        "unit": "customisable (10M clicks)",
        "sourceRef": "Logitech MX Master 3S Specification"
      }
    ],
    "officialPageUrl": "https://www.logitech.com/en-us/shop/p/mx-master-3s",
    "documents": [
      {
        "title": "MX Master 3S Technical Specification (Logitech Support)",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://support.logi.com/hc/en-us/articles/5218070669847-Specification-MX-Master-3S",
        "version": "2026",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Logitech Official Product & Support Documentation",
    "sourceUrl": "https://www.logitech.com/en-us/shop/p/mx-master-3s",
    "licenseNote": "Specification table cited from Logitech support article; product imagery is an in-house reference render.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-30",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "sony-wh-1000xm5",
      "samsung-t7-ssd-1tb"
    ],
    "errorCodes": [
      {
        "code": "Fast red blink",
        "meaningEn": "Low battery — charge with USB-C",
        "meaningKo": "배터리 부족 — USB-C로 충전"
      },
      {
        "code": "No cursor on glass desk",
        "meaningEn": "Sensor needs 4 mm minimum glass thickness",
        "meaningKo": "유리 두께 4 mm 이상에서만 추적 가능"
      }
    ],
    "imageUrl": "/images/products/logitech-mx-master-3s.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Wireless Mouse)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "siemens-logo8-24rce",
    "name": "Siemens LOGO! 8 24RCE Logic Module (6ED1052-1HB08-0BA2)",
    "nameKo": "지멘스 LOGO! 8 24RCE 로직 모듈 PLC",
    "manufacturer": "Siemens AG",
    "brand": "Siemens",
    "modelNumber": "6ED1052-1HB08-0BA2",
    "gtin": "4047618125165",
    "partNumbers": [
      "6ED1052-1HB08-0BA2",
      "6ED1052-1HB08-0BA1",
      "LOGO! 24RCE"
    ],
    "category": "industrial_components",
    "summaryEn": "Compact industrial logic controller with integrated display, Ethernet interface, web server, Modbus TCP support, 8 digital inputs (24V AC/DC), and 4 relay outputs.",
    "summaryKo": "내장 LCD 디스플레이, 이더넷 포트, 웹서버 및 Modbus TCP를 지원하는 소형 산업용 로직 컨트롤러입니다. 24V AC/DC 디지털 입력 8점, 릴레이 출력 4점을 제공합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Supply Voltage",
        "labelKo": "공급 전원",
        "value": "24",
        "unit": "V AC/DC",
        "sourceRef": "Siemens Industry Mall Datasheet"
      },
      {
        "labelEn": "Digital Inputs",
        "labelKo": "디지털 입력",
        "value": "8",
        "unit": "CH (24V AC/DC)",
        "sourceRef": "Siemens LOGO! 8 Manual"
      },
      {
        "labelEn": "Relay Outputs",
        "labelKo": "릴레이 출력",
        "value": "4",
        "unit": "CH (max 10A)",
        "sourceRef": "Siemens LOGO! 8 Manual"
      },
      {
        "labelEn": "Communication",
        "labelKo": "통신 인터페이스",
        "value": "Ethernet / Modbus TCP",
        "unit": "RJ45",
        "sourceRef": "Siemens LOGO! 8 Manual"
      },
      {
        "labelEn": "Program Memory",
        "labelKo": "프로그램 메모리",
        "value": "400",
        "unit": "Function Blocks",
        "sourceRef": "Siemens LOGO! 8 Manual"
      }
    ],
    "officialPageUrl": "https://mall.industry.siemens.com/mall/en/ww/Catalog/Product/6ED1052-1HB08-0BA2",
    "documents": [
      {
        "title": "LOGO! 8 System Manual (Edition 03/2024)",
        "type": "User Manual",
        "language": "EN",
        "url": "https://support.industry.siemens.com/cs/ww/en/view/109741041",
        "version": "A5E33039675",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Siemens Industry Online Support (SIOS)",
    "sourceUrl": "https://support.industry.siemens.com/cs/ww/en/view/109741041",
    "licenseNote": "Public SIOS documentation links & model revision mapping.",
    "lastVerifiedDate": "2026-11-21",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-21",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "omron-e2e-x2d1-n",
      "meanwell-lrs-350-24",
      "smc-sy5120-5lzd-01"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/siemens-logo8-24rce.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Logic Module PLC)"
  },
  {
    "id": "anker-735-charger-65w",
    "name": "Anker 735 Charger (GaNPrime 65W, 3 Ports)",
    "nameKo": "앤커 735 충전기 (GaNPrime 65W, 3포트)",
    "manufacturer": "Anker Innovations Limited",
    "brand": "Anker",
    "modelNumber": "A2668",
    "partNumbers": [
      "A2668",
      "735 Charger"
    ],
    "category": "it_digital",
    "summaryEn": "Compact GaN wall charger that delivers up to 65 W from either USB-C port and charges three devices at once, using PowerIQ 4.0 dynamic power distribution and ActiveShield 2.0 temperature monitoring.",
    "summaryKo": "두 USB-C 포트 중 하나에서 최대 65 W를 출력하며 3대 기기를 동시에 충전하는 콤팩트 GaN 충전기입니다. PowerIQ 4.0 동적 전력 분배와 ActiveShield 2.0 온도 감시를 지원합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Total Output",
        "labelKo": "총 출력",
        "value": "65",
        "unit": "W Max",
        "sourceRef": "Anker 735 (A2668) Specifications"
      },
      {
        "labelEn": "Ports",
        "labelKo": "포트 구성",
        "value": "2 × USB-C + 1 × USB-A",
        "unit": "3 outputs",
        "sourceRef": "Anker 735 (A2668) Specifications"
      },
      {
        "labelEn": "Single USB-C Output",
        "labelKo": "USB-C 단독 출력",
        "value": "5V 3A / 9V 3A / 15V 3A / 20V 3.25A",
        "unit": "65 W Max",
        "sourceRef": "Anker 735 (A2668) User Manual"
      },
      {
        "labelEn": "USB-A Output",
        "labelKo": "USB-A 출력",
        "value": "4.5V 5A / 5V 4.5A / 9V 2A / 12V 1.5A",
        "unit": "22.5 W Max",
        "sourceRef": "Anker 735 (A2668) User Manual"
      },
      {
        "labelEn": "Input",
        "labelKo": "입력",
        "value": "100–240 V ~ 1.8 A",
        "unit": "50–60 Hz",
        "sourceRef": "Anker 735 (A2668) User Manual"
      },
      {
        "labelEn": "Dimensions",
        "labelKo": "크기",
        "value": "38 × 29 × 66",
        "unit": "mm",
        "sourceRef": "Anker 735 (A2668) Specifications"
      },
      {
        "labelEn": "Weight",
        "labelKo": "무게",
        "value": "132",
        "unit": "g",
        "sourceRef": "Anker 735 (A2668) Specifications"
      }
    ],
    "officialPageUrl": "https://www.anker.com/products/a2668",
    "documents": [
      {
        "title": "Anker 735 Charger (A2668) User Manual",
        "type": "User Manual",
        "language": "EN / KO",
        "url": "https://lp.ankerjapan.com/hubfs/aoos/manual/A2668Manual.pdf",
        "version": "V01",
        "permissionStatus": "Link & Metadata Only"
      },
      {
        "title": "Anker 735 Charger (A2668) Specifications",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://www.anker.com/products/a2668",
        "version": "2026",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Anker Official Product Page & Manual",
    "sourceUrl": "https://www.anker.com/products/a2668",
    "licenseNote": "Two-port and three-port power splits come from the A2668 manual; output may fluctuate above 26 °C as ActiveShield 2.0 derates.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-30",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "samsung-t7-ssd-1tb",
      "logitech-mx-master-3s"
    ],
    "errorCodes": [
      {
        "code": "Slow charging all ports",
        "meaningEn": "Three devices share 65 W total — unplug one for full-speed USB-C",
        "meaningKo": "3대 동시 사용 시 총 65 W 공유 — 하나를 분리해야 USB-C 최대 속도"
      },
      {
        "code": "Charging stops in hot car",
        "meaningEn": "ActiveShield 2.0 derates above 26 °C ambient",
        "meaningKo": "주변 26 °C 초과 시 ActiveShield 2.0이 출력을 낮춤"
      }
    ],
    "imageUrl": "/images/products/anker-735-charger-65w.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (GaN Wall Charger)",
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true
  },
  {
    "id": "mitsubishi-fr-e800",
    "name": "Mitsubishi Electric FR-E820-0.75K-1 Inverter VFD",
    "nameKo": "미쓰비시 FR-E820-0.75K-1 소형 인버터",
    "manufacturer": "Mitsubishi Electric Corporation",
    "brand": "Mitsubishi Electric",
    "modelNumber": "FR-E820-0.75K-1",
    "partNumbers": [
      "FR-E820-0.75K-1",
      "FR-E820-00050-2-60"
    ],
    "category": "industrial_components",
    "summaryEn": "0.75 kW 3-phase 200V class variable frequency drive featuring predictive maintenance, auto-tuning, and built-in USB/RS-485 communications.",
    "summaryKo": "예지보전 기능과 오토튜닝, USB 및 RS-485 통신 포트를 내장한 3상 200V급 0.75 kW 산업용 범용 인버터입니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Applicable Motor Capacity",
        "labelKo": "적용 모터 용량",
        "value": "0.75",
        "unit": "kW",
        "sourceRef": "FR-E800 Instruction Manual"
      },
      {
        "labelEn": "Input Power Supply",
        "labelKo": "입력 전원",
        "value": "3-phase 200–240",
        "unit": "VAC 50/60Hz",
        "sourceRef": "FR-E800 Instruction Manual"
      },
      {
        "labelEn": "Rated Output Current",
        "labelKo": "정격 출력 전류",
        "value": "5.0",
        "unit": "A",
        "sourceRef": "FR-E800 Instruction Manual"
      },
      {
        "labelEn": "Output Frequency Range",
        "labelKo": "출력 주파수 범위",
        "value": "0.2–590",
        "unit": "Hz",
        "sourceRef": "FR-E800 Instruction Manual"
      }
    ],
    "officialPageUrl": "https://www.mitsubishielectric.com/fa/products/drv/inv/pmerit/fr_e800/index.html",
    "documents": [
      {
        "title": "FR-E800 Instruction Manual (Connection & Error Codes)",
        "type": "User Manual",
        "language": "EN",
        "url": "https://www.mitsubishielectric.com/fa/download/",
        "version": "IB-0600877ENG",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Mitsubishi Electric Factory Automation",
    "sourceUrl": "https://www.mitsubishielectric.com/fa/products/drv/inv/pmerit/fr_e800/index.html",
    "licenseNote": "Official error code summary & datasheet metadata links.",
    "lastVerifiedDate": "2026-11-17",
    "infoStatus": "public_source",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-17",
      "reviewStatus": "unreviewed_ai_draft",
      "hasSafetyWarning": true
    },
    "errorCodes": [
      {
        "code": "E.OC1",
        "meaningEn": "Overcurrent shut-off during acceleration",
        "meaningKo": "가속 중 과전류 차단 (가속시간 및 부하 단락 점검)"
      },
      {
        "code": "E.OV1",
        "meaningEn": "Regenerative overvoltage shut-off during acceleration",
        "meaningKo": "회생 과전압 차단 (감속시간 연장 또는 제동저항 검토)"
      }
    ],
    "relatedModels": [
      "siemens-logo8-24rce",
      "fluke-87v-multimeter"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/mitsubishi-fr-e800.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Compact Inverter VFD)"
  },
  {
    "id": "bosch-gll-3-80-cg",
    "name": "Bosch GLL 3-80 CG Professional Green 360° Line Laser",
    "nameKo": "보쉬 GLL 3-80 CG 프로페셔널 그린 3라인 레이저 레벨기",
    "manufacturer": "Robert Bosch Power Tools GmbH",
    "brand": "Bosch Professional",
    "modelNumber": "GLL 3-80 CG",
    "gtin": "3165140888561",
    "partNumbers": [
      "0601063T00",
      "GLL 3-80 CG",
      "RM 2"
    ],
    "category": "tools_maintenance",
    "summaryEn": "Self-leveling 3 × 360° green-beam construction line laser with dual 12V Li-ion / AA battery compatibility and Bluetooth calibration/remote leveling monitoring.",
    "summaryKo": "수평·수직 3×360° 고휘도 그린 레이저 라인을 투사하는 전문가용 자동 수평 레벨기입니다. 12V 리튬이온 배터리 및 AA 건전지를 겸용으로 지원합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Working Range (with LR 7)",
        "labelKo": "작업 범위 (수광기 포함)",
        "value": "30 (up to 120)",
        "unit": "m",
        "sourceRef": "Bosch GLL 3-80 CG Manual"
      },
      {
        "labelEn": "Levelling Accuracy",
        "labelKo": "수평 정밀도",
        "value": "±0.2",
        "unit": "mm/m",
        "sourceRef": "Bosch GLL 3-80 CG Manual"
      },
      {
        "labelEn": "Laser Class",
        "labelKo": "레이저 등급",
        "value": "Class 2 (500–540 nm)",
        "unit": "< 10 mW",
        "sourceRef": "Bosch GLL 3-80 CG Manual"
      },
      {
        "labelEn": "Dust & Splash Protection",
        "labelKo": "방진/방수 등급",
        "value": "IP54",
        "unit": "IEC 60529",
        "sourceRef": "Bosch GLL 3-80 CG Manual"
      }
    ],
    "officialPageUrl": "https://www.bosch-professional.com/gb/en/products/gll-3-80-cg-0601063T00",
    "documents": [
      {
        "title": "GLL 3-80 CG Original Operating Instructions",
        "type": "User Manual",
        "language": "EN / KO",
        "url": "https://www.bosch-professional.com/binary/ocsmedia/optimized/full/o348081v21_160992A4H2_201809.pdf",
        "version": "160992A4H2",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Bosch Power Tools Documentation",
    "sourceUrl": "https://www.bosch-professional.com/gb/en/products/gll-3-80-cg-0601063T00",
    "licenseNote": "Laser Class 2 safety caution retained from official manual.",
    "lastVerifiedDate": "2026-11-18",
    "infoStatus": "public_source",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-18",
      "reviewStatus": "unreviewed_ai_draft",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "makita-dhp486z-drill",
      "hilti-te-6-a22"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/bosch-gll-3-80-cg.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Line Laser Level)"
  },
  {
    "id": "keyence-iv3-g500ca",
    "name": "Keyence IV3-G500CA AI Vision Sensor Head (Standard)",
    "nameKo": "키엔스 IV3-G500CA 내장 AI 비전 센서 헤드",
    "manufacturer": "KEYENCE Corporation",
    "brand": "KEYENCE",
    "modelNumber": "IV3-G500CA",
    "partNumbers": [
      "IV3-G500CA",
      "IV3-CP50",
      "OP-87904"
    ],
    "category": "industrial_components",
    "summaryEn": "All-in-one AI vision sensor combining camera, automatic focus lens, and multi-spectrum lighting for part presence and defect sorting at 50–500 mm working distance.",
    "summaryKo": "카메라, 자동 초점 렌즈, 다중 조명이 일체형으로 통합된 AI 비전 센서로 50~500 mm 거리에서 부품 유무 및 불량 판별을 수행합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Installation Distance",
        "labelKo": "설치 거리",
        "value": "50–500",
        "unit": "mm",
        "sourceRef": "Keyence IV3 Series Catalog"
      },
      {
        "labelEn": "Image Resolution",
        "labelKo": "센서 해상도",
        "value": "1280 × 960",
        "unit": "px (Color)",
        "sourceRef": "Keyence IV3 Series Catalog"
      },
      {
        "labelEn": "Enclosure Rating",
        "labelKo": "보호 구조",
        "value": "IP67",
        "unit": "IEC 60529",
        "sourceRef": "Keyence IV3 Series Catalog"
      },
      {
        "labelEn": "Power Supply",
        "labelKo": "전원 사양",
        "value": "24",
        "unit": "VDC (±10%)",
        "sourceRef": "Keyence IV3 User Manual"
      }
    ],
    "officialPageUrl": "https://www.keyence.com/products/vision/vision-sensor/iv3/",
    "documents": [
      {
        "title": "IV3 Series User Manual & Setup Guide",
        "type": "User Manual",
        "language": "EN / KO",
        "url": "https://www.keyence.com/support/user/iv3/",
        "version": "IV3-UM-EN",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Keyence Official Support Archive",
    "sourceUrl": "https://www.keyence.com/products/vision/vision-sensor/iv3/",
    "licenseNote": "Manufacturer portal requires free account for direct PDF download; metadata & support link verified.",
    "lastVerifiedDate": "2026-11-15",
    "infoStatus": "public_source",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-15",
      "reviewStatus": "unreviewed_ai_draft",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "omron-e2e-x2d1-n",
      "siemens-logo8-24rce"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/keyence-iv3-g500ca.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (AI Vision Sensor Head)"
  },
  {
    "id": "keysight-dsox1204g",
    "name": "Keysight InfiniiVision DSOX1204G 4-Channel Oscilloscope",
    "nameKo": "키사이트 DSOX1204G 4채널 디지털 오실로스코프",
    "manufacturer": "Keysight Technologies",
    "brand": "Keysight",
    "modelNumber": "DSOX1204G",
    "partNumbers": [
      "DSOX1204G",
      "N2140A",
      "EDUX1052G"
    ],
    "category": "electronics_instruments",
    "summaryEn": "70 MHz (upgradable to 200 MHz) 4-channel oscilloscope with built-in 20 MHz WaveGen function generator, Bode plot analysis, and 200,000 waveforms/s update rate.",
    "summaryKo": "내장 20 MHz 파형 발생기(WaveGen)와 보드 플롯(Bode Plot) 주파수 응답 분석 기능을 갖춘 70~200 MHz급 4채널 오실로스코프입니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Analog Bandwidth",
        "labelKo": "아날로그 대역폭",
        "value": "70 / 100 / 200",
        "unit": "MHz (Option)",
        "sourceRef": "Keysight 1000 X-Series Datasheet"
      },
      {
        "labelEn": "Max Sample Rate",
        "labelKo": "최대 샘플링 속도",
        "value": "2",
        "unit": "GSa/s",
        "sourceRef": "Keysight 1000 X-Series Datasheet"
      },
      {
        "labelEn": "Analog Channels",
        "labelKo": "아날로그 채널",
        "value": "4",
        "unit": "CH",
        "sourceRef": "Keysight 1000 X-Series Datasheet"
      },
      {
        "labelEn": "Waveform Update Rate",
        "labelKo": "파형 업데이트율",
        "value": "200,000",
        "unit": "wfms/s",
        "sourceRef": "Keysight 1000 X-Series Datasheet"
      }
    ],
    "officialPageUrl": "https://www.keysight.com/us/en/product/DSOX1204G/oscilloscope-70-100-200-mhz-4-analog-channels-wavegen.html",
    "documents": [
      {
        "title": "InfiniiVision 1000 X-Series User Guide (PDF)",
        "type": "User Manual",
        "language": "EN",
        "url": "https://www.keysight.com/us/en/assets/9018-04523/user-manuals/9018-04523.pdf",
        "version": "9018-04523",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Keysight Technical Library",
    "sourceUrl": "https://www.keysight.com/us/en/product/DSOX1204G/oscilloscope-70-100-200-mhz-4-analog-channels-wavegen.html",
    "licenseNote": "Public official manual link & calibration notice.",
    "lastVerifiedDate": "2026-11-23",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-23",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "rigol-ds1054z",
      "fluke-87v-multimeter"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/keysight-dsox1204g.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Bench Oscilloscope)"
  },
  {
    "id": "rigol-ds1054z",
    "name": "RIGOL DS1054Z 50 MHz 4-Channel Digital Oscilloscope",
    "nameKo": "리골 DS1054Z 50 MHz 4채널 디지털 오실로스코프",
    "manufacturer": "RIGOL Technologies",
    "brand": "RIGOL",
    "modelNumber": "DS1054Z",
    "gtin": "6970215360012",
    "partNumbers": [
      "DS1054Z",
      "PVP2150"
    ],
    "category": "electronics_instruments",
    "summaryEn": "Entry-level 4-channel digital storage oscilloscope with 1 GSa/s sampling, 24 Mpts memory depth, and UltraVision intensity-graded display widely used in repair labs and universities.",
    "summaryKo": "수리 공방 및 교육 현장에서 널리 활용되는 50 MHz 대역폭, 1 GSa/s 샘플링, 24 Mpts 메모리 깊이의 4채널 디지털 오실로스코프입니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Bandwidth",
        "labelKo": "대역폭",
        "value": "50",
        "unit": "MHz",
        "sourceRef": "RIGOL DS1000Z User Guide"
      },
      {
        "labelEn": "Sample Rate",
        "labelKo": "실시간 샘플링",
        "value": "1",
        "unit": "GSa/s",
        "sourceRef": "RIGOL DS1000Z User Guide"
      },
      {
        "labelEn": "Memory Depth",
        "labelKo": "메모리 깊이",
        "value": "24",
        "unit": "Mpts (Std)",
        "sourceRef": "RIGOL DS1000Z Datasheet"
      },
      {
        "labelEn": "Vertical Scale",
        "labelKo": "수직 감도",
        "value": "1 mV/div – 10 V/div",
        "unit": "1X",
        "sourceRef": "RIGOL DS1000Z User Guide"
      }
    ],
    "officialPageUrl": "https://www.rigolna.com/products/digital-oscilloscopes/1000z/",
    "documents": [
      {
        "title": "DS1000Z Series User Guide & Programming Manual",
        "type": "User Manual",
        "language": "EN",
        "url": "https://www.rigolna.com/products/digital-oscilloscopes/1000z/",
        "version": "UG07107-1110",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "RIGOL Official Documentation",
    "sourceUrl": "https://www.rigolna.com/products/digital-oscilloscopes/1000z/",
    "licenseNote": "Public technical documentation index.",
    "lastVerifiedDate": "2026-11-16",
    "infoStatus": "public_source",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-16",
      "reviewStatus": "unreviewed_ai_draft",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "keysight-dsox1204g",
      "fluke-87v-multimeter"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/rigol-ds1054z.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Bench Oscilloscope)"
  },
  {
    "id": "meanwell-lrs-350-24",
    "name": "MEAN WELL LRS-350-24 350W 24V Single Output Switching Power Supply",
    "nameKo": "민웰 LRS-350-24 350W 24V 산업용 스위칭 파워서플라이",
    "manufacturer": "MEAN WELL Enterprises Co., Ltd.",
    "brand": "MEAN WELL",
    "modelNumber": "LRS-350-24",
    "gtin": "4711287434971",
    "partNumbers": [
      "LRS-350-24",
      "LRS-350-12",
      "LRS-350-48"
    ],
    "category": "repair_parts",
    "summaryEn": "350.4 W enclosed switching power supply delivering 24 VDC at 14.6 A with 1U low-profile (30 mm) chassis, selectable 115/230 VAC input, and built-in temperature-controlled cooling fan.",
    "summaryKo": "1U 슬림형(30 mm) 케이스에 24 VDC 14.6 A (350.4 W) 출력을 제공하는 산업용 스위칭 전원공급장치입니다. 115/230 VAC 입력 전환 스위치 및 과부하·과전압 보호 기능을 갖췄습니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "DC Output Voltage",
        "labelKo": "DC 출력 전압",
        "value": "24",
        "unit": "VDC (Adj 21.6–28.8V)",
        "sourceRef": "MEAN WELL LRS-350 Spec Sheet"
      },
      {
        "labelEn": "Rated Current",
        "labelKo": "정격 출력 전류",
        "value": "14.6",
        "unit": "A",
        "sourceRef": "MEAN WELL LRS-350 Spec Sheet"
      },
      {
        "labelEn": "Rated Power",
        "labelKo": "정격 출력 전력",
        "value": "350.4",
        "unit": "W",
        "sourceRef": "MEAN WELL LRS-350 Spec Sheet"
      },
      {
        "labelEn": "AC Input Range",
        "labelKo": "입력 전압 범위",
        "value": "90–132 / 180–264",
        "unit": "VAC (Switch)",
        "sourceRef": "MEAN WELL LRS-350 Spec Sheet"
      },
      {
        "labelEn": "Dimensions",
        "labelKo": "외형 치수",
        "value": "215 × 115 × 30",
        "unit": "mm",
        "sourceRef": "MEAN WELL LRS-350 Spec Sheet"
      }
    ],
    "officialPageUrl": "https://www.meanwell.com/productPdf.aspx?i=459",
    "documents": [
      {
        "title": "LRS-350 Series Specification Datasheet",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://www.meanwell.com/Upload/PDF/LRS-350/LRS-350-SPEC.PDF",
        "version": "2024-09",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "MEAN WELL Official Spec Archive",
    "sourceUrl": "https://www.meanwell.com/productPdf.aspx?i=459",
    "licenseNote": "Includes 115V/230V manual selector switch safety notice.",
    "lastVerifiedDate": "2026-11-25",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-25",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "siemens-logo8-24rce",
      "omron-e2e-x2d1-n",
      "noctua-nf-a12x25-pwm"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/meanwell-lrs-350-24.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Enclosed Switching PSU)"
  },
  {
    "id": "milwaukee-m18-fmtiw2f12",
    "name": "Milwaukee M18 FUEL 1/2\" Mid-Torque Impact Wrench (FMTIW2F12)",
    "nameKo": "밀워키 M18 FUEL 1/2인치 미드토크 임팩트 렌치",
    "manufacturer": "Milwaukee Electric Tool Corporation",
    "brand": "Milwaukee",
    "modelNumber": "M18 FMTIW2F12-0",
    "gtin": "4058546340926",
    "partNumbers": [
      "M18 FMTIW2F12-0",
      "2962-20 (US)",
      "4933478449"
    ],
    "category": "tools_maintenance",
    "summaryEn": "18V brushless 1/2\" friction-ring impact wrench delivering 881 Nm nut-busting torque in a 152 mm compact body with 4-Mode DRIVE CONTROL auto-shutoff.",
    "summaryKo": "152 mm의 짧은 전장으로 최대 881 Nm의 풀림 토크를 발휘하는 18V 브러쉬리스 1/2인치 미드토크 임팩트 렌치입니다. 4단 속도 및 볼트 제거 제어 모드를 지원합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Nut-Busting Torque",
        "labelKo": "최대 풀림 토크",
        "value": "881",
        "unit": "N·m",
        "sourceRef": "Milwaukee M18 FMTIW2F12 Datasheet"
      },
      {
        "labelEn": "Fastening Torque",
        "labelKo": "최대 체결 토크",
        "value": "745",
        "unit": "N·m",
        "sourceRef": "Milwaukee M18 FMTIW2F12 Datasheet"
      },
      {
        "labelEn": "Tool Reception",
        "labelKo": "소켓 결합 규격",
        "value": "1/2\" Square",
        "unit": "Friction Ring",
        "sourceRef": "Milwaukee Operator Manual"
      },
      {
        "labelEn": "Length",
        "labelKo": "전장 길이",
        "value": "152",
        "unit": "mm",
        "sourceRef": "Milwaukee M18 FMTIW2F12 Datasheet"
      }
    ],
    "officialPageUrl": "https://www.milwaukeetool.eu/en-eu/m18-fuel-1-2-mid-torque-impact-wrench-with-friction-ring/m18-fmtiw2f12/",
    "documents": [
      {
        "title": "M18 FMTIW2F12 Operator Manual & Service Parts List",
        "type": "User Manual",
        "language": "EN",
        "url": "https://www.milwaukeetool.eu/",
        "version": "EU-2024",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Milwaukee Tool EU / US Regional Cross-Index",
    "sourceUrl": "https://www.milwaukeetool.eu/en-eu/m18-fuel-1-2-mid-torque-impact-wrench-with-friction-ring/m18-fmtiw2f12/",
    "licenseNote": "Regional SKU equivalence (EU M18 FMTIW2F12 = US 2962-20) verified.",
    "lastVerifiedDate": "2026-11-19",
    "infoStatus": "public_source",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-19",
      "reviewStatus": "unreviewed_ai_draft",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "makita-dhp486z-drill",
      "hilti-te-6-a22"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/milwaukee-m18-fmtiw2f12.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (Cordless Impact Wrench)"
  },
  {
    "id": "hilti-te-6-a22",
    "name": "Hilti TE 6-A22 Cordless Rotary Hammer (SDS Plus)",
    "nameKo": "힐티 TE 6-A22 충전 로터리 해머드릴 (SDS Plus)",
    "manufacturer": "Hilti Corporation",
    "brand": "Hilti",
    "modelNumber": "TE 6-A22",
    "partNumbers": [
      "TE 6-A22",
      "2130306",
      "TE DRS-6-A"
    ],
    "category": "tools_maintenance",
    "summaryEn": "22V battery-powered SDS Plus rotary hammer with Active Vibration Reduction (AVR) and 2.5 J single impact energy for anchor drilling and light chiseling in concrete.",
    "summaryKo": "능동 진동 저감(AVR) 시스템과 2.5 J 타격 에너지를 갖춘 22V SDS Plus 충전 로터리 해머드릴로 콘크리트 앵커 천공 및 경량 치즐링에 사용됩니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Single Impact Energy",
        "labelKo": "단일 타격 에너지",
        "value": "2.5",
        "unit": "J",
        "sourceRef": "Hilti TE 6-A22 Operating Instructions"
      },
      {
        "labelEn": "Optimum Drilling Range",
        "labelKo": "최적 콘크리트 천공 범위",
        "value": "6–16",
        "unit": "mm",
        "sourceRef": "Hilti TE 6-A22 Datasheet"
      },
      {
        "labelEn": "Triaxial Vibration",
        "labelKo": "3축 진동값 (콘크리트)",
        "value": "13.4",
        "unit": "m/s²",
        "sourceRef": "Hilti TE 6-A22 Manual p.8"
      },
      {
        "labelEn": "Chuck Type",
        "labelKo": "척 규격",
        "value": "TE-C (SDS Plus)",
        "unit": "Quick Release",
        "sourceRef": "Hilti TE 6-A22 Manual"
      }
    ],
    "officialPageUrl": "https://www.hilti.com/c/CLS_POWER_TOOLS_7125/CLS_ROTARY_HAMMERS_7125/r4840033",
    "documents": [
      {
        "title": "TE 6-A22 Original Operating Instructions",
        "type": "User Manual",
        "language": "EN / KO",
        "url": "https://www.hilti.com/medias/sys_master/documents/h63/h1c/9541322702878/Operating-instruction-TE-6-A22-03-Operating-instructions-MULTILINGUAL.pdf",
        "version": "03",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Hilti Technical Library",
    "sourceUrl": "https://www.hilti.com/c/CLS_POWER_TOOLS_7125/CLS_ROTARY_HAMMERS_7125/r4840033",
    "licenseNote": "Vibration and dust extraction (TE DRS-6-A) compatibility cited from Hilti manual.",
    "lastVerifiedDate": "2026-11-20",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-20",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": true
    },
    "relatedModels": [
      "makita-dhp486z-drill",
      "bosch-gll-3-80-cg"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/hilti-te-6-a22.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (SDS Plus Rotary Hammer)"
  },
  {
    "id": "noctua-nf-a12x25-pwm",
    "name": "Noctua NF-A12x25 PWM 120×25 mm Industrial/PC Cooling Fan",
    "nameKo": "녹투아 NF-A12x25 PWM 120mm 고풍압 쿨링 팬",
    "manufacturer": "Rascom Computerdistribution GmbH",
    "brand": "Noctua",
    "modelNumber": "NF-A12x25 PWM",
    "gtin": "9010018100372",
    "partNumbers": [
      "NF-A12x25 PWM",
      "NF-A12x25 PWM chromax.black",
      "NA-YC1"
    ],
    "category": "repair_parts",
    "summaryEn": "120 mm Sterrox LCP impeller cooling fan with SSO2 fluid-dynamic bearing and 0.5 mm tip clearance, frequently specified as a low-noise replacement fan for workstations, 3D printers, and enclosures.",
    "summaryKo": "0.5 mm 초정밀 블레이드 간극과 Sterrox LCP 소재, SSO2 유체 베어링을 적용한 120mm 저소음·고풍압 교체용 쿨링 팬입니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Dimensions",
        "labelKo": "외형 치수",
        "value": "120 × 120 × 25",
        "unit": "mm",
        "sourceRef": "Noctua NF-A12x25 Spec Sheet"
      },
      {
        "labelEn": "Operating Voltage",
        "labelKo": "정격 전압",
        "value": "12",
        "unit": "VDC (4-pin PWM)",
        "sourceRef": "Noctua NF-A12x25 Spec Sheet"
      },
      {
        "labelEn": "Max Rotational Speed",
        "labelKo": "최대 회전수",
        "value": "2,000",
        "unit": "RPM (±10%)",
        "sourceRef": "Noctua NF-A12x25 Spec Sheet"
      },
      {
        "labelEn": "Static Pressure",
        "labelKo": "정압",
        "value": "2.34",
        "unit": "mm H₂O",
        "sourceRef": "Noctua NF-A12x25 Spec Sheet"
      },
      {
        "labelEn": "MTTF",
        "labelKo": "평균 무고장 시간",
        "value": "> 150,000",
        "unit": "hours",
        "sourceRef": "Noctua NF-A12x25 Spec Sheet"
      }
    ],
    "officialPageUrl": "https://noctua.at/en/nf-a12x25-pwm",
    "documents": [
      {
        "title": "NF-A12x25 PWM Product Information & Pinout Sheet",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://noctua.at/en/nf-a12x25-pwm/specification",
        "version": "Rev. 1.2",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "Noctua Official Specifications",
    "sourceUrl": "https://noctua.at/en/nf-a12x25-pwm",
    "licenseNote": "4-pin PWM pinout and 12V rating verified; note 24V industrial systems require step-down.",
    "lastVerifiedDate": "2026-11-22",
    "infoStatus": "public_source",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-22",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "meanwell-lrs-350-24",
      "skf-6205-2rsh"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/noctua-nf-a12x25-pwm.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (120 mm Cooling Fan)"
  },
  {
    "id": "skf-6205-2z",
    "name": "SKF 6205-2Z Metal-Shielded Ball Bearing (25×52×15 mm)",
    "nameKo": "SKF 6205-2Z 금속 실드 깊은 홈 볼 베어링 (25×52×15 mm)",
    "manufacturer": "AB SKF",
    "brand": "SKF",
    "modelNumber": "6205-2Z",
    "gtin": "07316577019820",
    "partNumbers": [
      "6205-2Z",
      "6205-ZZ",
      "6205-2Z/C3"
    ],
    "category": "repair_parts",
    "summaryEn": "High-speed non-contact metal-shielded (2Z/ZZ) alternative to 6205-2RSH with identical 25×52×15 mm dimensions and higher limiting speed (14,000 r/min) for electric motors.",
    "summaryKo": "6205-2RSH와 동일한 25×52×15 mm 규격의 비접촉 금속 실드(2Z/ZZ) 버전으로, 더 낮은 마찰 토크와 14,000 r/min의 높은 한계 회전 속도가 필요한 전동 모터에 적합합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Bore × OD × Width",
        "labelKo": "규격 (내경×외경×폭)",
        "value": "25 × 52 × 15",
        "unit": "mm",
        "sourceRef": "SKF Bearing Catalogue 6205-2Z"
      },
      {
        "labelEn": "Seal Type",
        "labelKo": "실드 형식",
        "value": "Non-contact Metal Shield",
        "unit": "2Z / ZZ",
        "sourceRef": "SKF Bearing Catalogue 6205-2Z"
      },
      {
        "labelEn": "Limiting Speed",
        "labelKo": "한계 회전 속도",
        "value": "14,000",
        "unit": "r/min",
        "sourceRef": "SKF Bearing Catalogue 6205-2Z"
      },
      {
        "labelEn": "Reference Speed",
        "labelKo": "정격 참조 속도",
        "value": "28,000",
        "unit": "r/min",
        "sourceRef": "SKF Bearing Catalogue 6205-2Z"
      }
    ],
    "officialPageUrl": "https://www.skf.com/group/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings/productid-6205-2Z",
    "documents": [
      {
        "title": "SKF 6205-2Z Dimensional & Load Datasheet",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://www.skf.com/group/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings/productid-6205-2Z",
        "version": "SKF-2025",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "SKF Group Official Product Catalog",
    "sourceUrl": "https://www.skf.com/group/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings/productid-6205-2Z",
    "licenseNote": "Cross-referenced with 6205-2RSH sealing vs speed trade-offs.",
    "lastVerifiedDate": "2026-11-24",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-24",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "skf-6205-2rsh",
      "makita-dhp486z-drill"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/skf-6205-2z.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (6205-2Z Shielded Bearing)"
  },
  {
    "id": "omron-e2e-x3d1-n",
    "name": "OMRON E2E-X3D1-N Unshielded M12 Proximity Sensor (3 mm)",
    "nameKo": "오므론 E2E-X3D1-N 비실드 M12 근접 센서 (3 mm)",
    "manufacturer": "OMRON Corporation",
    "brand": "OMRON",
    "modelNumber": "E2E-X3D1-N",
    "gtin": "4547648470100",
    "partNumbers": [
      "E2E-X3D1-N",
      "E2E-X3D1-N 2M"
    ],
    "category": "industrial_components",
    "summaryEn": "Non-flush (unshielded) M12 inductive proximity sensor extending sensing distance to 3 mm while requiring surrounding metal clearance around the sensing head.",
    "summaryKo": "비실드(돌출형) 헤드를 통해 검출 거리를 3 mm로 확장한 M12 유도 근접 센서입니다. 설치 시 센서 헤드 주변의 금속 간섭 여유 공간이 필요합니다.",
    "sourceLanguage": "en",
    "specs": [
      {
        "labelEn": "Sensing Distance",
        "labelKo": "검출 거리",
        "value": "3",
        "unit": "mm (±10%)",
        "sourceRef": "OMRON E2E Datasheet"
      },
      {
        "labelEn": "Mounting Type",
        "labelKo": "취부 방식",
        "value": "Unshielded (Non-flush)",
        "unit": "M12 × 1",
        "sourceRef": "OMRON E2E Datasheet"
      },
      {
        "labelEn": "Supply Voltage",
        "labelKo": "전원 전압",
        "value": "12–24",
        "unit": "VDC",
        "sourceRef": "OMRON E2E Datasheet"
      }
    ],
    "officialPageUrl": "https://www.ia.omron.com/products/family/3716/",
    "documents": [
      {
        "title": "E2E Series Shielded vs Unshielded Mounting Guide",
        "type": "Datasheet",
        "language": "EN",
        "url": "https://www.ia.omron.com/products/family/3716/",
        "version": "Rev. 2025",
        "permissionStatus": "Link & Metadata Only"
      }
    ],
    "sourceName": "OMRON Industrial Automation Official",
    "sourceUrl": "https://www.ia.omron.com/products/family/3716/",
    "licenseNote": "Linked in Product Identity Graph as unshielded variant of E2E-X2D1-N.",
    "lastVerifiedDate": "2026-11-20",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {
      "translatedTo": "ko",
      "generatedAt": "2026-11-20",
      "reviewStatus": "reviewed",
      "hasSafetyWarning": false
    },
    "relatedModels": [
      "omron-e2e-x2d1-n",
      "smc-sy5120-5lzd-01"
    ],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": true,
    "imageUrl": "/images/products/omron-e2e-x3d1-n.jpg",
    "imageAttribution": "82SHOPS Reference Studio Render (M12 Unshielded Sensor)"
  }
];

export const SEED_PRODUCT_IDS: string[] = SEED_PRODUCTS.map((p) => p.id);

export const SEED_PRODUCT_ID_SET: ReadonlySet<string> = new Set(SEED_PRODUCT_IDS);

export const SEED_CURATOR_ID = 'seed-curator';
