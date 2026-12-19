# SocialHub — Endpoint Coverage (Backend ↔ Frontend)

> Sinh ngày 2026-12-04 bằng phân tích tĩnh code (chỉ đọc). 
> Backend: `socialhub-backend/src/main/java/com/socialhub/**/controller` · Frontend: `socialhub-frontend/src`.
>
> Trạng thái UI:
> - **C2** (Glassmorphism foundation) ✅ COMPLETE
> - **D1** (Auth pages + Feed) ✅ COMPLETE
> - **D2** (PostDetail, Bookmarks, nested comments, media upload) ✅ COMPLETE
> - **D3** (Profile, Settings glassmorphism + pagination + API fixes) ✅ COMPLETE
> - **D4b** (Messages, Group management, AdvancedCallModal glassmorphism + missing UI) ✅ COMPLETE
> - **D5** (Discover, Search, Notifications glassmorphism + searchService/discoverService + dọn fetch/imgur/dead services) ✅ COMPLETE
> - **D6** (Remaining)
>
> Endpoint coverage classification:
> - **OK** — endpoint được gọi từ UI (qua service, `api` axios trực tiếp, hoặc `fetch` trong page/component)
> - **Có service nhưng chưa có UI** — đã có hàm trong `src/services` nhưng không component nào gọi
> - **Chưa có service** — frontend không có đường gọi nào tới endpoint

## 1. Auth — `/api/auth` (AuthController)

| Endpoint | Hàm service | Component/Page dùng | Trạng thái |
|---|---|---|---|
| POST /auth/register | api.post('/auth/register') | Register.jsx (D5 fix) ✅ | OK |
| POST /auth/login | api.post('/auth/login') | AuthContext — `api.post` trực tiếp; Login form | OK |
| POST /auth/refresh | api.post('/auth/refresh') | api.js interceptor (401 retry) + AuthContext silent refresh | OK |
| POST /auth/logout | api.post('/auth/logout') | AuthContext.logout — nút đăng xuất | OK |
| POST /auth/logout-all | api.post('/auth/logout-all') | Settings.jsx — "Đăng xuất các thiết bị khác" | OK |
| GET /auth/sessions | api.get('/auth/sessions') | Settings.jsx — tab Bảo mật / danh sách thiết bị | OK |
| DELETE /auth/sessions/{sessionId} | api.delete('/auth/sessions/...') | Settings.jsx — nút "Đăng xuất" từng thiết bị | OK |
| POST /auth/verify-email | authApi.verifyEmail | VerifyEmail.jsx (D5 fix) ✅ | OK |
| POST /auth/resend-verification | authApi.resendVerificationEmail | EmailVerificationBanner.jsx, VerifyEmail.jsx (D5 fix) ✅ | OK |
| POST /auth/forgot-password | authApi.requestPasswordReset | ForgotPassword.jsx (D5 fix) ✅ | OK |
| POST /auth/reset-password | authApi.resetPassword | ResetPassword.jsx (D5 fix) ✅ | OK |
| POST /auth/oauth/google | authApi.authenticateWithGoogle | Login.jsx — nút Google Sign-In | OK |

Ghi chú (D5): Đã xóa các hàm chết trong `authApi.js` (`login`, `refreshToken`, `logout`, `logoutAllSessions`, `getSessions`, `revokeSession`, `getCurrentUser`, `updateProfile`, `changePassword`).

## 2. Users — `/api/users` (UserController, BlockController)

