#!/usr/bin/env python3
"""Rebuild src/data/seedProducts.ts: add local product images to all 17 pilot
dossiers, append the 6 consumer-electronics / home-appliance samples, and set a
mixed editorial display order (industrial and everyday products interleaved).

Source data is parsed from the existing TypeScript file (its array body is JSON),
so every id, GTIN and spec value is carried over untouched.
"""
import json, re, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src', 'data', 'seedProducts.ts')
text = open(SRC, encoding='utf-8').read()

start = text.index('export const SEED_PRODUCTS: ProductDossier[] = [') + len('export const SEED_PRODUCTS: ProductDossier[] = ')
end = text.index('];', start) + 1
products = json.loads(text[start:end])
by_id = {p['id']: p for p in products}
assert len(products) == 17, len(products)

IMAGES = {
  'omron-e2e-x2d1-n': ('/media/product-omron-sensor.jpg', '82SHOPS Reference Studio Render (M12 Proximity Sensor)'),
  'fluke-87v-multimeter': ('/media/product-fluke-multimeter.jpg', '82SHOPS Reference Studio Render (Digital Multimeter)'),
  'makita-dhp486z-drill': ('/media/product-makita-drill.jpg', '82SHOPS Reference Studio Render (Brushless Hammer Drill)'),
  'skf-6205-2rsh': ('/media/product-skf-bearing.jpg', '82SHOPS Reference Studio Render (6205-2RSH Ball Bearing)'),
  'smc-sy5120-5lzd-01': ('/images/products/smc-sy5120-5lzd-01.jpg', '82SHOPS Reference Studio Render (5-Port Solenoid Valve)'),
  'siemens-logo8-24rce': ('/images/products/siemens-logo8-24rce.jpg', '82SHOPS Reference Studio Render (Logic Module PLC)'),
  'mitsubishi-fr-e800': ('/images/products/mitsubishi-fr-e800.jpg', '82SHOPS Reference Studio Render (Compact Inverter VFD)'),
  'keyence-iv3-g500ca': ('/images/products/keyence-iv3-g500ca.jpg', '82SHOPS Reference Studio Render (AI Vision Sensor Head)'),
  'keysight-dsox1204g': ('/images/products/keysight-dsox1204g.jpg', '82SHOPS Reference Studio Render (Bench Oscilloscope)'),
  'rigol-ds1054z': ('/images/products/rigol-ds1054z.jpg', '82SHOPS Reference Studio Render (Bench Oscilloscope)'),
  'meanwell-lrs-350-24': ('/images/products/meanwell-lrs-350-24.jpg', '82SHOPS Reference Studio Render (Enclosed Switching PSU)'),
  'bosch-gll-3-80-cg': ('/images/products/bosch-gll-3-80-cg.jpg', '82SHOPS Reference Studio Render (Line Laser Level)'),
  'milwaukee-m18-fmtiw2f12': ('/images/products/milwaukee-m18-fmtiw2f12.jpg', '82SHOPS Reference Studio Render (Cordless Impact Wrench)'),
  'hilti-te-6-a22': ('/images/products/hilti-te-6-a22.jpg', '82SHOPS Reference Studio Render (SDS Plus Rotary Hammer)'),
  'noctua-nf-a12x25-pwm': ('/images/products/noctua-nf-a12x25-pwm.jpg', '82SHOPS Reference Studio Render (120 mm Cooling Fan)'),
  'skf-6205-2z': ('/images/products/skf-6205-2z.jpg', '82SHOPS Reference Studio Render (6205-2Z Shielded Bearing)'),
  'omron-e2e-x3d1-n': ('/images/products/omron-e2e-x3d1-n.jpg', '82SHOPS Reference Studio Render (M12 Unshielded Sensor)'),
  'sony-wh-1000xm5': ('/images/products/sony-wh-1000xm5.jpg', '82SHOPS Reference Studio Render (Over-ear Headphones)'),
  'logitech-mx-master-3s': ('/images/products/logitech-mx-master-3s.jpg', '82SHOPS Reference Studio Render (Wireless Mouse)'),
  'samsung-t7-ssd-1tb': ('/images/products/samsung-t7-ssd-1tb.jpg', '82SHOPS Reference Studio Render (Portable SSD)'),
  'anker-735-charger-65w': ('/images/products/anker-735-charger-65w.jpg', '82SHOPS Reference Studio Render (GaN Wall Charger)'),
  'dyson-v15-detect': ('/images/products/dyson-v15-detect.jpg', '82SHOPS Reference Studio Render (Cordless Stick Vacuum)'),
  'roborock-s8-pro-ultra': ('/images/products/roborock-s8-pro-ultra.jpg', '82SHOPS Reference Studio Render (Robot Vacuum & Dock)'),
}

