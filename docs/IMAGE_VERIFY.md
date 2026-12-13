# P4 image verification — BLOCKED / CHƯA ĐẠT

## Status

Live verification was **not run**. P4 permits checks only against already-running services; neither required service is listening, and required local test inputs and an available test-account credential are missing. No service was started or stopped, no application/source files were changed, and no database or other files were modified.

## Prerequisite check

| Prerequisite | Result |
|---|---|
| `localhost:8080` (backend) | **NOT LISTENING** |
| `localhost:5173` (frontend) | **NOT LISTENING** |
| `a_50kb.png` (~50 KB) in the user's Downloads | **MISSING** |
| `b_1_5mb.jpg` (~1.5 MB) in the user's Downloads | **MISSING** |
| `c_3mb.jpg` (~3 MB) in the user's Downloads | **MISSING** |
| `d_9mb.jpg` (~9 MB) in the user's Downloads | **MISSING** |
| `e_12mb.jpg` (~12 MB) in the user's Downloads | **MISSING** |
| Migration script in the user's Downloads | **MISSING** (no file with “migration” in its filename found) |
| Test-account credential | **UNAVAILABLE** in the expected `SOCIALHUB_TEST_*` / `TEST_ACCOUNT_*` environment variables. No secret stores or credential files were searched or read. |

Image filenames and approximate sizes above follow the prior test record in `docs/IMAGE_DIAG.md`; no matching files were found recursively under Downloads.

## Live-check matrix

All rows are **NOT RUN — BLOCKED / CHƯA ĐẠT**. Since the services are unavailable, no HTTP status, response content type, image signature, or `Cache-Control` value was observed. No prior-run values are substituted for current results.

| Test input / check | Upload HTTP | GET `:8080` content type / signature | GET `:5173` content type / signature | Cache-Control | Result |
|---|---|---|---|---|---|
| `a_50kb.png` (~50 KB) | Not run | Not run | Not run | Not observed | BLOCKED |
| `b_1_5mb.jpg` (~1.5 MB) | Not run | Not run | Not run | Not observed | BLOCKED |
| `c_3mb.jpg` (~3 MB) — avatar | Not run | Not run | Not run | Not observed | BLOCKED |
| `c_3mb.jpg` (~3 MB) — cover | Not run | Not run | Not run | Not observed | BLOCKED |
| `d_9mb.jpg` (~9 MB) | Not run | Not run | Not run | Not observed | BLOCKED |
| `e_12mb.jpg` (~12 MB) | Not run | Not run | Not run | Not observed | BLOCKED |
| Profile persistence / authenticated checks | Not run | Not run | Not run | Not observed | BLOCKED |

**Overall: BLOCKED / CHƯA ĐẠT.** Repeat P4 after both services are already running and the missing test inputs, migration script, and test credential are made available.