| Endpoint | Auth | Hàm service | Component/Page dùng | Trạng thái |
|---|---|---|---|---|
| GET /api/users | public | userService.getAllUsers | Messages.jsx (danh sách chọn user chat mới), CallTest.jsx | OK |
| GET /api/users/{username} | public | userService.getUserByUsername | Profile.jsx — userService (D3 fix) ✅ | OK |
| GET /api/users/search?q= | public | userService.searchUsers | Messages.jsx — ô tìm user (new chat / thêm thành viên nhóm) | OK |
| GET /api/users/username/{username} | JWT | userService.getUserByUsername | — | Có service nhưng chưa có UI |
| PUT /api/users/me | JWT | userService.updateProfile | Profile.jsx — modal sửa hồ sơ (D3 fix) ✅ | OK |
| PUT /api/users/me/password | JWT | userService.changePassword | Settings.jsx — form đổi mật khẩu | OK |
| PUT /api/users/me/avatar | JWT | userService.updateAvatar | Profile.jsx — modal sửa hồ sơ (D3 fix) ✅ | OK |
| PUT /api/users/me/cover | JWT | userService.updateCover | Profile.jsx — modal sửa hồ sơ (D3 fix) ✅ | OK |
| GET /api/users/me/blocked | JWT | blockService.getBlockedUsers | Settings.jsx — danh sách đã chặn, nút Bỏ chặn | OK |
| POST /api/users/{id}/follow | JWT | userService.toggleFollow | Profile.jsx, Discover.jsx (D5 fix) ✅ | OK |
| GET /api/users/{id}/followers | public | userService.getFollowers | Profile.jsx — modal Followers (D3 fix) ✅ | OK |
| GET /api/users/{id}/following | public | userService.getFollowing | Messages.jsx (users có thể chat), Profile.jsx modal Following (D3 fix) ✅ | OK |
| GET /api/users/{id}/reposts | public | *(không có wrapper)* | Profile.jsx — tab Reposts | OK |
| GET /api/users/{id}/liked-posts | public | *(không có wrapper)* | Profile.jsx — tab Đã thích | OK |
| POST /api/users/{id}/block | JWT | blockService.blockUser | Messages.jsx (menu ngữ cảnh), Profile.jsx (nút Chặn, D3 fix) ✅ | OK |
| DELETE /api/users/{id}/block | JWT | blockService.unblockUser | Settings.jsx — nút Bỏ chặn, Profile.jsx (D3 fix) ✅ | OK |
| POST /api/users/{id}/nickname | JWT | nicknameService.setNickname | Messages.jsx — modal đặt biệt danh (D4b) ✅ | OK |
| GET /api/users/{id}/nickname | JWT | nicknameService.getNickname | Messages.jsx — hiển thị biệt danh (D4b) ✅ | OK |
| GET /api/users/{userId}/block/status | JWT | chatService.checkBlockStatus | Messages.jsx — banner đã chặn / bị chặn (D4b) ✅ | OK |
| GET /api/users/blocked (BlockController) | public* | chatService.getBlockedUsers | — | Có service nhưng chưa có UI (trùng /me/blocked) |

**D3 thay đổi (Profile.jsx glassmorphism + fixes):**
- **Glassmorphism styling:** cover overlay gradient, glass header, sticky tabs, edit modal glass backdrop-blur-md, followers/following modal glass cards, loading skeletons glass effect, error state glass card
- **API integration fixes:** 
  - fetchProfile: `userService.getUserByUsername()` ✅
  - Followers/Following modals: `userService.getFollowers()` + `userService.getFollowing()` ✅
  - Profile save: `userService.updateProfile()` + `userService.updateAvatar()` + `userService.updateCover()` ✅
  - Block/Unblock: `blockService.blockUser()` + `blockService.unblockUser()` ✅ (fixed hardcoded fetch)
  - Posts tab: `postService.getUserPosts(userId, page, size)` with infinite scroll "Xem thêm" button ✅
- **Media upload fix:** removed canvas compression, now upload file → `postService.uploadMedia()` → get URL → setEditForm ✅
- **i18n:** added `useTranslation` + t() calls for hardcoded strings ✅
- **Lucide icons:** replaced Material Symbols with lucide-react (ChevronLeft, MessageCircle, MoreVertical, Camera, AlertCircle, Loader2) ✅
- **UserFollowCard component:** glass card styling + lucide icons ✅

