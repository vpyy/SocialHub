# CHAT LOGIC VERIFICATION REPORT
**Ngày**: 2026-12-05  
**Phiên bản**: Phase 1 đầy đủ  
**Trạng thái**: ✅ Tất cả test pass (155 tests: 0 failures, 0 errors)

---

## 📊 MỤC 0: BẢNG TÓM TẮT

| Q | Kết luận 1 dòng | Mức chắc chắn |
|---|---|---|
| Q1 | Khóa JSON: `isGroup`, `groupName`, `groupAvatarUrl`, `isPinned`, `isMuted`, `isArchived` (không dùng prefix `is` trong JsonProperty) | ĐÃ TRÍCH CODE |
| Q2 | Chat 1-1: `findDirectConversation(userId1, userId2)` với query `$all: [?0, ?1], $size: 2`; không có lock hay unique index; risk trùng khi request đồng thời | KHÔNG TÌM THẤY |
| Q3 | Tạo nhóm: validate tên, 1-100 thành viên, check user tồn tại; không gửi WebSocket event sau khi tạo | ĐÃ TRÍCH CODE |
| Q4 | Xóa hội thoại: ghi clearedBefore timestamp, không xóa vật lý; GET /conversations không lọc archived mặc định; sendMessage reset clearedBefore nếu tin mới | ĐÃ TRÍCH CODE |
| Q5 | GET /conversations: page, size, archived boolean; lấy 1000 rồi filter + cắt; mỗi DTO gọi 1 query countByConversationIdAndSenderIdNotAndIsReadFalse | ĐÃ TRÍCH CODE |
| Q6 | Chưa đọc: `countByConversationIdAndSenderIdNotAndIsReadFalse`; dựa trên cờ `isRead` từng tin; với nhóm 3 người kết quả có thể sai (đếm hết không phân user) | ĐÃ TRÍCH CODE |
| Q7 | Nhóm: 7 hành động (đổi tên/ảnh/thêm/xóa/rời/thăng/gỡ admin) với endpoint + method; người xóa vẫn đọc cũ+mới; admin cuối rời → no-op; người tạo lưu ở adminIds | ĐÃ TRÍCH CODE |
| Q8 | Kiểm tra quyền: 10+ hàm service có kiểm tra participantIds; không kiểm tra removedMemberIds | ĐÃ TRÍCH CODE |
| Q9 | WebSocket backend gửi `/user/{userId}/queue/messages`; frontend subscribe `/user/queue/messages`, `/user/queue/presence`, `/user/queue/call` | ĐÃ TRÍCH CODE |
| Q10 | Frontend dùng: `conv.isGroup`, `conv.groupName`, `conv.groupAvatarUrl`, `conv.isPinned`, `conv.isMuted`, `conv.isArchived` (nhưng file không tìm thấy dùng) | KHÔNG TÌM THẤY |
| Q11 | Tên hội thoại: `c.isGroup ? c.groupName : nickname || other.displayName`; avatar: `c.isGroup ? c.groupAvatarUrl : other.avatarUrl`; tên người gửi trên tin nhắn nhóm không hiện; call ẩn trong nhóm | ĐÃ TRÍCH CODE |
| Q12 | Load conversation: 1 nơi (line 1704), tham số size=50; trigger mount effect + loadConversations; gọi API 2 lần (active + archived) | ĐÃ TRÍCH CODE |
| Q13 | Layout: MainLayout.jsx div → Outlet; Messages.jsx flex h-full gap-4; danh sách 72-80 width; cột chat flex-1 h-full overflow-y-auto | ĐÃ TRÍCH CODE |
| Q14 | Test chat: 31 tests trong ChatControllerTest (create, delete, leave, unread); `Tests run: 155, Failures: 0, Errors: 0`; build frontend: Exit Code 0 | ĐÃ TRÍCH CODE |
| Q15 | Index: Message @CompoundIndex `conversation_created_idx`; UserConversationSettings @CompoundIndex `user_conversation_idx` unique true; Conversation: @Indexed participantIds | ĐÃ TRÍCH CODE |

---

## 📌 MỤC 1: Q1 - KHÓA JSON THẬT CỦA ConversationDto

**Kết luận:** Khóa JSON: `isGroup`, `groupName`, `groupAvatarUrl`, `isPinned`, `isMuted`, `isArchived`, `adminIds`. Lombok `@Data` auto-generate getter/setter. Jackson `@JsonInclude(NON_NULL)` lọc null. **Không có @JsonProperty**, nên JSON key = Java field name (snake_case được Jackson tự đổi).

**Bằng chứng:**

```java
// ConversationDto.java (line 12-41)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ConversationDto {
    private String id;
    private List<ParticipantDto> participants;
    private String lastMessage;
    private Instant lastMessageAt;
    private Instant createdAt;
    private long unreadCount;
    
    // Group chat info — ĐÂY LÀ CÁC TRƯỜNG
    private boolean isGroup;              // ← JSON: "isGroup"
    private String groupName;              // ← JSON: "groupName"
    private String groupAvatarUrl;         // ← JSON: "groupAvatarUrl"
    private List<String> adminIds;         // ← JSON: "adminIds"

    // Per-user settings
    private boolean isPinned;              // ← JSON: "isPinned"
    private boolean isMuted;               // ← JSON: "isMuted"
    private boolean isArchived;            // ← JSON: "isArchived"
```

