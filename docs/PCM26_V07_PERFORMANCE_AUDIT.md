# PCM26 v0.7 · Index loading and offline-readiness audit

Date: 2026-12-20  
Scope: the current PCM26 static research archive on GitHub Pages. This is a measurement and architecture decision, not a claim about mobile or offline support.

## Measured authoritative index payload

Sizes are Git blob byte counts from the audited `main` tree at commit `5a739b549dd67f8e7c4c27f1231a12425eeed01f`.

| Index | Bytes | Approx. KiB |
|---|---:|---:|
| `evidence-review.json` | 18,335 | 17.91 |
| `research-history.json` | 9,420 | 9.20 |
| `research-tasks.json` | 8,652 | 8.45 |
| `research-index.json` | 8,223 | 8.03 |
| `database-field-index.json` | 7,386 | 7.21 |
| `research-graph.json` | 6,083 | 5.94 |
| `function-index.json` | 4,839 | 4.73 |
| `function-field-links.json` | 1,516 | 1.48 |
| **Total** | **74,454** | **72.71** |

Largest single index: 18,335 bytes (17.91 KiB). The complete eight-file data set is below 75 KiB before transfer compression. The current data volume does not justify pagination, a cache layer, or splitting the indexes by route. Introducing those mechanisms now would add state and failure modes without a measured payload problem.

## Offline-readiness finding

The repository contains no service-worker script, service-worker registration, or web-app manifest. GitHub Pages therefore provides the site as a normal network-served static website; offline navigation is not currently an advertised capability.

Decision: do not silently add a service worker as part of this performance pass. Offline support requires an explicit product decision about cache freshness, version invalidation, stale research records, and whether a user may mistake an old evidence index for the current one. If offline access is later requested, scope it as a separate feature with visible cache version/freshness and a reliable update path.

## Quality gate

A small CI budget check now protects the measured baseline:
- all eight authoritative JSON indexes together must remain at or below 100,000 bytes;
- no individual index may exceed 25,000 bytes;
- no service worker or manifest is introduced accidentally by this measurement-only change.

These are guardrails, not performance claims. Existing Lighthouse and live Pages Chromium checks remain the source of browser-level validation.

## Conclusion

- No pagination, lazy loading, or custom caching is warranted at the present index size.
- Offline support is not currently implemented and is deliberately deferred.
- Re-measure when the combined index payload approaches the 100 KB budget or when real usage shows slow loads; revisit offline support only with explicit freshness semantics.
