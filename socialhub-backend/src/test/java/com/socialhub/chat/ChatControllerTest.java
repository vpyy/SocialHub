package com.socialhub.chat;

import com.socialhub.AbstractApiTest;
import com.socialhub.chat.document.Conversation;
import com.socialhub.chat.document.Message;
import com.socialhub.chat.repository.ConversationRepository;
import com.socialhub.chat.repository.MessageRepository;
import com.socialhub.media.service.FileStorageService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for ChatController (/api/conversations).
 *
 * <p>Key rules:
 * - Outsider cannot read/send/delete messages in another user's conversation → 403
 * - Only group admin can add/remove members (promote/demote)
 * - Unsend/delete only allowed for message sender
 * - Reaction, pin, reply
 */
class ChatControllerTest extends AbstractApiTest {

    @Autowired private ConversationRepository conversationRepository;
    @Autowired private MessageRepository messageRepository;
    @Autowired private FileStorageService fileStorageService;

    private UserTokenPair pairA;
    private UserTokenPair pairB;
    private UserTokenPair pairC; // outsider

    private Conversation conv; // conversation between A and B
    private Message msg;       // message from A in conv
    private String uploadedGroupAvatarFilename;

    @BeforeEach
    @Override
    protected void setUpBase() {
        messageRepository.deleteAll();
        conversationRepository.deleteAll();
        userRepository.deleteAll();

        pairA = createUserAndToken("chat_alice", "chat_alice@example.com");
        pairB = createUserAndToken("chat_bob", "chat_bob@example.com");
        pairC = createUserAndToken("chat_charlie", "chat_charlie@example.com"); // outsider

        conv = conversationRepository.save(Conversation.builder()
                .participantIds(new ArrayList<>(Arrays.asList(pairA.user().getId(), pairB.user().getId())))
                .isGroup(false)
                .lastMessage("Hello")
                .lastMessageAt(Instant.now())
                .createdAt(Instant.now())
                .build());

        msg = messageRepository.save(Message.builder()
                .conversationId(conv.getId())
                .senderId(pairA.user().getId())
                .content("Hello Bob!")
                .messageType("TEXT")
                .createdAt(Instant.now())
                .build());
    }

    @AfterEach
    void tearDown() {
        if (uploadedGroupAvatarFilename != null) {
            try {
                fileStorageService.deleteFile(uploadedGroupAvatarFilename, "images");
            } catch (IOException e) {
                throw new RuntimeException("Failed to clean up group avatar test upload", e);
            }
        }
        messageRepository.deleteAll();
        conversationRepository.deleteAll();
        userRepository.deleteAll();
    }

