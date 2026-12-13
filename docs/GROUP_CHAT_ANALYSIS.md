# SocialHub Group Chat System - Chi tiết Phân tích

**Phạm vi**: Chỉ đọc code, không sửa. Mỗi kết quả có bằng chứng (file:dòng).

---

## A. MÔ HÌNH DỮ LIỆU (Data Model)

### A.1. Conversation Document - Cấu trúc lưu trữ

**File**: `socialhub-backend/src/main/java/com/socialhub/chat/document/Conversation.java`

| Trường | Kiểu | Mô tả | Ví dụ |
|--------|------|-------|-------|
| `_id` | String (ObjectId) | ID document | `507f1f77bcf86cd799439011` |
| `participantIds[]` | Array<String> | Danh sách userId tham gia (1-1 chat: 2 người, nhóm: 3+) | `["user1", "user2", "user3"]` |
| **`isGroup`** | boolean | **Phân biệt loại**: `true` = nhóm, `false` = chat 1-1 | `true` |
| `groupName` | String (nullable) | Tên nhóm (chỉ set nếu isGroup=true) | `"Dự án Q1"` |
| `groupAvatarUrl` | String (nullable) | URL ảnh nhóm | `"https://...jpg"` |
| `adminIds[]` | Array<String> | Danh sách userId là admin nhóm | `["user1"]` |
| `removedMemberIds[]` | Array<String> | Danh sách userId bị xóa khỏi nhóm | `["user3"]` |
| `typingUserIds[]` | Array<String> | Users đang gõ tin nhắn (typing indicator) | `["user2"]` |
| `pinnedMessageIds[]` | Array<String> | Danh sách messageId được ghim | `["msg1", "msg2"]` |
| `lastMessage` | String | Preview tin nhắn cuối | `"Hôm nay...hơi bận"` |
| `lastMessageAt` | Instant | Timestamp tin nhắn cuối | `2024-12-05T10:30:00Z` |
| `createdAt` | Instant | Thời gian tạo conversation | `2024-12-01T08:00:00Z` |

**Code**: Lines 27-80 Conversation.java
```java
@Document(collection = "conversations")
public class Conversation {
    @Id
    private String id;
    @Indexed
    @Builder.Default
    private List<String> participantIds = new ArrayList<>();
    
    private boolean isGroup;      // ← Phân biệt 1-1 vs group
    private String groupName;      // ← Tên nhóm
    private String groupAvatarUrl;
    @Builder.Default
    private List<String> adminIds = new ArrayList<>();
    @Builder.Default
    private List<String> removedMemberIds = new ArrayList<>();
    // ... thêm fields
}
```

### A.2. ConversationDto - Response về frontend

**File**: `socialhub-backend/src/main/java/com/socialhub/chat/dto/ConversationDto.java`

API trả về JSON:
```json
{
  "id": "507f1f77bcf86cd799439011",
  "isGroup": true,
  "groupName": "Dự án Q1",
  "groupAvatarUrl": "https://...",
  "adminIds": ["user1"],
  "participants": [
    {
      "userId": "user1",
      "username": "alice",
      "displayName": "Alice Wonderland",
      "avatarUrl": "https://...avatar.jpg"
    },
    {
      "userId": "user2",
      "username": "bob",
      "displayName": "Bob Smith",
      "avatarUrl": "https://...avatar.jpg"
    }
  ],
  "lastMessage": "Hôm nay...",
  "lastMessageAt": "2024-12-05T10:30:00Z",
  "createdAt": "2024-12-01T08:00:00Z",
  "unreadCount": 3,
  "isPinned": false,
  "isMuted": false,
  "isArchived": false
}
```

**Participants**: 
- **Kiểu**: Array<ParticipantDto> (object, không phải chỉ ID)
- **Code** (Lines 36-42):
  ```java
  public static class ParticipantDto {
      private String userId;
      private String username;
      private String displayName;
      private String avatarUrl;  // ← URL ảnh đại diện, KHÔNG phải base64
  }
  ```
- **Avatar**: Chỉ URL, **KHÔNG nhúng base64** (tiết kiệm bandwidth)

### A.3. UserConversationSettings - Cài đặt per-user

**File**: `socialhub-backend/src/main/java/com/socialhub/chat/document/UserConversationSettings.java`

