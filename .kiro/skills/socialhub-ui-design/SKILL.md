Quy tắc giao diện glassmorphism cho SocialHub (React 18 + Tailwind 3.4), dùng khi sửa hoặc tạo component, trang, layout

SocialHub UI Design (Glassmorphism)
Nguyên tắc
Mặc định chỉ sửa giao diện, không đổi logic, API call, state, route, tên prop
NGOẠI LỆ: khi prompt của cụm yêu cầu rõ việc sửa lỗi hoặc nối endpoint thì được sửa logic, và phải ghi lại trong báo cáo cuối: file, dòng, trước và sau
Giữ nguyên i18n và dark mode
Mọi màu lấy từ token Tailwind/biến CSS, không hard-code màu rải rác
Nền
Nền toàn app: gradient mềm (sáng: indigo-100 → pink-100 → sky-100; tối: slate-950 → indigo-950 → purple-950) kèm 2-3 blob mờ cố định phía sau
Nền phải nhìn thấy được qua các khe giữa các khối. Không có mảng nền đặc (bg-white, bg-gray-950, bg-slate-900...) bao cả một cột hay cả một trang
Công thức glass
Card: bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/30 dark:border-white/10 shadow-lg shadow-black/5 rounded-2xl
Header/Sidebar: backdrop-blur-2xl, rounded-3xl, nổi, cách mép 12-16px
Modal: lớp phủ bg-black/30 backdrop-blur-md, nội dung rounded-3xl
Input: bg-white/50 dark:bg-white/5 rounded-xl, focus ring-2 ring-indigo-400/60
Button chính: gradient indigo → purple, rounded-xl
Bo góc: card 2xl, khối lớn 3xl, nút xl, avatar full
Bố cục trang (bắt buộc)
Trước khi sửa trang, đọc MainLayout.jsx để biết vùng cuộn nào đang tồn tại. Mỗi màn hình chỉ có MỘT vùng cuộn dọc cho nội dung chính
Trang KHÔNG dùng h-screen, min-h-screen hay overflow-y-auto riêng. Dùng h-full và min-h-0 khi cần
Trang KHÔNG dùng border-x, KHÔNG bọc cả cột bằng nền đặc
Mỗi khối chính là một card riêng, bo tròn, cách nhau gap-4, cách mép p-3 md:p-4. Gồm: header trang, ảnh bìa cùng thông tin, thanh tab, từng bài viết, từng trạng thái rỗng
Ảnh bìa nằm trong card có overflow-hidden và bo tròn theo card, không để góc vuông
Danh sách dùng flex flex-col gap-4 với mỗi item là một card. Cấm divide-y thay cho khe giữa các card
Sticky: cấm offset cố định bằng px kiểu top-[57px]. Nếu thanh sticky nằm trong vùng cuộn thì dùng top-0 hoặc top-3. Mọi thanh sticky phải bo tròn và có nền bán trong suốt có blur
Layout hai cột (danh sách + nội dung, ví dụ Messages): giữa hai khối có khe gap-4 và mỗi khối là card kính bán trong suốt, không dùng nền trắng đặc để nhìn thấy nền phía sau
i18n
CẤM viết t('key') || 'chữ dự phòng'. i18next trả về chính chuỗi key khi thiếu, nên vế sau không bao giờ chạy và người dùng thấy chữ như post.posts
Dùng t('key', { defaultValue: 'Chữ tiếng Việt' }) và thêm key vào CẢ vi.json và en.json
Thêm key mới xong phải chạy: node scripts/ui-check.mjs
Icon và thành phần
Icon chỉ dùng lucide-react, 20px, strokeWidth 1.75
CẤM emoji hoặc ký tự ✓ ✕ + ← → làm icon. Dùng Check, X, Plus, Calendar, ArrowLeft...
Nút Chỉnh sửa hồ sơ dùng Pencil, nút đổi ảnh dùng Camera
Không dùng ảnh placeholder bên ngoài (via.placeholder.com đã ngừng). Dùng component Avatar hiển thị chữ cái đầu
Không dùng alert() hay confirm(). Dùng toast hoặc modal glass
Chuyển động (framer-motion)
Card vào trang: fade + translateY 8px, 200-300ms
Hover card: nâng nhẹ, tăng shadow
Modal và dropdown: scale 0.95 → 1
Tôn trọng prefers-reduced-motion
Hiệu năng và chất lượng
Không dùng backdrop-blur cho từng item trong danh sách cuộn (bài viết, bình luận, tin nhắn, thông báo). Item dùng nền bán trong suốt đặc hơn (bg-white/70). Blur chỉ cho khung ngoài, header, thanh sticky, modal
Tối đa 3 lớp blur chồng nhau trong một màn hình
Tương phản chữ >= 4.5:1, chữ trên glass dùng slate-900 hoặc slate-100, không dùng xám nhạt
Responsive: kiểm tra 375px, 768px, 1280px, cả sáng và tối
Mọi màn hình có đủ trạng thái loading, rỗng và lỗi
Dữ liệu và API
Mọi lời gọi API đi qua src/services dùng axios client api.js. Cấm fetch trực tiếp, cấm hard-code http://localhost:8080
Upload file dùng /api/media/upload (hoặc /upload/batch). Cấm upload lên dịch vụ ngoài (Imgur...)
Xóa service chết khi đã thay thế, không để hai service cùng làm một việc
Không đụng logic WebRTC và WebSocket
Tiêu chí nghiệm thu (agent phải tự kiểm tra và báo cáo từng dòng: ĐẠT / CHƯA ĐẠT + lý do)
node scripts/ui-check.mjs không báo lỗi (ERROR)
npm run build sạch lỗi
Không còn h-screen, border-x, divide-y, sticky top-[Npx] trong file đã sửa
Không còn emoji hoặc ký tự dùng như icon trong file đã sửa
Mọi key t(...) trong file đã sửa tồn tại ở cả vi.json và en.json
Mọi khối chính là card bo tròn, có khe nhìn thấy nền giữa các card ở cả sáng và tối
Cuộn được tới hết nội dung ở 375px và 1280px, thanh sticky không trôi lệch
Đã cập nhật cột Trạng thái trong docs/ENDPOINT_COVERAGE.md nếu có đổi endpoint