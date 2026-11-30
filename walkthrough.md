# Security Summary

**Reviewed Files**: 14 (`server.ts`, `firestore.rules`, `firebase-blueprint.json`, `src/firebase.ts`, `src/App.tsx`, `src/utils/urlSafety.ts`, `src/components/ProductDossierView.tsx`, `src/components/CompareView.tsx`, `src/components/QrShareModal.tsx`, `src/components/SourceImportView.tsx`, `src/components/ReportErrorModal.tsx`, `src/components/OwnershipClaimModal.tsx`, `src/components/KnowledgeView.tsx`, `index.html`)
**Issues Resolved**: 4

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Host Header & XML Output | `server.ts` | 159–196 | `/robots.txt` and `/sitemap.xml` built URLs directly from the request `Host` header without hostname validation or XML escaping. | Medium | Fixed | Added `getTrustedBaseUrl()` to validate hostnames strictly against a safe pattern (preferring `APP_URL`) and `escapeXml()` on every `<loc>` entry. |
| Outbound URL Fetching & Abuse Controls | `server.ts` | 41–145 | AI endpoints lacked per-IP rate limiting, strict IPv6/CGNAT address blocking for user-submitted URLs, and bounded payload sanitization on Q&A/translation inputs. | Medium | Fixed | Expanded `isSafePublicHttpUrl()` to block private/loopback/link-local IPv4 and IPv6 ranges, embedded credentials, and non-standard ports; added `aiRateLimiter` and strict field/size limits on `/api/products/*`. |
| Missing HTTP Security Headers | `server.ts` | 150–159 | Server responses omitted defensive browser headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) and exposed framework headers. | Low | Fixed | Disabled `X-Powered-By` and added baseline iframe-compatible security headers on all responses. |
| Client Outbound Link Validation | `src/components/ProductDossierView.tsx`, `src/components/CompareView.tsx` | 415, 584, 820 | External `href` links bound directly to stored URL strings without client-side scheme verification. | Medium | Fixed | Added `safeExternalHref()` in `src/utils/urlSafety.ts` restricting rendered outbound anchor links strictly to `http:` and `https:` schemes. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Gemini API Key Isolation | `server.ts`, `vite.config.ts` | `GEMINI_API_KEY` is read exclusively from server-side `process.env` and never bundled into client assets or UI. |
| Database Access Control & PII Isolation | `firestore.rules`, `firebase-blueprint.json` | Public reads are limited to non-PII `products` and `reports`; writes require verified Google sign-in, strict field allowlists, server timestamps, anti-status-escalation checks, and strict owner/admin isolation on `claims` (`contactEmail`) and `users/{uid}/saved`. |
| Safe Rendering & File Downloads | `src/components/*.tsx` | All user and dossier fields render through React text bindings (no raw HTML injection), and QR code download filenames strip special characters. |

---

## PoC Verification

### 1. Host Header & XML Character Escaping on `/sitemap.xml`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted Host Header / Unescaped XML Output |
| Impact | Medium |
| Affected File | `server.ts:159` |
| Test Scenario | Request `GET /sitemap.xml` with `Host: attacker.example"><script>alert(1)</script>` |

#### How It Was Fixed
Added `getTrustedBaseUrl()` to verify `Host` against `/^[a-zA-Z0-9.-]+(:\d{1,5})?$/` (falling back to `APP_URL` or `portal.82shops.com`) and wrapped all XML URL elements in `escapeXml()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `GET /sitemap.xml` invokes `getTrustedBaseUrl(req)`. | Header checked against strict hostname regex |
| 2 | Malicious `Host` fails regex test; helper falls back to `portal.82shops.com`. | Spoofed host discarded |
| 3 | `escapeXml(u.loc)` encodes `&`, `<`, `>`, `"`, `'`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Arbitrary characters or spoofed domains in `Host` headers can no longer alter `robots.txt` or `sitemap.xml` output.

### 2. Private Network / Link-Local URL Blocking in `/api/products/extract`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Outbound URL Validation Bypass |
| Impact | Medium |
| Affected File | `server.ts:41` |
| Test Scenario | `POST /api/products/extract` with `url: "http://[::ffff:169.254.169.254]/latest/meta-data/"` or `"http://100.64.0.1/"` |

#### How It Was Fixed
Extended `isSafePublicHttpUrl()` to reject embedded credentials, non-80/443 ports, IPv6 private/link-local/IPv4-mapped literals, and CGNAT/reserved IPv4 blocks before any Gemini `urlContext` call runs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request passes `aiRateLimiter` and enters `/api/products/extract`. | Payload reaches `isSafePublicHttpUrl(cleanUrl)` |
| 2 | `isSafePublicHttpUrl` detects IPv6 (`::ffff:...`) or CGNAT (`100.64.0.0/10`) and returns `false`. | Rejected before Gemini SDK initialization |
| 3 | Handler immediately returns HTTP `400` JSON error. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Internal, metadata, and non-public addresses are blocked before any server-side URL context retrieval occurs.

### 3. Client-Side `javascript:` URL Blocking on Outbound Dossier Links

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Link Scheme Rendering |
| Impact | Medium |
| Affected File | `src/utils/urlSafety.ts:1` |
| Test Scenario | Product record containing `officialPageUrl: "javascript:alert(document.domain)"` |

#### How It Was Fixed
Created `safeExternalHref()` which parses candidate URLs and returns `#` unless the protocol is strictly `http:` or `https:`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `ProductDossierView` passes `product.officialPageUrl` into `safeExternalHref()`. | URL parsed via `new URL()` |
| 2 | `parsed.protocol` equals `"javascript:"`, failing the `http:` / `https:` check. | Function returns `"#"` |
| 3 | Anchor renders `href="#"` without executing script. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Non-HTTP(S) URI schemes cannot execute when users click external product or document links.
