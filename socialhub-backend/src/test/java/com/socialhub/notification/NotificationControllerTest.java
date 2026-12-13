package com.socialhub.notification;

import com.socialhub.AbstractApiTest;
import com.socialhub.notification.document.Notification;
import com.socialhub.notification.repository.NotificationRepository;
import com.socialhub.post.document.Post;
import com.socialhub.post.repository.PostRepository;
import com.socialhub.social.repository.CommentRepository;
import com.socialhub.social.repository.LikeRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import java.time.Instant;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for NotificationController (/api/notifications).
 *
 * <p>Key rules:
 * - User can only see their own notifications → outsider gets empty list / no cross-access
 * - Unread count returns correct number
 * - Read-all marks all as read
 * - Notifications created by post interactions are persisted and counted as unread
 */
class NotificationControllerTest extends AbstractApiTest {

    @Autowired private NotificationRepository notificationRepository;
    @Autowired private PostRepository postRepository;
    @Autowired private LikeRepository likeRepository;
    @Autowired private CommentRepository commentRepository;

    private UserTokenPair pairA;
    private UserTokenPair pairB;
    private Post post;

    @BeforeEach
    @Override
    protected void setUpBase() {
        notificationRepository.deleteAll();
        likeRepository.deleteAll();
        commentRepository.deleteAll();
        postRepository.deleteAll();
        userRepository.deleteAll();

        pairA = createUserAndToken("notif_alice", "notif_alice@example.com");
        pairB = createUserAndToken("notif_bob", "notif_bob@example.com");

        // Seed a post for pairA to reference in notifications
        post = postRepository.save(Post.builder()
                .authorId(pairA.user().getId())
                .content("Alice's post")
                .visibility("PUBLIC")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build());

        // Seed notifications for pairA
        notificationRepository.save(Notification.builder()
                .recipientId(pairA.user().getId())
                .actorId(pairB.user().getId())
                .type("LIKE")
                .postId(post.getId())
                .isRead(false)
                .createdAt(Instant.now())
                .build());

        notificationRepository.save(Notification.builder()
                .recipientId(pairA.user().getId())
                .actorId(pairB.user().getId())
                .type("FOLLOW")
                .isRead(false)
                .createdAt(Instant.now().minusSeconds(60))
                .build());

        notificationRepository.save(Notification.builder()
                .recipientId(pairA.user().getId())
                .actorId(pairB.user().getId())
                .type("COMMENT")
                .postId(post.getId())
                .isRead(true) // already read
                .createdAt(Instant.now().minusSeconds(120))
                .build());
    }

    @AfterEach
    void tearDown() {
        notificationRepository.deleteAll();
        likeRepository.deleteAll();
        commentRepository.deleteAll();
        postRepository.deleteAll();
        userRepository.deleteAll();
    }

    // ══════════════════════════════════════════════════════════════════════════
    // GET /api/notifications — Paginated list
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("GET /notifications — 200 returns user's notifications")
    void getNotifications_200() throws Exception {
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.content", hasSize(3)));
    }

