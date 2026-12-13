---
name: socialhub-api-test
description: Dùng khi viết hoặc chạy test cho REST API và WebSocket của SocialHub (Spring Boot 3.5, MongoDB, JWT)
---

# SocialHub API Testing

## Quy tắc chung
- Dùng lại cấu hình test hiện có (profile test, DB socialhub_test). Không đụng DB socialhub
- Dùng chung lớp nền AbstractApiTest (helper: đăng ký + đăng nhập lấy token, tạo IP riêng qua X-Forwarded-For, dọn DB)
- Nếu test fail vì lỗi thật của code production: KHÔNG sửa test cho dễ qua, KHÔNG tự sửa code production. Ghi vào báo cáo: endpoint, hiện tượng, đề xuất sửa
- Báo cáo cuối mỗi module: số test pass/fail, endpoint chưa phủ, danh sách lỗi phát hiện
- Dùng Spring Boot Test + MockMvc, kết hợp skill java-junit
- Không dùng Docker/Testcontainers. Dùng MongoDB local localhost:27017, database riêng socialhub_test (profile "test"), tuyệt đối không dùng database socialhub
- Xóa dữ liệu trước mỗi test class để các test không phụ thuộc nhau
- Đặt JWT_SECRET >= 32 ký tự trong cấu hình test (application-test.yml)
- Test đặt trong src/test/java, cùng package với class được test

## Mỗi endpoint phải test
1. Happy path (200/201)
2. Thiếu token → 401
3. Sai quyền (user A sửa/xóa dữ liệu của user B) → 403
4. Dữ liệu không hợp lệ → 400
5. Không tồn tại → 404

## Các điểm đặc biệt
- Endpoint public (không cần token): /auth/login, /auth/register, /auth/refresh, /calls/ice-servers, /ws/**
- Rate limit: login 5/phút, register 5/giờ, upload 20/phút → vượt thì 429
- Upload: chặn SVG, chặn giả mạo MIME (đổi đuôi .exe thành .jpg), giới hạn 100MB
- Refresh token nằm trong HTTP-only cookie
- Kiểm tra phân quyền conversation: không đọc được cuộc trò chuyện của người khác

## Quy trình
1. Đọc controller cần test và references/endpoints.md
2. Viết test class
3. Chạy ./mvnw test, đọc lỗi, sửa
4. Báo cáo: số test pass/fail, endpoint nào chưa được phủ

## Ngoài phạm vi
Media thật của WebRTC (camera, kết nối ICE) phải test tay qua /call-test.