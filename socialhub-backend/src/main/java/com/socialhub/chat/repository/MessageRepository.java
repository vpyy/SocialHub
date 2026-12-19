package com.socialhub.chat.repository;

import com.socialhub.chat.document.Message;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

/**
 * Repository for messages collection.
 */
@Repository
public interface MessageRepository extends MongoRepository<Message, String> {

    // Lịch sử tin nhắn của 1 conversation (cũ nhất trước — để render chat)
    @Query(value = "{'conversationId':?0,'threadRootId':null}", sort = "{createdAt:1,_id:1}")
    Page<Message> findByConversationIdOrderByCreatedAtAsc(
            String conversationId, Pageable pageable);

    // Lịch sử tin nhắn kèm filter clearedBefore (xóa hội thoại một phía)
    @Query(value = "{'conversationId':?0,'threadRootId':null,'createdAt':{$gt:?1}}", sort = "{createdAt:1,_id:1}")
    Page<Message> findByConversationIdAndCreatedAtAfterOrderByCreatedAtAsc(
            String conversationId, Instant clearedBefore, Pageable pageable);

    @Query(value = "{'conversationId':?0,'threadRootId':null,'createdAt':{$gt:?1}}", count = true)
    long countVisible(String conversationId, Instant clearedBefore);

    @Query(value = "{'conversationId':?0,'threadRootId':null,'createdAt':{$gt:?1},"
            + "$or:[{'createdAt':{$lt:?2}},{'createdAt':?2,'_id':{$lt:?3}}]}", count = true)
    long countBeforeRoot(String conversationId, Instant clearedBefore, Instant createdAt, String root);

    // Đồng bộ tin nhắn bị lỡ — tìm tất cả tin nhắn SAU một messageId nhất định
    // Dùng cho reconnect: client gửi lastMessageId, server trả về những gì đến sau đó
    @Query("{ 'threadRootId': null, 'conversationId': ?0, '_id': { $gt: ?1 } }")
    List<Message> findByConversationIdAndIdAfter(String conversationId, String lastMessageId, Pageable limit);

    // Phiên bản có filter clearedBefore kết hợp sync tin lỡ
    @Query("{ 'threadRootId': null, 'conversationId': ?0, '_id': { $gt: ?1 }, 'createdAt': { $gt: ?2 } }")
    List<Message> findByConversationIdAndIdAfterAndCreatedAtAfter(
            String conversationId, String lastMessageId, Instant clearedBefore, Pageable limit);

    // Lấy tất cả tin nhắn chưa đọc trong conversation (không phải của sender)
    // Dùng khi markMessagesRead — batch update thay vì N+1
    @Query("{ 'threadRootId': null, 'conversationId': ?0, 'senderId': { $ne: ?1 }, 'isRead': false }")
    List<Message> findUnreadMessagesInConversation(String conversationId, String userId);

    // Find all messages by conversation ID (for deletion)
    @Query("{'conversationId':?0,'threadRootId':null}")
    List<Message> findByConversationId(String conversationId);

    // Đếm tin nhắn chưa đọc trong conversation với người nhận cụ thể
    @Query(value = "{'conversationId':?0,'threadRootId':null,'senderId':{$ne:?1},'isRead':false}", count = true)
    long countByConversationIdAndSenderIdNotAndIsReadFalse(
            String conversationId, String senderId);

    // Tìm kiếm tin nhắn theo nội dung
    Page<Message> findByConversationIdAndThreadRootIdIsNullAndContentContainingIgnoreCaseOrderByCreatedAtDesc(
            String conversationId, String query, Pageable pageable);

    boolean existsByThreadRootId(String rootId);
    boolean existsByThreadRootIdAndIsDeletedForEveryoneFalse(String rootId);
    java.util.Optional<Message> findBySenderIdAndThreadRootIdAndClientMessageId(
            String senderId, String threadRootId, String clientMessageId);

    // B4: Đếm tin chưa đọc cho NHÓM (dùng readBy map)
    // Dành cho việc sử dụng custom query sau này nếu cần optimize
}
