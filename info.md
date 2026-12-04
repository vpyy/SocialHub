# 📱 SocialHub - Mạng Xã Hội Full-Stack (Info.md)

**Ngày cập nhật**: 11/11/2026  
**Phiên bản hiện tại**: v1.5 + Phase 3 WebRTC (đang phát triển)  
**Status**: ✅ Chạy ổn định | 🔧 Fix JWT Secret & Auth Flow

---

## 📊 Tóm Tắt Nhanh

| Mục | Chi tiết |
|-----|----------|
| **Loại dự án** | Mạng xã hội full-stack (Tweet-like) |
| **Stack Backend** | Spring Boot 3.5.1 + Spring Security 6.x + MongoDB |
| **Stack Frontend** | React 18.2 + Vite 5.4 + Tailwind CSS 3.4 |
| **Realtime** | WebSocket STOMP + SockJS |
| **Auth** | JWT (24h) + Refresh Token (7-day, HTTP-only cookie) |
| **Calling** | WebRTC + ICE servers (STUN/TURN) + STOMP signaling |
| **Status** | 🟢 Core features ổn định, Phase 3 WebRTC in-progress |

---

## 🏗️ Kiến Trúc Dự Án

```
SocialHub/
├── Backend (Spring Boot)
│   ├── auth/           → JWT, sessions, refresh token
│   ├── user/           → Profile, follow, block
│   ├── post/           → Feed, like, comment, repost
│   ├── chat/           → Messages, conversations, group chat
│   ├── call/           → WebRTC signaling, ICE config (Phase 3)
│   ├── notification/   → Realtime STOMP notifications
│   ├── websocket/      → STOMP config + JWT auth
│   ├── media/          → File upload (MIME validation, Tika)
│   ├── email/          → Email verification, password reset
│   ├── common/         → ApiResponse, exceptions, error handling
│   └── config/         → Security, CORS, file upload
│
├── Frontend (React SPA)
│   ├── pages/          → 11 pages (Login, Feed, Profile, Messages, etc)
│   ├── components/     → Reusable UI components
│   ├── services/       → API client, WebSocket, business logic
│   ├── utils/          → Helpers, call state machine
│   ├── context/        → Dark mode, Auth
│   └── i18n/           → Tiếng Việt + English
│
└── Database (MongoDB)
    ├── users, posts, conversations, messages
    ├── follows, notifications, user_conversation_settings
    └── refresh_tokens, verification_tokens
```

---

## ✨ Tính Năng Chính (Phases)

### **Phase 1: Core Platform & Security (v1.2-1.5)**

#### v1.2 - Session Management
- ✅ Refresh Token rotation (7-day, HTTP-only cookie)
- ✅ Multi-device sessions (tối đa 7 phiên)
- ✅ Auto-revoke on suspicious activity
- ✅ Track device: OS, IP, last used
- ✅ Endpoints: `GET /sessions`, `DELETE /sessions/{id}`

#### v1.3 - Rate Limiting
- ✅ Bucket4j per-IP, per-endpoint
- ✅ Limits: Login 5/min, Register 5/hour, Upload 20/min
- ✅ Response: 429 Too Many Requests

#### v1.4 - WebSocket Security
- ✅ STOMP Channel Interceptor (JWT validate)
- ✅ Destination ACL (private channels protection)
- ✅ `/user/queue/**`, `/topic/notifications/**` restricted

#### v1.5 - Secure File Upload
- ✅ Apache Tika (magic bytes detection)
- ✅ Whitelist formats (jpg, png, gif, mp4, mp3, pdf, etc)
- ✅ SVG blocked (XSS risk)
- ✅ HTML sanitizer (remove dangerous tags)
- ✅ UUID naming + size limit 100MB

### **Phase 2: Email & Authentication (Complete)**

- ✅ Email verification (24h token, one-time use)
- ✅ Resend email (3/hour rate limit)
- ✅ Forgot password (30min token, one-time use)
- ✅ Reset password + revoke all sessions
- ✅ Password strength validator
- ✅ OAuth Google (optional, auto-create user)
- ✅ Frontend pages: VerifyEmail, ForgotPassword, ResetPassword

### **Phase 3: WebRTC Calling (In Progress) ⚡**

