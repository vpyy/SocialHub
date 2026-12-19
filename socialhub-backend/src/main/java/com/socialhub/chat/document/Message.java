package com.socialhub.chat.document;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/**
 * messages collection
 *
 * Fields: _id, conversationId, senderId, content,
 *         messageType, sharedPostId, mediaUrl,
 *         isRead, createdAt, editedAt, reactions,
 *         voiceUrl, voiceDuration
 *
 * messageType values:
 *   TEXT  — tin nhắn văn bản thông thường
 *   IMAGE — tin nhắn có ảnh
 *   VIDEO — tin nhắn có video
 *   POST  — share bài viết (dùng sharedPostId)
 *   VOICE — tin nhắn thoại
 *
 * Indexes:
 *   conversationId + createdAt  ← quan trọng để load lịch sử chat
 */
@Document(collection = "messages")
@CompoundIndexes({
    @CompoundIndex(name = "conversation_thread_time", def = "{'conversationId':1,'threadRootId':1,'createdAt':-1,'_id':-1}"),
    @CompoundIndex(name = "thread_activity", def = "{'threadRootId':1,'_id':-1}"),
    @CompoundIndex(name = "thread_retry", def = "{'senderId':1,'threadRootId':1,'clientMessageId':1}",
            unique = true, partialFilter = "{'clientMessageId':{$type:'string'}}"),
    @CompoundIndex(name = "conversation_created_idx",
            def = "{'conversationId': 1, 'createdAt': 1}")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Message {

    @Id
    private String id;

    private String conversationId;  // → conversations._id
    private String senderId;        // → users._id

    private String content;         // nội dung text (nullable với IMAGE/VIDEO)

    /** TEXT | IMAGE | VIDEO | POST */
    private String messageType;

    /** Chỉ dùng khi messageType = POST → posts._id */
    private String sharedPostId;

    /** Chỉ dùng khi messageType = IMAGE hoặc VIDEO */
    private String mediaUrl;

    @Builder.Default
    private boolean isRead = false;

    private Instant createdAt;
    private Instant editedAt;  // Thời gian sửa (null nếu không sửa)

    /** Reactions: {userId: reactionType, ...} */
    @Builder.Default
    private java.util.Map<String, String> reactions = new java.util.HashMap<>();

    /** Read receipts: {userId: readAt timestamp, ...} */
    @Builder.Default
    private java.util.Map<String, Instant> readBy = new java.util.HashMap<>();

    /** Dùng khi messageType = VOICE */
    private String voiceUrl;
    private Long voiceDuration;  // ms

    /** Reply to message - reference to original message ID */
    private String threadRootId;
    private String clientMessageId;
    private String replyToMessageId;
    
    /** Pinned message flag */
    @Builder.Default
    private boolean isPinned = false;
    
    /** Message deleted for everyone */
    @Builder.Default
    private boolean isDeletedForEveryone = false;
    
    /** File upload - for FILE message type */
    private String fileUrl;
    private String fileName;
    private Long fileSize;  // bytes
    
    /** Multiple attachments support (max 10 files) */
    @Builder.Default
    private java.util.List<AttachmentItem> attachments = new java.util.ArrayList<>();
    
    /** Link preview metadata */
    private String linkPreviewUrl;
    private String linkPreviewTitle;
    private String linkPreviewDescription;
    private String linkPreviewImage;
    
    /**
     * Attachment item for multi-file messages
     */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class AttachmentItem {
        private String id;
        private String type; // IMAGE, VIDEO, PDF, DOCX, ZIP
        private String url;
        private String fileName;
        private Long fileSize;
        private String thumbnailUrl;
    }
}