**D3 thay đổi (Settings.jsx glassmorphism):**
- **Glassmorphism styling:** sticky glass header, glass tabs with icons, glass tab cards, glass error/success alerts, glass empty states, loading skeletons
- **API integration:** all endpoints already integrated (blockService, userService, api for sessions)
- **Lucide icons:** replaced Material Symbols with lucide-react (SettingsIcon, Moon, Sun, Bell, Lock, Shield, AlertCircle, Eye, EyeOff, Loader2, Users, Smartphone) ✅
- **i18n:** all UI strings use i18n (useTranslation hook) ✅
- **Build:** ✅ clean build (812.30 KB JS, 240.13 KB gzipped)

**D4a thay đổi (Messages.jsx glassmorphism + reply/unsend/pin/forward/search + block feature fix):**
- **Glassmorphism layout:** floating glass cards (gap-3, rounded-3xl) for sidebar + chat frame; no blur on message bubbles
- **New features implemented:**
  - ✅ **Reply:** quote block above input with sender name, close button, parentCommentId embed
  - ✅ **Unsend:** separate from delete (blue Undo2 icon), "Thu hồi" label, only sender sees option
  - ✅ **Pin:** notification bar at top of chat with "Xem" + unpin button, scroll-to-message
  - ✅ **Forward:** modal with multi-select conversations + search
  - ✅ **Search messages:** search icon in header, modal with debounced results, click to scroll-to-message
- **i18n:** 42 new keys added (vi.json + en.json) ✅
- **Icons:** all lucide-react (Search, Send, Plus, Trash2, Edit, Undo2, Pin, Share2, Reply, etc.) ✅
- **Build:** ✅ clean (869 KB JS, 252 KB gzipped, zero errors)

**D4a-fix (Messages layout):** Floating glass cards with proper gap spacing per skill ✅

**Block Feature Fix (Comprehensive):**
- **Backend:** SearchController.searchUsers() + UserService.getUserProfile() + PostService (getFeed, getFollowingFeed, getUserPosts, getPostById, searchPosts) all now filter blocked users bidirectionally
- **Frontend:** Profile.jsx now checks block status before allowing profile access; blockService.checkBlockStatus() integrated
- **Result:** Blocked users cannot be searched, viewed, or access each other's posts/feeds ✅
- **Build:** ✅ clean build, zero errors (812.30 kB JS, 240.13 kB gzipped)

## 3. Posts & tương tác — `/api/posts`, `/api/bookmarks`, `/api/comments` (PostController, Like/Bookmark/CommentController)

| Endpoint | Auth | Hàm service | Component/Page dùng | Trạng thái |
|---|---|---|---|---|
| POST /api/posts | JWT | postService.createPost | CreatePostBar.jsx — nút "Đăng" | OK |
| GET /api/posts/feed | JWT | postService.getFeed | Feed.jsx — tab "For You" + infinite scroll | OK |
| GET /api/posts/following | JWT | postService.getFollowingFeed | Feed.jsx — tab "Following" | OK |
| GET /api/posts/public | public | *(đã xóa wrapper trùng ở D5)* | — (Discover dùng /discover/popular-posts) | Đã dọn (D5) |
| GET /api/posts/{id} | public | postService.getPostById | PostDetail.jsx (deep-link) | OK |
| PUT /api/posts/{id} | JWT | postService.updatePost | PostCard.jsx — modal Sửa bài | OK |
| DELETE /api/posts/{id} | JWT | postService.deletePost | PostCard.jsx — xóa bài | OK |
| GET /api/posts/search | public | *(đã xóa wrapper trùng ở D5)* | — (Search.jsx dùng /search/posts) | Đã dọn (D5) |
| GET /api/posts/user/{userId} | JWT | postService.getUserPosts | Profile.jsx — tab Bài viết with pagination (D3 fix) ✅ | OK |
| POST /api/posts/{id}/repost | JWT | *(không có wrapper)* | RepostButton.jsx — nút repost (`fetch` trực tiếp) | OK |
| POST /api/posts/{id}/like | JWT | likeService.toggleLike | PostCard.jsx — nút tim | OK |
| GET /api/posts/{id}/likes | JWT | likeService.getPostLikes | EngagementModal.jsx — mở modal số lượt thích | OK |
| POST /api/posts/{id}/bookmark | JWT | bookmarkService.toggleBookmark | PostCard.jsx (nút bookmark), Bookmarks.jsx (nút Remove) | OK |
| GET /api/bookmarks | JWT | bookmarkService.getBookmarks | Bookmarks.jsx + infinite scroll | OK |
| POST /api/posts/{id}/comments | JWT | commentService.createComment | PostCard.jsx — ô bình luận & nút Trả lời (bình luận lồng nhau qua parentCommentId) | OK |
| GET /api/posts/{id}/comments | JWT | commentService.getPostComments | PostCard.jsx — mở mục bình luận | OK |
| DELETE /api/comments/{id} | JWT | commentService.deleteComment | PostCard.jsx — icon xóa bình luận | OK |