- 🟡 ICE servers (Google STUN + optional Metered TURN)
- 🟡 WebSocket STOMP signaling (offer/answer/ICE-candidate)
- 🟡 Call state machine (10 states: IDLE → CALLING → RINGING → CONNECTING → CONNECTED → ENDED/FAILED)
- 🟡 Media controls (mute, video toggle, camera switch)
- 🟡 1-1 calling only (group calls future phase)
- 🟡 CallTest page (comprehensive testing UI)

#### Phase 3 Backend Files
- `CallController.java` - GET `/api/calls/ice-servers`
- `SignalingController.java` - STOMP handlers offer/answer/ice-candidate
- `CallSignalingService.java` - Routing & validation
- `IceServerConfig.java` - ICE server DTOs

#### Phase 3 Frontend Files
- `webrtcService.js` - RTCPeerConnection, media streams
- `callApi.js` - API wrapper for call endpoints
- `CallTest.jsx` - Full testing UI with logging & media preview
- `websocketService.js` - Updated STOMP subscription

---

## 🔐 Core Features

### **Auth & User Management**
- Đăng ký / Đăng nhập (JWT access token 24h)
- Multi-device sessions + refresh token rotation
- Password reset + email verification
- OAuth Google (optional)
- Hồ sơ người dùng (avatar, cover, bio, nickname per user)
- Follow / Unfollow toggle
- Block / Unblock user
- Password change (must require current password)

### **Post System**
- Tạo bài viết (text, ảnh, video, hashtags)
- Feed: Following, Public, Personal
- Like / Unlike bài viết
- Comment (nested replies planned)
- Share bài viết
- Repost (chia sẻ lại)
- Bookmark / Save bài viết
- Edit / Delete bài viết
- Visibility: public / followers-only

### **Chat (Real-time)**
- 1-1 conversations (auto-create)
- Group chat (tạo, add/remove members, change name, admin)
- Tin nhắn: text, ảnh, video, voice, shared post
- Edit / Delete / Unsend message
- Reactions (10 emoji)
- Reply to message
- Pin / Unpin message
- Search in conversation
- Typing indicator
- Conversation settings: archive, mute, pin
- Block user in chat
- Create group: chỉ show người đã chat hoặc follow

### **Voice / Video Calls** (Phase 3)
- Call state machine (IDLE → CALLING → RINGING → CONNECTING → CONNECTED → ENDED/REJECTED/BUSY/MISSED/FAILED)
- WebSocket signaling + incoming call notification
- Incoming call modal (Accept/Decline)
- Call controls: mute, video, camera switch, speaker
- Auto-timeout 30s cho missed calls
- Permissions handler + network recovery

### **Notifications** (Real-time)
- Realtime via WebSocket STOMP
- Types: LIKE, COMMENT, FOLLOW, MESSAGE, CALL
- Unread count
- Mark all read / mark one read

### **Search & Discovery**
- Tìm users, posts, hashtags
- Discover: popular posts, suggested users
- Recommendation engine (future: ML-based)

### **UI/UX**
- Dark mode toggle
- Tiếng Việt + English
- Responsive (mobile-friendly)
- Infinite scroll feed
- HMR (Hot Module Replacement)

---

## 🛠️ Tech Stack Detailed

### **Backend**

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Spring Boot | 3.5.1 |
| Language | Java | 17 LTS |
| Security | Spring Security + JWT (jjwt) | 6.x / 0.12.3 |
| Data | Spring Data MongoDB | Latest |
| WebSocket | Spring WebSocket (STOMP, SockJS) | 6.x |
| File Upload | Apache Commons FileUpload | — |
| File Detection | Apache Tika | — |
| Rate Limit | Bucket4j | 7.6.0 |
| Validation | Jakarta Bean Validation | — |
| Docs | Springdoc OpenAPI (Swagger) | 2.5.0 |
| Utility | Lombok | Latest |
| Dev Tools | Spring DevTools | — |

### **Frontend**

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | React | 18.2 |
| Build | Vite | 5.4 |
| Styling | Tailwind CSS | 3.4 |
| Routing | React Router | 6.x |
| HTTP Client | Axios | 1.6+ |
| WebSocket | STOMP.js + SockJS | Latest |
| i18n | i18next | Latest |
| Call Signaling | WebRTC API | Native |
| State Mgmt | Context API | React builtin |
| Utilities | Lodash, date-fns | Latest |

