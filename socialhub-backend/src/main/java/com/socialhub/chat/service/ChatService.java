package com.socialhub.chat.service;

import com.socialhub.chat.document.Call;
import com.socialhub.chat.document.Conversation;
import com.socialhub.chat.document.Message;
import com.socialhub.chat.document.UserConversationSettings;
import com.socialhub.chat.dto.*;
import com.socialhub.chat.repository.CallRepository;
import com.socialhub.chat.repository.ConversationRepository;
import com.socialhub.chat.repository.MessageRepository;
import com.socialhub.chat.repository.UserConversationSettingsRepository;
import com.socialhub.common.exception.ForbiddenException;
import com.socialhub.common.exception.ResourceNotFoundException;
import com.socialhub.common.exception.ValidationException;
import com.socialhub.notification.service.NotificationService;
import com.socialhub.user.document.User;
import com.socialhub.user.repository.UserRepository;
import com.socialhub.user.service.BlockService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatService {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final CallRepository callRepository;
    private final UserRepository userRepository;
    private final MessageMapper mapper;
    private final ThreadService threads;
    private final BlockService blockService;
    private final ConversationSettingsService settingsService;
    private final UserConversationSettingsRepository userConversationSettingsRepository;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final PresenceService presenceService;

    /** Whitelist of accepted attachment MIME types */
    private static final Set<String> ALLOWED_ATTACHMENT_TYPES = Set.of(
            "IMAGE", "VIDEO",
            "image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml",
            "video/mp4", "video/webm", "video/quicktime",
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/zip",
            "application/x-zip-compressed",
            "application/x-rar-compressed",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    private static final int MAX_ATTACHMENTS = 10;

    // ── Conversations ─────────────────────────────────────────────────────

    @Transactional
    public ConversationDto getOrCreateConversation(String currentUserId, String targetUserId) {
        if (currentUserId.equals(targetUserId)) {
            throw new ValidationException("Cannot start conversation with yourself");
        }
        if (blockService.isBlockedBidirectional(currentUserId, targetUserId)) {
            throw new ValidationException("Cannot start conversation - user is blocked");
        }
        userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + targetUserId));

        // B9: Generate directKey for 1-1 conversation (sorted userIds with ":")
        String directKey = generateDirectKey(currentUserId, targetUserId);

        // B9: Try to find existing by directKey first
        Conversation existing = conversationRepository.findByDirectKey(directKey).orElse(null);
        if (existing != null) {
            return toConversationDto(existing, currentUserId);
        }

        // B9: Create new 1-1 conversation with directKey
        try {
            Conversation c = Conversation.builder()
                    .participantIds(List.of(currentUserId, targetUserId))
                    .directKey(directKey)
                    .createdAt(Instant.now())
                    .build();
            c = conversationRepository.save(c);
            return toConversationDto(c, currentUserId);
        } catch (Exception e) {
            // B9: Handle race condition - another thread created it simultaneously
            // Try again to fetch the existing one
            existing = conversationRepository.findByDirectKey(directKey).orElse(null);
            if (existing != null) {
                log.info("Race condition detected for directKey {}, using existing conversation", directKey);
                return toConversationDto(existing, currentUserId);
            }
            throw e; // Re-throw if still can't find it
        }
    }

    /**
     * B9: Generate directKey for 1-1 direct conversations
     * Example: userId1 and userId2 → "smaller_id:larger_id"
     */
    private String generateDirectKey(String userId1, String userId2) {
        List<String> sorted = List.of(userId1, userId2).stream().sorted().toList();
        return sorted.get(0) + ":" + sorted.get(1);
    }

    public Page<ConversationDto> getConversations(String userId, int page, int size) {
        return getConversations(userId, page, size, false);
    }

    public Page<ConversationDto> getConversations(String userId, int page, int size, boolean archived) {
        // Lấy tập archived conversation IDs cho user
        Set<String> archivedConvIds = userConversationSettingsRepository
                .findByUserIdAndIsArchived(userId, true)
                .stream().map(UserConversationSettings::getConversationId).collect(Collectors.toSet());

        // Lấy tất cả conversation của user, sắp xếp theo lastMessageAt
        Page<Conversation> allConversations = conversationRepository
                .findByParticipantIdsContainingOrderByLastMessageAtDesc(userId, PageRequest.of(0, 1000));

        // Filter: (a) loại hội thoại đã xóa (clearedBefore); (b) filter archived/active
        // (b) lọc archived status theo param
        List<Conversation> filteredConvs = allConversations.getContent().stream()
                .filter(c -> {
                    // Filter out conversations that were cleared (soft-deleted) by this user
                    // but keep them if there's a new message
                    Optional<Instant> clearedBefore = userConversationSettingsRepository
                            .findByUserIdAndConversationId(userId, c.getId())
                            .map(UserConversationSettings::getClearedBefore);
                    if (clearedBefore.isPresent()) {
                        // Hội thoại đã xóa phía user, chỉ hiện nếu có tin mới
                        return c.getLastMessageAt() != null && c.getLastMessageAt().isAfter(clearedBefore.get());
                    }
                    return true;
                })
                .filter(c -> archived ? archivedConvIds.contains(c.getId()) : !archivedConvIds.contains(c.getId()))
                .collect(Collectors.toList());

        // Cắt trang TRƯỚC khi map toDTO (giảm queries)
        int start = page * size;
        int end = Math.min(start + size, filteredConvs.size());
        List<Conversation> pageConvs = filteredConvs.subList(start, end);

        // Lấy settings cho tất cả hội thoại trong trang này (1 query thay vì N)
        List<String> pageConvIds = pageConvs.stream().map(Conversation::getId).collect(Collectors.toList());
        Map<String, UserConversationSettings> settingsMap = userConversationSettingsRepository
                .findByUserIdAndConversationIdIn(userId, pageConvIds)
                .stream()
                .collect(Collectors.toMap(UserConversationSettings::getConversationId, s -> s));

        // Lấy user cho tất cả participant trong trang này
        Set<String> allUserIds = pageConvs.stream()
                .flatMap(c -> c.getParticipantIds().stream())
                .collect(Collectors.toSet());
        Map<String, User> userMap = userRepository.findAllById(allUserIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        // Map tới DTO với caching
        List<ConversationDto> dtos = pageConvs.stream()
                .map(c -> toConversationDtoOptimized(c, userId, settingsMap, userMap))
                .collect(Collectors.toList());

        return new PageImpl<>(dtos, PageRequest.of(page, size), filteredConvs.size());
    }

    /**
     * Optimized DTO mapper sử dụng pre-loaded settings và users
     */
    private ConversationDto toConversationDtoOptimized(Conversation c, String currentUserId,
            Map<String, UserConversationSettings> settingsMap,
            Map<String, User> userMap) {
        List<ConversationDto.ParticipantDto> participants = c.getParticipantIds().stream()
                .map(uid -> {
                    User u = userMap.get(uid);
                    return ConversationDto.ParticipantDto.builder()
                            .userId(uid)
                            .username(u != null ? u.getUsername() : null)
                            .displayName(u != null ? u.getDisplayName() : null)
                            .avatarUrl(u != null ? u.getAvatarUrl() : null)
                            .build();
                })
                .collect(Collectors.toList());

        // Đếm chưa đọc (B4 sẽ sửa logic này)
        long unread = messageRepository
                .countByConversationIdAndSenderIdNotAndIsReadFalse(c.getId(), currentUserId);

        UserConversationSettings settings = settingsMap.get(c.getId());
        boolean isPinned = settings != null && settings.isPinned();
        boolean isMuted = settings != null && settings.isMuted();
        boolean isArchived = settings != null && settings.isArchived();

        return ConversationDto.builder()
                .id(c.getId()).participants(participants)
                .lastMessage(c.getLastMessage()).lastMessageAt(c.getLastMessageAt())
                .createdAt(c.getCreatedAt()).unreadCount(unread)
                .isGroup(c.isGroup()).groupName(c.getGroupName())
                .groupAvatarUrl(c.getGroupAvatarUrl()).adminIds(c.getAdminIds())
                .isPinned(isPinned).isMuted(isMuted).isArchived(isArchived)
                .build();
    }

    // ── Messages ──────────────────────────────────────────────────────────

    /**
     * Load message history with clearedBefore filter.
     * Messages before the user's clearedBefore timestamp are excluded.
     */
    public Page<MessageDto> getMessages(String conversationId, String userId, int page, int size,
            boolean latest, String anchor) {
        if (page < 0 || size < 1) throw new ValidationException("Invalid page");
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(userId)) {
            throw new ForbiddenException("Access denied");
        }

        Optional<Instant> clearedBefore = userConversationSettingsRepository
                .findByUserIdAndConversationId(userId, conversationId)
                .map(UserConversationSettings::getClearedBefore);

        if (anchor != null) {
            Message root = threads.root(conversationId, anchor, userId);
            long position = messageRepository.countBeforeRoot(conversationId, clearedBefore.orElse(Instant.EPOCH),
                    root.getCreatedAt(), root.getId());
            page = Math.toIntExact(position / size);
        } else if (latest) {
            long count = messageRepository.countVisible(conversationId, clearedBefore.orElse(Instant.EPOCH));
            page = Math.toIntExact(Math.max(0, count - 1) / size);
        }
        Page<Message> messages = clearedBefore.isPresent()
                ? messageRepository.findByConversationIdAndCreatedAtAfterOrderByCreatedAtAsc(
                        conversationId, clearedBefore.get(), PageRequest.of(page, size))
                : messageRepository.findByConversationIdOrderByCreatedAtAsc(
                        conversationId, PageRequest.of(page, size));

        return threads.mainPage(messages.getContent(), userId, messages.getPageable(), messages.getTotalElements());
    }

    /**
     * Sync missed messages after WebSocket reconnect.
     * Returns all messages after lastMessageId, respecting clearedBefore.
     */
    public Page<MessageDto> getMessagesAfter(String conversationId, String userId,
            String lastMessageId, int size) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(userId)) {
            throw new ForbiddenException("Access denied");
        }

        Optional<Instant> clearedBefore = userConversationSettingsRepository
                .findByUserIdAndConversationId(userId, conversationId)
                .map(UserConversationSettings::getClearedBefore);

        Pageable limit = PageRequest.of(0, size, Sort.by("_id"));
        List<Message> messages = clearedBefore.isPresent()
                ? messageRepository.findByConversationIdAndIdAfterAndCreatedAtAfter(
                        conversationId, lastMessageId, clearedBefore.get(), limit)
                : messageRepository.findByConversationIdAndIdAfter(conversationId, lastMessageId, limit);

        return threads.mainPage(messages, userId, limit, messages.size());
    }

    /**
     * Send a message with optional multi-file attachments (max 10, whitelist
     * validated).
     * Broadcasts message:new event to all conversation participants via WebSocket.
     */
    @Transactional
    public MessageDto sendMessage(String conversationId, String senderId, SendMessageRequest req) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(senderId)) {
            throw new ForbiddenException("Access denied");
        }

        threads.checkBlock(conv, senderId);
        Message root = req.getThreadRootId() == null ? null
                : threads.root(conversationId, req.getThreadRootId(), senderId);
        Message quote = req.getReplyToMessageId() == null ? null
                : threads.quote(conversationId, req.getReplyToMessageId(), req.getThreadRootId(), senderId);

        String type = req.getMessageType() != null ? req.getMessageType().toUpperCase() : "TEXT";

        if (root != null && !Set.of("TEXT", "IMAGE", "VIDEO").contains(type))
            throw new ValidationException("Invalid thread message type");
        if (root != null && req.getMediaUrl() != null) threads.validateMedia(req.getMediaUrl());
        if (root != null && req.getContent() != null && req.getContent().length() > 10000)
            throw new ValidationException("Message too long");
        if ("POST".equals(type) && (req.getSharedPostId() == null || req.getSharedPostId().isBlank())) {
            throw new ValidationException("sharedPostId is required for POST messages");
        }
        if (("IMAGE".equals(type) || "VIDEO".equals(type))
                && (req.getMediaUrl() == null || req.getMediaUrl().isBlank())) {
            throw new ValidationException("mediaUrl is required for IMAGE/VIDEO messages");
        }
        boolean hasAttachments = req.getAttachments() != null && !req.getAttachments().isEmpty();
        if ("TEXT".equals(type) && (req.getContent() == null || req.getContent().isBlank())
                && !hasAttachments) {
            throw new ValidationException("content is required for TEXT messages without attachments");
        }

        // Validate and map attachments
        List<Message.AttachmentItem> attachmentItems = new ArrayList<>();
        if (hasAttachments) {
            if (req.getAttachments().size() > MAX_ATTACHMENTS) {
                throw new ValidationException("Toi da " + MAX_ATTACHMENTS + " file dinh kem");
            }
            for (SendMessageRequest.AttachmentDto a : req.getAttachments()) {
                if (a == null || a.getUrl() == null || a.getUrl().isBlank())
                    throw new ValidationException("Missing attachment");
                if (root != null) {
                    threads.validateMedia(a.getUrl());
                    if (a.getThumbnailUrl() != null) threads.validateMedia(a.getThumbnailUrl());
                }
                validateAttachmentType(a.getType());
                attachmentItems.add(Message.AttachmentItem.builder()
                        .id(a.getId()).type(a.getType()).url(a.getUrl())
                        .fileName(a.getFileName()).fileSize(a.getFileSize())
                        .thumbnailUrl(a.getThumbnailUrl()).build());
            }
        }

        Message msg = Message.builder()
                .conversationId(conversationId)
                .senderId(senderId)
                .threadRootId(req.getThreadRootId()).replyToMessageId(req.getReplyToMessageId())
                .content(req.getContent())
                .messageType(type)
                .mediaUrl(req.getMediaUrl())
                .sharedPostId(req.getSharedPostId())
                .attachments(attachmentItems)
                .isRead(false)
                .createdAt(Instant.now())
                .build();
        if (root != null) return threads.send(conv, root, msg, quote, req.getClientMessageId());
        msg = messageRepository.save(msg);

        conv.setLastMessage(buildPreview(msg));
        conv.setLastMessageAt(msg.getCreatedAt());
        conversationRepository.save(conv);

        MessageDto dto = mapper.map(msg, quote);

        // Broadcast message:new to all other participants
        broadcastToConversation(conv, senderId,
                WebSocketMessageEvent.builder()
                        .type(WebSocketMessageEvent.EventType.MESSAGE_NEW.getValue())
                        .conversationId(conversationId)
                        .message(dto)
                        .timestamp(Instant.now())
                        .build());

        // Also notify each participant via personal notification topic
        for (String memberId : conv.getParticipantIds()) {
            notificationService.notifyNewMessage(memberId, conversationId, dto);
        }

        // B4: Increment unreadCount for all recipients
        incrementUnreadCounts(conversationId, senderId, conv);

        log.info("Message {} sent in conversation {}", msg.getId(), conversationId);
        return dto;
    }

    /**
     * B4: Helper method to increment unreadCount for all participants except sender
     * For 1-1 chats: use old isRead flag + simple count
     * For group chats: use readBy map to track per-user read status
     */
    private void incrementUnreadCounts(String conversationId, String senderId, Conversation conv) {
        for (String participantId : conv.getParticipantIds()) {
            if (participantId.equals(senderId))
                continue; // Don't count for sender

            UserConversationSettings settings = userConversationSettingsRepository
                    .findByUserIdAndConversationId(participantId, conversationId)
                    .orElse(null);

            if (settings == null) {
                // Create settings if doesn't exist
                settings = UserConversationSettings.builder()
                        .userId(participantId)
                        .conversationId(conversationId)
                        .unreadCount(1)
                        .createdAt(Instant.now())
                        .updatedAt(Instant.now())
                        .build();
            } else {
                settings.setUnreadCount(settings.getUnreadCount() + 1);
                settings.setUpdatedAt(Instant.now());
            }

            userConversationSettingsRepository.save(settings);
        }
    }

    /**
     * Mark messages as read, store readBy{userId: timestamp}, broadcast
     * message:read.
     */
    @Transactional
    public void markMessagesRead(String conversationId, String userId) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));

        // B7: Check that user is a participant
        if (!conv.getParticipantIds().contains(userId)) {
            throw new ForbiddenException("Ban khong phai thanh vien hoi thoai");
        }

        List<Message> unread = messageRepository.findUnreadMessagesInConversation(conversationId, userId);
        if (unread.isEmpty())
            return;

        Instant now = Instant.now();
        for (Message m : unread) {
            m.setRead(true);
            if (m.getReadBy() == null)
                m.setReadBy(new HashMap<>());
            m.getReadBy().put(userId, now);
            messageRepository.save(m);
        }

        // Broadcast read receipt to other participants
        broadcastToConversation(conv, userId,
                WebSocketMessageEvent.builder()
                        .type(WebSocketMessageEvent.EventType.MESSAGE_READ.getValue())
                        .conversationId(conversationId)
                        .data(Map.of("userId", userId,
                                "readAt", now.toString(),
                                "messageCount", unread.size()))
                        .timestamp(now)
                        .build());

        // Reset unread counter in settings
        UserConversationSettings settings = userConversationSettingsRepository
                .findByUserIdAndConversationId(userId, conversationId)
                .orElse(null);

        if (settings == null) {
            // Create settings if doesn't exist (e.g., when test setup creates messages
            // directly)
            settings = UserConversationSettings.builder()
                    .userId(userId)
                    .conversationId(conversationId)
                    .unreadCount(0)
                    .lastReadAt(now)
                    .createdAt(now)
                    .updatedAt(now)
                    .build();
        } else {
            settings.setUnreadCount(0);
            settings.setLastReadAt(now);
            settings.setUpdatedAt(now);
        }

        userConversationSettingsRepository.save(settings);

        log.info("Marked {} msgs read in conv {} by {}", unread.size(), conversationId, userId);
    }

    @Transactional
    public MessageDto editMessage(String conversationId, String messageId, String userId, EditMessageRequest req) {
        Message msg = threads.mutable(conversationId, messageId, userId);
        if (!msg.getSenderId().equals(userId)) {
            throw new ForbiddenException("Chi co the sua tin nhan cua chinh minh");
        }
        if (req.getContent() == null || req.getContent().trim().isEmpty()) {
            throw new ValidationException("Noi dung tin nhan khong duoc de trong");
        }
        if (msg.getThreadRootId() != null && req.getContent().length() > 10000)
            throw new ValidationException("Message too long");
        msg.setContent(req.getContent().trim());
        msg.setEditedAt(Instant.now());
        messageRepository.save(msg);
        log.info("Message {} edited", messageId);
        return threads.changed(msg, "edited");
    }

    @Transactional
    public void deleteMessage(String conversationId, String messageId, String userId) {
        Message msg = threads.mutable(conversationId, messageId, userId);
        if (!msg.getSenderId().equals(userId)) {
            throw new ForbiddenException("Chi co the xoa tin nhan cua chinh minh");
        }
        if (msg.getThreadRootId() == null && messageRepository.existsByThreadRootId(messageId)) {
            threads.recall(msg);
            return;
        }
        messageRepository.deleteById(messageId);
        threads.changed(msg, "deleted");
        log.info("Message {} deleted", messageId);
    }

    public Page<MessageDto> searchMessages(String conversationId, String userId,
            String query, int page, int size) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(userId)) {
            throw new ForbiddenException("Access denied");
        }
        Page<Message> results = messageRepository
                .findByConversationIdAndThreadRootIdIsNullAndContentContainingIgnoreCaseOrderByCreatedAtDesc(
                        conversationId, query, PageRequest.of(page, size));
        return threads.mainPage(results.getContent(), userId, results.getPageable(), results.getTotalElements());
    }

    // ── Reactions ─────────────────────────────────────────────────────────

    @Transactional
    public MessageDto addReaction(String conversationId, String messageId, String userId, AddReactionRequest req) {
        Message msg = threads.mutable(conversationId, messageId, userId);
        Conversation conv = conversationRepository.findById(msg.getConversationId())
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(userId)) {
            throw new ForbiddenException("Access denied");
        }
        if (req.getReaction() == null || req.getReaction().isBlank() || req.getReaction().length() > 64)
            throw new ValidationException("Invalid reaction");
        if (msg.getReactions() == null)
            msg.setReactions(new HashMap<>());
        msg.getReactions().put(userId, req.getReaction());
        messageRepository.save(msg);

        MessageDto dto = threads.changed(msg, "reaction");
        log.info("Reaction added to message {} by {}", messageId, userId);
        return dto;
    }

    /**
     * Remove current user's reaction from a message.
     * Broadcasts message:reaction event so all participants update their UI.
     */
    @Transactional
    public MessageDto removeReaction(String conversationId, String messageId, String userId) {
        Message msg = threads.mutable(conversationId, messageId, userId);
        Conversation conv = conversationRepository.findById(msg.getConversationId())
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(userId)) {
            throw new ForbiddenException("Access denied");
        }
        if (msg.getReactions() != null && msg.getReactions().containsKey(userId)) {
            msg.getReactions().remove(userId);
            messageRepository.save(msg);
        }
        MessageDto dto = threads.changed(msg, "reaction");
        log.info("Reaction removed from message {} by {}", messageId, userId);
        return dto;
    }

    // ── Group management ──────────────────────────────────────────────────

    public ConversationDto createGroupConversation(String currentUserId, CreateGroupChatRequest req) {
        validateGroupRequest(req); // B8: May auto-generate groupName
        List<String> participantIds = buildParticipantList(currentUserId, req.getMemberIds());

        log.debug("[CreateGroupConversation] Request: groupName={}, avatar={}, members={}",
                req.getGroupName(), req.getGroupAvatarUrl(), req.getMemberIds().size());

        Conversation conv = Conversation.builder()
                .participantIds(participantIds)
                .adminIds(new ArrayList<>(List.of(currentUserId)))
                .isGroup(true)
                .groupName(req.getGroupName()) // B8: Use potentially auto-generated name
                .groupAvatarUrl(req.getGroupAvatarUrl())
                .createdAt(Instant.now())
                .build();
        conv = conversationRepository.save(conv);

        log.debug("[CreateGroupConversation] Saved: id={}, avatar={}", conv.getId(), conv.getGroupAvatarUrl());

        // B5: Broadcast conversation:new event to all participants
        broadcastConversationEvent(conv, WebSocketMessageEvent.EventType.CONVERSATION_NEW.getValue(), currentUserId);

        return toConversationDto(conv, currentUserId);
    }

    @Transactional
    public ConversationDto createGroupChat(String currentUserId, CreateGroupChatRequest req) {
        return createGroupConversation(currentUserId, req);
    }

    @Transactional
    public ConversationDto updateGroupChat(String conversationId, String userId, UpdateGroupRequest req) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.isGroup())
            throw new ValidationException("Chi co the cap nhat nhom chat");
        if (!conv.getAdminIds().contains(userId))
            throw new ForbiddenException("Chi admin moi co the cap nhat nhom");

        if (req.getGroupName() != null && !req.getGroupName().trim().isEmpty())
            conv.setGroupName(req.getGroupName().trim());
        if (req.getGroupAvatarUrl() != null)
            conv.setGroupAvatarUrl(req.getGroupAvatarUrl());

        if (req.getAddMemberIds() != null) {
            for (String memberId : req.getAddMemberIds()) {
                userRepository.findById(memberId)
                        .orElseThrow(() -> new ResourceNotFoundException("User not found: " + memberId));
                if (!conv.getParticipantIds().contains(memberId))
                    conv.getParticipantIds().add(memberId);
            }
        }
        if (req.getRemoveMemberIds() != null) {
            for (String memberId : req.getRemoveMemberIds()) {
                conv.getParticipantIds().remove(memberId);
                if (conv.getRemovedMemberIds() == null)
                    conv.setRemovedMemberIds(new ArrayList<>());
                conv.getRemovedMemberIds().add(memberId);
            }
        }
        conversationRepository.save(conv);

        if (req.getRemoveMemberIds() != null) {
            req.getRemoveMemberIds().stream().filter(id -> !conv.getParticipantIds().contains(id))
                    .forEach(id -> threads.revoke(conv.getId(), id));
        }

        // B5: Broadcast conversation:updated event to all participants
        broadcastConversationEvent(conv, WebSocketMessageEvent.EventType.CONVERSATION_UPDATED.getValue(), null);

        return toConversationDto(conv, userId);
    }

    @Transactional
    public void leaveGroup(String conversationId, String userId) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.isGroup())
            throw new ValidationException("Chi co the thoat nhom chat");
        if (!conv.getParticipantIds().contains(userId))
            throw new ForbiddenException("Ban khong phai thanh vien nhom");
        conv.getParticipantIds().remove(userId);
        if (conv.getAdminIds() != null)
            conv.getAdminIds().remove(userId);
        conversationRepository.save(conv);

        threads.revoke(conversationId, userId);

        // B5: Broadcast conversation:removed event to remaining participants (skip the
        // user who left)
        broadcastConversationEvent(conv, WebSocketMessageEvent.EventType.CONVERSATION_REMOVED.getValue(), userId);
    }

    /**
     * Per-user soft delete: records clearedBefore timestamp.
     * Does NOT delete any physical data — the other participant still sees full
     * history.
     */
    @Transactional
    public void deleteConversation(String conversationId, String userId) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(userId)) {
            throw new ForbiddenException("Access denied");
        }

        Instant now = Instant.now();
        UserConversationSettings settings = userConversationSettingsRepository
                .findByUserIdAndConversationId(userId, conversationId)
                .orElse(UserConversationSettings.builder()
                        .userId(userId).conversationId(conversationId).createdAt(now).build());

        settings.setClearedBefore(now);
        settings.setUpdatedAt(now);
        userConversationSettingsRepository.save(settings);

        log.info("User {} cleared conversation {} (clearedBefore={})", userId, conversationId, now);
    }

    @Transactional
    public MessageDto replyMessage(String conversationId, String userId,
            String replyToMessageId, ReplyMessageRequest req) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(userId))
            throw new ForbiddenException("Access denied");

        threads.checkBlock(conv, userId);
        Message originalMsg = threads.quote(conversationId, replyToMessageId, null, userId);

        Message saved = messageRepository.save(Message.builder()
                .conversationId(conversationId).senderId(userId)
                .content(req.getContent())
                .messageType(req.getMessageType() != null ? req.getMessageType() : "TEXT")
                .mediaUrl(req.getMediaUrl())
                .fileUrl(req.getFileUrl()).fileName(req.getFileName()).fileSize(req.getFileSize())
                .replyToMessageId(replyToMessageId)
                .isRead(false).createdAt(Instant.now()).build());

        conv.setLastMessage(req.getContent());
        conv.setLastMessageAt(Instant.now());
        conversationRepository.save(conv);
        return mapper.map(saved, originalMsg);
    }

    @Transactional
    public MessageDto pinMessage(String conversationId, String messageId, String userId) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(userId))
            throw new ForbiddenException("Access denied");

        Message msg = threads.mutable(conversationId, messageId, userId);
        threads.requireMain(msg);
        msg.setPinned(true);
        messageRepository.save(msg);
        if (!conv.getPinnedMessageIds().contains(messageId)) {
            conv.getPinnedMessageIds().add(messageId);
            conversationRepository.save(conv);
        }
        return mapper.map(msg, null);
    }

    @Transactional
    public MessageDto unpinMessage(String conversationId, String messageId, String userId) {
        Message msg = threads.mutable(conversationId, messageId, userId);
        threads.requireMain(msg);
        msg.setPinned(false);
        messageRepository.save(msg);
        conversationRepository.findById(conversationId).ifPresent(conv -> {
            conv.getPinnedMessageIds().remove(messageId);
            conversationRepository.save(conv);
        });
        return mapper.map(msg, null);
    }

    @Transactional
    public void unsendMessage(String conversationId, String messageId, String userId) {
        Message msg = threads.mutable(conversationId, messageId, userId);
        if (!msg.getSenderId().equals(userId))
            throw new ForbiddenException("Chi nguoi gui moi co the thu hoi tin nhan");
        threads.recall(msg);
    }

    @Transactional
    public void forwardMessage(String conversationId, String messageId, String userId, List<String> targetConversationIds) {
        Message orig = threads.mutable(conversationId, messageId, userId);
        threads.requireMain(orig);
        for (String targetId : targetConversationIds) {
            Conversation target = conversationRepository.findById(targetId).orElse(null);
            if (target == null || !target.getParticipantIds().contains(userId))
                continue;
            messageRepository.save(Message.builder()
                    .conversationId(targetId).senderId(userId)
                    .content(orig.getContent()).messageType(orig.getMessageType())
                    .mediaUrl(orig.getMediaUrl())
                    .fileUrl(orig.getFileUrl()).fileName(orig.getFileName()).fileSize(orig.getFileSize())
                    .isRead(false).createdAt(Instant.now()).build());
            target.setLastMessage(orig.getContent());
            target.setLastMessageAt(Instant.now());
            conversationRepository.save(target);
        }
    }

    @Transactional
    public void setTyping(String conversationId, String userId, boolean isTyping) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (isTyping) {
            if (!conv.getTypingUserIds().contains(userId))
                conv.getTypingUserIds().add(userId);
        } else {
            conv.getTypingUserIds().remove(userId);
        }
        conversationRepository.save(conv);
    }

    @Transactional
    public ConversationDto promoteMember(String conversationId, String adminId, String memberId) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.isGroup())
            throw new ValidationException("Chi ap dung cho nhom chat");
        if (!conv.getAdminIds().contains(adminId))
            throw new ForbiddenException("Chi admin moi co the thang cap thanh vien");
        if (!conv.getAdminIds().contains(memberId))
            conv.getAdminIds().add(memberId);
        conversationRepository.save(conv);
        return toConversationDto(conv, adminId);
    }

    @Transactional
    public ConversationDto demoteMember(String conversationId, String adminId, String memberId) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.isGroup())
            throw new ValidationException("Chi ap dung cho nhom chat");
        if (!conv.getAdminIds().contains(adminId))
            throw new ForbiddenException("Chi admin moi co the go quyen thanh vien");
        conv.getAdminIds().remove(memberId);
        conversationRepository.save(conv);
        return toConversationDto(conv, adminId);
    }

    // ── Call management ───────────────────────────────────────────────────

    @Transactional
    public CallDto initiateCall(String conversationId, String callerId, String calleeId, String callType) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(callerId))
            throw new ForbiddenException("Access denied");

        User caller = userRepository.findById(callerId)
                .orElseThrow(() -> new ResourceNotFoundException("Caller not found"));
        userRepository.findById(calleeId)
                .orElseThrow(() -> new ResourceNotFoundException("Callee not found"));

        Call call = callRepository.save(Call.builder()
                .conversationId(conversationId).callerId(callerId).calleeId(calleeId)
                .status("INITIATED").callType(callType != null ? callType : "VOICE")
                .startedAt(Instant.now()).createdAt(Instant.now()).build());

        try {
            notificationService.notifyIncomingCall(calleeId, call.getId(), call.getCallType(),
                    callerId, caller.getDisplayName(), caller.getAvatarUrl());
        } catch (Exception e) {
            log.error("Failed to notify incoming call: {}", e.getMessage());
        }
        return toCallDto(call);
    }

    @Transactional
    public CallDto updateCallStatus(String callId, String status, String userId) {
        Call call = callRepository.findById(callId)
                .orElseThrow(() -> new ResourceNotFoundException("Call not found"));
        if (!call.getCallerId().equals(userId) && !call.getCalleeId().equals(userId))
            throw new ForbiddenException("Access denied");

        call.setStatus(status);
        if ("ACCEPTED".equals(status)) {
            call.setAnsweredAt(Instant.now());
            try {
                notificationService.notifyCallAccepted(call.getCallerId(), callId);
            } catch (Exception e) {
                log.warn("notifyCallAccepted failed: {}", e.getMessage());
            }
        } else if (List.of("ENDED", "DECLINED", "MISSED").contains(status)) {
            call.setEndedAt(Instant.now());
            if (call.getAnsweredAt() != null)
                call.setDuration(call.getEndedAt().toEpochMilli() - call.getAnsweredAt().toEpochMilli());
            String other = call.getCallerId().equals(userId) ? call.getCalleeId() : call.getCallerId();
            try {
                if ("DECLINED".equals(status))
                    notificationService.notifyCallRejected(other, callId);
                else
                    notificationService.notifyCallEnded(other, callId);
            } catch (Exception e) {
                log.warn("notifyCall* failed: {}", e.getMessage());
            }
        }
        callRepository.save(call);
        return toCallDto(call);
    }

    public Page<CallDto> getCallHistory(String conversationId, String userId, int page, int size) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!conv.getParticipantIds().contains(userId))
            throw new ForbiddenException("Access denied");
        return callRepository
                .findByConversationIdOrderByCreatedAtDesc(conversationId, PageRequest.of(page, size))
                .map(this::toCallDto);
    }

    // ── Presence ──────────────────────────────────────────────────────────

    public List<PresenceEvent> getPresenceStatus(List<String> userIds) {
        return presenceService.getPresenceStatus(userIds);
    }

    // ── Private helpers ───────────────────────────────────────────────────

    /** Validate attachment type against whitelist */
    private void validateAttachmentType(String type) {
        if (type == null || type.isBlank())
            throw new ValidationException("Attachment type khong duoc de trong");
        String lower = type.trim().toLowerCase();
        boolean ok = ALLOWED_ATTACHMENT_TYPES.stream().anyMatch(t -> t.equalsIgnoreCase(type))
                || lower.startsWith("image/")
                || lower.startsWith("video/");
        if (!ok)
            throw new ValidationException("Loai file khong duoc ho tro: " + type);
    }

    /**
     * Broadcast a WebSocket event to all conversation participants except
     * skipSenderId.
     * Channel: /user/{participantId}/queue/messages
     */
    private void broadcastToConversation(Conversation conv, String skipSenderId,
            WebSocketMessageEvent event) {
        for (String pid : conv.getParticipantIds()) {
            if (pid.equals(skipSenderId))
                continue;
            try {
                messagingTemplate.convertAndSendToUser(pid, "/queue/messages", event);
            } catch (Exception e) {
                log.warn("WS broadcast failed for user {}: {}", pid, e.getMessage());
            }
        }
    }

    /**
     * B5: Broadcast conversation-level events to all participants
     * Event types: conversation:new, conversation:updated, conversation:removed
     */
    private void broadcastConversationEvent(Conversation conv, String eventType, String skipUserId) {
        WebSocketMessageEvent event = WebSocketMessageEvent.builder()
                .type(eventType)
                .conversationId(conv.getId())
                .data(Map.of(
                        "conversationId", conv.getId(),
                        "isGroup", conv.isGroup(),
                        "groupName", conv.getGroupName() != null ? conv.getGroupName() : "",
                        "participantCount", conv.getParticipantIds().size()))
                .timestamp(Instant.now())
                .build();

        for (String pid : conv.getParticipantIds()) {
            if (skipUserId != null && pid.equals(skipUserId))
                continue;
            try {
                messagingTemplate.convertAndSendToUser(pid, "/queue/conversations", event);
            } catch (Exception e) {
                log.warn("WS broadcast conversation event failed for user {}: {}", pid, e.getMessage());
            }
        }
    }

    private void validateGroupRequest(CreateGroupChatRequest req) {
        // B8: Auto-generate groupName if empty
        int memberCount = req.getMemberIds() != null ? req.getMemberIds().size() : 0;
        if (memberCount < 2)
            throw new ValidationException("Nhom phai co it nhat 2 thanh vien (cong them nguoi tao thi tong 3)");
        if (memberCount > 100)
            throw new ValidationException("Nhom khong duoc qua 100 thanh vien");

        // Validate all members exist
        List<User> memberUsers = new ArrayList<>();
        for (String memberId : req.getMemberIds()) {
            User u = userRepository.findById(memberId)
                    .orElseThrow(() -> new ResourceNotFoundException("User not found: " + memberId));
            memberUsers.add(u);
        }

        // B8: If groupName is empty, auto-generate from first 3 members' display names
        if (req.getGroupName() == null || req.getGroupName().trim().isEmpty()) {
            String autoName = memberUsers.stream()
                    .limit(3)
                    .map(u -> u.getDisplayName() != null ? u.getDisplayName() : u.getUsername())
                    .collect(Collectors.joining(", "));
            req.setGroupName(autoName);
        }
    }

    private List<String> buildParticipantList(String creatorId, List<String> memberIds) {
        List<String> ids = new ArrayList<>(memberIds != null ? memberIds : Collections.emptyList());
        if (!ids.contains(creatorId))
            ids.add(0, creatorId);
        return ids;
    }

    private ConversationDto toConversationDto(Conversation c, String currentUserId) {
        List<ConversationDto.ParticipantDto> participants = c.getParticipantIds().stream()
                .map(uid -> userRepository.findById(uid)
                        .map(u -> ConversationDto.ParticipantDto.builder()
                                .userId(u.getId()).username(u.getUsername())
                                .displayName(u.getDisplayName()).avatarUrl(u.getAvatarUrl())
                                .build())
                        .orElse(ConversationDto.ParticipantDto.builder().userId(uid).build()))
                .toList();

        long unread = messageRepository
                .countByConversationIdAndSenderIdNotAndIsReadFalse(c.getId(), currentUserId);

        Optional<UserConversationSettings> settingsOpt = userConversationSettingsRepository
                .findByUserIdAndConversationId(currentUserId, c.getId());
        boolean isPinned = settingsOpt.map(UserConversationSettings::isPinned).orElse(false);
        boolean isMuted = settingsOpt.map(UserConversationSettings::isMuted).orElse(false);
        boolean isArchived = settingsOpt.map(UserConversationSettings::isArchived).orElse(false);

        ConversationDto dto = ConversationDto.builder()
                .id(c.getId()).participants(participants)
                .lastMessage(c.getLastMessage()).lastMessageAt(c.getLastMessageAt())
                .createdAt(c.getCreatedAt()).unreadCount(unread)
                .isGroup(c.isGroup()).groupName(c.getGroupName())
                .groupAvatarUrl(c.getGroupAvatarUrl()).adminIds(c.getAdminIds())
                .isPinned(isPinned).isMuted(isMuted).isArchived(isArchived)
                .build();

        log.debug("[toConversationDto] id={}, isGroup={}, groupName={}, groupAvatarUrl={}",
                c.getId(), c.isGroup(), c.getGroupName(), c.getGroupAvatarUrl());

        return dto;
    }

    private String buildPreview(Message m) {
        if (m.getAttachments() != null && !m.getAttachments().isEmpty()) {
            return "📎 " + m.getAttachments().size() + " file dinh kem";
        }
        return switch (m.getMessageType()) {
            case "IMAGE" -> "📷 Hinh anh";
            case "VIDEO" -> "🎬 Video";
            case "POST" -> "📄 Da chia se bai viet";
            default -> m.getContent() != null && m.getContent().length() > 60
                    ? m.getContent().substring(0, 60) + "…"
                    : m.getContent();
        };
    }

    private CallDto toCallDto(Call call) {
        CallDto.CallDtoBuilder b = CallDto.builder()
                .id(call.getId()).conversationId(call.getConversationId())
                .callerId(call.getCallerId()).calleeId(call.getCalleeId())
                .status(call.getStatus()).callType(call.getCallType())
                .startedAt(call.getStartedAt()).answeredAt(call.getAnsweredAt())
                .endedAt(call.getEndedAt()).duration(call.getDuration())
                .createdAt(call.getCreatedAt());
        userRepository.findById(call.getCallerId())
                .ifPresent(u -> b.callerUsername(u.getUsername()).callerDisplayName(u.getDisplayName())
                        .callerAvatarUrl(u.getAvatarUrl()));
        userRepository.findById(call.getCalleeId())
                .ifPresent(u -> b.calleeUsername(u.getUsername()).calleeDisplayName(u.getDisplayName())
                        .calleeAvatarUrl(u.getAvatarUrl()));
        return b.build();
    }
}
