package com.socialhub.media;

import com.socialhub.AbstractApiTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for MediaController (/api/media).
 *
 * <p>Key rules (from FileValidationService):
 * - Only JPEG, PNG, WebP, GIF allowed for images (magic-byte detection via Apache Tika)
 * - SVG blocked (XSS risk) → 400
 * - Fake MIME: executable bytes renamed to .jpg → Tika detects real type → 400
 * - Oversized image: Spring multipart limit is 1MB in test config → 400 (caught by controller)
 * - Upload rate limit: 20/min per IP → 21st request returns 429
 * - Batch max 10 files
 * - Valid upload returns UUID filename in response
 * - 401 without JWT token
 */
class MediaControllerTest extends AbstractApiTest {

    private UserTokenPair userA;

    // ── Minimal valid image magic bytes ─────────────────────────────────────
    // JPEG: starts with FF D8 FF (Tika detects as image/jpeg)
    private static final byte[] VALID_JPEG_BYTES = buildJpegBytes();

    // PNG: starts with 89 50 4E 47 0D 0A 1A 0A (PNG magic)
    private static final byte[] VALID_PNG_BYTES = buildPngBytes();

    // SVG content — Tika detects as image/svg+xml → blocked
    private static final byte[] SVG_BYTES =
            "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"100\" height=\"100\"/></svg>"
                    .getBytes(StandardCharsets.UTF_8);

    // Windows PE executable magic: MZ header → Tika detects as application/x-msdownload
    private static final byte[] EXE_BYTES = buildExeBytes();

    // ── Setup ────────────────────────────────────────────────────────────────

    @BeforeEach
    @Override
    protected void setUpBase() {
        userRepository.deleteAll();
        userA = createUserAndToken("media_alice", "media_alice@example.com");
    }

