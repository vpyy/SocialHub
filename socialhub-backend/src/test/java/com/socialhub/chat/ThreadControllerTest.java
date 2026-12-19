package com.socialhub.chat;

import com.fasterxml.jackson.databind.JsonNode;
import com.socialhub.AbstractApiTest;
import com.socialhub.chat.document.Conversation;
import com.socialhub.chat.document.Message;
import com.socialhub.chat.document.ThreadState;
import com.socialhub.chat.repository.ConversationRepository;
import com.socialhub.chat.repository.MessageRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ThreadControllerTest extends AbstractApiTest {
    @Autowired ConversationRepository conversations;
    @Autowired MessageRepository messages;
    @Autowired MongoTemplate mongo;
    UserTokenPair alice, bob, outsider;
    String cid, root, chat, detail, state;

    @BeforeEach
    void setup() {
        mongo.remove(new Query(), ThreadState.class);
        messages.deleteAll();
        conversations.deleteAll();
        alice = createUserAndToken("threadAlice", "a@example.org");
        bob = createUserAndToken("threadBob", "b@example.org");
        outsider = createUserAndToken("threadOther", "c@example.org");
        cid = conversations.save(Conversation.builder().participantIds(List.of(alice.user().getId(), bob.user().getId()))
                .lastMessage("main").createdAt(Instant.now()).build()).getId();
        root = messages.save(Message.builder().conversationId(cid).senderId(alice.user().getId())
                .messageType("TEXT").content("main").createdAt(Instant.now()).build()).getId();
        chat = "/api/conversations/" + cid + "/messages";
        detail = chat + "/" + root + "/thread";
        state = "/api/conversations/" + cid + "/threads/" + root;
    }

    private JsonNode request(UserTokenPair who, MockHttpServletRequestBuilder req, int code) throws Exception {
        if (who != null) req.header("Authorization", "Bearer " + who.token());
        var result = mockMvc.perform(req.contentType("application/json")).andExpect(status().is(code)).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsByteArray()).path("data");
    }

    private String send(UserTokenPair who, String key) throws Exception {
        return request(who, post(chat).content(objectMapper.writeValueAsString(Map.of(
                "threadRootId", root, "content", "reply", "clientMessageId", key))), 201).get("id").asText();
    }

    @Test
    void emptyRetryIsolationUnreadAndFollow() throws Exception {
        assertThat(request(alice, get(detail), 200).get("replies").size()).isZero();
        assertThat(mongo.count(new Query(), ThreadState.class)).isZero();
        String id = send(bob, "retry-1234");
        assertThat(send(bob, "retry-1234")).isEqualTo(id);
        assertThat(conversations.findById(cid).orElseThrow().getLastMessage()).isEqualTo("main");
        var main = request(alice, get(chat), 200);
        assertThat(main.get("totalElements").asInt()).isOne();
        assertThat(main.at("/content/0/thread/replyCount").asInt()).isOne();
        assertThat(request(alice, get(chat + "?after=" + root), 200).get("content").size()).isZero();
        assertThat(request(alice, get(chat + "/search?query=reply"), 200).get("totalElements").asInt()).isZero();
        request(alice, put(chat + "/read"), 200);
        assertThat(request(alice, get("/api/threads?unreadOnly=true"), 200)
                .at("/content/0/root/thread/unreadCount").asInt()).isOne();
        request(alice, put(state + "/read?lastMessageId=" + id), 200);
        assertThat(request(alice, get("/api/threads?unreadOnly=true"), 200).get("content").size()).isZero();
        request(alice, delete(state + "/follow"), 200);
        send(alice, "after-unfollow");
        assertThat(request(alice, get("/api/threads?followingOnly=true"), 200).get("content").size()).isZero();
        request(alice, put(state + "/follow"), 200);
        assertThat(request(alice, get(state.substring(0, state.lastIndexOf('/')) + "?roots=" + root), 200)
                .at("/0/following").asBoolean()).isTrue();
    }

    @Test
    void concurrentFirstRepliesPaginationQuotesAndRemoval() throws Exception {
        ExecutorService workers = Executors.newFixedThreadPool(2);
        String a, b;
        try {
            var first = workers.submit(() -> send(alice, "first-alice"));
            var second = workers.submit(() -> send(bob, "first-bob"));
            a = first.get(15, TimeUnit.SECONDS);
            b = second.get(15, TimeUnit.SECONDS);
        } finally {
            workers.shutdownNow();
        }
        var page = request(alice, get(detail + "?size=1"), 200);
        assertThat(page.at("/root/thread/replyCount").asInt()).isEqualTo(2);
        assertThat(page.get("hasMore").asBoolean()).isTrue();
        String latest = page.at("/replies/0/id").asText();
        assertThat(request(alice, get(detail + "?before=" + latest), 200).at("/replies/0/id").asText())
                .isIn(a, b).isNotEqualTo(latest);
        request(alice, post(chat).content(objectMapper.writeValueAsString(Map.of(
                "threadRootId", root, "content", "quote", "replyToMessageId", b))), 201);
        request(alice, delete(chat + "/" + b), 403);
        request(alice, delete(chat + "/" + a), 200);
        request(bob, delete(chat + "/" + b + "/unsend"), 200);
        request(alice, delete(chat + "/" + root + "/unsend"), 200);
        var open = request(bob, get(detail), 200);
        assertThat(open.at("/root/thread/replyCount").asInt()).isOne();
        assertThat(open.at("/root/isDeletedForEveryone").asBoolean()).isTrue();
        assertThat(open.at("/root/content").isMissingNode()).isTrue();
        assertThat(open.at("/replies/0/replyToMessage/content").isMissingNode()).isTrue();
    }

    @Test
    void locateRootOutsideLatestPageWithoutIncludingReplies() throws Exception {
        send(bob, "page-test");
        request(bob, post(chat).content("{\"content\":\"second\"}"), 201);
        assertThat(request(alice, get(chat + "?latest=true&size=1"), 200)
                .at("/content/0/content").asText()).isEqualTo("second");
        assertThat(request(alice, get(chat + "?anchor=" + root + "&size=1"), 200)
                .at("/content/0/id").asText()).isEqualTo(root);
    }

    @Test
    void thirdMemberCanSubscribeButLosesAccessAfterRemoval() throws Exception {
        var group = conversations.findById(cid).orElseThrow();
        group.setGroup(true);
        group.setGroupName("Planning");
        group.setAdminIds(List.of(alice.user().getId()));
        group.getParticipantIds().add(outsider.user().getId());
        conversations.save(group);
        send(bob, "hello-group");
        assertThat(request(outsider, get("/api/threads"), 200).get("content").size()).isZero();
        request(outsider, get(detail), 200);
        request(outsider, put(state + "/follow"), 200);
        send(bob, "second-group");
        assertThat(request(outsider, get("/api/threads?followingOnly=true"), 200)
                .at("/content/0/conversation/groupName").asText()).isEqualTo("Planning");
        request(alice, put("/api/conversations/" + cid).content(objectMapper.writeValueAsString(
                Map.of("removeMemberIds", List.of(outsider.user().getId())))), 200);
        request(outsider, get(detail), 403);
        assertThat(request(outsider, get("/api/threads"), 200).get("content").size()).isZero();
        request(outsider, delete(state + "/follow"), 403);
    }

    @Test
    void rejectBlockedSendersInvalidFilesAndRecalledEmptyRoots() throws Exception {
        request(alice, post(chat).content(objectMapper.writeValueAsString(Map.of("threadRootId", root,
                "attachments", List.of(Map.of("type", "IMAGE", "url", "data:text/plain,invalid"))))), 400);
        request(alice, delete(chat + "/" + root + "/unsend"), 200);
        var payload = objectMapper.writeValueAsString(Map.of("threadRootId", root, "content", "test"));
        request(bob, post(chat).content(payload), 400);
        request(alice, post("/api/users/" + bob.user().getId() + "/block"), 200);
        request(bob, get(detail), 403);
        request(bob, post(chat).content(payload), 403);
    }

    @Test
    void enforceMembershipScopeAndValidation() throws Exception {
        String id = send(alice, "test-scope");
        for (var req : List.of(get(detail), put(state + "/follow"), delete(state + "/follow"),
                put(state + "/read?lastMessageId=" + id), get("/api/conversations/" + cid + "/threads?roots=" + root))) {
            request(null, req, 401);
            request(outsider, req, 403);
        }
        request(null, get("/api/threads"), 401);
        request(outsider, post(chat).content("{\"threadRootId\":\"" + root + "\",\"content\":\"x\"}"), 403);
        request(bob, get(detail + "?size=0"), 400);
        request(bob, get("/api/threads?page=-1"), 400);
        request(bob, get(chat + "/" + id + "/thread"), 400);
        request(bob, get(chat + "/unknown/thread"), 404);
        request(bob, post(chat + "/" + id + "/pin"), 400);
        request(bob, post(chat).content("{\"replyToMessageId\":\"" + id + "\",\"content\":\"x\"}"), 400);
        var group = conversations.save(Conversation.builder().isGroup(true)
                .participantIds(List.of(bob.user().getId())).build());
        request(bob, get(detail.replace(cid, group.getId())), 404);
        request(bob, post(chat.replace(cid, group.getId()) + "/" + id + "/reactions").content("{\"reaction\":\"ok\"}"), 404);
    }
}
