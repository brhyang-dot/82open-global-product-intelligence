# Ingest fixtures

Trimmed from real responses measured on **2026-12-11 (KST)** so the adapter tests
run offline. The live dry run (`npm run ingest:dry -- all`) is the check against
the current feed; these files only pin the parsing behaviour.

| File | Origin | Trim |
|---|---|---|
| `safety_gate_sample.xml` | `https://ec.europa.eu/safety-gate-alerts/api/download/weeklyReport/custom/xml/en?dateFrom=04-12-2026&dateTo=11-12-2026` (92 alerts) | header + first 3 `<notifications>` |
| `cpsc_sample.json` | `https://www.saferproducts.gov/RestWebServices/Recall?format=json` first 3 of 10,111 | unchanged |
| `openfda_device_sample.json` | `https://api.open.fda.gov/device/recall.json?limit=1` | unchanged |
| `openfda_food_sample.json` | `https://api.open.fda.gov/food/enforcement.json?limit=1` | unchanged |
| `safetykorea_board_sample.html` | `https://www.safetykorea.kr/recall/recallBoard` (10 rows/page, 433 pages) | the `<table class="tb_list">` fragment only |

Notes:
- The Safety Gate barcode `4052025855758` and the OMRON GTIN `4547648405829` both
  pass Mod-10, which is what the identifier tests assert.
- `cpsc_sample.json` is the historical case where `Products[].Model` is empty and
  the model `A3305` has to be read out of the description.
- The safetykorea rows are the source of the "기본모델/파생모델" model parsing test.
