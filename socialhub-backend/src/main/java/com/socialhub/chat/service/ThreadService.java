package com.socialhub.chat.service;

import com.socialhub.chat.document.*;
import com.socialhub.chat.dto.*;
import com.socialhub.chat.repository.*;
import com.socialhub.common.exception.*;
import com.socialhub.notification.service.NotificationService;
import com.socialhub.user.document.User;
import com.socialhub.user.repository.BlockRepository;
import com.socialhub.user.repository.UserRepository;
import com.socialhub.user.service.BlockService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.*;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.springframework.data.mongodb.core.query.Criteria.where;
import static org.springframework.data.mongodb.core.query.Query.query;

@Service
@RequiredArgsConstructor
public class ThreadService {
    @org.springframework.beans.factory.annotation.Value("${file.upload.base-url:/uploads}")
    private String uploadBase;
    private final MessageRepository messages;
    private final ConversationRepository conversations;
    private final UserConversationSettingsRepository settings;
    private final BlockService blocks;
    private final BlockRepository blockRepository;
    private final UserRepository users;
    private final MessageMapper mapper;
    private final ThreadActivity activity;
    private final MongoTemplate mongo;
    private final SimpMessagingTemplate broker;
    private final NotificationService notifications;

    public record Detail(MessageDto root, List<MessageDto> replies, boolean hasMore) {}
    public record Item(ConversationDto conversation, MessageDto root, MessageDto latest) {}
    public record Inbox(List<Item> content, boolean hasMore) {}

    void validateMedia(String url) {
        if (!url.startsWith(uploadBase + "/") || url.contains("..") || url.contains("\\")
                || url.length() > 2048) throw new ValidationException("Invalid upload URL");
    }

    void revoke(String cid, String userId) {
        signal(userId, cid, null, "thread:revoked", null, null);
    }