for pid, (url, attribution) in IMAGES.items():
    if pid in by_id:
        by_id[pid]['imageUrl'] = url
        by_id[pid]['imageAttribution'] = attribution


def spec(en, ko, value, unit, ref):
    return {"labelEn": en, "labelKo": ko, "value": value, "unit": unit, "sourceRef": ref}


def doc(title, dtype, language, url, version):
    return {"title": title, "type": dtype, "language": language, "url": url,
            "version": version, "permissionStatus": "Link & Metadata Only"}


NEW = [
  {
    "id": "sony-wh-1000xm5",
    "name": "Sony WH-1000XM5 Wireless Noise Cancelling Headphones",
    "nameKo": "소니 WH-1000XM5 무선 노이즈 캔슬링 헤드폰",
    "manufacturer": "Sony Corporation",
    "brand": "Sony",
    "modelNumber": "WH-1000XM5",
    "partNumbers": ["WH-1000XM5/B", "WH-1000XM5/S", "WH1000XM5"],
    "category": "it_digital",
    "summaryEn": "Premium over-ear wireless headphones with an eight-microphone Auto NC Optimizer, a specially designed 30 mm carbon-composite driver and multipoint pairing. Rated for up to 30 hours of music playback with noise cancelling on (40 hours off) and a 3.5-hour full charge, with 3 hours of playback from a 3-minute USB-PD top-up.",
    "summaryKo": "8개 마이크 기반 Auto NC 옵티마이저와 30 mm 카본 컴포지트 드라이버를 갖춘 프리미엄 무선 오버이어 헤드폰입니다. 노이즈 캔슬링 켜짐 기준 음악 재생 최대 30시간(꺼짐 40시간), 완충 3.5시간이며 USB-PD로 3분 충전에 3시간 재생이 가능합니다.",
    "sourceLanguage": "en",
    "specs": [
      spec("Driver Unit", "드라이버 유닛", "30", "mm (carbon fibre composite dome)", "Sony WH-1000XM5 Specifications"),
      spec("Frequency Response", "재생 주파수 대역", "4 Hz – 40,000", "Hz (JEITA)", "Sony WH-1000XM5 Specifications"),
      spec("Weight", "무게", "Approx. 250", "g", "Sony WH-1000XM5 Specifications"),
      spec("Battery Life (Music, NC ON)", "배터리 재생 시간 (NC 켜짐)", "Max. 30", "hours (AAC)", "Sony WH-1000XM5 Specifications"),
      spec("Battery Charge Time", "충전 시간", "Approx. 3.5", "hours (USB)", "Sony WH-1000XM5 Specifications"),
      spec("Bluetooth / Codecs", "블루투스 / 코덱", "5.2 / SBC, AAC, LDAC", "—", "Sony WH-1000XM5 Specifications"),
      spec("Impedance (wired, powered on)", "임피던스 (유선, 전원 켜짐)", "48", "Ω (1 kHz)", "Sony WH-1000XM5 Specifications")
    ],
    "officialPageUrl": "https://electronics.sony.com/audio/headphones/headband/p/wh1000xm5-b",
    "documents": [
      doc("WH-1000XM5 Help Guide — Available Operating Time", "User Manual", "EN", "https://helpguide.sony.net/mdr/wh1000xm5/v1/en/contents/TP1000534508.html", "v1"),
      doc("WH-1000XM5 Full Specifications", "Datasheet", "EN", "https://www.sony.co.in/electronics/headband-headphones/wh-1000xm5/specifications", "2026")
    ],
    "sourceName": "Sony Electronics Official Product & Help Guide",
    "sourceUrl": "https://electronics.sony.com/audio/headphones/headband/p/wh1000xm5-b",
    "licenseNote": "Bibliographic metadata and official outbound links only; Sony retains all product photography and manual copyright.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {"translatedTo": "ko", "generatedAt": "2026-11-30", "reviewStatus": "reviewed", "hasSafetyWarning": False},
    "relatedModels": ["logitech-mx-master-3s", "samsung-t7-ssd-1tb"],
    "errorCodes": [
      {"code": "Red LED blink", "meaningEn": "Charging error or temperature outside 5–35 °C range", "meaningKo": "충전 오류 또는 5~35 °C 범위를 벗어난 온도"},
      {"code": "No pairing tone", "meaningEn": "Headset not in pairing mode — hold Power for 7 seconds", "meaningKo": "페어링 모드 아님 — 전원 버튼 7초 길게 누름"}
    ],
    "imageUrl": IMAGES['sony-wh-1000xm5'][0],
    "imageAttribution": IMAGES['sony-wh-1000xm5'][1],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": True
  },
  {
    "id": "logitech-mx-master-3s",
    "name": "Logitech MX Master 3S Wireless Performance Mouse",
    "nameKo": "로지텍 MX Master 3S 무선 퍼포먼스 마우스",
    "manufacturer": "Logitech International S.A.",
    "brand": "Logitech",
    "modelNumber": "MX Master 3S",
    "partNumbers": ["MR0077"],
    "category": "it_digital",
    "summaryEn": "Right-handed wireless productivity mouse with an 8,000 DPI Darkfield sensor that tracks on glass, MagSpeed electromagnetic scrolling, Quiet Click buttons and up to 70 days of use per charge over Logi Bolt or Bluetooth Low Energy.",
    "summaryKo": "유리 위에서도 추적되는 8,000 DPI 다크필드 센서, MagSpeed 전자식 스크롤, 저소음 클릭을 갖춘 오른손잡이용 무선 마우스입니다. Logi Bolt 또는 블루투스 LE 연결로 완충 시 최대 70일 사용할 수 있습니다.",
    "sourceLanguage": "en",
    "specs": [
      spec("Sensor Resolution", "센서 해상도", "200 – 8,000", "DPI (Darkfield)", "Logitech MX Master 3S Specification"),
      spec("Weight", "무게", "141", "g", "Logitech MX Master 3S Specification"),
      spec("Dimensions", "크기", "124.9 × 84.3 × 51", "mm", "Logitech MX Master 3S Specification"),
      spec("Battery", "배터리", "500 mAh Li-Po, up to 70 days", "per charge", "Logitech MX Master 3S Specification"),
      spec("Connection", "연결 방식", "Logi Bolt / Bluetooth LE", "2.4 GHz", "Logitech MX Master 3S Specification"),
      spec("Buttons", "버튼", "7", "customisable (10M clicks)", "Logitech MX Master 3S Specification")
    ],
    "officialPageUrl": "https://www.logitech.com/en-us/shop/p/mx-master-3s",
    "documents": [
      doc("MX Master 3S Technical Specification (Logitech Support)", "Datasheet", "EN", "https://support.logi.com/hc/en-us/articles/5218070669847-Specification-MX-Master-3S", "2026")
    ],
    "sourceName": "Logitech Official Product & Support Documentation",
    "sourceUrl": "https://www.logitech.com/en-us/shop/p/mx-master-3s",
    "licenseNote": "Specification table cited from Logitech support article; product imagery is an in-house reference render.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {"translatedTo": "ko", "generatedAt": "2026-11-30", "reviewStatus": "reviewed", "hasSafetyWarning": False},
    "relatedModels": ["sony-wh-1000xm5", "samsung-t7-ssd-1tb"],
    "errorCodes": [
      {"code": "Fast red blink", "meaningEn": "Low battery — charge with USB-C", "meaningKo": "배터리 부족 — USB-C로 충전"},
      {"code": "No cursor on glass desk", "meaningEn": "Sensor needs 4 mm minimum glass thickness", "meaningKo": "유리 두께 4 mm 이상에서만 추적 가능"}
    ],
    "imageUrl": IMAGES['logitech-mx-master-3s'][0],
    "imageAttribution": IMAGES['logitech-mx-master-3s'][1],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": True
  },
  {
    "id": "samsung-t7-ssd-1tb",
    "name": "Samsung Portable SSD T7 1TB (USB 3.2 Gen 2)",
    "nameKo": "삼성 포터블 SSD T7 1TB (USB 3.2 Gen 2)",
    "manufacturer": "Samsung Electronics Co., Ltd.",
    "brand": "Samsung",
    "modelNumber": "MU-PC1T0T",
    "partNumbers": ["MU-PC1T0T/AM", "MU-PC1T0T/WW"],
    "category": "it_digital",
    "summaryEn": "Credit-card-sized external NVMe SSD with sequential read/write speeds of up to 1,050/1,000 MB/s over USB 3.2 Gen 2, AES 256-bit hardware encryption and a 58 g aluminium body.",
    "summaryKo": "신용카드 크기의 외장 NVMe SSD로, USB 3.2 Gen 2 환경에서 최대 1,050/1,000 MB/s 순차 읽기·쓰기와 256-bit AES 하드웨어 암호화, 58 g 알루미늄 바디를 제공합니다.",
    "sourceLanguage": "en",
    "specs": [
      spec("Capacity", "용량", "1", "TB (1,000,000,000,000 bytes)", "Samsung T7 Product Specifications"),
      spec("Interface", "인터페이스", "USB 3.2 Gen 2 (10 Gbps)", "USB-C", "Samsung T7 Product Specifications"),
      spec("Sequential Read", "순차 읽기", "Up to 1,050", "MB/s", "Samsung T7 Product Specifications"),
      spec("Sequential Write", "순차 쓰기", "Up to 1,000", "MB/s", "Samsung T7 Product Specifications"),
      spec("Dimensions", "크기", "85 × 57 × 8", "mm", "Samsung T7 Product Specifications"),
      spec("Weight", "무게", "58", "g", "Samsung T7 Product Specifications"),
      spec("Encryption", "암호화", "AES 256-bit", "hardware", "Samsung T7 Product Specifications")
    ],
    "officialPageUrl": "https://www.samsung.com/us/memory-storage/portable-ssd/portable-ssd-t7-usb-3-2-1tb-gray-sku-mu-pc1t0t-am/",
    "documents": [
      doc("Samsung Portable SSD T7 — Product Specifications", "Datasheet", "EN", "https://semiconductor.samsung.com/consumer-storage/portable-ssd/t7/", "2026"),
      doc("Samsung Portable SSD T7 Product Page & Warranty Terms", "User Manual", "EN", "https://www.samsung.com/us/memory-storage/portable-ssd/portable-ssd-t7-usb-3-2-1tb-gray-sku-mu-pc1t0t-am/", "3-year limited")
    ],
    "sourceName": "Samsung Semiconductor & Samsung US Official Pages",
    "sourceUrl": "https://semiconductor.samsung.com/consumer-storage/portable-ssd/t7/",
    "licenseNote": "Speeds are manufacturer ratings that require a USB 3.2 Gen 2 host and UASP; imagery is an in-house reference render.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {"translatedTo": "ko", "generatedAt": "2026-11-30", "reviewStatus": "reviewed", "hasSafetyWarning": False},
    "relatedModels": ["logitech-mx-master-3s", "anker-735-charger-65w"],
    "errorCodes": [
      {"code": "Write speed ~400 MB/s", "meaningEn": "Host port negotiated USB 3.2 Gen 1 or cable is charge-only", "meaningKo": "호스트가 USB 3.2 Gen 1로 연결되었거나 충전 전용 케이블 사용"},
      {"code": "Password locked", "meaningEn": "Drive locked by Samsung Portable SSD Software 1.0", "meaningKo": "Samsung Portable SSD Software 1.0으로 잠금 설정됨"}
    ],
    "imageUrl": IMAGES['samsung-t7-ssd-1tb'][0],
    "imageAttribution": IMAGES['samsung-t7-ssd-1tb'][1],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": True
  },
  {
    "id": "anker-735-charger-65w",
    "name": "Anker 735 Charger (GaNPrime 65W, 3 Ports)",
    "nameKo": "앤커 735 충전기 (GaNPrime 65W, 3포트)",
    "manufacturer": "Anker Innovations Limited",
    "brand": "Anker",
    "modelNumber": "A2668",
    "partNumbers": ["A2668", "735 Charger"],
    "category": "it_digital",
    "summaryEn": "Compact GaN wall charger that delivers up to 65 W from either USB-C port and charges three devices at once, using PowerIQ 4.0 dynamic power distribution and ActiveShield 2.0 temperature monitoring.",
    "summaryKo": "두 USB-C 포트 중 하나에서 최대 65 W를 출력하며 3대 기기를 동시에 충전하는 콤팩트 GaN 충전기입니다. PowerIQ 4.0 동적 전력 분배와 ActiveShield 2.0 온도 감시를 지원합니다.",
    "sourceLanguage": "en",
    "specs": [
      spec("Total Output", "총 출력", "65", "W Max", "Anker 735 (A2668) Specifications"),
      spec("Ports", "포트 구성", "2 × USB-C + 1 × USB-A", "3 outputs", "Anker 735 (A2668) Specifications"),
      spec("Single USB-C Output", "USB-C 단독 출력", "5V 3A / 9V 3A / 15V 3A / 20V 3.25A", "65 W Max", "Anker 735 (A2668) User Manual"),
      spec("USB-A Output", "USB-A 출력", "4.5V 5A / 5V 4.5A / 9V 2A / 12V 1.5A", "22.5 W Max", "Anker 735 (A2668) User Manual"),
      spec("Input", "입력", "100–240 V ~ 1.8 A", "50–60 Hz", "Anker 735 (A2668) User Manual"),
      spec("Dimensions", "크기", "38 × 29 × 66", "mm", "Anker 735 (A2668) Specifications"),
      spec("Weight", "무게", "132", "g", "Anker 735 (A2668) Specifications")
    ],
    "officialPageUrl": "https://www.anker.com/products/a2668",
    "documents": [
      doc("Anker 735 Charger (A2668) User Manual", "User Manual", "EN / KO", "https://lp.ankerjapan.com/hubfs/aoos/manual/A2668Manual.pdf", "V01"),
      doc("Anker 735 Charger (A2668) Specifications", "Datasheet", "EN", "https://www.anker.com/products/a2668", "2026")
    ],
    "sourceName": "Anker Official Product Page & Manual",
    "sourceUrl": "https://www.anker.com/products/a2668",
    "licenseNote": "Two-port and three-port power splits come from the A2668 manual; output may fluctuate above 26 °C as ActiveShield 2.0 derates.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {"translatedTo": "ko", "generatedAt": "2026-11-30", "reviewStatus": "reviewed", "hasSafetyWarning": True},
    "relatedModels": ["samsung-t7-ssd-1tb", "logitech-mx-master-3s"],
    "errorCodes": [
      {"code": "Slow charging all ports", "meaningEn": "Three devices share 65 W total — unplug one for full-speed USB-C", "meaningKo": "3대 동시 사용 시 총 65 W 공유 — 하나를 분리해야 USB-C 최대 속도"},
      {"code": "Charging stops in hot car", "meaningEn": "ActiveShield 2.0 derates above 26 °C ambient", "meaningKo": "주변 26 °C 초과 시 ActiveShield 2.0이 출력을 낮춤"}
    ],
    "imageUrl": IMAGES['anker-735-charger-65w'][0],
    "imageAttribution": IMAGES['anker-735-charger-65w'][1],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": True
  },
  {
    "id": "dyson-v15-detect",
    "name": "Dyson V15 Detect Cordless Stick Vacuum (SV22)",
    "nameKo": "다이슨 V15 디텍트 무선 청소기 (SV22)",
    "manufacturer": "Dyson Technology Limited",
    "brand": "Dyson",
    "modelNumber": "V15 Detect (SV22)",
    "partNumbers": ["SV22", "V15 Detect Absolute", "V15 Detect Extra"],
    "category": "home_appliance",
    "summaryEn": "Cordless stick vacuum whose Hyperdymium motor produces 240 Air Watts, with a piezo dust sensor that counts particles up to 15,000 times a second, Fluffy Optic and Digital Motorbar cleaner heads, and up to 60 minutes of run time on one click-in battery.",
    "summaryKo": "240 AW 흡입력을 내는 하이퍼다이미움 모터와 초당 최대 15,000회 입자를 감지하는 먼지 센서, Fluffy Optic·Digital Motorbar 헤드를 갖춘 무선 스틱 청소기입니다. 클릭인 배터리 1개로 최대 60분 사용할 수 있습니다.",
    "sourceLanguage": "en",
    "specs": [
      spec("Suction Power (Boost)", "흡입력 (부스트)", "240", "AW", "Dyson V15 Detect Product Specifications"),
      spec("Maximum Run Time", "최대 사용 시간", "60", "min (Eco, hard floor)", "Dyson V15 Detect Product Specifications"),
      spec("Charge Time", "충전 시간", "4.5", "hours", "Dyson V15 Detect Product Specifications"),
      spec("Bin Volume", "먼지통 용량", "0.77", "L (0.2 gallon)", "Dyson V15 Detect Product Specifications"),
      spec("Weight", "무게", "3.1", "kg (6.83 lb)", "Dyson V15 Detect Product Specifications"),
      spec("Filtration", "여과 성능", "99.99% down to 0.3", "microns", "Dyson V15 Detect Product Specifications"),
      spec("Cyclone Count", "사이클론 수", "14", "Root Cyclone", "Dyson V15 Detect Product Specifications")
    ],
    "officialPageUrl": "https://www.dyson.com/vacuum-cleaners/cordless/v15/detect-yellow",
    "documents": [
      doc("Dyson V15 Detect User Manual & Support Guides", "User Manual", "EN", "https://www.dyson.com/support/vacuum-cleaners/cordless/v15-detect", "SV22"),
      doc("Dyson V15 Detect Safety and Compliance Information", "Safety Sheet", "EN", "https://www.dyson.co.uk/support/vacuum-cleaners/cordless/v15-detect", "SV22")
    ],
    "sourceName": "Dyson Official Product & Support Pages",
    "sourceUrl": "https://www.dyson.com/vacuum-cleaners/cordless/v15/detect-yellow",
    "licenseNote": "Run time varies by power mode, floor type and attachment; suction tested to ASTM F558-21 in Boost mode at the inlet.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {"translatedTo": "ko", "generatedAt": "2026-11-30", "reviewStatus": "reviewed", "hasSafetyWarning": True},
    "relatedModels": ["roborock-s8-pro-ultra"],
    "errorCodes": [
      {"code": "Flashing red battery light", "meaningEn": "Battery too hot or cold — let it reach room temperature and retry", "meaningKo": "배터리 과열/저온 — 상온이 될 때까지 기다린 뒤 재시도"},
      {"code": "Pulsing / no suction", "meaningEn": "Airway blocked or filter needs washing (rinse and dry 24 h)", "meaningKo": "흡입 경로 막힘 또는 필터 세척 필요 (세척 후 24시간 건조)"}
    ],
    "imageUrl": IMAGES['dyson-v15-detect'][0],
    "imageAttribution": IMAGES['dyson-v15-detect'][1],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": True
  },
  {
    "id": "roborock-s8-pro-ultra",
    "name": "Roborock S8 Pro Ultra Robot Vacuum & Mop (Self-Emptying Dock)",
    "nameKo": "로보락 S8 Pro Ultra 로봇청소기·물걸레 (자동먼지비움 도크)",
    "manufacturer": "Beijing Roborock Technology Co., Ltd.",
    "brand": "Roborock",
    "modelNumber": "S8 Pro Ultra (S81USP)",
    "partNumbers": ["S81USP", "EWFD07HRR", "EWFD08HRR"],
    "category": "home_appliance",
    "summaryEn": "Robot vacuum and sonic mop with a 6,000 Pa HyperForce suction system, dual rubber DuoRoller Riser brushes, VibraRise 2.0 mopping at up to 3,000 vibrations per minute, and a RockDock Ultra that washes the mop, refills water and empties dust for up to 7 weeks.",
    "summaryKo": "6,000 Pa 하이퍼포스 흡입과 듀얼 러버 브러시, 분당 최대 3,000회 진동의 VibraRise 2.0 물걸레를 갖춘 로봇청소기입니다. RockDock Ultra 도크가 물걸레 세척·급수·먼지 비움을 자동 처리해 최대 7주간 먼지봉투를 교체하지 않아도 됩니다.",
    "sourceLanguage": "en",
    "specs": [
      spec("Suction Power", "흡입력", "6,000", "Pa (HyperForce, Max+)", "Roborock S8 Pro Ultra Official Page"),
      spec("Battery", "배터리", "14.4 V / 5,200 mAh", "Li-ion (TYP)", "Roborock S8 Pro Ultra User Manual"),
      spec("Runtime", "사용 시간", "Up to 3", "hours", "Roborock S8 Pro Ultra Official Page"),
      spec("Charging Time", "충전 시간", "Approx. 4", "hours", "Roborock S8 Pro Ultra User Manual"),
      spec("Dustbin", "먼지통", "350", "ml", "Roborock S8 Pro Ultra Support FAQ"),
      spec("Clean Water Tank", "정수 탱크", "3.5", "L", "Roborock S8 Pro Ultra Support FAQ"),
      spec("Mop Vibration", "물걸레 진동", "Up to 3,000", "vibrations/min", "Roborock S8 Pro Ultra Official Page")
    ],
    "officialPageUrl": "https://us.roborock.com/pages/roborock-s8-pro-ultra",
    "documents": [
      doc("Roborock S8 Pro Ultra User Manual (S81USP)", "User Manual", "EN / FR", "https://support.roborock.com/hc/en-us/article_attachments/18342044174873", "2023"),
      doc("Roborock S8 Pro Ultra — Dock Specifications & FAQ", "Datasheet", "EN", "https://support.roborock.com/hc/en-us/articles/34342729254681-What-is-the-difference-among-of-S8-Pro-Ultra-S8-MaxUltra-and-S8-MaxV-Ultra", "2024")
    ],
    "sourceName": "Roborock Official Store & Support Center",
    "sourceUrl": "https://us.roborock.com/pages/roborock-s8-pro-ultra",
    "licenseNote": "Suction tested to IEC 62885-2:2016 / 5.8 in Max+ mode; emptying interval depends on usage and environment.",
    "lastVerifiedDate": "2026-11-30",
    "infoStatus": "official_verified",
    "aiTranslationMeta": {"translatedTo": "ko", "generatedAt": "2026-11-30", "reviewStatus": "reviewed", "hasSafetyWarning": True},
    "relatedModels": ["dyson-v15-detect"],
    "errorCodes": [
      {"code": "Error 8", "meaningEn": "Moisture detected in the dustbin — dry the dustbin and filter", "meaningKo": "먼지통 내 습기 감지 — 먼지통과 필터를 건조"},
      {"code": "Error 18", "meaningEn": "Dock water tank empty or not seated — refill the clean water tank", "meaningKo": "도크 정수 탱크 비었거나 장착 불량 — 정수 탱크 급수/재장착"}
    ],
    "imageUrl": IMAGES['roborock-s8-pro-ultra'][0],
    "imageAttribution": IMAGES['roborock-s8-pro-ultra'][1],
    "contributorId": "seed-curator",
    "contributorName": "82SHOPS Pilot Research",
    "isSeed": True
  }
]

