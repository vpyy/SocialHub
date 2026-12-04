# SocialHub API Endpoints

Base URL: http://localhost:8080/api

## Auth (public: register, login, refresh, verify-email, forgot-password, reset-password)
- POST /auth/register
- POST /auth/login (trả JWT + refresh token cookie)
- POST /auth/refresh
- POST /auth/logout
- POST /auth/logout-all (?exceptCurrent=true)
- GET /auth/sessions
- DELETE /auth/sessions/{sessionId}
- POST /auth/verify-email
- POST /auth/resend-verification
- POST /auth/forgot-password
- POST /auth/reset-password

## Users
- GET /users
- GET /users/{username}
- PUT /users/me
- POST /users/{id}/follow (toggle)
- GET /users/{id}/followers
- GET /users/{id}/following
- POST /users/{id}/block
- GET /users/search?q=

## Posts
- POST /posts
- GET /posts/feed
- GET /posts/public
- GET /posts/{id}
- PUT /posts/{id}
- DELETE /posts/{id}
- POST /posts/{id}/like
- POST /posts/{id}/repost
- POST /posts/{id}/bookmark
- POST /posts/{id}/comments

## Chat
- POST /conversations
- POST /conversations/group
- GET /conversations
- GET /conversations/{id}/messages
- POST /conversations/{id}/messages
- DELETE /conversations/{id}/messages/{msgId}
- POST /conversations/{id}/messages/{msgId}/reactions
- POST /conversations/{id}/calls

## Calls
- GET /calls/ice-servers (public)

## Notifications
- GET /notifications
- GET /notifications/unread-count
- PUT /notifications/read-all

## Media
- POST /media/upload

## WebSocket
- Endpoint: ws://localhost:8080/ws (JWT trong header Authorization khi STOMP CONNECT)
- /topic/notifications/{userId} (private)
- /user/queue/** (private)

## Giới hạn
- Login 5/phút, Register 5/giờ, Password ops 3/giờ, Upload 20/phút (per IP) → 429
- JWT 24h, refresh token 7 ngày, tối đa 7 phiên