### **Database**

- MongoDB 7.x+ (local `localhost:27017`)
- Collections: users, posts, conversations, messages, follows, notifications, etc
- Indexes on: userId, conversationId, createdAt (for sorting)

---

## 🚀 Khởi Động & Chạy

### **Điều kiện tiên quyết**
```bash
✓ Java 17 LTS
✓ Node.js 18+
✓ MongoDB 7.x+ (chạy trên localhost:27017)
✓ Maven (hoặc dùng mvnw)
```

### **Backend**
```bash
cd socialhub-backend

# Cài đặt JWT_SECRET (32+ chars cho 256-bit)
# Windows PowerShell:
$env:JWT_SECRET="dev-secret-key-1234567890abcdef"

# Chạy
./mvnw spring-boot:run  # hoặc mvnw.cmd spring-boot:run
```

Chạy tại: `http://localhost:8080`

### **Frontend**
```bash
cd socialhub-frontend

npm install
npm run dev
```

Chạy tại: `http://localhost:5173` (hoặc 5174)

### **Seed Data** (Dev)
```bash
curl -X POST "http://localhost:8080/api/dev/seed?users=50"
```

### **Test Account**
```
Username: test@socialhub.com
Password: Test@1234
```

---

## 📡 API & WebSocket

### **Base URL**: `http://localhost:8080/api`

#### **Authentication**
- `POST /auth/register` - Đăng ký
- `POST /auth/login` - Đăng nhập (trả JWT + refresh token cookie)
- `POST /auth/refresh` - Làm mới access token
- `POST /auth/logout` - Logout (một phiên)
- `POST /auth/logout-all` - Logout tất cả devices
- `GET /auth/sessions` - Danh sách phiên
- `DELETE /auth/sessions/{sessionId}` - Thu hồi phiên
- `POST /auth/verify-email` - Verify email (from link)
- `POST /auth/resend-verification` - Gửi lại email
- `POST /auth/forgot-password` - Request password reset
- `POST /auth/reset-password` - Reset password

#### **Users**
- `GET /users` - Danh sách (phân trang)
- `GET /users/{username}` - Profile công khai
- `PUT /users/me` - Cập nhật profile
- `POST /users/{id}/follow` - Toggle follow
- `GET /users/{id}/followers` - Danh sách followers
- `GET /users/{id}/following` - Danh sách following
- `POST /users/{id}/block` - Block user
- `GET /users/search?q=` - Tìm kiếm

#### **Posts**
- `POST /posts` - Tạo bài viết
- `GET /posts/feed` - Feed cá nhân hóa
- `GET /posts/public` - Feed công khai
- `GET /posts/{id}` - Chi tiết bài viết
- `PUT /posts/{id}` - Sửa bài viết
- `DELETE /posts/{id}` - Xóa bài viết
- `POST /posts/{id}/like` - Like/unlike
- `POST /posts/{id}/repost` - Repost
- `POST /posts/{id}/bookmark` - Bookmark
- `POST /posts/{id}/comments` - Bình luận

#### **Chat**
- `POST /conversations` - Tạo/lấy conversation 1-1
- `POST /conversations/group` - Tạo group
- `GET /conversations` - Danh sách conversations
- `GET /conversations/{id}/messages` - Tin nhắn (phân trang)
- `POST /conversations/{id}/messages` - Gửi tin nhắn
- `DELETE /conversations/{id}/messages/{msgId}` - Xóa
- `POST /conversations/{id}/messages/{msgId}/reactions` - Reaction
- `POST /conversations/{id}/calls` - Khởi tạo gọi

#### **Calls** (Phase 3)
- `GET /calls/ice-servers` - ICE config (public endpoint)

#### **Notifications**
- `GET /notifications` - Danh sách
- `GET /notifications/unread-count` - Số chưa đọc
- `PUT /notifications/read-all` - Đánh dấu tất cả đã đọc

#### **WebSocket Topics**
- `/topic/notifications/{userId}` - Thông báo realtime

---

## 🔒 Security & Authentication

### **JWT Token Flow**

