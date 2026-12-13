# Image upload end-to-end verification

## Status: NOT RUN

The requested Q8 end-to-end test could not be completed safely in this session:

- `docs/IMAGE_DIAG.md` is not present, so the five reference images and Q8 procedure are unavailable.
- The frontend is not reachable at `127.0.0.1:5173`.
- The test account username was provided, but no password or authenticated test session was available.
- The backend responds on `127.0.0.1:8080`; it was left running and not restarted or stopped.

No upload, profile, or live image request was made. No authentication token was requested or printed.

| Check | Expected result | Result |
|---|---|---|
| Upload PNG (~50 KB) | HTTP 200; `/uploads/images/` URL | NOT RUN |
| Upload JPEG (~1.5 MB) | HTTP 200; `/uploads/images/` URL | NOT RUN |
| Upload image (~3 MB) | HTTP 200; `/uploads/images/` URL | NOT RUN |
| Upload image (~9 MB) | HTTP 200; `/uploads/images/` URL | NOT RUN |
| Upload image (~12 MB) | HTTP 413 with Vietnamese size message | NOT RUN |
| GET uploaded files via ports 8080 and 5173 | HTTP 200, `image/*`, valid signature, expected cache header | NOT RUN |
| Save and retrieve avatar | Stored URL is returned by profile GET | NOT RUN |
| Delete avatar with empty string | Avatar is cleared | NOT RUN |
| Set avatar to `data:image/png;base64,AAAA` | HTTP 400 | NOT RUN |