    Conversation member(String cid, String uid) {
        Conversation conv = conversations.findById(cid)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(uid)) throw new ForbiddenException("Access denied");
        checkBlock(conv, uid);
        return conv;
    }

    void checkBlock(Conversation conv, String uid) {
        if (!conv.isGroup() && conv.getParticipantIds().stream().anyMatch(id ->
                !id.equals(uid) && blocks.isBlockedBidirectional(uid, id)))
            throw new ForbiddenException("Conversation blocked");
    }

    private Message scoped(String cid, String id, String uid) {
        Message row = messages.findById(id).filter(m -> cid.equals(m.getConversationId()))
                .orElseThrow(() -> new ResourceNotFoundException("Message not found"));
        if (cleared(settings.findByUserIdAndConversationId(uid, cid).orElse(null), row.getCreatedAt()))
            throw new ForbiddenException("History cleared");
        return row;
    }

    private boolean cleared(UserConversationSettings s, Instant created) {
        return s != null && s.getClearedBefore() != null && !created.isAfter(s.getClearedBefore());
    }

    void requireMain(Message row) {
        if (row.getThreadRootId() != null) throw new ValidationException("Expected a main message");
    }

    Message root(String cid, String id, String uid) {
        Message root = scoped(cid, id, uid);
        requireMain(root);
        return root;
    }

    Message mutable(String cid, String id, String uid) {
        member(cid, uid);
        Message row = scoped(cid, id, uid);
        if (row.isDeletedForEveryone()) throw new ValidationException("Message recalled");
        if (row.getThreadRootId() != null) root(cid, row.getThreadRootId(), uid);
        return row;
    }

    Message quote(String cid, String id, String thread, String uid) {
        Message row = scoped(cid, id, uid);
        if (row.isDeletedForEveryone() || !Objects.equals(row.getThreadRootId(), thread))
            throw new ValidationException("Invalid quote scope");
        return row;
    }

    Page<MessageDto> mainPage(List<Message> rows, String uid, Pageable page, long total) {
        var dtos = mapper.batch(rows);
        attach(dtos, uid);
        return new PageImpl<>(dtos, page, total);
    }

    private void attach(List<MessageDto> rows, String uid) {
        var byId = rows.stream().collect(Collectors.toMap(MessageDto::getId, Function.identity()));
        activity.summaries(byId.keySet(), uid, false, 0, Math.max(1, rows.size()))
                .forEach(s -> byId.get(s.rootId()).setThread(s));
    }

    private void validatePage(int page, int size) {
        if (size < 1 || size > 100 || page < 0 || page > 1000000)
            throw new ValidationException("Invalid page");
    }

    public Detail detail(String cid, String id, String uid, int page, int size, String before) {
        validatePage(page, size);
        member(cid, uid);
        Message root = root(cid, id, uid);
        var filter = where("conversationId").is(cid).and("threadRootId").is(id)
                .and("isDeletedForEveryone").ne(true);
        if (before != null) {
            if (!org.bson.types.ObjectId.isValid(before)) throw new ValidationException("Invalid cursor");
            filter.and("_id").lt(new org.bson.types.ObjectId(before));
        }
        Query query = query(filter).with(Sort.by(Sort.Direction.DESC, "_id")).skip((long) page * size).limit(size + 1);
        var rows = new ArrayList<>(mongo.find(query, Message.class));
        boolean more = rows.size() > size;
        if (more) rows.remove(size);
        Collections.reverse(rows);
        var dto = mapper.batch(List.of(root));
        attach(dto, uid);
        return new Detail(dto.get(0), mapper.batch(rows), more);
    }

    public List<ThreadSummary> summaries(String cid, String uid, List<String> ids) {
        member(cid, uid);
        if (ids.isEmpty() || ids.size() > 100) throw new ValidationException("Invalid root list");
        var s = settings.findByUserIdAndConversationId(uid, cid).orElse(null);
        var visible = messages.findAllById(ids).stream()
                .filter(m -> cid.equals(m.getConversationId()) && m.getThreadRootId() == null
                        && !cleared(s, m.getCreatedAt())).map(Message::getId).toList();
        return activity.summaries(visible, uid, false, 0, ids.size());
    }

    public Inbox inbox(String uid, int page, int size, boolean unreadOnly, boolean followingOnly) {
        validatePage(page, size);
        Set<String> excluded = new HashSet<>();
        blockRepository.findByBlockerId(uid).forEach(b -> excluded.add(b.getBlockedId()));
        blockRepository.findByBlockedId(uid).forEach(b -> excluded.add(b.getBlockerId()));
        var convs = conversations.findAllByParticipantIdsContaining(uid).stream()
                .filter(c -> c.isGroup() || Collections.disjoint(excluded, c.getParticipantIds()))
                .collect(Collectors.toMap(Conversation::getId, Function.identity()));
        var prefs = settings.findByUserId(uid).stream().collect(Collectors.toMap(
                UserConversationSettings::getConversationId, Function.identity()));
        var criteria = where("userId").is(uid).and("conversationId").in(convs.keySet());
        if (followingOnly || unreadOnly) criteria.and("following").is(true);
        else criteria.orOperator(where("participant").is(true), where("following").is(true));
        var roots = mongo.find(query(criteria), ThreadState.class).stream()
                .filter(s -> !cleared(prefs.get(s.conversationId()), s.rootCreatedAt()))
                .map(ThreadState::rootId).toList();
        var all = activity.summaries(roots, uid, unreadOnly, (long) page * size, size + 1);
        var summaries = all.stream().limit(size).toList();
        Set<String> ids = new HashSet<>();
        summaries.forEach(s -> { ids.add(s.rootId()); ids.add(s.lastReplyId()); });
        var rows = mapper.batch(messages.findAllById(ids)).stream()
                .collect(Collectors.toMap(MessageDto::getId, Function.identity()));
        Set<String> people = new HashSet<>();
        for (MessageDto row : rows.values()) {
            Conversation conv = convs.get(row.getConversationId());
            if (conv != null) people.addAll(conv.getParticipantIds());
        }
        var authors = users.findAllById(people).stream().collect(Collectors.toMap(User::getId, Function.identity()));
        List<Item> items = new ArrayList<>();
        for (ThreadSummary summary : summaries) {
            var root = rows.get(summary.rootId());
            var last = rows.get(summary.lastReplyId());
            if (root == null || last == null || last.isDeletedForEveryone()) continue;
            var conv = convs.get(root.getConversationId());
            if (conv == null) continue;
            root.setThread(summary);
            var participants = conv.getParticipantIds().stream().map(authors::get).filter(Objects::nonNull)
                    .map(u -> ConversationDto.ParticipantDto.builder().userId(u.getId()).displayName(u.getDisplayName())
                            .username(u.getUsername()).avatarUrl(u.getAvatarUrl()).build()).toList();
            var dto = ConversationDto.builder().id(conv.getId()).isGroup(conv.isGroup()).groupName(conv.getGroupName())
                    .groupAvatarUrl(conv.getGroupAvatarUrl()).adminIds(conv.getAdminIds()).participants(participants).build();
            items.add(new Item(dto, root, last));
        }
        return new Inbox(items, all.size() > size);
    }

    private void state(Message root, String uid, Update update) {
        update.setOnInsert("rootId", root.getId()).setOnInsert("conversationId", root.getConversationId())
                .setOnInsert("rootCreatedAt", root.getCreatedAt()).setOnInsert("userId", uid);
        Query key = query(where("_id").is(uid + ":" + root.getId()));
        try {
            mongo.upsert(key, update, ThreadState.class);
        } catch (DuplicateKeyException concurrentInsert) {
            mongo.updateFirst(key, update, ThreadState.class);
        }
    }

    private void participate(Message root, String uid) {
        state(root, uid, new Update().set("participant", true));
        mongo.updateFirst(query(where("_id").is(uid + ":" + root.getId()).and("following").is(null)),
                new Update().set("following", true), ThreadState.class);
    }

    public void follow(String cid, String id, String uid, boolean following) {
        member(cid, uid);
        Message root = root(cid, id, uid);
        if (!messages.existsByThreadRootId(id)) throw new ValidationException("Empty thread");
        state(root, uid, new Update().set("following", following));
        signal(uid, cid, id, "thread:state", null, null);
    }

    public void read(String cid, String id, String uid, String lastId) {
        member(cid, uid);
        Message root = root(cid, id, uid);
        if (!id.equals(scoped(cid, lastId, uid).getThreadRootId())) throw new ValidationException("Invalid read cursor");
        state(root, uid, new Update().max("lastReadId", lastId.toLowerCase(Locale.ROOT)));
        signal(uid, cid, id, "thread:state", null, null);
    }

    MessageDto send(Conversation conv, Message root, Message reply, Message quote, String key) {
        if (root.isDeletedForEveryone() && !messages.existsByThreadRootIdAndIsDeletedForEveryoneFalse(root.getId()))
            throw new ValidationException("Cannot start a thread on a recalled message");
        reply.setClientMessageId(key);
        try {
            messages.insert(reply);
        } catch (DuplicateKeyException retry) {
            if (key == null) throw retry;
            return mapper.map(messages.findBySenderIdAndThreadRootIdAndClientMessageId(
                    reply.getSenderId(), root.getId(), key).orElseThrow(() -> retry), quote);
        }
        participate(root, root.getSenderId());
        if (!root.getSenderId().equals(reply.getSenderId())) participate(root, reply.getSenderId());
        MessageDto dto = mapper.map(reply, quote);
        conversations.findById(conv.getId()).ifPresent(current -> publish(current, root, "thread:new", dto, true));
        return dto;
    }

    void recall(Message row) {
        row.setDeletedForEveryone(true);
        row.setContent(null);
        row.setMediaUrl(null);
        row.setAttachments(List.of());
        row.setSharedPostId(null);
        row.setFileUrl(null);
        row.setFileName(null);
        row.setFileSize(null);
        row.setVoiceUrl(null);
        row.setLinkPreviewUrl(null);
        row.setLinkPreviewTitle(null);
        row.setLinkPreviewDescription(null);
        row.setLinkPreviewImage(null);
        row.setReactions(Map.of());
        messages.save(row);
        if (row.getThreadRootId() == null) {
            mongo.updateFirst(query(where("_id").is(row.getConversationId()).and("lastMessageAt").is(row.getCreatedAt())),
                    new Update().set("lastMessage", null), Conversation.class);
        }
        changed(row, "unsent");
    }

    MessageDto changed(Message row, String event) {
        var conv = conversations.findById(row.getConversationId()).orElseThrow();
        boolean inThread = row.getThreadRootId() != null;
        var root = inThread ? messages.findById(row.getThreadRootId()).orElseThrow() : row;
        var dto = mapper.batch(List.of(row)).get(0);
        publish(conv, root, inThread ? "thread:" + event : event, dto, false);
        return dto;
    }

    public void typing(String uid, TypingEvent event) {
        var conv = member(event.getConversationId(), uid);
        if (event.getThreadRootId() == null) {
            broker.convertAndSend("/topic/conversation/" + conv.getId() + "/typing", event);
            return;
        }
        Message root = root(conv.getId(), event.getThreadRootId(), uid);
        for (String id : recipients(conv, root).keySet()) {
            if (!uid.equals(id)) signal(id, conv.getId(), root.getId(), "thread:typing", null,
                    Map.of("userId", uid, "typing", event.isTyping()));
        }
    }

    private Map<String, Optional<UserConversationSettings>> recipients(Conversation conv, Message root) {
        var prefs = settings.findByConversationId(conv.getId()).stream()
                .collect(Collectors.toMap(UserConversationSettings::getUserId, Function.identity()));
        return conv.getParticipantIds().stream().distinct().filter(id -> !cleared(prefs.get(id), root.getCreatedAt()))
                .collect(Collectors.toMap(Function.identity(), id -> Optional.ofNullable(prefs.get(id))));
    }

    private void publish(Conversation conv, Message root, String type, MessageDto dto, boolean notify) {
        var followers = new HashSet<String>();
        if (notify) mongo.find(query(where("rootId").is(root.getId()).and("following").is(true)), ThreadState.class)
                .forEach(state -> followers.add(state.userId()));
        recipients(conv, root).forEach((uid, pref) -> {
            signal(uid, conv.getId(), type.startsWith("thread:") ? root.getId() : null, type, dto, null);
            boolean muted = pref.filter(s -> s.isMuted() &&
                    (s.getMutedUntil() == null || s.getMutedUntil().isAfter(Instant.now()))).isPresent();
            if (!muted && followers.contains(uid) && !uid.equals(dto.getSenderId())) {
                notifications.sendNotification(uid, Map.of("type", "thread:notification",
                        "conversationId", conv.getId(), "threadRootId", root.getId(),
                        "messageId", dto.getId(), "sender", Objects.toString(dto.getSenderDisplayName(), "")));
            }
        });
    }

    private void signal(String uid, String cid, String rootId, String type, MessageDto dto, Map<String, Object> data) {
        broker.convertAndSendToUser(uid, "/queue/messages", WebSocketMessageEvent.builder()
                .type(type).conversationId(cid).threadRootId(rootId).message(dto)
                .messageId(dto == null ? null : dto.getId()).data(data).timestamp(Instant.now()).build());
    }
}
