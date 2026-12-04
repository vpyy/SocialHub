package com.socialhub.auth.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.socialhub.auth.model.RefreshToken;
import com.socialhub.auth.model.VerificationToken;
import com.socialhub.auth.repository.RefreshTokenRepository;
import com.socialhub.auth.repository.VerificationTokenRepository;
import com.socialhub.auth.util.JwtTokenProvider;
import com.socialhub.user.document.User;
import com.socialhub.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doNothing;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for AuthController.
 *
 * <p>Covers: register, login, refresh, logout, logout-all, sessions,
 * DELETE /sessions/{id}, forgot-password, reset-password.
 *
 * <p>Each endpoint: happy path, 401, 400 and/or 404 as applicable.
 * Login also tests 429 (rate-limit).
 *
 * <p>Uses: local MongoDB (socialhub_test), @ActiveProfiles("test"),
 * JavaMailSender mocked to avoid SMTP dependency.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class AuthControllerTest {

    // ── base path ─────────────────────────────────────────────────────────────
    private static final String BASE = "/api/auth";

    // ── collaborators ─────────────────────────────────────────────────────────
    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper mapper;
    @Autowired private UserRepository userRepository;
    @Autowired private RefreshTokenRepository refreshTokenRepository;
    @Autowired private VerificationTokenRepository verificationTokenRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenProvider jwtTokenProvider;

    /**
     * Mock the mail sender so no real SMTP connection is needed.
     * MockBean replaces the bean in the context, so EmailService will use it.
     */
    @MockBean
    private JavaMailSender mailSender;

    // ── fixtures ──────────────────────────────────────────────────────────────
    private User user;          // an ACTIVE user with known password
    private String accessToken; // valid JWT for `user`

    static final String RAW_PASSWORD = "Password123!";

    // ── lifecycle ─────────────────────────────────────────────────────────────

    @BeforeAll
    void cleanupDatabase() {
        // Drop all collections before test class starts to remove stale data from previous runs
        verificationTokenRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    @BeforeEach
    void setUp() {
        // Clean slate before every test
        verificationTokenRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();

        // Silence mail sender
        doNothing().when(mailSender).send(any(org.springframework.mail.SimpleMailMessage.class));
        try {
            jakarta.mail.internet.MimeMessage mimeMsg =
                    new jakarta.mail.internet.MimeMessage((jakarta.mail.Session) null);
            org.mockito.Mockito.when(mailSender.createMimeMessage()).thenReturn(mimeMsg);
            doNothing().when(mailSender).send(any(jakarta.mail.internet.MimeMessage.class));
        } catch (Exception ignored) {
            // ignore in setup
        }

        Instant now = Instant.now();
        user = userRepository.save(User.builder()
                .username("authtestuser")
                .email("authtest@example.com")
                .passwordHash(passwordEncoder.encode(RAW_PASSWORD))
                .displayName("Auth Test User")
                .role("USER")
                .status("ACTIVE")
                .emailVerified(true)
                .authProvider("LOCAL")
                .createdAt(now)
                .updatedAt(now)
                .build());

        accessToken = jwtTokenProvider.generateToken(user.getId(), user.getUsername());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/auth/register
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /register — 201 with valid payload")
    void register_happyPath() throws Exception {
        Map<String, String> body = Map.of(
                "displayName", "New User",
                "email", "newuser@example.com",
                "password", "Secure1234!"
        );

        mockMvc.perform(post(BASE + "/register")
                        .header("X-Forwarded-For", "10.0.6.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.username", notNullValue()))
                .andExpect(jsonPath("$.data.email", is("newuser@example.com")));
    }

    @Test
    @DisplayName("POST /register — 400 when email is blank")
    void register_missingEmail_400() throws Exception {
        Map<String, String> body = Map.of(
                "displayName", "Bad User",
                "password", "Secure1234!"
        );

        mockMvc.perform(post(BASE + "/register")
                        .header("X-Forwarded-For", "10.0.6.2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /register — 400 when password too short (< 8 chars)")
    void register_shortPassword_400() throws Exception {
        Map<String, String> body = Map.of(
                "displayName", "Bad User",
                "email", "short@example.com",
                "password", "abc"
        );

        mockMvc.perform(post(BASE + "/register")
                        .header("X-Forwarded-For", "10.0.6.3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /register — 400 when email already exists")
    void register_duplicateEmail_400() throws Exception {
        Map<String, String> body = Map.of(
                "displayName", "Dup User",
                "email", "authtest@example.com", // already in DB from setUp
                "password", "Password123!"
        );

        mockMvc.perform(post(BASE + "/register")
                        .header("X-Forwarded-For", "10.0.6.4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/auth/login
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /login — 200 and returns access token + sets cookie")
    void login_happyPath() throws Exception {
        Map<String, String> body = Map.of(
                "emailOrUsername", "authtest@example.com",
                "password", RAW_PASSWORD
        );

        mockMvc.perform(post(BASE + "/login")
                        .header("X-Forwarded-For", "10.0.3.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.token", notNullValue()))
                .andExpect(jsonPath("$.data.tokenType", is("Bearer")))
                .andExpect(jsonPath("$.data.user.email", is("authtest@example.com")))
                .andExpect(cookie().exists("refreshToken"))
                .andExpect(cookie().httpOnly("refreshToken", true));
    }

    @Test
    @DisplayName("POST /login — 401 for wrong password")
    void login_wrongPassword_401() throws Exception {
        Map<String, String> body = Map.of(
                "emailOrUsername", "authtest@example.com",
                "password", "WrongPassword!"
        );

        mockMvc.perform(post(BASE + "/login")
                        .header("X-Forwarded-For", "10.0.3.2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("POST /login — 404 for unknown email/username")
    void login_unknownUser_404() throws Exception {
        Map<String, String> body = Map.of(
                "emailOrUsername", "nobody@example.com",
                "password", "Password123!"
        );

        mockMvc.perform(post(BASE + "/login")
                        .header("X-Forwarded-For", "10.0.3.3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("POST /login — 400 when payload missing fields")
    void login_missingFields_400() throws Exception {
        mockMvc.perform(post(BASE + "/login")
                        .header("X-Forwarded-For", "10.0.3.4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /login — 429 after exceeding 5 requests per minute")
    void login_rateLimitExceeded_429() throws Exception {
        Map<String, String> body = Map.of(
                "emailOrUsername", "ratelimit_trigger_unique@example.com",
                "password", "Whatever1!"
        );

        // Use a unique IP via X-Forwarded-For so we don't interfere with other tests
        String uniqueIp = "10.0.99.1";

        // First 5 attempts are consumed (they return 404 because user doesn't exist — that's fine)
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post(BASE + "/login")
                            .header("X-Forwarded-For", uniqueIp)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(mapper.writeValueAsString(body)));
        }

        // 6th attempt must be rate-limited
        mockMvc.perform(post(BASE + "/login")
                        .header("X-Forwarded-For", uniqueIp)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isTooManyRequests());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/auth/refresh
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /refresh — 200 and rotates token when cookie is valid")
    void refresh_happyPath() throws Exception {
        // Log in to get a real refresh-token cookie
        Map<String, String> loginBody = Map.of(
                "emailOrUsername", "authtest@example.com",
                "password", RAW_PASSWORD
        );
        MvcResult loginResult = mockMvc.perform(post(BASE + "/login")
                        .header("X-Forwarded-For", "10.0.4.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(loginBody)))
                .andExpect(status().isOk())
                .andReturn();

        String refreshTokenValue = loginResult.getResponse().getCookie("refreshToken").getValue();

        mockMvc.perform(post(BASE + "/refresh")
                        .cookie(new MockCookie("refreshToken", refreshTokenValue)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.accessToken", notNullValue()));
    }

    @Test
    @DisplayName("POST /refresh — 401 when no cookie present")
    void refresh_noCookie_401() throws Exception {
        mockMvc.perform(post(BASE + "/refresh"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("POST /refresh — 401 for invalid/unknown refresh token")
    void refresh_invalidToken_401() throws Exception {
        mockMvc.perform(post(BASE + "/refresh")
                        .cookie(new MockCookie("refreshToken", "invalid-token-value")))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/auth/logout
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /logout — 200 for authenticated user and clears cookie")
    void logout_happyPath() throws Exception {
        mockMvc.perform(post(BASE + "/logout")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(cookie().maxAge("refreshToken", 0));
    }

    @Test
    @DisplayName("POST /logout — 401 without token")
    void logout_noToken_401() throws Exception {
        mockMvc.perform(post(BASE + "/logout"))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/auth/logout-all
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /logout-all — 200 and revokes all sessions")
    void logoutAll_happyPath() throws Exception {
        Map<String, Boolean> body = Map.of("exceptCurrent", false);

        mockMvc.perform(post(BASE + "/logout-all")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("POST /logout-all — 200 keeping current session when exceptCurrent=true")
    void logoutAll_exceptCurrent() throws Exception {
        // Login to establish a real session with a session ID in the token
        Map<String, String> loginBody = Map.of(
                "emailOrUsername", "authtest@example.com",
                "password", RAW_PASSWORD
        );
        MvcResult loginResult = mockMvc.perform(post(BASE + "/login")
                        .header("X-Forwarded-For", "10.0.5.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(loginBody)))
                .andExpect(status().isOk())
                .andReturn();

        String token = mapper.readTree(loginResult.getResponse().getContentAsString())
                .at("/data/token").asText();

        Map<String, Boolean> body = Map.of("exceptCurrent", true);

        mockMvc.perform(post(BASE + "/logout-all")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("POST /logout-all — 401 without token")
    void logoutAll_noToken_401() throws Exception {
        mockMvc.perform(post(BASE + "/logout-all")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"exceptCurrent\":false}"))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // GET /api/auth/sessions
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("GET /sessions — 200 returns session list for authenticated user")
    void getSessions_happyPath() throws Exception {
        mockMvc.perform(get(BASE + "/sessions")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data", notNullValue()));
    }

    @Test
    @DisplayName("GET /sessions — 401 without token")
    void getSessions_noToken_401() throws Exception {
        mockMvc.perform(get(BASE + "/sessions"))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // DELETE /api/auth/sessions/{sessionId}
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("DELETE /sessions/{id} — 200 for own session")
    void deleteSession_happyPath() throws Exception {
        // Create a session in DB owned by `user`
        RefreshToken session = refreshTokenRepository.save(RefreshToken.builder()
                .userId(user.getId())
                .tokenHash("hash-delete-test")
                .browser("Chrome")
                .os("Windows")
                .userAgent("Mozilla/5.0")
                .ip("127.0.0.1")
                .createdAt(Instant.now())
                .lastUsedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(604800))
                .revoked(false)
                .build());

        mockMvc.perform(delete(BASE + "/sessions/" + session.getId())
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("DELETE /sessions/{id} — 403 for session owned by another user")
    void deleteSession_otherUser_403() throws Exception {
        // Create a second user and a session for them
        User otherUser = userRepository.save(User.builder()
                .username("otherauthuser99")
                .email("other-auth99@example.com")
                .passwordHash(passwordEncoder.encode("Password123!"))
                .displayName("Other Auth User")
                .role("USER")
                .status("ACTIVE")
                .emailVerified(true)
                .authProvider("LOCAL")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build());

        RefreshToken otherSession = refreshTokenRepository.save(RefreshToken.builder()
                .userId(otherUser.getId())
                .tokenHash("hash-other-user")
                .browser("Firefox")
                .os("Linux")
                .userAgent("Mozilla/5.0")
                .ip("127.0.0.2")
                .createdAt(Instant.now())
                .lastUsedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(604800))
                .revoked(false)
                .build());

        // Try to delete other user's session using `user`'s token
        mockMvc.perform(delete(BASE + "/sessions/" + otherSession.getId())
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("DELETE /sessions/{id} — 403 for non-existent session")
    void deleteSession_nonExistent_403() throws Exception {
        // A non-existent ID returns 403 (ownership check fails — doc is null)
        mockMvc.perform(delete(BASE + "/sessions/000000000000000000000000")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("DELETE /sessions/{id} — 401 without token")
    void deleteSession_noToken_401() throws Exception {
        mockMvc.perform(delete(BASE + "/sessions/someid"))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/auth/forgot-password
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /forgot-password — 200 for known email (no user enumeration)")
    void forgotPassword_knownEmail_200() throws Exception {
        Map<String, String> body = Map.of("email", "authtest@example.com");

        mockMvc.perform(post(BASE + "/forgot-password")
                        .header("X-Forwarded-For", "10.0.2.1") // unique IP to avoid rate limit
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("POST /forgot-password — 200 for unknown email (no user enumeration)")
    void forgotPassword_unknownEmail_200() throws Exception {
        Map<String, String> body = Map.of("email", "nobody@example.com");

        // Always returns 200 to prevent user enumeration
        mockMvc.perform(post(BASE + "/forgot-password")
                        .header("X-Forwarded-For", "10.0.2.2") // unique IP to avoid rate limit
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("POST /forgot-password — 400 for invalid email format")
    void forgotPassword_invalidEmail_400() throws Exception {
        Map<String, String> body = Map.of("email", "not-an-email");

        mockMvc.perform(post(BASE + "/forgot-password")
                        .header("X-Forwarded-For", "10.0.2.3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /forgot-password — 400 when email field is blank")
    void forgotPassword_blankEmail_400() throws Exception {
        mockMvc.perform(post(BASE + "/forgot-password")
                        .header("X-Forwarded-For", "10.0.2.4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"\"}"))
                .andExpect(status().isBadRequest());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/auth/reset-password
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /reset-password — 200 with valid token and new password")
    void resetPassword_happyPath() throws Exception {
        // Insert a valid PASSWORD_RESET token into the DB
        String rawToken = generateRawToken();
        String tokenHash = hashToken(rawToken);

        verificationTokenRepository.save(VerificationToken.builder()
                .userId(user.getId())
                .type(VerificationToken.TokenType.PASSWORD_RESET)
                .tokenHash(tokenHash)
                .createdAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(1800))
                .used(false)
                .build());

        Map<String, String> body = Map.of(
                "token", rawToken,
                "newPassword", "NewPassword456!"
        );

        mockMvc.perform(post(BASE + "/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("POST /reset-password — 400 for invalid/unknown token")
    void resetPassword_invalidToken_400() throws Exception {
        Map<String, String> body = Map.of(
                "token", "invalid-token-that-does-not-exist",
                "newPassword", "NewPassword456!"
        );

        mockMvc.perform(post(BASE + "/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /reset-password — 400 for expired token")
    void resetPassword_expiredToken_400() throws Exception {
        String rawToken = generateRawToken();
        String tokenHash = hashToken(rawToken);

        verificationTokenRepository.save(VerificationToken.builder()
                .userId(user.getId())
                .type(VerificationToken.TokenType.PASSWORD_RESET)
                .tokenHash(tokenHash)
                .createdAt(Instant.now().minusSeconds(3600))
                .expiresAt(Instant.now().minusSeconds(1800)) // already expired
                .used(false)
                .build());

        Map<String, String> body = Map.of(
                "token", rawToken,
                "newPassword", "NewPassword456!"
        );

        mockMvc.perform(post(BASE + "/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /reset-password — 400 when token already used")
    void resetPassword_usedToken_400() throws Exception {
        String rawToken = generateRawToken();
        String tokenHash = hashToken(rawToken);

        verificationTokenRepository.save(VerificationToken.builder()
                .userId(user.getId())
                .type(VerificationToken.TokenType.PASSWORD_RESET)
                .tokenHash(tokenHash)
                .createdAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(1800))
                .used(true)
                .usedAt(Instant.now().minusSeconds(60))
                .build());

        Map<String, String> body = Map.of(
                "token", rawToken,
                "newPassword", "NewPassword456!"
        );

        mockMvc.perform(post(BASE + "/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /reset-password — 400 when new password is too short")
    void resetPassword_shortPassword_400() throws Exception {
        Map<String, String> body = Map.of(
                "token", "sometoken",
                "newPassword", "short"
        );

        mockMvc.perform(post(BASE + "/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /reset-password — 400 when token field is blank")
    void resetPassword_blankToken_400() throws Exception {
        Map<String, String> body = Map.of(
                "token", "",
                "newPassword", "NewPassword456!"
        );

        mockMvc.perform(post(BASE + "/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // Helpers
    // ══════════════════════════════════════════════════════════════════════════

    /** Generate a URL-safe random token (mirrors EmailVerificationService.generateToken). */
    private String generateRawToken() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** SHA-256 hash to match EmailVerificationService.hashToken. */
    private String hashToken(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(hash);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