## 4. Chat — `/api/conversations` (ChatController, FileUploadController, ConversationSettingsController)

| Endpoint | Hàm service | Component/Page dùng | Trạng thái |
|---|---|---|---|
| POST /conversations | chatService.startConversation | Messages.jsx (chọn user mới), Profile.jsx (nút Nhắn tin), ShareButton | OK |
| POST /conversations/group | chatService.createGroup | Messages.jsx — modal tạo nhóm | OK |
| GET /conversations | chatService.getConversations | Messages.jsx (danh sách hội thoại), Sidebar (badge), ShareButton | OK |
| GET /conversations/{id}/messages?latest=&anchor= | chatService.getMessages | Messages.jsx — mở hội thoại, tìm trang chứa tin gốc | OK |
| GET /threads?page=&size=&unreadOnly=&followingOnly= | chatService.getThreads | ThreadList, badge chuỗi | OK |
| GET /conversations/{id}/messages/{root}/thread?before=&page=&size= | chatService.getThread | ThreadPanel, tải lịch sử | OK |
| GET /conversations/{id}/threads?roots= | chatService.getThreadSummaries | useThreads, cập nhật theo lô | OK |
| PUT /conversations/{id}/threads/{root}/read?lastMessageId= | chatService.markThreadRead | ThreadPanel | OK |
| PUT /conversations/{id}/threads/{root}/follow | chatService.followThread | ThreadPanel | OK |
| DELETE /conversations/{id}/threads/{root}/follow | chatService.followThread | ThreadPanel | OK |
| GET /conversations/{id}/messages?after= | chatService.getMessagesAfter | Messages.jsx — sync sau WS reconnect | OK |
| POST /conversations/{id}/messages | chatService.sendMessage | Messages, ShareButton, ThreadComposer — threadRootId, replyToMessageId, clientMessageId | OK |
| PUT /conversations/{id}/messages/read | chatService.markRead | Messages.jsx — mở hội thoại / nhận tin mới | OK |
| PUT /conversations/{id}/messages/{msgId} | chatService.editMessage | Messages, ThreadPanel | OK |
| DELETE /conversations/{id}/messages/{msgId} | chatService.deleteMessage | Messages, ThreadPanel | OK |
| POST /conversations/{id}/messages/{msgId}/reply | chatService.replyMessage | — | Có service nhưng chưa có UI |
| DELETE /conversations/{id}/messages/{msgId}/unsend | chatService.unsendMessage | Messages, ThreadPanel | OK |
| POST /conversations/{id}/messages/{msgId}/pin | chatService.pinMessage | — | Có service nhưng chưa có UI |
| DELETE /conversations/{id}/messages/{msgId}/pin | chatService.unpinMessage | — | Có service nhưng chưa có UI |
| POST /conversations/{id}/messages/{msgId}/forward | chatService.forwardMessage | — | Có service nhưng chưa có UI |
| GET /conversations/{id}/messages/search | chatService.searchMessages | — | Có service nhưng chưa có UI |
| POST /conversations/{id}/messages/{msgId}/reactions | chatService.addReaction | Messages, ThreadPanel | OK |
| DELETE /conversations/{id}/messages/{msgId}/reactions | chatService.removeReaction | Messages, ThreadPanel | OK |
| POST /conversations/{id}/typing | chatService.startTyping | — (UI dùng WebSocket `/app/chat/typing`) | Có service nhưng chưa có UI |
| DELETE /conversations/{id}/typing | chatService.stopTyping | — (UI dùng WebSocket) | Có service nhưng chưa có UI |
| POST /conversations/{id}/messages/upload | chatService.uploadFile | — (UI dùng /media/upload) | Có service nhưng chưa có UI |
| POST /conversations/{id}/avatar | chatService.uploadGroupAvatar | Messages.jsx — upload /media/upload rồi POST /conversations/{id}/avatar (D4b) ✅ | OK |
| PUT /conversations/{id} (cập nhật nhóm) | chatService.updateGroup / updateConversation | Messages.jsx — đổi tên nhóm, thêm/xóa thành viên | OK |
| DELETE /conversations/{id}/leave | chatService.leaveGroup | Messages.jsx — nút Rời nhóm | OK |
| DELETE /conversations/{id} | chatService.deleteConversation | Messages.jsx — xóa nhóm / xóa hội thoại phía mình | OK |
| POST /conversations/users/presence | chatService.getPresence | Messages.jsx — chấm online/last seen | OK |
| POST /conversations/{id}/members/{memberId}/promote | chatService.promoteMember | Messages.jsx — nút thăng Admin trong GroupManagementModal (D4b) ✅ | OK |
| DELETE /conversations/{id}/members/{memberId}/promote | chatService.demoteMember | Messages.jsx — nút gỡ Admin trong GroupManagementModal (D4b) ✅ | OK |
| POST /conversations/{id}/settings/pin | chatService.pinConversation | Messages.jsx — menu ngữ cảnh hội thoại | OK |
| DELETE /conversations/{id}/settings/pin | chatService.unpinConversation | Messages.jsx — menu ngữ cảnh | OK |
| POST /conversations/{id}/settings/mute | chatService.muteConversation | Messages.jsx — menu ngữ cảnh | OK |
| DELETE /conversations/{id}/settings/mute | chatService.unmuteConversation | Messages.jsx — menu ngữ cảnh | OK |
| POST /conversations/{id}/settings/archive | chatService.archiveConversation | Messages.jsx — menu ngữ cảnh + tab Đã lưu trữ (D4b) ✅ | OK |
| DELETE /conversations/{id}/settings/archive | chatService.unarchiveConversation | Messages.jsx — tab Đã lưu trữ (D4b) ✅ | OK |
| POST /conversations/{id}/settings/unread | chatService.markAsUnread | Messages.jsx — menu ngữ cảnh | OK |
| GET /conversations/{id}/settings | chatService.getConversationSettings | — | Có service nhưng chưa có UI |