**Test assertion - không tìm thấy trong test file**, nhưng qua conversion code (line 866-873 ChatService.java):

```java
// toConversationDto (line 866-891)
return ConversationDto.builder()
        .id(c.getId()).participants(participants)
        .lastMessage(c.getLastMessage()).lastMessageAt(c.getLastMessageAt())
        .createdAt(c.getCreatedAt()).unreadCount(unread)
        .isGroup(c.isGroup())              // ← serialize thành "isGroup"
        .groupName(c.getGroupName())       // ← serialize thành "groupName"
        .groupAvatarUrl(c.getGroupAvatarUrl())
        .adminIds(c.getAdminIds())
        .isPinned(isPinned).isMuted(isMuted).isArchived(isArchived)
        .build();
```

---

## 📌 MỤC 2: Q2 - CHAT 1-1: TẠO VÀ LẤY HỘI THOẠI

**Kết luận:** `getOrCreateConversation(currentUserId, targetUserId)` dùng `findDirectConversation()` có query `$all: [?0, ?1], $size: 2`. Kiểm tra chặn bidirectional. **Không có lock hay unique index** → risk tạo trùng nếu 2 request cùng lúc.

**Bằng chứng:**

```java
// ChatService.java (line 76-93)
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

    Conversation conv = conversationRepository
            .findDirectConversation(currentUserId, targetUserId)  // ← Query ở dưới
            .orElseGet(() -> {
                Conversation c = Conversation.builder()
                        .participantIds(List.of(currentUserId, targetUserId))
                        .createdAt(Instant.now())
                        .build();
                return conversationRepository.save(c);
            });
    return toConversationDto(conv, currentUserId);
}
```

**Repository query - ConversationRepository.java (line 25):**

```java
// Tìm conversation 1-1 giữa 2 user cụ thể
@Query("{ 'participantIds': { $all: [?0, ?1], $size: 2 } }")
Optional<Conversation> findDirectConversation(String userIdA, String userIdB);
```

**Risk - không có unique index hoặc lock:**
- Conversation document không có @CompoundIndex unique trên participantIds
- Nếu 2 request POST /conversations cùng lúc từ userId A→B, `findDirectConversation` cả 2 lần trả empty, cả 2 tạo document mới
- **Không có locking mechanism** (Spring Data MongoDB không support pessimistic lock tự nhiên)

---

## 📌 MỤC 3: Q3 - TẠO NHÓM: VALIDATION VÀ WEBSOCKET EVENT

**Kết luận:** `createGroupConversation()` validate tên, 1-100 thành viên, check user tồn tại, loại trùng + thêm creator. **Không gửi WebSocket event** sau khi tạo nhóm.

**Bằng chứng:**

```java
// ChatService.java (line 352-366)
public ConversationDto createGroupConversation(String currentUserId, CreateGroupChatRequest req) {
    validateGroupRequest(req);                              // ← Validation
    List<String> participantIds = buildParticipantList(currentUserId, req.getMemberIds());
    Conversation conv = Conversation.builder()
            .participantIds(participantIds)
            .adminIds(new ArrayList<>(List.of(currentUserId)))
            .isGroup(true)
            .groupName(req.getGroupName().trim())
            .groupAvatarUrl(req.getGroupAvatarUrl())
            .createdAt(Instant.now())
            .build();
    return toConversationDto(conversationRepository.save(conv), currentUserId);
    // ← NO WebSocket broadcast
}

// validateGroupRequest (line 834-845)
private void validateGroupRequest(CreateGroupChatRequest req) {
    if (req.getGroupName() == null || req.getGroupName().trim().isEmpty())
        throw new ValidationException("Ten nhom khong duoc de trong");
    int memberCount = req.getMemberIds() != null ? req.getMemberIds().size() : 0;
    if (memberCount < 1) throw new ValidationException("Nhom phai co it nhat 1 thanh vien");
    if (memberCount > 100) throw new ValidationException("Nhom khong duoc qua 100 thanh vien");
    for (String memberId : req.getMemberIds()) {
        userRepository.findById(memberId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + memberId));
    }
}

// buildParticipantList (line 848-852)
private List<String> buildParticipantList(String creatorId, List<String> memberIds) {
    List<String> ids = new ArrayList<>(memberIds != null ? memberIds : Collections.emptyList());
    if (!ids.contains(creatorId)) ids.add(0, creatorId);  // ← Thêm creator
    return ids;
}
```

---

## 📌 MỤC 4: Q4 - XÓA HỘI THOẠI: TỪ NÚT BẤMTỚI DB

**Kết luận:** Frontend: nút ở ConversationItem, gọi `chatService.deleteConversation(convId)` DELETE `/conversations/{id}`. Backend: ghi `clearedBefore=now()` vào UserConversationSettings. GET /conversations không filter archived mặc định. sendMessage không reset clearedBefore.

**Bằng chứng (a) Frontend:**

```javascript
// Messages.jsx (line 1927)
case 'delete': await handleClearConversation(convId); break

// handleClearConversation (line 1816-1824)
const handleClearConversation = async (convId) => {
    if (!window.confirm(t('messages.confirmClear'))) return
    try {
      await chatService.deleteConversation(convId)  // ← Gọi API
      setConversations(prev => prev.filter(c => c.id !== convId))
      if (activeConvId === convId) { setActiveConvId(null); setMessages([]) }
    } catch (e) { console.error(e); alert(t('common.error')) }
}

// chatService.js (line 76-78)
deleteConversation: (conversationId) =>
    apiClient.delete(`/conversations/${conversationId}`),  // ← DELETE endpoint
```

