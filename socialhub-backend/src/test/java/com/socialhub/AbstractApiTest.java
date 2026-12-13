package com.socialhub;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.socialhub.auth.repository.RefreshTokenRepository;
import com.socialhub.auth.repository.VerificationTokenRepository;
import com.socialhub.auth.util.JwtTokenProvider;
import com.socialhub.user.document.User;
import com.socialhub.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

/**
 * Base class for SocialHub API integration tests.
 *
 * <p>Provides common test infrastructure:
 * - MockMvc setup with @AutoConfigureMockMvc
 * - Spring Boot test environment with random port
 * - ActiveProfiles("test") for test database configuration
 * - ObjectMapper for JSON serialization
 * - UserRepository and JwtTokenProvider for token generation
 * - Helper method to create users and tokens
 *
 * <p>All test classes should extend this base class and clean up their
 * specific repositories in @BeforeEach/@AfterEach.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
public abstract class AbstractApiTest {

    // ── Core test infrastructure ──────────────────────────────────────────────
    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    protected UserRepository userRepository;

    @Autowired
    protected JwtTokenProvider jwtTokenProvider;

    @Autowired
    protected PasswordEncoder passwordEncoder;

    @Autowired
    protected RefreshTokenRepository refreshTokenRepository;

    @Autowired
    protected VerificationTokenRepository verificationTokenRepository;

    /**
     * Mock JavaMailSender to avoid SMTP dependency in tests.
     * Tests can override specific behavior if needed.
     */
    @MockBean
    protected JavaMailSender mailSender;

    // ── Database cleanup ─────────────────────────────────────────────────────

    /**
     * Clean up auth-related collections before the test class starts.
     * This prevents stale data from previous runs.
     */
    @BeforeAll
    void cleanupAuthCollections() {
        verificationTokenRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    /**
     * Clean up user repository before each test.
     * Individual test classes should override this to add cleanup for their specific repositories.
     */
    @BeforeEach
    protected void setUpBase() {
        userRepository.deleteAll();
    }

    // ── Helper methods ───────────────────────────────────────────────────────

    /**
     * Create a user with given credentials and return both user and JWT token.
     * Default password: "Password123!"
     */
    protected UserTokenPair createUserAndToken(String username, String email) {
        return createUserAndToken(username, email, "Password123!");
    }

    /**
     * Create a user with given credentials and password, return user and JWT token.
     */
    protected UserTokenPair createUserAndToken(String username, String email, String password) {
        return createUserAndToken(username, email, password, username + " Display");
    }

    /**
     * Create a user with full details and return user and JWT token.
     */
    protected UserTokenPair createUserAndToken(String username, String email, String password, String displayName) {
        Instant now = Instant.now();
        User user = userRepository.save(User.builder()
                .username(username)
                .email(email)
                .passwordHash(passwordEncoder.encode(password))
                .displayName(displayName)
                .role("USER")
                .status("ACTIVE")
                .emailVerified(true)
                .authProvider("LOCAL")
                .createdAt(now)
                .updatedAt(now)
                .build());

        String token = jwtTokenProvider.generateToken(user.getId(), user.getUsername());

        return new UserTokenPair(user, token);
    }

    /**
     * Helper record to hold a user and their JWT token.
     */
    protected record UserTokenPair(User user, String token) {
    }
}