Files service chết đã xóa (D4b): `groupChatService.js`, `callService.js`.

## 5. Calls — `/api/conversations/{id}/calls`, `/api/calls` (CallController, ChatController)

| Endpoint | Hàm service | Component/Page dùng | Trạng thái |
|---|---|---|---|
| GET /calls/ice-servers (public) | callApi.getIceServers + webrtcService | CallTest.jsx, Messages.jsx — thiết lập WebRTC | OK |
| POST /conversations/{id}/calls | chatService.initiateCall / callApi.initiateCall | Messages.jsx (nút gọi thoại/video), CallTest.jsx | OK |
| PUT /conversations/calls/{callId} | chatService.updateCallStatus / callApi.accept/decline/endCall | Messages.jsx (Accept/Decline/End), CallTest.jsx | OK |
| GET /conversations/{id}/calls | chatService.getCallHistory | Messages.jsx — modal Lịch sử cuộc gọi (D4b) ✅ | OK |

## 6. Notifications — `/api/notifications`

| Endpoint | Hàm service | Component/Page dùng | Trạng thái |
|---|---|---|---|
| GET /api/notifications | notificationService.getNotifications | Notifications.jsx (Glassmorphism + nhóm Hôm nay/Trước đó, D5) ✅ | OK |
| GET /api/notifications/unread-count | notificationService.getUnreadCount | Notifications.jsx, Sidebar.jsx (badge) | OK |
| PUT /api/notifications/read-all | notificationService.markAllRead | Notifications.jsx — nút "Đọc tất cả" (D5) ✅ | OK |
| PUT /api/notifications/{id}/read | notificationService.markOneRead | Notifications.jsx — click từng thông báo (D5) ✅ | OK |