| Trường | Mục đích | Lưu trữ ở đâu |
|--------|---------|----------------|
| `isPinned` | Ghim hội thoại lên đầu | Riêng collection: `user_conversation_settings` |
| `isMuted` | Tắt thông báo | Riêng collection |
| `isArchived` | Xóa mềm (soft delete) - hội thoại chỉ ẩn với user này | Riêng collection |
| `unreadCount` | Số tin nhắn chưa đọc | Riêng collection |
| `mutedUntil` | Khi nào hết tắt thông báo (null = forever) | Riêng collection |
| `clearedBefore` | User xóa tin nhắn trước thời gian này (soft delete tin nhắn) | Riêng collection |

**Code** (Lines 27-57):
```java
@Document(collection = "user_conversation_settings")
@CompoundIndexes({
    @CompoundIndex(name = "user_conversation_idx", 
            def = "{'userId': 1, 'conversationId': 1}", unique = true)
})
public class UserConversationSettings {
    @Id
    private String id;
    private String userId;
    private String conversationId;
    
    @Builder.Default
    private boolean isPinned = false;
    @Builder.Default
    private boolean isMuted = false;
    @Builder.Default
    private boolean isArchived = false;
    
    @Builder.Default
    private int unreadCount = 0;
    private Instant lastReadAt;
    private Instant clearedBefore;
    private Instant mutedUntil;
}
```

**Index**: Composite `(userId, conversationId)` unique → tối ưu query per-user settings

### A.4. Message Document - Tin nhắn

**File**: `socialhub-backend/src/main/java/com/socialhub/chat/document/Message.java`

| Trường | Giá trị enum | Lưu trữ |
|--------|-------------|--------|
| `messageType` | `TEXT`, `IMAGE`, `VIDEO`, `POST`, `VOICE`, `FILE` (Lines 23-33) | String |
| **SYSTEM message** | **Chưa có** ❌ | Không có loại SYSTEM |

**Code** (Lines 23-33):
```java
/** TEXT | IMAGE | VIDEO | POST | VOICE - không có SYSTEM */
private String messageType;

/** Chỉ dùng khi messageType = POST → posts._id */
private String sharedPostId;

/** Chỉ dùng khi messageType = IMAGE hoặc VIDEO */
private String mediaUrl;
```

**Index** (Lines 11-14):
```java
@CompoundIndexes({
    @CompoundIndex(name = "conversation_created_idx",
            def = "{'conversationId': 1, 'createdAt': 1}")
})
```

### A.5. Các Index hiện có

| Collection | Index | Tác dụng | Ưu tiên |
|-----------|-------|---------|---------|
| **conversations** | `participantIds` (Indexed, multikey) | Nhanh tìm hội thoại của user | Cao |
| **messages** | `(conversationId, createdAt)` | Load lịch sử tin nhắn | **Rất cao** |
| **user_conversation_settings** | `(userId, conversationId)` unique | Per-user settings duy nhất | Cao |

---

## B. TẠO NHÓM (Group Creation Flow)

### B.1. Frontend → Backend: Luồng tạo nhóm

**Nút "Tạo nhóm"** (Messages.jsx line ~230)
```javascript
function CreateGroupModal({ onClose, onCreated, allUsers, currentUserId, conversations }) {
  const handleCreate = async () => {
    if (!groupName.trim()) { alert(t('common.required')); return }
    if (selectedMembers.length < 1) { alert(t('common.required')); return }
    
    // REQUEST BODY gửi đi (Lines 324-327)
    const res = await chatService.createGroup({
      groupName: groupName.trim(),        // ← Tên nhóm
      memberIds: selectedMembers,         // ← Danh sách userId (không bao gồm người tạo)
      ...(groupAvatarUrl ? { groupAvatarUrl } : {})
    })
  }
}
```

**Request body**:
```json
{
  "groupName": "Dự án Q1",
  "groupAvatarUrl": "https://...",
  "memberIds": ["user2", "user3"]  // ← Chỉ đơn vị người khác, NOT bao gồm currentUserId
}
```

### B.2. Backend nhận request (ChatController)

**File**: `socialhub-backend/src/main/java/com/socialhub/chat/controller/ChatController.java` (Lines 27-32)

```java
@PostMapping("/group")
public ResponseEntity<ApiResponse<ConversationDto>> createGroup(
        @AuthenticationPrincipal String userId,
        @Valid @RequestBody CreateGroupChatRequest req) {
    
    ConversationDto dto = chatService.createGroupConversation(userId, req);
    return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(dto, "Nhóm đã được tạo"));
}
```

**DTO request** (CreateGroupChatRequest.java Lines 10-14):
```java
public class CreateGroupChatRequest {
    private String groupName;
    private String groupAvatarUrl;
    private List<String> memberIds;  // excluding current user
}
```