```
1. Login: email + password
   ↓
2. Backend: BCrypt verify → generate JWT (24h) + refresh token
   ↓
3. Response: JWT (body) + refresh token (HTTP-only cookie)
   ↓
4. Frontend: lưu JWT trong localStorage
   ↓
5. Requests: Authorization: Bearer <token>
   ↓
6. Token expire: call /auth/refresh (gửi refresh token từ cookie)
   ↓
7. Backend: verify refresh token → generate new JWT
   ↓
8. Response: new JWT + new refresh token cookie
```

### **JWT Requirements**
- **Secret**: 32+ characters (256 bits) từ environment variable `JWT_SECRET`
- **Algorithm**: HS256 (HMAC-SHA256)
- **Expiration**: 24 hours
- **Claims**: userId, username, sessionId

### **Session Management**
- **Max sessions**: 7 phiên per user per device
- **Refresh token**: 7 days, auto-rotate every refresh
- **Revocation**: logout/reset password → revoke all sessions
- **Tracking**: device name, OS, IP, last used timestamp

### **Multi-Device Logout**
- Logout khỏi một device: revoke chỉ cái session đó
- Logout all: `POST /auth/logout-all?exceptCurrent=true` → revoke tất cả ngoài current

### **Rate Limiting** (Bucket4j)
- Login: 5/min per IP
- Register: 5/hour per IP
- Password operations: 3/hour per IP
- Media upload: 20/min per IP

### **File Upload Security**
- Apache Tika: magic bytes detection (chống MIME spoofing)
- Whitelist formats: jpg, jpeg, png, gif, webp, pdf, mp4, webm, mp3, m4a
- Block SVG (XSS risk)
- HTML sanitizer: remove `<script>`, `<iframe>`, on* attributes
- UUID naming (ẩn original filename)
- Size limit: 100MB

---

## 🔌 WebSocket & Real-time

### **Connection**

```javascript
// Frontend
const stompClient = new StompJs.Client({
  brokerURL: 'ws://localhost:8080/ws',
  connectHeaders: {
    Authorization: `Bearer ${token}`
  }
});
```

### **Backend Validation**

```java
// WebSocketConfig.java
// Channel interceptor validate JWT trên STOMP CONNECT
// Nếu token invalid → throw exception → reject connection
```

### **Subscription Topics**

| Topic | Purpose | ACL |
|-------|---------|-----|
| `/topic/notifications/{userId}` | Incoming notifications | Private (chỉ user thấy) |
| `/topic/notifications/all` | Broadcast (future) | Public |

### **Incoming Call Notification**

```json
{
  "type": "call:incoming",
  "callData": {
    "id": "call_xxx",
    "type": "VOICE",  // hoặc VIDEO
    "initiator": "userId",
    "initiatorName": "Người gọi",
    "initiatorAvatar": "avatar_url"
  }
}
```

---

## 📁 File Structure Detail

### **Backend Packages**

```
com.socialhub/
├── SocialHubApplication.java          # Entry point

├── auth/
│   ├── controller/AuthController      # /api/auth/**
│   ├── service/AuthService            # Auth logic
│   ├── filter/JwtAuthenticationFilter # JWT validation
│   ├── util/JwtTokenProvider          # JWT create/verify
│   ├── model/AuthUser                 # User document
│   └── dto/LoginRequest, LoginResponse

├── user/
│   ├── controller/UserController      # /api/users/**
│   ├── service/UserService
│   ├── document/User
│   ├── repository/UserRepository
│   └── dto/UserDto, UpdateProfileRequest

├── post/
│   ├── controller/PostController      # /api/posts/**
│   ├── service/PostService
│   ├── document/Post
│   ├── repository/PostRepository
│   └── dto/PostDto, CreatePostRequest

├── chat/
│   ├── controller/ChatController      # /api/conversations/**
│   ├── service/ChatService
│   ├── document/Conversation, Message
│   ├── repository/ConversationRepository, MessageRepository
│   └── dto/ConversationDto, MessageDto, SendMessageRequest

├── call/ (Phase 3)
│   ├── controller/CallController      # /api/calls/**
│   ├── controller/SignalingController # STOMP handlers
│   ├── service/CallSignalingService
│   ├── document/Call
│   ├── dto/IceServerConfig, SignalingMessage
│   └── repository/CallRepository

├── notification/
│   ├── controller/NotificationController
│   ├── service/NotificationService    # Send notifications
│   ├── document/Notification
│   └── repository/NotificationRepository

├── websocket/
│   └── config/WebSocketConfig         # STOMP endpoint + interceptor

├── email/
│   ├── service/EmailService           # Send emails (JavaMailSender)
│   ├── service/VerificationTokenService
│   └── service/PasswordResetTokenService

├── media/
│   ├── controller/MediaController     # /media/upload
│   ├── service/FileUploadService      # Tika validation, sanitizer
│   └── service/FileStorageService

├── config/
│   ├── SecurityConfig.java            # Spring Security config
│   ├── CorsConfiguration              # CORS + origin allow-list
│   ├── FileUploadConfig               # Upload path, max size
│   └── JacksonConfig

├── common/
│   ├── exception/ApiException, ResourceNotFoundException, ValidationException
│   ├── exception/GlobalExceptionHandler
│   ├── filter/RateLimitFilter         # Bucket4j rate limiter
│   └── response/ApiResponse, ErrorResponse

├── health/
│   └── controller/HealthController    # /api/health

├── dev/
│   ├── DataInitializer                # Seed data on startup
│   └── DevSeedController              # /api/dev/seed

├── search/
│   ├── controller/SearchController    # /api/search/**
│   └── service/SearchService

├── recommendation/
│   ├── controller/RecommendationController
│   └── service/RecommendationService

└── social/
    ├── document/Follow
    ├── repository/FollowRepository
    └── service/FollowService
```