## 7. Search & Discover — `/api/search`, `/api/discover`

| Endpoint | Auth | Hàm service | Component/Page dùng | Trạng thái |
|---|---|---|---|---|
| GET /api/search/users?q= | JWT | searchService.searchUsers (D5 mới) | Search.jsx — tab Người dùng (D5 fix) ✅ | OK |
| GET /api/search/posts?q= | JWT | searchService.searchPosts (D5 mới) | Search.jsx — tab Bài viết (D5 fix) ✅ | OK |
| GET /api/search/hashtags?tag= | JWT | searchService.searchHashtags (D5 mới) | Search.jsx — tab Hashtag (D5 fix) ✅ | OK |
| GET /api/discover/popular-posts | JWT | discoverService.getPopularPosts (D5 mới) | Discover.jsx (D5 fix) ✅ | OK |
| GET /api/discover/suggested-users | JWT | discoverService.getSuggestedUsers (D5 mới) | Discover.jsx — kèm userService.toggleFollow (D5 fix) ✅ | OK |

## 8. Media — `/api/media`

| Endpoint | Hàm service | Component/Page dùng | Trạng thái |
|---|---|---|---|
| POST /api/media/upload | postService.uploadMedia (D2 mới) | CreatePostBar.jsx — tải lên từng ảnh của bài viết | OK |
| POST /api/media/upload/batch | postService.uploadMediaBatch (D2 mới) | — | Có service, chưa dùng trong UI |
| POST /api/media/upload | chatService.uploadAttachment | Messages.jsx — đính kèm file trong chat | OK |

**D2 thay đổi:**
- **Loại bỏ Imgur** khỏi CreatePostBar.jsx — tất cả upload ảnh bài viết giờ qua `/api/media/upload`
- **Thêm postService.uploadMedia()** — wrapper axios cho upload đơn
- **Thêm postService.uploadMediaBatch()** — wrapper axios cho upload hàng loạt (dự phòng)
- **Glass styling** cho CreatePostBar modal, preview grid, media input
- **i18n hoàn chỉnh** cho tất cả chuỗi CreatePostBar

## 9. Health & Dev

| Endpoint | Auth | Component dùng | Trạng thái |
|---|---|---|---|
| GET /api/health | public | App-debug.jsx (debug) | OK (debug) |
| GET /api/health/detailed, /api/health/db | public | — | Chưa có service |
| POST /api/dev/seed, DELETE /api/dev/seed/reset | public | — | Chưa có service (dev-only, đúng thiết kế) |

## 10. Vấn đề kiến trúc frontend phát hiện

1. **Raw `fetch` hardcoded `http://localhost:8080/api`** đã loại bỏ hoàn toàn (D2: RepostButton, D3: Profile, D5: Discover, Search, Register, ForgotPassword, ResetPassword, VerifyEmail, PostCard Imgur) ✅
2. **Trùng lặp service:** đã xóa `callService.js`, `groupChatService.js` (D4b), và `postService.getPublicFeed`/`searchPosts` + hàm chết `authApi` (D5) ✅
3. **Loại bỏ hoàn toàn Imgur** khỏi `CreatePostBar.jsx` (D2) và `PostCard.jsx` (D5) — toàn bộ upload dùng `/api/media/upload` ✅

---

## 11. Endpoint chưa có UI — xếp theo mức độ quan trọng với mạng xã hội