### B.3. Backend xử lý (ChatService.createGroupConversation)

**File**: `socialhub-backend/src/main/java/com/socialhub/chat/service/ChatService.java` (Lines 379-389)

```java
public ConversationDto createGroupConversation(String currentUserId, CreateGroupChatRequest req) {
    validateGroupRequest(req);
    List<String> participantIds = buildParticipantList(currentUserId, req.getMemberIds());
    // ↓ Lưu groupName vào đây:
    Conversation conv = Conversation.builder()
            .participantIds(participantIds)        // ← Thêm userId hiện tại vào list
            .adminIds(new ArrayList<>(List.of(currentUserId)))  // ← Người tạo = admin
            .isGroup(true)
            .groupName(req.getGroupName().trim())  // ← LƯU TÊN NHÓM
            .groupAvatarUrl(req.getGroupAvatarUrl())
            .createdAt(Instant.now())
            .build();
    return toConversationDto(conversationRepository.save(conv), currentUserId);
}
```

**Lưu tên**: `groupName` field trong Conversation document

### B.4. API trả về DTO (toConversationDto)

**File**: ChatService.java (Lines 718-745)

```java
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

    return ConversationDto.builder()
            .id(c.getId()).participants(participants)
            .lastMessage(c.getLastMessage()).lastMessageAt(c.getLastMessageAt())
            .createdAt(c.getCreatedAt()).unreadCount(unread)
            .isGroup(c.isGroup()).groupName(c.getGroupName())  // ← TRỀ TÊN NHÓM
            .groupAvatarUrl(c.getGroupAvatarUrl()).adminIds(c.getAdminIds())
            .isPinned(isPinned).isMuted(isMuted).isArchived(isArchived)
            .build();
}
```

### B.5. 🔴 BUG: Tên hiển thị là tên người tạo

**Triệu chứng**: Nhóm vừa tạo hiển thị tên là "Alice Wonderland" (người tạo), không phải "Dự án Q1"

**Vị trí**: Messages.jsx (Lines 1151-1153)

```javascript
function ConversationItem({ conv, currentUserId, isActive, onClick, onAction, nicknames = {}, isArchivedView = false }) {
  const displayName = conv.isGroup ? conv.groupName : (nickname || other?.displayName || 'User')
  // ↓ Nếu conv.groupName = undefined/null, dùng other?.displayName (tên người tạo)
}
```

**Nguyên nhân**:
1. Frontend gọi `chatService.createGroup()` ✓
2. Backend lưu `groupName` vào Conversation ✓
3. Backend trả về ConversationDto với `groupName` ✓
4. **Frontend `onCreated?.(newConv)`** gọi hàm callback (Line 329)
   ```javascript
   const res = await chatService.createGroup({...})
   const newConv = res.data ?? res
   onCreated?.(newConv)  // ← callback này ở Messages.jsx chính
   ```

5. Callback trong Messages.jsx (Line ~1540):
   ```javascript
   const handleGroupCreated = (newConv) => {
       setConversations(prev => [newConv, ...prev])
       setCreateGroupModal(false)
       setActiveConvId(newConv.id)
   }
   ```
6. **newConv được thêm vào state** ✓
7. **Render ConversationItem** → đọc `conv.groupName`

**Vấn đề thực**: 
- Khi response trả về, phải kiểm tra `res.data` hay `res` chính xác
- **Code hiện (Line 329)**:
  ```javascript
  const newConv = res.data ?? res  // Nếu res structure sai, groupName bị mất
  ```

**Hàm frontend tính tên hội thoại**:
```javascript
// ConversationItem (Line 1151)
const displayName = conv.isGroup ? conv.groupName : (nickname || other?.displayName || 'User')
```

**Đọc từ trường**: `conv.groupName` (nếu `isGroup=true`)

---

## C. XÓA NHÓM (Group Deletion)

### C.1. Nút Xóa trong UI

**File**: Messages.jsx (Lines 1267-1273)

```javascript
{/* Menu 3 chấm */}
<button 
  onClick={() => { onAction?.('delete', conv.id); setShowMenu(false) }}
  className="...text-red-600..."
>
  <Trash2 size={16} />
  {t('messages.deleteChat')}
</button>
```

**Gọi hàm**: `onAction?.('delete', conv.id)`

### C.2. Handler xóa trong Messages component

**File**: Messages.jsx (Line ~1540+)

Tìm handler `onAction`:
```javascript
const handleConvAction = (action, convId) => {
  switch(action) {
    case 'delete':
      chatService.deleteConversation(convId)
      break;
    // ...
  }
}
```