for p in NEW:
    assert p['id'] not in by_id, p['id']
    by_id[p['id']] = p

ORDER = [
  'omron-e2e-x2d1-n',
  'sony-wh-1000xm5',
  'fluke-87v-multimeter',
  'dyson-v15-detect',
  'makita-dhp486z-drill',
  'samsung-t7-ssd-1tb',
  'skf-6205-2rsh',
  'roborock-s8-pro-ultra',
  'smc-sy5120-5lzd-01',
  'logitech-mx-master-3s',
  'siemens-logo8-24rce',
  'anker-735-charger-65w',
  'mitsubishi-fr-e800',
  'bosch-gll-3-80-cg',
  'keyence-iv3-g500ca',
  'keysight-dsox1204g',
  'rigol-ds1054z',
  'meanwell-lrs-350-24',
  'milwaukee-m18-fmtiw2f12',
  'hilti-te-6-a22',
  'noctua-nf-a12x25-pwm',
  'skf-6205-2z',
  'omron-e2e-x3d1-n',
]
assert sorted(ORDER) == sorted(by_id), (len(ORDER), len(by_id))
final = [by_id[i] for i in ORDER]

HEADER = '''import { ProductDossier } from '../types';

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
export const SEED_PRODUCTS: ProductDossier[] = '''

body = json.dumps(final, ensure_ascii=False, indent=2)
tail = ''';

export const SEED_PRODUCT_IDS: string[] = SEED_PRODUCTS.map((p) => p.id);

export const SEED_PRODUCT_ID_SET: ReadonlySet<string> = new Set(SEED_PRODUCT_IDS);

export const SEED_CURATOR_ID = 'seed-curator';
'''

open(SRC, 'w', encoding='utf-8').write(HEADER + body + tail)
print('wrote', SRC, len(final), 'records')
