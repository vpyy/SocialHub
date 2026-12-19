package com.socialhub.chat.service;

import com.socialhub.chat.document.Message;
import com.socialhub.chat.dto.MessageDto;
import com.socialhub.chat.repository.MessageRepository;
import com.socialhub.post.dto.PostDto;
import com.socialhub.post.service.PostService;
import com.socialhub.user.document.User;
import com.socialhub.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
@Slf4j
class MessageMapper {
    private final MessageRepository messages;
    private final UserRepository userRepository;
    private final PostService postService;

    /** Full mapper — used for reply messages and all new code */
    MessageDto map(Message msg, Message replyToMsg) {
        return map(msg, replyToMsg, id -> userRepository.findById(id).orElse(null));
    }

    List<MessageDto> batch(List<Message> rows) {
        Set<String> ids = new HashSet<>();
        Set<String> quotes = new HashSet<>();
        for (Message row : rows) {
            ids.add(row.getSenderId());
            if (row.getReplyToMessageId() != null) quotes.add(row.getReplyToMessageId());
        }
        Map<String, Message> originals = new HashMap<>();
        if (!quotes.isEmpty()) for (Message q : messages.findAllById(quotes)) {
            originals.put(q.getId(), q);
            ids.add(q.getSenderId());
        }
        Map<String, User> users = new HashMap<>();
        if (!ids.isEmpty()) userRepository.findAllById(ids).forEach(u -> users.put(u.getId(), u));
        return rows.stream().map(row -> {
            Message q = originals.get(row.getReplyToMessageId());
            if (q != null && (!row.getConversationId().equals(q.getConversationId())
                    || !Objects.equals(row.getThreadRootId(), q.getThreadRootId()))) q = null;
            return map(row, q, users::get);
        }).toList();
    }

    private MessageDto map(Message msg, Message replyToMsg, Function<String, User> users) {
        if (msg == null)
            return null;
        User sender = users.apply(msg.getSenderId());

        MessageDto.MessageDtoBuilder builder = MessageDto.builder()
                .id(msg.getId()).conversationId(msg.getConversationId())
                .senderId(msg.getSenderId())
                .senderUsername(sender != null ? sender.getUsername() : null)
                .senderDisplayName(sender != null ? sender.getDisplayName() : null)
                .senderAvatarUrl(sender != null ? sender.getAvatarUrl() : null)
                .threadRootId(msg.getThreadRootId()).isDeletedForEveryone(msg.isDeletedForEveryone());
        if (msg.isDeletedForEveryone()) return builder.createdAt(msg.getCreatedAt()).build();
        builder.content(msg.getContent()).messageType(msg.getMessageType())
                .mediaUrl(msg.getMediaUrl())
                .sharedPostId(msg.getSharedPostId())
                .isRead(msg.isRead())
                .createdAt(msg.getCreatedAt()).editedAt(msg.getEditedAt())
                .reactions(msg.getReactions()).readBy(msg.getReadBy())
                .voiceUrl(msg.getVoiceUrl()).voiceDuration(msg.getVoiceDuration())
                .replyToMessageId(msg.getReplyToMessageId())
                .isPinned(msg.isPinned())
                .fileUrl(msg.getFileUrl()).fileName(msg.getFileName()).fileSize(msg.getFileSize())
                .attachments(mapAttachments(msg))
                .linkPreviewUrl(msg.getLinkPreviewUrl()).linkPreviewTitle(msg.getLinkPreviewTitle())
                .linkPreviewDescription(msg.getLinkPreviewDescription())
                .linkPreviewImage(msg.getLinkPreviewImage());

        // Populate shared post data if messageType is POST
        if ("POST".equals(msg.getMessageType()) && msg.getSharedPostId() != null) {
            try {
                PostDto sharedPost = postService.getPostById(msg.getSharedPostId(), msg.getSenderId());
                builder.sharedPost(sharedPost);
            } catch (Exception e) {
                log.warn("Failed to load shared post {}: {}", msg.getSharedPostId(), e.getMessage());
                // Keep sharedPostId for reference, but sharedPost will be null (post deleted or
                // access denied)
            }
        }

        if (replyToMsg != null) {
            User rSender = users.apply(replyToMsg.getSenderId());
            builder.replyToMessage(MessageDto.builder()
                    .id(replyToMsg.getId()).isDeletedForEveryone(replyToMsg.isDeletedForEveryone())
                    .content(replyToMsg.isDeletedForEveryone() ? null : replyToMsg.getContent())
                    .messageType(replyToMsg.getMessageType()).senderId(replyToMsg.getSenderId())
                    .senderDisplayName(rSender != null ? rSender.getDisplayName() : null)
                    .build());
        }
        return builder.build();
    }

    /** Convenience overload — no reply context */
    MessageDto map(Message msg) {
        return map(msg, null);
    }

    /** Map Message.AttachmentItem list to MessageDto.AttachmentItem list */
    private List<MessageDto.AttachmentItem> mapAttachments(Message m) {
        if (m.getAttachments() == null || m.getAttachments().isEmpty())
            return null;
        return m.getAttachments().stream()
                .map(a -> MessageDto.AttachmentItem.builder()
                        .id(a.getId()).type(a.getType()).url(a.getUrl())
                        .fileName(a.getFileName()).fileSize(a.getFileSize())
                        .thumbnailUrl(a.getThumbnailUrl()).build())
                .collect(Collectors.toList());
    }

}