    @Test
    @DisplayName("GET /notifications — 401 when not authenticated")
    void getNotifications_401() throws Exception {
        mockMvc.perform(get("/api/notifications"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("GET /notifications — returns empty list for user with no notifications")
    void getNotifications_emptyForNewUser() throws Exception {
        // pairB has no notifications seeded
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(0)));
    }

    @Test
    @DisplayName("GET /notifications — user B cannot see user A's notifications")
    void getNotifications_userBSeesOwnOnly() throws Exception {
        // B should get 0 notifications (all were seeded for A)
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(0)));
    }

    // ══════════════════════════════════════════════════════════════════════════
    // GET /api/notifications/unread-count
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("GET /notifications/unread-count — 200 returns correct unread count")
    void unreadCount_200() throws Exception {
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                // Seeded 2 unread (LIKE and FOLLOW), 1 read (COMMENT)
                .andExpect(jsonPath("$.data.count", is(2)));
    }

    @Test
    @DisplayName("GET /notifications/unread-count — 0 for user with no notifications")
    void unreadCount_zeroForNewUser() throws Exception {
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count", is(0)));
    }

    @Test
    @DisplayName("GET /notifications/unread-count — 401 when not authenticated")
    void unreadCount_401() throws Exception {
        mockMvc.perform(get("/api/notifications/unread-count"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Liking another user's post creates an unread notification")
    void likeCreatesUnreadNotification() throws Exception {
        mockMvc.perform(post("/api/posts/" + post.getId() + "/like")
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count", is(3)));

        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].type", is("LIKE")))
                .andExpect(jsonPath("$.data.content[0].actorId", is(pairB.user().getId())))
                .andExpect(jsonPath("$.data.content[0].postId", is(post.getId())));
    }

    @Test
    @DisplayName("Self-likes and unlikes do not add unread notifications")
    void selfLikeAndUnlikeDoNotCreateUnreadNotifications() throws Exception {
        mockMvc.perform(post("/api/posts/" + post.getId() + "/like")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count", is(2)));

        mockMvc.perform(post("/api/posts/" + post.getId() + "/like")
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/posts/" + post.getId() + "/like")
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count", is(3)));
    }

    @Test
    @DisplayName("Commenting on another user's post creates an unread notification")
    void commentCreatesUnreadNotification() throws Exception {
        mockMvc.perform(post("/api/posts/" + post.getId() + "/comments")
                        .header("Authorization", "Bearer " + pairB.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                java.util.Map.of("content", "Nice post!"))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count", is(3)));

        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].type", is("COMMENT")))
                .andExpect(jsonPath("$.data.content[0].actorId", is(pairB.user().getId())))
                .andExpect(jsonPath("$.data.content[0].postId", is(post.getId())));
    }

    // ══════════════════════════════════════════════════════════════════════════
    // PUT /api/notifications/read-all — Mark all as read
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("PUT /notifications/read-all — 200 marks all as read")
    void readAll_200() throws Exception {
        mockMvc.perform(put("/api/notifications/read-all")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));

        // After read-all, unread count should be 0
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count", is(0)));
    }

    @Test
    @DisplayName("PUT /notifications/read-all — 401 when not authenticated")
    void readAll_401() throws Exception {
        mockMvc.perform(put("/api/notifications/read-all"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("PUT /notifications/read-all — only marks current user's notifications")
    void readAll_doesNotAffectOtherUsers() throws Exception {
        // Add a notification for B
        notificationRepository.save(Notification.builder()
                .recipientId(pairB.user().getId())
                .actorId(pairA.user().getId())
                .type("FOLLOW")
                .isRead(false)
                .createdAt(Instant.now())
                .build());

        // A reads all
        mockMvc.perform(put("/api/notifications/read-all")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk());

        // B's unread count should still be 1
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count", is(1)));
    }

    // ══════════════════════════════════════════════════════════════════════════
    // PUT /api/notifications/{id}/read — Mark single notification as read
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("PUT /notifications/{id}/read — 200 marks specific notification as read")
    void readOne_200() throws Exception {
        Notification unreadNotif = notificationRepository
                .findByRecipientIdOrderByCreatedAtDesc(
                        pairA.user().getId(),
                        org.springframework.data.domain.PageRequest.of(0, 10))
                .getContent().stream()
                .filter(n -> !n.isRead())
                .findFirst()
                .orElseThrow();

        mockMvc.perform(put("/api/notifications/" + unreadNotif.getId() + "/read")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("PUT /notifications/{id}/read — 401 when not authenticated")
    void readOne_401() throws Exception {
        mockMvc.perform(put("/api/notifications/someId/read"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("PUT /notifications/{id}/read — 200 silently ignores non-existent notification (no throw)")
    void readOne_nonExistent_200() throws Exception {
        // markOneRead uses ifPresent - does not throw on missing id
        mockMvc.perform(put("/api/notifications/000000000000000000000000/read")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk());
    }
}