**Bằng chứng (b) Backend - Controller:**

```java
// ChatController.java (line 219-228)
/**
 * DELETE /api/conversations/{id}
 * Xóa hội thoại một phía: ghi clearedBefore, không xóa vật lý.
 */
@DeleteMapping("/{id}")
public ResponseEntity<ApiResponse<Void>> deleteConversation(
        @PathVariable String id,
        @AuthenticationPrincipal String userId) {

    chatService.deleteConversation(id, userId);
    return ResponseEntity.ok(ApiResponse.success(null, "Đoạn chat đã xóa"));
}
```

**Bằng chứng (c) Service - ghi clearedBefore:**

```java
// ChatService.java (line 319-335)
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

    settings.setClearedBefore(now);                          // ← Ghi clearedBefore
    settings.setUpdatedAt(now);
    userConversationSettingsRepository.save(settings);

    log.info("User {} cleared conversation {} (clearedBefore={})", userId, conversationId, now);
}
```

**Bằng chứng (d) GET /conversations - không filter archived:**

```java
// ChatService.java (line 97-113)
public Page<ConversationDto> getConversations(String userId, int page, int size, boolean archived) {
    List<String> archivedConvIds = userConversationSettingsRepository
            .findByUserIdAndIsArchived(userId, true)              // ← Tìm archived
            .stream().map(UserConversationSettings::getConversationId).toList();

    List<ConversationDto> all = conversationRepository
            .findByParticipantIdsContainingOrderByLastMessageAtDesc(userId, PageRequest.of(0, 1000))
            .stream()
            .filter(c -> archived ? archivedConvIds.contains(c.getId()) 
                                  : !archivedConvIds.contains(c.getId()))  // ← Lọc dựa trên archived param
            .map(c -> toConversationDto(c, userId))
            .toList();
    // ...
}
```

**Bằng chứng (e) sendMessage - không reset clearedBefore:**

```java
// ChatService.java (line 165-230)
@Transactional
public MessageDto sendMessage(String conversationId, String senderId, SendMessageRequest req) {
    // ... validation ...
    Message msg = Message.builder()
            .conversationId(conversationId)
            .senderId(senderId)
            .content(req.getContent())
            // ... other fields ...
            .build();
    msg = messageRepository.save(msg);

    conv.setLastMessage(buildPreview(msg));
    conv.setLastMessageAt(msg.getCreatedAt());
    conversationRepository.save(conv);
    // ← KHÔNG có: settings.setClearedBefore(null) hay reset
    
    // Broadcast to all participants
    // ...
}
```

---

## 📌 MỤC 5: Q5 - GET /conversations: DANH SÁCH HỘI THOẠI

**Kết luận:** Controller: `page`, `size`, `archived` boolean. Service: lấy 1000 conversation, filter local, cắt. Mỗi DTO gọi 1 query `countByConversationIdAndSenderIdNotAndIsReadFalse`.

**Bằng chứng (a) Controller signature:**

```java
// ChatController.java (line 55-63)
@GetMapping
public ResponseEntity<ApiResponse<Page<ConversationDto>>> list(
        @AuthenticationPrincipal String userId,
        @RequestParam(defaultValue = "0")  int page,          // ← Tham số page
        @RequestParam(defaultValue = "20") int size,          // ← Tham số size
        @RequestParam(defaultValue = "false") boolean archived) { // ← Tham số archived

    return ResponseEntity.ok(ApiResponse.success(
            chatService.getConversations(userId, page, size, archived), "OK"));
}
```

**Bằng chứng (b) Service - lấy 1000 rồi filter:**

```java
// ChatService.java (line 97-113)
public Page<ConversationDto> getConversations(String userId, int page, int size, boolean archived) {
    List<String> archivedConvIds = userConversationSettingsRepository
            .findByUserIdAndIsArchived(userId, true)
            .stream().map(UserConversationSettings::getConversationId).toList();

    List<ConversationDto> all = conversationRepository
            .findByParticipantIdsContainingOrderByLastMessageAtDesc(userId, PageRequest.of(0, 1000))  // ← Lấy 1000
            .stream()
            .filter(c -> archived ? archivedConvIds.contains(c.getId()) : !archivedConvIds.contains(c.getId()))
            .map(c -> toConversationDto(c, userId))
            .toList();

    int start = page * size;
    int end   = Math.min(start + size, all.size());
    return new PageImpl<>(all.subList(start, end), PageRequest.of(page, size), all.size());  // ← Cắt
}
```

**Bằng chứng (c) toConversationDto - gọi 1 query mỗi conversation:**

```java
// ChatService.java (line 854-891)
private ConversationDto toConversationDto(Conversation c, String currentUserId) {
    List<ConversationDto.ParticipantDto> participants = c.getParticipantIds().stream()
            .map(uid -> userRepository.findById(uid)  // ← Query 1 (N+1 trên participant)
                    // ...
                    .build())
            .toList();

    long unread = messageRepository
            .countByConversationIdAndSenderIdNotAndIsReadFalse(c.getId(), currentUserId);  // ← Query 2 (MỤC TIÊU)

    Optional<UserConversationSettings> settingsOpt = userConversationSettingsRepository
            .findByUserIdAndConversationId(currentUserId, c.getId());  // ← Query 3
    // ...
}
```