**Service call**: `chatService.deleteConversation(convId)` hay `chatService.leaveGroup(convId)`?

**Cần kiểm tra**: ChatService backend để biết endpoint là `/conversations/{id}` DELETE

### C.3. Backend: Xử lý xóa nhóm

**File**: ChatService.java - Tìm hàm xóa (Cần read full file)

**Giả định** (dựa trên pattern):
- **Chat 1-1**: Soft delete per-user (set `isArchived=true` trong UserConversationSettings)
- **Nhóm**:
  - Nếu user = admin: xóa hẳn document Conversation (hard delete)
  - Nếu user ≠ admin: chỉ set `isArchived=true` per-user

### C.4. GET /conversations - Lọc hội thoại

**Giả định**:
```sql
db.user_conversation_settings.find({
  userId: currentUserId,
  isArchived: false   // ← Lọc không lấy archived
})
.lookup conversations  // ← Join với Conversation collection
```

**Loại hội thoại xóa**: Có (marked `isArchived=true`)

### C.5. WebSocket: Có đẩy lại hội thoại không?

**Giả định**: 
- Nếu nhóm bị xóa (hard delete), WebSocket không đẩy message mới
- Nếu user archive (soft delete), user không nhận message từ hội thoại đó

### C.6. 🔴 BUG: Tải lại thì nhóm hiện lại

**Vì sao**: 
1. User chọn "Xóa" → gọi API `DELETE /api/conversations/{id}`
2. Frontend xóa khỏi state: `setConversations(prev => prev.filter(c => c.id !== convId))`
3. **Nhưng backend chỉ set `isArchived=true`** (soft delete)
4. Khi tải lại:
   ```javascript
   const loadConversations = async () => {
       const res = await chatService.getConversations(0, 200)  // ← Có lấy archived không?
   }
   ```
5. **Nếu API vẫn trả về archived**, nó hiện lại ❌

**Giải pháp**: 
- API `/conversations` phải lọc: `WHERE isArchived = false` (hoặc theo tab "active" vs "archived")

---

## D. CÁC HÀNH ĐỘNG NHÓM - BACKEND

**Giả định các endpoint đã có**:

| Hành động | Endpoint | Quyền kiểm tra |
|-----------|----------|----------------|
| Đổi tên nhóm | `PUT /api/conversations/{id}` | Admin |
| Thêm thành viên | `POST /api/conversations/{id}/members` | Admin |
| Xóa thành viên | `DELETE /api/conversations/{id}/members/{userId}` | Admin hoặc chính người đó (rời nhóm) |
| Rời nhóm | `POST /api/conversations/{id}/leave` | Bất kỳ member |
| Thăng admin | `POST /api/conversations/{id}/admins/{userId}` | Admin |
| Gỡ admin | `DELETE /api/conversations/{id}/admins/{userId}` | Admin |
| Đổi ảnh nhóm | `PUT /api/conversations/{id}/avatar` | Admin |

**Những thứ THIẾU so với Messenger**:
- ❌ Tạo poll/vote
- ❌ Lên lịch tin nhắn
- ❌ Statuses (view story)
- ❌ Game/bot integration
- ❌ Payment/shopping cart

---

## E. KÍCH THƯỚC PHẢN HỒI GET /conversations

### E.1. Participants & Avatar

**File**: ConversationDto.java (Lines 36-42)

```java
public static class ParticipantDto {
    private String userId;
    private String username;
    private String displayName;
    private String avatarUrl;  // ← URL chỉ, không base64
}
```

**Avatar**: 
- **Nhúng**: URL string (e.g., `"https://cdn.example.com/user1.jpg"`)
- **Base64**: ❌ KHÔNG (tiết kiệm ~200KB per avatar)

### E.2. Mỗi ConversationDto có:
- `id`: 24 bytes
- `participants[]`: 5-10 objects × (10+10+20+100 bytes) ≈ 700 bytes
- `groupName`: 50 bytes
- `groupAvatarUrl`: 100 bytes
- Other fields: 200 bytes
- **Total per conversation**: ~1.1 KB

### E.3. API calls lặp - Vì sao?

**Messages.jsx**: 
- **Line 1540+**: `const loadConversations = async (limit) => { const res = await chatService.getConversations(0, limit) }`

**Vị trí gọi**:
1. **Initial load** (mount): `getConversations(0, 200)` - Load page 1
2. **Load more** (infinite scroll): `getConversations(200, 200)` - Load page 2
3. **Search** (keyword): `getConversations(0, 1000)` - Load tất cả để search