### **Frontend Directory Structure**

```
src/
├── App.jsx                            # Router chính
├── main.jsx                           # Entry point

├── pages/
│   ├── Login.jsx                      # /login (public)
│   ├── Register.jsx                   # /register (public)
│   ├── Feed.jsx                       # / (protected)
│   ├── Discover.jsx                   # /discover
│   ├── Profile.jsx                    # /profile/:username
│   ├── PostDetail.jsx                 # /post/:id
│   ├── Search.jsx                     # /search
│   ├── Messages.jsx                   # /messages (chat)
│   ├── Notifications.jsx              # /notifications
│   ├── Bookmarks.jsx                  # /bookmarks
│   ├── Settings.jsx                   # /settings
│   ├── VerifyEmail.jsx                # /verify-email?token= (Phase 2)
│   ├── ForgotPassword.jsx             # /forgot-password (Phase 2)
│   └── ResetPassword.jsx              # /reset-password?token= (Phase 2)

├── components/
│   ├── common/
│   │   ├── Sidebar.jsx
│   │   └── Header.jsx
│   ├── PostCard.jsx
│   ├── CommentItem.jsx
│   ├── CreatePostBar.jsx
│   ├── AdvancedCallModal.jsx          # Incoming/outgoing call UI (Phase 3)
│   ├── EngagementModal.jsx
│   ├── ThemeToggle.jsx
│   ├── LanguageSwitcher.jsx
│   └── ...

├── services/
│   ├── api.js                         # Axios client + interceptors
│   ├── websocketService.js            # STOMP connection
│   ├── postService.js                 # POST API
│   ├── userService.js                 # USER API
│   ├── chatService.js                 # CHAT API
│   ├── notificationService.js
│   ├── commentService.js, likeService.js, bookmarkService.js
│   ├── blockService.js, nicknameService.js
│   ├── callApi.js                     # CALL API (Phase 3)
│   ├── webrtcService.js               # WebRTC media (Phase 3)
│   └── groupChatService.js

├── utils/
│   ├── callStateMachine.js            # Call state manager (Phase 3)
│   ├── callControls.js                # Mute, video, camera (Phase 3)
│   └── helpers.js

├── context/
│   ├── AuthContext.jsx
│   └── ThemeContext.jsx

├── hooks/
│   ├── useTheme.js
│   ├── useInfiniteScroll.js
│   └── useAuth.js

├── i18n/
│   ├── config.js
│   ├── vi.json
│   └── en.json

├── layouts/
│   └── MainLayout.jsx

└── index.css                          # Tailwind + global styles
```

---

## 🐛 Known Issues & Fixes

### **Current Status** (11/11/2026)

| Issue | Status | Fix |
|-------|--------|-----|
| JWT Secret too short | ✅ Fixed | Use 32+ char secret (256-bit) |
| `/auth/refresh` 401 | ✅ Fixed | Added to `permitAll()` in SecurityConfig |
| Backend startup failed | ✅ Fixed | Cleaned SecurityConfig duplicate code |
| ICE servers endpoint | ✅ Fixed | Handle null authentication properly |