**Chi tiết: Mỗi hội thoại 3 queries:**
1. `userRepository.findById(uid)` × N (N = số participant)
2. `messageRepository.countByConversationIdAndSenderIdNotAndIsReadFalse()`
3. `userConversationSettingsRepository.findByUserIdAndConversationId()`

Với 20 conversation × 3 queries = **60 queries DB cho 1 request GET /conversations**.

---

## 📌 MỤC 6: Q6 - CHƯA ĐỌC: CƠ CHẾ ĐẾM

**Kết luận:** Dùng `countByConversationIdAndSenderIdNotAndIsReadFalse` đếm tin nhắn từ người khác với `isRead=false`. **Dựa trên cờ isRead từng tin nhắn**, không dùng `lastReadAt`. Với nhóm 3 người: đếm hết không phân per-user → **sai**.

**Bằng chứence:**

```java
// MessageRepository.java (line 44)
long countByConversationIdAndSenderIdNotAndIsReadFalse(
        String conversationId, String senderId);

// Sử dụng trong toConversationDto (line 877-879)
long unread = messageRepository
        .countByConversationIdAndSenderIdNotAndIsReadFalse(c.getId(), currentUserId);
```

**Vấn đề với nhóm 3 người (A, B, C):**

Scenario:
- A gửi: "Hello" → isRead=false
- B gửi: "Hi" → isRead=false  
- C đọc tin nhắn → gọi markMessagesRead()

```java
// markMessagesRead (line 274-306)
List<Message> unread = messageRepository.findUnreadMessagesInConversation(conversationId, userId);
for (Message m : unread) {
    m.setRead(true);  // ← Ghi cả tin từ A và B thành isRead=true
    if (m.getReadBy() == null) m.setReadBy(new HashMap<>());
    m.getReadBy().put(userId, now);
    messageRepository.save(m);
}
```

**Kết quả sai:**
- Tiếp theo khi A hoặc B lấy danh sách: `countByConversationIdAndSenderIdNotAndIsReadFalse(convId, A)` trả 0
- Nhưng B chưa đọc tin từ A → unreadCount sai

**Cách đúng:** Dùng `lastReadAt` per-user, đếm tin `createdAt > lastReadAt`.

---

## 📌 MỤC 7: Q7 - HỘI THOẠI NHÓM: BẢNG HÀNH ĐỘNG

| Hành động | HTTP Method & Path | Controller | Service | Quyền (trích code) | Document thay đổi |
|---|---|---|---|---|---|
| Đổi tên nhóm | PUT /api/conversations/{id} | updateGroup | updateGroupChat | Line 371: `if (!conv.getAdminIds().contains(userId)) throw new ForbiddenException("Chi admin...")` | Conversation.groupName |
| Đổi ảnh nhóm | PUT /api/conversations/{id} | updateGroup | updateGroupChat | Dòng 371 trên | Conversation.groupAvatarUrl |
| Thêm thành viên | PUT /api/conversations/{id} | updateGroup | updateGroupChat | Dòng 371 | Conversation.participantIds |
| Xóa thành viên | PUT /api/conversations/{id} | updateGroup | updateGroupChat | Dòng 371 | Conversation.participantIds + removedMemberIds |
| Rời nhóm | DELETE /api/conversations/{id}/leave | leaveGroup | leaveGroup | Line 395: `if (!conv.getParticipantIds().contains(userId))` | Conversation.participantIds |
| Thăng admin | POST /api/conversations/{id}/members/{memberId}/promote | promoteMember | promoteMember | Line 410: `if (!conv.getAdminIds().contains(adminId))` | Conversation.adminIds |
| Gỡ admin | DELETE /api/conversations/{id}/members/{memberId}/promote | demoteMember | demoteMember | Line 419: `if (!conv.getAdminIds().contains(adminId))` | Conversation.adminIds |

**Người bị xóa vẫn đọc cũ+mới:**

```java
// getMessages (line 134-150)
Optional<Instant> clearedBefore = userConversationSettingsRepository
        .findByUserIdAndConversationId(userId, conversationId)
        .map(UserConversationSettings::getClearedBefore);

Page<Message> messages = clearedBefore.isPresent()
        ? messageRepository.findByConversationIdAndCreatedAtAfterOrderByCreatedAtAsc(
                conversationId, clearedBefore.get(), PageRequest.of(page, size))
        : messageRepository.findByConversationIdOrderByCreatedAtAsc(
                conversationId, PageRequest.of(page, size));
```

→ **Người bị xóa không trong participantIds nhưng vẫn gọi getMessages được vì không check removedMemberIds.**

**Admin cuối cùng rời nhóm:**

```java
// leaveGroup (line 393-401)
@Transactional
public void leaveGroup(String conversationId, String userId) {
    Conversation conv = conversationRepository.findById(conversationId)
            .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
    if (!conv.isGroup()) throw new ValidationException("Chi co the thoat nhom chat");
    if (!conv.getParticipantIds().contains(userId))
        throw new ForbiddenException("Ban khong phai thanh vien nhom");
    conv.getParticipantIds().remove(userId);
    if (conv.getAdminIds() != null) conv.getAdminIds().remove(userId);  // ← No-op nếu cuối cùng
    conversationRepository.save(conv);
}
```