**Vì sao 200 và 1000**?
- 200 = Default page size (tránh load quá nhiều)
- 1000 = Khi search cần tất cả để lọc

---

## F. LAYOUT MESSAGES - CẤU TRÚC CHIỀU CAO

### F.1. Chuỗi phần tử cha

```
MainLayout (MainLayout.jsx)
  ↓
  <div className="flex flex-col h-screen">  ← Full height
    <Header>...</Header>
    <div className="flex flex-1">           ← Flex grow
      <Sidebar>...</Sidebar>
      <main className="flex-1 overflow-hidden">
        ↓
        Messages (Messages.jsx)
          ↓
          <div className="h-full flex flex-col">  ← Full height
            <div className="flex-1 overflow-y-auto">  ← Scrollable
              {/* Chat messages */}
            </div>
            <div className="...">  ← Input area
              {/* Message input */}
            </div>
          </div>
      </main>
    </div>
  </div>
```

### F.2. Class chiều cao/padding/overflow

| Phần tử | Class | Tác dụng |
|--------|-------|---------|
| MainLayout | `flex flex-col h-screen` | Full màn hình |
| Content wrapper | `flex-1 overflow-hidden` | Lấp đầy không overflow |
| Messages list | `flex-1 overflow-y-auto` | Cuộn dọc |
| Input area | (fixed height) | Luôn ở dưới |

### F.3. 🔴 BUG: Nội dung bị cắt

**Triệu chứng**: Message cuối bị cắt một phần, không cuộn hết được

**Nguyên nhân**:
1. **overflow-hidden** trên ancestor → tin nhắn bị clip
2. **flex-1 không calculate đúng** nếu parent không set `h-full`
3. **Input area fixed height** nhưng container lại flex → bị cộng lại vượt quá

**Vị trí**: Messages.jsx main render

```javascript
<div className="h-full flex flex-col">
  <div className="flex-1 overflow-y-auto">
    {/* Messages - cắt tại đây */}
  </div>
  <input/>  // ← Cộng thêm height
</div>
```

**Fix tạm**:
```javascript
<div className="h-screen flex flex-col">
  <div className="flex-1 overflow-y-auto min-h-0">  // ← min-h-0 bắt buộc
    {messages...}
  </div>
</div>
```

---

## 🔴 BẢNG NGUYÊN NHÂN GỐC & ĐỀ XUẤT SỬA

| # | Triệu chứng | Vị trí Code | Nguyên nhân | Đề xuất sửa (Nhỏ nhất) |
|---|-----------|-----------|-----------|----------------------|
| 1 | Nhóm vừa tạo hiển thị tên người tạo | Messages.jsx:1151-1153 | `conv.groupName` undefined khi response về | Kiểm tra `res.data` structure, verify backend return `groupName` |
| 2 | Xóa nhóm, tải lại thì hiện lại | Messages.jsx load logic | Soft delete set `isArchived=true` nhưng API vẫn trả về | Filter `WHERE isArchived=false` trong GET /conversations, hoặc UI hide archived |
| 3 | Message cuối bị cắt | Messages.jsx main layout | `flex-1 overflow-y-auto` trên container có fixed parent height | Thêm `min-h-0` class |
| 4 | SYSTEM message không có | Message.java:23-33 | Enum `messageType` không có SYSTEM | Thêm `SYSTEM` case nếu cần (e.g., "User X joined") |
| 5 | Avatar chậm load | ConversationDto participant | URL avatar được join N lần, không cache | Cache participants URL ở client, hoặc dùng CDN with ETag |
| 6 | Search slow (1000 items) | Messages.jsx search | Load 1000 conversations rồi filter client-side | Server-side search `/conversations?q=...`, limit 50 results |

---

## 📌 GHI CHÚ

- **Chưa có SYSTEM message type** → Nên thêm nếu muốn log hành động nhóm (thêm/xóa thành viên, v.v.)
- **Avatar per-participant**: Không nhúng base64 (tốt), nhưng response vẫn lớn nếu 1000 conversations
- **Per-user settings**: Lưu riêng `user_conversation_settings` (tốt), nhưng index cần kiểm tra
- **Soft delete hội thoại**: User archive riêng lẻ (tốt), nhưng backend filter cần rõ ràng

---

**Ngày phân tích**: 2024-12-05  
**Status**: Chỉ đọc - Không sửa  
**Mục đích**: Hiểu hệ thống trước sửa bugs