    private byte[] validPngBytes() {
        return new byte[]{
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
                0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
                0x08, 0x02, 0x00, 0x00, 0x00, (byte) 0x90, 0x77, 0x53, (byte) 0xDE,
                0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41, 0x54,
                0x08, (byte) 0xD7, 0x63, (byte) 0xF8, 0x0F, 0x00, 0x00, 0x01, 0x01, 0x00, 0x05, 0x18,
                0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, (byte) 0xAE, 0x42, 0x60, (byte) 0x82
        };
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/conversations — Get or create 1-1 conversation
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /conversations — 200 creates or returns existing 1-1 conversation")
    void createConversation_200() throws Exception {
        Map<String, String> body = Map.of("targetUserId", pairB.user().getId());

        mockMvc.perform(post("/api/conversations")
                        .header("Authorization", "Bearer " + pairA.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("POST /conversations — 401 when not authenticated")
    void createConversation_401() throws Exception {
        Map<String, String> body = Map.of("targetUserId", pairB.user().getId());

        mockMvc.perform(post("/api/conversations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("POST /conversations/{id}/avatar — valid image is saved under /uploads/images")
    void uploadGroupAvatar_validImage_200() throws Exception {
        Conversation group = conversationRepository.save(Conversation.builder()
                .participantIds(List.of(pairA.user().getId(), pairB.user().getId(), pairC.user().getId()))
                .adminIds(List.of(pairA.user().getId()))
                .isGroup(true)
                .groupName("Avatar Test")
                .createdAt(Instant.now())
                .build());
        MockMultipartFile avatar = new MockMultipartFile(
                "avatar", "avatar.png", "image/png", validPngBytes());

        mockMvc.perform(multipart("/api/conversations/" + group.getId() + "/avatar")
                        .file(avatar)
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", startsWith("/uploads/images/")));

        uploadedGroupAvatarFilename = conversationRepository.findById(group.getId()).orElseThrow()
                .getGroupAvatarUrl().substring("/uploads/images/".length());
    }

    @Test
    @DisplayName("POST /conversations/{id}/avatar — SVG renamed to JPG is rejected")
    void uploadGroupAvatar_svgRenamedJpg_400() throws Exception {
        Conversation group = conversationRepository.save(Conversation.builder()
                .participantIds(List.of(pairA.user().getId(), pairB.user().getId(), pairC.user().getId()))
                .adminIds(List.of(pairA.user().getId()))
                .isGroup(true)
                .groupName("Avatar Test")
                .createdAt(Instant.now())
                .build());
        MockMultipartFile avatar = new MockMultipartFile(
                "avatar", "avatar.jpg", "image/jpeg",
                "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>".getBytes(java.nio.charset.StandardCharsets.UTF_8));

        mockMvc.perform(multipart("/api/conversations/" + group.getId() + "/avatar")
                        .file(avatar)
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /conversations — 400 when targetUserId is blank")
    void createConversation_400() throws Exception {
        mockMvc.perform(post("/api/conversations")
                        .header("Authorization", "Bearer " + pairA.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetUserId\":\"\"}"))
                .andExpect(status().isBadRequest());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/conversations/group — Create group conversation
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /conversations/group — 201 creates group conversation with explicit groupName")
    void createGroup_201() throws Exception {
        Map<String, Object> body = Map.of(
                "groupName", "Test Group",
                "memberIds", List.of(pairB.user().getId(), pairC.user().getId())
        );

        mockMvc.perform(post("/api/conversations/group")
                        .header("Authorization", "Bearer " + pairA.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.isGroup", is(true)))
                .andExpect(jsonPath("$.data.groupName", is("Test Group")));
    }

    @Test
    @DisplayName("POST /conversations/group — 201 auto-generates groupName from member display names when empty")
    void createGroup_201_autoName() throws Exception {
        // B8: Empty groupName should be auto-generated from first 3 members' display names
        Map<String, Object> body = Map.of(
                "groupName", "",  // Empty
                "memberIds", List.of(pairB.user().getId(), pairC.user().getId())
        );

        mockMvc.perform(post("/api/conversations/group")
                        .header("Authorization", "Bearer " + pairA.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.isGroup", is(true)))
                // B8: groupName should be auto-generated from member names
                .andExpect(jsonPath("$.data.groupName", notNullValue()))
                .andExpect(jsonPath("$.data.groupName", not(emptyString())));
    }

    @Test
    @DisplayName("POST /conversations/group — 400 when less than 2 members (B8: min 2 + creator = 3 total)")
    void createGroup_400_tooFewMembers() throws Exception {
        // B8: Requires minimum 2 members + creator = 3 total
        Map<String, Object> body = Map.of(
                "groupName", "Invalid Group",
                "memberIds", List.of(pairB.user().getId())  // Only 1 member + creator = 2 total
        );

        mockMvc.perform(post("/api/conversations/group")
                        .header("Authorization", "Bearer " + pairA.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /conversations/group — 401 when not authenticated")
    void createGroup_401() throws Exception {
        Map<String, Object> body = Map.of("groupName", "Group", "memberIds", List.of(pairB.user().getId()));

        mockMvc.perform(post("/api/conversations/group")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // GET /api/conversations/{id}/messages — Get messages
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("GET /{id}/messages — 200 for participant")
    void getMessages_200() throws Exception {
        mockMvc.perform(get("/api/conversations/" + conv.getId() + "/messages")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(greaterThanOrEqualTo(1))));
    }

    @Test
    @DisplayName("GET /{id}/messages — 403 for outsider (Charlie not in conversation)")
    void getMessages_403_outsider() throws Exception {
        mockMvc.perform(get("/api/conversations/" + conv.getId() + "/messages")
                        .header("Authorization", "Bearer " + pairC.token()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /{id}/messages — 401 when not authenticated")
    void getMessages_401() throws Exception {
        mockMvc.perform(get("/api/conversations/" + conv.getId() + "/messages"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("GET /{id}/messages — 404 for non-existent conversation")
    void getMessages_404() throws Exception {
        mockMvc.perform(get("/api/conversations/000000000000000000000000/messages")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isNotFound());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /api/conversations/{id}/messages — Send message
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /{id}/messages — 201 for participant")
    void sendMessage_201() throws Exception {
        Map<String, String> body = Map.of("content", "Hi B!", "messageType", "TEXT");

        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages")
                        .header("Authorization", "Bearer " + pairB.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.content", is("Hi B!")));
    }

    @Test
    @DisplayName("POST /{id}/messages — 403 for outsider")
    void sendMessage_403_outsider() throws Exception {
        Map<String, String> body = Map.of("content", "Hack!", "messageType", "TEXT");

        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages")
                        .header("Authorization", "Bearer " + pairC.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("POST /{id}/messages — 401 when not authenticated")
    void sendMessage_401() throws Exception {
        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"hi\",\"messageType\":\"TEXT\"}"))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // DELETE /api/conversations/{id}/messages/{messageId} — Delete message
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("DELETE /{id}/messages/{msgId} — 200 for message sender")
    void deleteMessage_200() throws Exception {
        mockMvc.perform(delete("/api/conversations/" + conv.getId() + "/messages/" + msg.getId())
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("DELETE /{id}/messages/{msgId} — 403 for outsider")
    void deleteMessage_403_outsider() throws Exception {
        mockMvc.perform(delete("/api/conversations/" + conv.getId() + "/messages/" + msg.getId())
                        .header("Authorization", "Bearer " + pairC.token()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("DELETE /{id}/messages/{msgId} — 403 when B tries to delete A's message")
    void deleteMessage_403_notOwner() throws Exception {
        // B is in the conversation but A sent the message
        mockMvc.perform(delete("/api/conversations/" + conv.getId() + "/messages/" + msg.getId())
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("DELETE /{id}/messages/{msgId} — 401 when not authenticated")
    void deleteMessage_401() throws Exception {
        mockMvc.perform(delete("/api/conversations/" + conv.getId() + "/messages/" + msg.getId()))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // DELETE /api/conversations/{id}/messages/{messageId}/unsend
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("DELETE /{id}/messages/{msgId}/unsend — 200 for message sender (A unsends own msg)")
    void unsendMessage_200() throws Exception {
        mockMvc.perform(delete("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/unsend")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("DELETE /{id}/messages/{msgId}/unsend — 403 when B tries to unsend A's message")
    void unsendMessage_403_notOwner() throws Exception {
        mockMvc.perform(delete("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/unsend")
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("DELETE /{id}/messages/{msgId}/unsend — 403 for outsider")
    void unsendMessage_403_outsider() throws Exception {
        mockMvc.perform(delete("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/unsend")
                        .header("Authorization", "Bearer " + pairC.token()))
                .andExpect(status().isForbidden());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /{id}/messages/{msgId}/reactions — Add reaction
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /{id}/messages/{msgId}/reactions — 200 for participant")
    void addReaction_200() throws Exception {
        Map<String, String> body = Map.of("reaction", "👍");

        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/reactions")
                        .header("Authorization", "Bearer " + pairB.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("POST /{id}/messages/{msgId}/reactions — 403 for outsider")
    void addReaction_403_outsider() throws Exception {
        Map<String, String> body = Map.of("reaction", "👍");

        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/reactions")
                        .header("Authorization", "Bearer " + pairC.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("POST /{id}/messages/{msgId}/reactions — 401 when not authenticated")
    void addReaction_401() throws Exception {
        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/reactions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reaction\":\"👍\"}"))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /{id}/messages/{msgId}/pin — Pin message
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /{id}/messages/{msgId}/pin — 200 for participant")
    void pinMessage_200() throws Exception {
        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/pin")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("POST /{id}/messages/{msgId}/pin — 403 for outsider")
    void pinMessage_403() throws Exception {
        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/pin")
                        .header("Authorization", "Bearer " + pairC.token()))
                .andExpect(status().isForbidden());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // POST /{id}/messages/{msgId}/reply — Reply to message
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /{id}/messages/{msgId}/reply — 201 for participant")
    void replyMessage_201() throws Exception {
        Map<String, String> body = Map.of(
                "content", "This is a reply",
                "replyToMessageId", msg.getId()   // required by @NotBlank constraint
        );

        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/reply")
                        .header("Authorization", "Bearer " + pairB.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.content", is("This is a reply")));
    }

    @Test
    @DisplayName("POST /{id}/messages/{msgId}/reply — 403 for outsider")
    void replyMessage_403() throws Exception {
        // Body hợp lệ đầy đủ (có replyToMessageId) để request đi qua @Valid
        // và bị chặn bởi participant check trong service (ForbiddenException → 403)
        Map<String, String> body = Map.of(
                "content", "Hack reply!",
                "replyToMessageId", msg.getId()
        );

        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/messages/" + msg.getId() + "/reply")
                        .header("Authorization", "Bearer " + pairC.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // Group admin: promote/demote
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("POST /{id}/members/{memberId}/promote — 403 when non-admin tries to promote")
    void promote_403_nonAdmin() throws Exception {
        // Create group where A is admin
        Conversation group = conversationRepository.save(Conversation.builder()
                .participantIds(new ArrayList<>(Arrays.asList(
                        pairA.user().getId(), pairB.user().getId(), pairC.user().getId())))
                .isGroup(true)
                .groupName("Test Group")
                .adminIds(new ArrayList<>(List.of(pairA.user().getId())))
                .createdAt(Instant.now())
                .build());

        // B (not admin) tries to promote C → 403
        mockMvc.perform(post("/api/conversations/" + group.getId() + "/members/" + pairC.user().getId() + "/promote")
                        .header("Authorization", "Bearer " + pairB.token()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("POST /{id}/members/{memberId}/promote — 200 when admin promotes member")
    void promote_200_byAdmin() throws Exception {
        Conversation group = conversationRepository.save(Conversation.builder()
                .participantIds(new ArrayList<>(Arrays.asList(
                        pairA.user().getId(), pairB.user().getId())))
                .isGroup(true)
                .groupName("Test Group")
                .adminIds(new ArrayList<>(List.of(pairA.user().getId())))
                .createdAt(Instant.now())
                .build());

        // A (admin) promotes B
        mockMvc.perform(post("/api/conversations/" + group.getId() + "/members/" + pairB.user().getId() + "/promote")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("POST /{id}/members/{memberId}/promote — 401 when not authenticated")
    void promote_401() throws Exception {
        mockMvc.perform(post("/api/conversations/" + conv.getId() + "/members/" + pairB.user().getId() + "/promote"))
                .andExpect(status().isUnauthorized());
    }

    // ══════════════════════════════════════════════════════════════════════════
    // GET /api/conversations — List conversations
    // ══════════════════════════════════════════════════════════════════════════

    @Test
    @DisplayName("GET /conversations — 200 returns user's conversation list")
    void listConversations_200() throws Exception {
        mockMvc.perform(get("/api/conversations")
                        .header("Authorization", "Bearer " + pairA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
    }

    @Test
    @DisplayName("GET /conversations — 401 when not authenticated")
    void listConversations_401() throws Exception {
        mockMvc.perform(get("/api/conversations"))
                .andExpect(status().isUnauthorized());
    }
}