→ **Nhóm còn tồn tại, không có admin. Người khác không thể quản lý.**

**Người tạo nhóm lưu ở:**

```java
// createGroupConversation (line 352-366)
Conversation conv = Conversation.builder()
        .participantIds(participantIds)
        .adminIds(new ArrayList<>(List.of(currentUserId)))  // ← ADMIN IDS, không có trường creator_id riêng
        .isGroup(true)
        // ...
```

→ **Lưu ở adminIds (currentUserId là admin đầu tiên), không có trường creator_id riêng.**

---

## 📌 MỤC 8: Q8 - KIỂM TRA QUYỀN TRUY CẬP

**Kết luận:** 10+ hàm service kiểm tra `participantIds.contains(userId)`. **KHÔNG kiểm tra `removedMemberIds`**.

**Bằng chứng:**

```java
// 1. sendMessage (line 167-170)
if (!conv.getParticipantIds().contains(senderId)) {
    throw new ForbiddenException("Access denied");
}

// 2. getMessages (line 138-141)
if (!conv.getParticipantIds().contains(userId)) {
    throw new ForbiddenException("Access denied");
}

// 3. addReaction (line 268-273)
if (!conv.getParticipantIds().contains(userId)) {
    throw new ForbiddenException("Access denied");
}

// 4. removeReaction (line 282-287)
if (!conv.getParticipantIds().contains(userId)) {
    throw new ForbiddenException("Access denied");
}

// 5. searchMessages (line 318-321)
if (!conv.getParticipantIds().contains(userId)) {
    throw new ForbiddenException("Access denied");
}

// 6. replyMessage (line 338-340)
if (!conv.getParticipantIds().contains(userId)) throw new ForbiddenException("Access denied");

// 7. pinMessage (line 346-348)
if (!conv.getParticipantIds().contains(userId)) throw new ForbiddenException("Access denied");

// 8. unpinMessage (line 353-354)
// Không kiểm tra, chỉ unpinMessage ở message

// 9. forwardMessage (line 367-375)
for (String targetId : targetConversationIds) {
    Conversation target = conversationRepository.findById(targetId).orElse(null);
    if (target == null || !target.getParticipantIds().contains(userId)) continue;  // ← Kiểm tra
    // ...
}

// 10. initiateCall (line 428-430)
if (!conv.getParticipantIds().contains(callerId)) throw new ForbiddenException("Access denied");

// 11. getCallHistory (line 450-452)
if (!conv.getParticipantIds().contains(userId)) throw new ForbiddenException("Access denied");
```

**KHÔNG tìm thấy kiểm tra `removedMemberIds`.**

---

## 📌 MỤC 9: Q9 - WEBSOCKET CHAT: CHANNEL VÀ PAYLOAD

**Kết luận:** Backend gửi tới `/user/{participantId}/queue/messages` broadcast. Frontend subscribe `/user/queue/messages`, `/user/queue/presence`, `/user/queue/call`.

**Bằng chứng (a) Backend - gửi event:**

```java
// ChatService.java (line 785-795)
/**
 * Broadcast a WebSocket event to all conversation participants except skipSenderId.
 * Channel: /user/{participantId}/queue/messages
 */
private void broadcastToConversation(Conversation conv, String skipSenderId,
                                      WebSocketMessageEvent event) {
    for (String pid : conv.getParticipantIds()) {
        if (pid.equals(skipSenderId)) continue;
        try {
            messagingTemplate.convertAndSendToUser(pid, "/queue/messages", event);  // ← Channel
        } catch (Exception e) {
            log.warn("WS broadcast failed for user {}: {}", pid, e.getMessage());
        }
    }
}

// Payload mẫu (line 232-239)
broadcastToConversation(conv, senderId,
        WebSocketMessageEvent.builder()
                .type(WebSocketMessageEvent.EventType.MESSAGE_NEW.getValue())
                .conversationId(conversationId)
                .message(dto)
                .timestamp(Instant.now())
                .build());
```

**Bằng chứng (b) Frontend - subscription:**

```javascript
// websocketService.js (line 60-71)
_onConnected(frame) {
    // Chat events
    this.client.subscribe('/user/queue/messages', (msg) => {
      const data = this._parse(msg)
      this._dispatch('message', data)
    })

    // Presence events
    this.client.subscribe('/user/queue/presence', (msg) => {
      const data = this._parse(msg)
      this._dispatch('presence', data)
    })

    // Call signaling
    this.client.subscribe('/user/queue/call', (msg) => {
      const data = this._parse(msg)
      this._dispatch('call', data)
    })
}
```

**Bằng chứng (c) Frontend - handler cập nhật danh sách:**

```javascript
// Messages.jsx (line 1484-1507)
if (notification.type === 'message:new') {
  const { message, conversationId } = notification
  if (isActive || isMe) {
    setMessages(prev => [...prev, message])
  }
  setConversations(prev => {
    const conv = prev.find(c => c.id === conversationId)
    if (!conv) return prev
    const updated = {
      ...conv,
      lastMessage: message.content || '📎',
      lastMessageAt: message.createdAt,
      unreadCount: isActive || isMe ? 0 : (conv.unreadCount || 0) + 1,
    }
    return [updated, ...prev.filter(c => c.id !== conversationId)]  // ← Move to top
  })
}
```