    @AfterEach
    void tearDown() {
        userRepository.deleteAll();
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/media/upload — Single image upload
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /media/upload — 200 valid JPEG returns UUID filename")
    void upload_validJpeg_200() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "photo.jpg", "image/jpeg", VALID_JPEG_BYTES);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.1.1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.id", not(emptyOrNullString())))
                .andExpect(jsonPath("$.data.filename", not(emptyOrNullString())))
                .andExpect(jsonPath("$.data.url", not(emptyOrNullString())))
                .andExpect(jsonPath("$.data.url", startsWith("/uploads/images/")))
                .andExpect(jsonPath("$.data.size", greaterThan(0)));
    }

    @Test
    @DisplayName("POST /media/upload — 200 valid PNG returns UUID filename")
    void upload_validPng_200() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "image.png", "image/png", VALID_PNG_BYTES);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.1.2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.id", not(emptyOrNullString())));
    }

    @Test
    @DisplayName("POST /media/upload — 401 when not authenticated")
    void upload_401_noToken() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "photo.jpg", "image/jpeg", VALID_JPEG_BYTES);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "image")
                        .header("X-Forwarded-For", "10.100.2.1"))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/media/upload — SVG blocked
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /media/upload — 400 SVG file blocked (XSS risk)")
    void upload_svg_400() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "image.svg", "image/svg+xml", SVG_BYTES);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.3.1"))
                .andExpect(status().isBadRequest());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/media/upload — Fake MIME (exe bytes renamed to .jpg)
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /media/upload — 400 fake MIME: EXE bytes with .jpg extension")
    void upload_fakeMime_exeBytesAsJpg_400() throws Exception {
        // The file has .jpg extension and image/jpeg content-type claim,
        // but Tika reads magic bytes and detects application/x-msdownload → rejected
        MockMultipartFile file = new MockMultipartFile(
                "file", "photo.jpg", "image/jpeg", EXE_BYTES);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.4.1"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /media/upload — 400 HTML disguised as image")
    void upload_fakeMime_htmlAsJpg_400() throws Exception {
        byte[] htmlBytes = "<html><body><script>alert(1)</script></body></html>"
                .getBytes(StandardCharsets.UTF_8);
        MockMultipartFile file = new MockMultipartFile(
                "file", "photo.jpg", "image/jpeg", htmlBytes);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.4.2"))
                .andExpect(status().isBadRequest());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/media/upload — Oversized file (Spring multipart limit = 1MB in test)
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /media/upload — 400 oversized image (exceeds 10MB service limit)")
    void upload_oversized_400() throws Exception {
        // Create a 10MB + 1 byte array to exceed FileValidationService.IMAGE_MAX_SIZE = 10MB
        // Note: Spring multipart limit (1MB in test yml) is NOT enforced by MockMvc;
        // the service-level check (10MB) is what gets tested here.
        int oversize = 10 * 1024 * 1024 + 1; // 10MB + 1 byte
        byte[] bigBytes = new byte[oversize];
        // Write JPEG magic bytes at start
        System.arraycopy(VALID_JPEG_BYTES, 0, bigBytes, 0, VALID_JPEG_BYTES.length);

        MockMultipartFile file = new MockMultipartFile(
                "file", "bigphoto.jpg", "image/jpeg", bigBytes);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.5.1"))
                .andExpect(status().isBadRequest());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/media/upload — Invalid type parameter
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /media/upload — 400 invalid type parameter")
    void upload_invalidType_400() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "photo.jpg", "image/jpeg", VALID_JPEG_BYTES);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "audio")  // not a valid type
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.6.1"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /media/upload — 400 empty file")
    void upload_emptyFile_400() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "empty.jpg", "image/jpeg", new byte[0]);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.7.1"))
                .andExpect(status().isBadRequest());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/media/upload — Rate limiting (20/min per IP)
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /media/upload — 429 on 21st request within rate limit window")
    void upload_rateLimitExceeded_429() throws Exception {
        // Use a unique IP to avoid cross-test bucket reuse
        String uniqueIp = "10.200.99.1";

        // Fire 20 requests (all should succeed or fail with 400 for content reasons, not 429)
        for (int i = 0; i < 20; i++) {
            MockMultipartFile file = new MockMultipartFile(
                    "file", "photo" + i + ".jpg", "image/jpeg", VALID_JPEG_BYTES);

            mockMvc.perform(multipart("/api/media/upload")
                            .file(file)
                            .param("type", "image")
                            .header("Authorization", "Bearer " + userA.token())
                            .header("X-Forwarded-For", uniqueIp))
                    .andExpect(status().is(not(429)));
        }

        // 21st request must be rate-limited
        MockMultipartFile extraFile = new MockMultipartFile(
                "file", "extra.jpg", "image/jpeg", VALID_JPEG_BYTES);

        mockMvc.perform(multipart("/api/media/upload")
                        .file(extraFile)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", uniqueIp))
                .andExpect(status().isTooManyRequests());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/media/upload/batch — Batch upload
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /media/upload/batch — 200 uploads multiple images")
    void batchUpload_200() throws Exception {
        MockMultipartFile file1 = new MockMultipartFile(
                "files", "photo1.jpg", "image/jpeg", VALID_JPEG_BYTES);
        MockMultipartFile file2 = new MockMultipartFile(
                "files", "photo2.jpg", "image/jpeg", VALID_JPEG_BYTES);

        mockMvc.perform(multipart("/api/media/upload/batch")
                        .file(file1)
                        .file(file2)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.8.1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data", hasSize(2)));
    }

    @Test
    @DisplayName("POST /media/upload/batch — 401 when not authenticated")
    void batchUpload_401() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "files", "photo.jpg", "image/jpeg", VALID_JPEG_BYTES);

        mockMvc.perform(multipart("/api/media/upload/batch")
                        .file(file)
                        .param("type", "image")
                        .header("X-Forwarded-For", "10.100.9.1"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("POST /media/upload/batch — 400 more than 10 files")
    void batchUpload_tooManyFiles_400() throws Exception {
        // Build multipart request with 11 files
        var requestBuilder = multipart("/api/media/upload/batch");
        for (int i = 0; i < 11; i++) {
            requestBuilder = requestBuilder.file(new MockMultipartFile(
                    "files", "photo" + i + ".jpg", "image/jpeg", VALID_JPEG_BYTES));
        }

        mockMvc.perform(requestBuilder
                        .param("type", "image")
                        .header("Authorization", "Bearer " + userA.token())
                        .header("X-Forwarded-For", "10.100.10.1"))
                .andExpect(status().isBadRequest());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // Helper: build valid image magic bytes
    // ══════════════════════════════════════════════════════════════════════════

    /**
     * Builds a minimal valid JPEG byte array.
     * JPEG files start with FF D8 FF followed by marker segment.
     * We include a minimal but Tika-detectable JPEG structure.
     */
    private static byte[] buildJpegBytes() {
        // SOI marker + APP0 marker (JFIF minimal header)
        return new byte[]{
                (byte) 0xFF, (byte) 0xD8,                     // SOI
                (byte) 0xFF, (byte) 0xE0,                     // APP0
                0x00, 0x10,                                    // length = 16
                0x4A, 0x46, 0x49, 0x46, 0x00,                 // "JFIF\0"
                0x01, 0x01,                                    // version 1.1
                0x00,                                          // aspect ratio units
                0x00, 0x01, 0x00, 0x01,                       // X/Y density = 1
                0x00, 0x00,                                    // thumbnail size = 0
                (byte) 0xFF, (byte) 0xD9                      // EOI
        };
    }

    /**
     * Builds a minimal valid PNG byte array.
     * PNG files start with the 8-byte PNG signature.
     */
    private static byte[] buildPngBytes() {
        return new byte[]{
                (byte) 0x89, 0x50, 0x4E, 0x47,  // PNG magic
                0x0D, 0x0A, 0x1A, 0x0A,          // rest of PNG signature
                0x00, 0x00, 0x00, 0x0D,          // IHDR length = 13
                0x49, 0x48, 0x44, 0x52,          // "IHDR"
                0x00, 0x00, 0x00, 0x01,          // width = 1
                0x00, 0x00, 0x00, 0x01,          // height = 1
                0x08, 0x02,                       // 8-bit depth, RGB
                0x00, 0x00, 0x00,                 // compression/filter/interlace
                (byte) 0x90, 0x77, 0x53, (byte) 0xDE, // CRC
                0x00, 0x00, 0x00, 0x0C,          // IDAT length = 12
                0x49, 0x44, 0x41, 0x54,          // "IDAT"
                0x08, (byte) 0xD7, 0x63, (byte) 0xF8, 0x0F, 0x00, 0x00, 0x01, // minimal compressed data
                0x01, 0x00, 0x05, 0x18,          // CRC
                0x00, 0x00, 0x00, 0x00,          // IEND length = 0
                0x49, 0x45, 0x4E, 0x44,          // "IEND"
                (byte) 0xAE, 0x42, 0x60, (byte) 0x82  // CRC
        };
    }

    /**
     * Builds a Windows PE executable header (MZ magic).
     * Tika detects this as application/x-msdownload, which is not an allowed image type.
     */
    private static byte[] buildExeBytes() {
        byte[] exe = new byte[128];
        exe[0] = 0x4D; // 'M'
        exe[1] = 0x5A; // 'Z'  → MZ magic = Windows PE / DOS executable
        exe[2] = (byte) 0x90;
        exe[3] = 0x00;
        // Fill rest with zeros
        return exe;
    }
}