| # | Endpoint(s) | Lý do quan trọng |
|---|---|---|
| 1 | **Quản trị nhóm: POST/DELETE /conversations/{id}/members/{memberId}/promote** (thăng/gỡ admin nhóm) | Nhóm chat không tự quản trị được: không thể chỉ định admin mới, rủi ro nhóm mồ côi khi admin rời đi. Messages.jsx đã có UI thêm/xóa thành viên + đổi tên, chỉ thiếu nút thăng/gỡ admin. |
| 2 | **Chat: reply, unsend, pin/unpin, forward message** (5 endpoint, service đã có sẵn) | Tính năng nhắn tin cơ bản mà mọi MXH có. Đặc biệt *unsend* (thu hồi) và *pin* (ghim tin quan trọng) — user chỉ có "xóa" một chiều. Service đã viết đủ, chỉ cần gắn vào menu tin nhắn. |
| 3 | **PUT /users/me/avatar, PUT /users/me/cover** | Hồ sơ cá nhân chưa có nút tải ảnh đại diện/ảnh bìa — user phải dán URL tay. Backend + service sẵn, chỉ cần UI upload (nên chuyển từ Imgur sang /api/media/upload). |
| 4 | **GET /conversations/{id}/messages/search** | Tìm tin nhắn cũ trong hội thoại — tính năng chat thiết yếu, service đã có. |
| 5 | **Archive hội thoại (POST/DELETE /settings/archive)** | Sắp xếp hộp thư: ẩn hội thoại cũ mà không xóa. Cùng family với pin/mute đã có UI — chỉ thiếu archive. |
| 6 | **GET /conversations/{id}/calls (lịch sử cuộc gọi)** | Hiển thị cuộc gọi nhỡ/đã gọi là phần của trải nghiệm gọi; service có sẵn. |
| 7 | **POST /media/upload/batch** | Tạo bài nhiều ảnh / carousel nhanh hơn; backend đã có. |
| 8 | **Nickname (POST/GET /users/{id}/nickname)** | Ghi nhớ tên thân mật trong chat — service `nicknameService.js` đã viết, chỉ cần thêm vào UI Messages. |
| 9 | **GET /users/{userId}/block/status** | Hiển thị trạng thái "đã chặn bạn" trong UI chat/profile. |
| 10 | **GET /posts/user/{userId}** | Nên tách tab "Bài viết" của Profile khỏi profile DTO (đang nhúng `profile.posts`) để phân trang đúng. Service có sẵn. |
| 11 | **GET /users/blocked (BlockController)** | Endpoint trùng với `/users/me/blocked` — nên **xóa ở backend** thay vì làm UI. |
| 12 | **GET /posts/public, /posts/search** (postService) | Trùng chức năng với Discover (/discover/popular-posts) và Search (/search/posts) — nên dọn, không cần UI riêng. |
| 13 | **GET /users/username/{username}** | Trùng với `/users/{username}` công khai — không cần UI. |
| 14 | **/api/health/detailed, /api/health/db** | Chỉ hữu ích cho ops/debug — không cần UI người dùng. |

**Sửa bug UI hiện có (không phải endpoint mới):**
- Profile.jsx "Bỏ chặn" gọi `POST /users/{id}/unblock` — endpoint không tồn tại; phải đổi thành `DELETE /users/{id}/block` (blockService.unblockUser đã đúng).

### Đối chiếu dự đoán trong Info.md

| Dự đoán | Thực tế |
|---|---|
| Quản lý phiên/thiết bị thiếu UI | ❌ Sai — Settings.jsx có đầy đủ: danh sách thiết bị, thu hồi từng phiên, logout-all |
| Followers/following, blocked, resend email thiếu UI | ❌ Sai — đều có (Profile modal, Settings, EmailVerificationBanner) |
| Repost, bookmark, sửa/xóa bài, bình luận lồng nhau thiếu | ❌ Sai — tất cả có UI |
| Chat: ghim tin, tìm trong hội thoại, lưu trữ hội thoại, biệt danh, promote admin | ✅ Đúng — đều chưa có UI |
| Tắt tiếng/ghim hội thoại | ✘ Ghim + tắt tiếng hội thoại ĐÃ có (menu ngữ cảnh); chỉ archive thiếu |
| Notification: đọc từng cái, đọc tất cả | ❌ Sai — cả hai đã có UI |
| Discover/hashtag/gợi ý | ❌ Sai — Discover.jsx và tab hashtag của Search đều có |