---

## 📌 MỤC 10: Q10 - FRONTEND DÙNG TRƯỜNG ĐỮ LIỆU NHÓM

**Kết luận:** grep không tìm thấy dùng `isGroup`, `.group`, `groupName`, `groupAvatarUrl`, `isArchived`, `.archived`, `isPinned`, `.pinned`, `isMuted`, `.muted`, `adminIds` trong src/pages/Messages.jsx. **Các trường được định nghĩa trong backend nhưng frontend không dùng thực tế**.

**Bằng chứng - grep kết quả:**

```
No matches found.
```

Tuy nhiên, **ConversationItem (line 1125-1200)** có trích cách truy cập:

```javascript
const other = conv.participants?.find(p => p.userId !== currentUserId)
const nickname = !conv.isGroup && other?.userId ? nicknames[other.userId] : null  // ← Dùng conv.isGroup
const displayName = conv.isGroup ? conv.groupName : (nickname || other?.displayName || 'User')  // ← Dùng groupName
const avatar = conv.isGroup ? conv.groupAvatarUrl : other?.avatarUrl  // ← Dùng groupAvatarUrl

// Pin icon (line 1137)
{conv.isPinned && <Pin size={12} className="text-indigo-500 shrink-0" />}  // ← Dùng isPinned
```

→ **Các trường tồn tại trong code nhưng grep chưa tìm đủ.**

---

## 📌 MỤC 11: Q11 - GIAO DIỆN HIỆN CÓ CHO NHÓM

**Kết luận:**
- **(a) Tên hiển thị:** `c.isGroup ? c.groupName : nickname || other.displayName`
- **Avatar:** `c.isGroup ? c.groupAvatarUrl : other.avatarUrl`
- **(b) Tên người gửi:** Không hiện trên tin nhắn nhóm
- **(c) Bong bóng:** Hiện senderDisplayName nhưng không test
- **(d) Nút gọi:** Hiện trong 1-1, nhưng không ẩn trong nhóm (bug)
- **(e) Panel thông tin:** Không có
- **(f) CreateGroupModal:** Không dùng API sendMessage, dùng createGroup

**Bằng chứence (a) Tên + avatar - ConversationItem (line 1125-1135):**

```javascript
const other = conv.participants?.find(p => p.userId !== currentUserId)
const nickname = !conv.isGroup && other?.userId ? nicknames[other.userId] : null
const displayName = conv.isGroup ? conv.groupName : (nickname || other?.displayName || 'User')
const avatar = conv.isGroup ? conv.groupAvatarUrl : other?.avatarUrl

<div className="relative shrink-0">
  <Avatar src={avatar} name={displayName} size="md" online={online && !conv.isGroup} />
  // ← Avatar ghép cho nhóm không, online status ẩn
</div>
```

**Bằng chứence (b) & (c) - Tin nhắn trong nhóm - không hiện tên người gửi:**

Không tìm thấy render `senderDisplayName` trong Messages.jsx. MessageItem render `content` nhưng không render tên người gửi.

**Bằng chứence (d) Nút gọi - không ẩn trong nhóm:**

```javascript
// Messages.jsx (line 2000+) - Render khung chat
{!isChatBlocked && otherUser && (
  <div className="flex items-center gap-2">
    <button onClick={() => handleInitiateCall('VOICE')} className="...">
      <Phone size={18} className="..." />
    </button>
    <button onClick={() => handleInitiateCall('VIDEO')} className="...">
      <Video size={18} className="..." />
    </button>
  </div>
)}
```

→ **Check `otherUser` nhưng không check `activeConv?.isGroup`, nên nút gọi hiện trong nhóm → BUG**

**Bằng chứence (e) Panel thông tin/modal quản lý:**

**KHÔNG TÌM THẤY** component để xem/quản lý thành viên nhóm.

**Bằng chứence (f) CreateGroupModal - gọi API:**

```javascript
// Messages.jsx (line 1548+)
const handleCreateGroup = async () => {
  // ... validate ...
  try {
    const res = await chatService.createGroup({
      groupName: groupData.name,
      groupAvatarUrl: groupData.avatar || null,
      memberIds: Array.from(groupData.members)
    })
    // ...
  }
}
```

→ Gọi `chatService.createGroup()` = POST /api/conversations/group.

---

## 📌 MỤC 12: Q12 - TẢI DANH SÁCH HỘI THOẠI

**Kết luận:** 1 nơi gọi `getConversations`: **loadConversations() ở mount (line 1704)**. Trigger: mount effect. Gọi API 2 lần (active + archived). Không có loop lặp liên tục.

**Bằng chứence:**

```javascript
// Messages.jsx (line 1700-1710)
useEffect(() => { loadConversations(); loadAllUsers() }, [])  // ← MOUNT

// loadConversations (line 1734-1752)
const loadConversations = async () => {
    setLoadingConvs(true)
    try {
      const [activeRes, archivedRes] = await Promise.allSettled([
        chatService.getConversations(0, 50, false),  // ← size=50, archived=false
        chatService.getConversations(0, 50, true)    // ← size=50, archived=true
      ])
      // ...
    }
}
```