### **Phase 3 WebRTC - Known Limitations**

- 🟡 1-1 only (group calls = future phase)
- 🟡 Simple broker (no media recording yet)
- 🟡 No auto-bandwidth adjustment
- 🟡 TURN server optional (need Metered setup)

---

## 📋 Development Checklist

### **Backend**
- [x] Spring Boot setup
- [x] MongoDB integration
- [x] JWT authentication
- [x] Session management + refresh token
- [x] Rate limiting (Bucket4j)
- [x] File upload + validation
- [x] Email verification
- [x] Password reset
- [x] WebSocket STOMP + security
- [x] Chat system
- [x] Notifications
- [x] Post system
- [x] User follow/block
- [x] ICE server config (Phase 3 start)
- [x] STOMP signaling handlers (Phase 3)
- [ ] Call state persistence (future)
- [ ] Call recordings (future)

### **Frontend**
- [x] React setup (Vite)
- [x] Routing (React Router)
- [x] Auth pages (Login, Register)
- [x] Feed page
- [x] Profile page
- [x] Post detail page
- [x] Chat page (1-1 & group)
- [x] Messages with reactions
- [x] Notifications page
- [x] Search page
- [x] Email verification UI
- [x] Password reset UI
- [x] WebSocket connection
- [x] WebRTC service (Phase 3 start)
- [x] CallTest page (Phase 3)
- [ ] Call UI polish (Phase 3)
- [ ] Screen sharing (future)

---

## 🎯 Next Tasks

1. **Fix JWT Secret issue** ✅ (Use `dev-secret-key-1234567890abcdef`)
2. **Test login flow** → Verify 401 error fixed
3. **Test WebRTC calling**:
   - Open 2 browser windows (different users)
   - Navigate to `/call-test`
   - User A initiates call → User B receives notification
   - Accept call → WebRTC connection
   - Verify media controls work
4. **Phase 3 completion**: polish UI, add error handling
5. **Phase 4 (future)**: Screen sharing, group calls, call recording

---

## 📞 Support & Troubleshooting

### **Backend Issues**

| Error | Solution |
|-------|----------|
| `Connection refused 27017` | Start MongoDB |
| `Port 8080 in use` | Kill process or change port |
| `JWT token too short` | Use 32+ char secret |
| `401 on /auth/refresh` | Ensure endpoint in `permitAll()` |
| `401 on /ws/info` | Check `/ws/**` in `permitAll()` |

### **Frontend Issues**

| Error | Solution |
|-------|----------|
| `API not found` | Check backend running on :8080 |
| `WebSocket connection failed` | Verify backend STOMP endpoint + JWT |
| `CORS blocked` | Frontend port must be in allowedOrigins |
| `Infinite loop on page load` | Check AuthContext useEffect deps |

---

## 📌 Important Notes

- **JWT Secret**: 32+ chars, stored in env variable `JWT_SECRET` (never commit)
- **MongoDB**: Local `localhost:27017`, database `socialhub`
- **Ports**: Backend 8080, Frontend 5173-5174
- **API Base**: Frontend requests `http://localhost:8080/api` (Vite proxy)
- **WebSocket**: `ws://localhost:8080/ws` (proxied by Vite)
- **Dev Data**: Seed 50 users + posts via `GET /api/dev/seed?users=50`
- **Test Account**: `test@socialhub.com` / `Test@1234`

---

## 🔗 Important Files

| File | Purpose |
|------|---------|
| `SecurityConfig.java` | Spring Security config, public endpoints, CORS |
| `JwtTokenProvider.java` | JWT creation & validation |
| `WebSocketConfig.java` | STOMP endpoint + Channel interceptor |
| `api.js` | Frontend API client + interceptors |
| `websocketService.js` | Frontend STOMP connection |
| `callStateMachine.js` | Call state management (Phase 3) |
| `CallController.java` | Ice servers endpoint (Phase 3) |
| `SignalingController.java` | STOMP signaling handlers (Phase 3) |

---

**Last Updated**: 11 Nov 2026  
**Next Review**: After Phase 3 WebRTC completion
