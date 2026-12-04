---
name: socialhub-ui-design
description: Quy tắc giao diện glassmorphism cho SocialHub (React 18 + Tailwind 3.4), dùng khi sửa hoặc tạo component, trang, layout
---

# SocialHub UI Design (Glassmorphism)

## Nguyên tắc
- Chỉ sửa giao diện, KHÔNG đổi logic, API call, state, route, tên prop
- Giữ nguyên i18n (mọi chữ vẫn dùng t('...')) và dark mode
- Mọi màu lấy từ biến CSS/Tailwind token, không hard-code màu rải rác

## Nền
- Nền toàn app: gradient mềm (sáng: indigo-100 → pink-100 → sky-100; tối: slate-950 → indigo-950 → purple-950), kèm 2-3 blob mờ (blur-3xl) cố định phía sau
- Glass cần nền có màu thì mới thấy hiệu ứng

## Công thức glass
- Card: bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/30 dark:border-white/10 shadow-lg shadow-black/5 rounded-2xl
- Header/Sidebar: backdrop-blur-2xl, bo tròn rounded-3xl, nổi (floating) cách mép 12-16px
- Modal: backdrop-blur-md lớp phủ bg-black/30, nội dung rounded-3xl
- Input: bg-white/50 dark:bg-white/5 rounded-xl, focus ring-2 ring-indigo-400/60
- Button chính: gradient indigo → purple, rounded-xl, hover scale 1.02
- Bo góc: card 2xl, nút xl, avatar full

## Chuyển động (framer-motion)
- Card vào trang: fade + translateY 8px, 200-300ms
- Hover card: nâng nhẹ, tăng shadow
- Modal/dropdown: scale 0.95 → 1
- Tôn trọng prefers-reduced-motion

## Chất lượng
- Tương phản chữ >= 4.5:1, chữ trên glass dùng slate-900/slate-100, không dùng xám nhạt
- Giới hạn backdrop-blur: tối đa 3 lớp blur chồng nhau trong một màn hình (hiệu năng di động)
- Icon dùng lucide-react, kích thước thống nhất (20px)
- Responsive: kiểm tra 375px, 768px, 1280px
- Mỗi giai đoạn xong phải chạy npm run build không lỗi
- Mọi lời gọi API phải đi qua src/services dùng axios client api.js. Cấm fetch trực tiếp, cấm hard-code http://localhost:8080
- Upload file luôn dùng /api/media/upload (hoặc /batch), cấm upload thẳng lên dịch vụ ngoài (Imgur...)
- Xóa service chết khi đã thay thế, không để hai service cùng làm một việc
- Mọi lời gọi API phải đi qua src/services dùng axios client api.js. Cấm fetch trực tiếp, cấm hard-code http://localhost:8080
- Upload file luôn dùng /api/media/upload (hoặc /upload/batch), cấm upload lên dịch vụ ngoài (Imgur...)
- Mọi màn hình có đủ trạng thái loading, rỗng và lỗi; mọi chữ dùng i18n (vi.json, en.json)
- Không dùng backdrop-blur cho từng item trong danh sách cuộn (bài viết, bình luận, tin nhắn, thông báo); chỉ dùng cho khung ngoài, header, modal
- Không đụng logic WebRTC và WebSocket
- Làm xong cụm thì chạy npm run build đến khi sạch lỗi, rồi cập nhật cột Trạng thái trong docs/ENDPOINT_COVERAGE.md