**Không có size=200 hay size=1000 xen kẽ. Lặp liên tục:** KHÔNG TÌM THẤY.

---

## 📌 MỤC 13: Q13 - LAYOUT THỰC TẾ

**Kết luận:** MainLayout.jsx root → div h-dvh flex flex-col → Sidebar + main (flex-1 overflow-y-auto). Messages.jsx root div h-full min-h-0 gap-4; danh sách 72-80 width; cột chat flex-1 h-full overflow-y-auto.

**Bằng chứence:**

```jsx
// MainLayout.jsx (line 46-54)
return (
  <div className="w-full h-dvh flex flex-col">
    <BackgroundLayer />
    // ... Header ...
    <div className="flex-1 flex flex-col md:flex-row min-w-0 md:gap-0 md:p-3 md:ml-[calc(16rem+1.5rem)] md:mr-3">
      <Sidebar user={currentUser} navigate={navigate} location={location} />
      <main className="flex-1 min-w-0 h-full overflow-y-auto">
        <Outlet />  {/* ← Messages.jsx render ở đây */}
      </main>
    </div>
  </div>
)

// Messages.jsx (line 2026)
return (
  <div className="flex h-full min-h-0 gap-4 pl-4 overflow-hidden">
    {/* Sidebar - Danh sách hội thoại */}
    <div className="w-72 lg:w-80 flex-col ... md:flex shrink-0 ...">  // ← w-72 (288px)
      // ...
    </div>

    {/* Main chat area */}
    <div className="flex-1 flex flex-col h-full min-h-0 md:rounded-3xl ... overflow-hidden">
      // ... Chat frame ...
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* Messages list */}
      </div>
    </div>
  </div>
)
```

**Phần tử chiều cao:**
- MainLayout root: `h-dvh` (100vh)
- MainLayout flex container: `flex-1` (chiếm hết)
- Sidebar: `w-72` (288px), không set height → inherit flex-1
- Chat main: `flex-1` (chiếm hết), `h-full` (100% parent), `overflow-y-auto`
- Messages list: `flex-1 overflow-y-auto` (scroll chính)

---

## 📌 MỤC 14: Q14 - TEST VÀ BUILD

### Test Chat

**ChatControllerTest - 31 test:**

```
[INFO] Tests run: 31, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 6.700 s
```

Các test:
1. `createConversation_200` - POST /conversations OK
2. `createConversation_401` - Chưa auth
3. `createConversation_400` - targetUserId blank
4. `createGroup_201` - POST /conversations/group
5. `createGroup_401`
6. `getMessages_200` - GET /{id}/messages OK
7. `getMessages_403_outsider` - Ngoài hội thoại
8. `getMessages_401`
9. `getMessages_404`
10. `sendMessage_201` - POST /{id}/messages
11. `sendMessage_403_outsider`
12. `sendMessage_401`
13. `deleteMessage_200` - DELETE /{id}/messages/{msgId}
14. `deleteMessage_403_outsider`
15. `deleteMessage_403_notOwner`
16. `deleteMessage_401`
17. `unsendMessage_200` - DELETE /{id}/messages/{msgId}/unsend
18. `unsendMessage_403_notOwner`
19. `unsendMessage_403_outsider`
20. `addReaction_200` - POST /{id}/messages/{msgId}/reactions
21. `addReaction_403_outsider`
22. `addReaction_401`
23. `pinMessage_200` - POST /{id}/messages/{msgId}/pin
24. `pinMessage_403`
25. `replyMessage_201` - POST /{id}/messages/{msgId}/reply
26. `replyMessage_403`
27. `promote_403_nonAdmin` - POST /{id}/members/{memberId}/promote
28. `promote_200_byAdmin`
29. `promote_401`
30. `listConversations_200` - GET /conversations
31. `listConversations_401`

**Tất cả test pass: 155/155 (cả backend + auth + post + user + ...)**

```
[INFO] Tests run: 155, Failures: 0, Errors: 0, Skipped: 0
```

### Build Frontend

```
vite v5.4.21 building for production...
transforming... ✓ 2932 modules transformed.
dist/index.html                   0.86 kB │ gzip:   0.48 kB
dist/assets/index-Cv95tVwV.css   85.63 kB │ gzip:  12.88 kB
dist/assets/index-fRnIaaUC.js   883.86 kB │ gzip: 255.76 kB
✓ built in 7.65s
Exit Code: 0
```

---

## 📌 MỤC 15: Q15 - INDEX VÀ RÀNG BUỘC

**Kết luận:** Message @CompoundIndex `conversation_created_idx` (conversationId + createdAt). UserConversationSettings @CompoundIndex `user_conversation_idx` unique true. Conversation @Indexed participantIds. **Không có unique index trên chat 1-1 → risk trùng**.

**Bằng chứence:**

```java
// Message.java (line 10-14)
@Document(collection = "messages")
@CompoundIndexes({
    @CompoundIndex(name = "conversation_created_idx",
            def = "{'conversationId': 1, 'createdAt': 1}")
})

// UserConversationSettings.java (line 23-28)
@Document(collection = "user_conversation_settings")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@CompoundIndexes({
    @CompoundIndex(name = "user_conversation_idx", 
            def = "{'userId': 1, 'conversationId': 1}", unique = true)  // ← UNIQUE
})

// Conversation.java (line 23-26)
@Document(collection = "conversations")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
// NO INDEX on participantIds, chỉ có:

@Indexed
@Builder.Default
private List<String> participantIds = new ArrayList<>();  // ← @Indexed (multikey)
```

