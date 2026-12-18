# Ingest fixtures

Trimmed from real responses measured on **2026-12-11 (KST)** so the adapter tests
run offline. The live dry run (`npm run ingest:dry -- all`) is the check against
the current feed; these files only pin the parsing behaviour.

| File | Origin | Trim |
|---|---|---|
| `safety_gate_sample.xml` | `https://ec.europa.eu/safety-gate-alerts/api/download/weeklyReport/custom/xml/en?dateFrom=04-12-2026&dateTo=11-12-2026` (92 alerts) | header + first 3 `<notifications>` |
| `cpsc_sample.json` | `https://www.saferproducts.gov/RestWebServices/Recall?format=json` first 3 of 10,111 | unchanged |
| `openfda_device_sample.json` | `https://api.fda.gov/device/recall.json?limit=1` (was api.open.fda.gov before it stopped resolving) | unchanged |
| `openfda_food_sample.json` | `https://api.fda.gov/food/enforcement.json?limit=1` | unchanged |
| `safetykorea_board_sample.html` | `https://www.safetykorea.kr/recall/recallBoard` (10 rows/page, 433 pages) | the `<table class="tb_list">` fragment only |

Added on **2026-12-18 (KST)** for the automotive / all-category expansion:

| File | Origin | Trim |
|---|---|---|
| `nhtsa_sample.json` | `https://api.nhtsa.gov/recalls?max=100&offset=0` | four complete records: 26V818000 (V), 26T019000 (T), 26E094000 (E), 26C006000 (C) |
| `car_korea_list_sample.html` | POST `https://www.car.go.kr/ri/stat/list.do` (searchFromDate=2026-12-17, searchToDate=2026-12-18) | the count line + the five-row list |
| `car_korea_detail_sample.html` | POST `https://www.car.go.kr/ri/stat/detail.do` (recallId=6575, ctype=O) | the `stat-tit` header + the detail table |
| `canada_recalls_sample.json` | `HCRSAMOpenData.json` (open.canada.ca) | three complete records: TC 83109, Consumer product safety 83118, CFIA 83120 |
| `uk_opss_search_sample.json` | `https://www.gov.uk/api/search.json?filter_content_store_document_type=product_safety_alert_report_recall` | total + first three search results |
| `uk_opss_detail_sample.json` | `https://www.gov.uk/api/content/product-safety-alerts-reports-recalls/product-recall-yuchao-toy-soft-gun-2611-0207` | unchanged except `links` |

Notes:
- The Safety Gate barcode `4052025855758` and the OMRON GTIN `4547648405829` both
  pass Mod-10, which is what the identifier tests assert.
- `cpsc_sample.json` is the historical case where `Products[].Model` is empty and
  the model `A3305` has to be read out of the description.
- The safetykorea rows are the source of the "기본모델/파생모델" model parsing test.