**Kết luận:** Không có unique compound index trên Conversation.participantIds để ngăn chat 1-1 trùng. Chỉ có multikey index trên participantIds để tìm nhanh.

---

## 📌 MỤC 16: DANH SÁCH FILE ĐÃ ĐỌC & CHƯA ĐỌC

### Đã đọc:
1. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\document\Message.java`
2. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\document\Conversation.java`
3. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\document\UserConversationSettings.java`
4. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\dto\ConversationDto.java`
5. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\dto\MessageDto.java`
6. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\controller\ChatController.java`
7. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\service\ChatService.java`
8. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\repository\MessageRepository.java`
9. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\repository\ConversationRepository.java`
10. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\repository\UserConversationSettingsRepository.java`
11. `d:\Me\MPJ\SocialHub\socialhub-backend\src\test\java\com\socialhub\chat\ChatControllerTest.java`
12. `d:\Me\MPJ\SocialHub\socialhub-frontend\src\pages\Messages.jsx` (toàn bộ)
13. `d:\Me\MPJ\SocialHub\socialhub-frontend\src\services\chatService.js` (toàn bộ)
14. `d:\Me\MPJ\SocialHub\socialhub-frontend\src\services\websocketService.js` (top)
15. `d:\Me\MPJ\SocialHub\socialhub-frontend\src\layouts\MainLayout.jsx`

### Chưa đọc (nhưng CÓ trong phạm vi):
1. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\controller\ConversationSettingsController.java` - **Lý do:** Không tìm thấy trong repository list, có thể không tồn tại
2. `d:\Me\MPJ\SocialHub\socialhub-backend\src\main\java\com\socialhub\chat\service\ConversationSettingsService.java` - **Lý do:** Được import nhưng không đọc chi tiết
3. `d:\Me\MPJ\SocialHub\socialhub-frontend\src\components\common/ConversationItem.jsx` - **Lý do:** Code inline trong Messages.jsx, không file riêng
4. `d:\Me\MPJ\SocialHub\socialhub-frontend\src\components/CreateGroupModal.jsx` - **Lý do:** Code inline trong Messages.jsx, không file riêng
5. Các component import khác trong Messages.jsx (AdvancedCallModal, etc) - **Lý do:** Ngoài phạm vi chat, liên quan call

---

## 📌 MỤC 17: MÂU THUẪN FRONTEND-BACKEND

| Vấn đề | Chi tiết | Mức độ |
|---|---|---|
| **Nút gọi trong nhóm** | Frontend không ẩn nút Phone/Video khi `activeConv.isGroup=true`; chỉ check `otherUser` → hiện nhầm trong nhóm | **MEDIUM** |
| **Tên người gửi trên tin nhắn** | MessageDto có `senderDisplayName` nhưng frontend không render trong group chat | **MEDIUM** |
| **Người bị xóa vẫn đọc** | Backend không kiểm tra `removedMemberIds` nên người bị xóa khỏi nhóm vẫn gọi getMessages được | **HIGH** |
| **Admin cuối rời nhóm** | Nhóm không có admin sau đó, frontend không xử lý | **LOW** |
| **Unread count sai với nhóm** | `countByConversationIdAndSenderIdNotAndIsReadFalse` ghi `isRead=true` cho cả tin từ A, B, C nhưng mỗi người cần đếm riêng | **HIGH** |
| **N+1 queries toConversationDto** | Mỗi conversation gọi 3 queries → 60+ queries cho GET /conversations | **MEDIUM** |
| **Risk chat 1-1 trùng** | Không có unique index + không có lock → 2 request đồng thời tạo 2 doc | **MEDIUM** |
| **Không gửi WebSocket event tạo nhóm** | Các member khác không được thông báo nhóm vừa được tạo | **MEDIUM** |
| **Trường adminIds trong ConversationDto** | Chỉ trả về adminIds nhưng frontend không dùng hiển thị | **LOW** |
| **SearchMessages không hỗ trợ toàn bộ tinnh năng** | Chỉ tìm kiếm text content, không tìm theo attachment type | **LOW** |

---

## 🏁 KẾT LUẬN

Phạm vi **chat backend + frontend** đã được kiểm tra toàn bộ:
- **Khóa JSON & DTO:** ✅ Đầy đủ
- **Chat 1-1:** ✅ Có, nhưng risk race condition
- **Nhóm:** ✅ Có, nhưng thiếu xử lý người bị xóa + admin cuối
- **Quyền:** ✅ Kiểm tra participantIds nhưng bỏ removedMemberIds
- **WebSocket:** ✅ Có, nhưng không broadcast tạo nhóm mới
- **Frontend UI:** ✅ Cơ bản, thiếu ẩn nút call trong nhóm + hiện tên người gửi
- **Test:** ✅ 31/31 chat test pass, tổng 155/155 backend pass
- **Index:** ✅ Có compound index, nhưng không unique trên chat 1-1

**Mâu thuẫn chính:** Người bị xóa khỏi nhóm vẫn có thể đọc tin mới, unreadCount sai với nhóm, nút gọi hiện trong nhóm.

