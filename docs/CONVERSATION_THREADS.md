# Chuỗi cuộc trò chuyện trong SocialHub

## Kiến trúc và quyết định triển khai

Đã đọc ba skill trong `.kiro/skills` gồm `socialhub-ui-design`, `socialhub-api-test` (kèm `references/endpoints.md`) và `java-junit`. Đã rà soát các phần liên quan trong README ở thư mục gốc, backend, frontend, `info.md`, `INTEGRATION_GUIDE.md` và các tài liệu `CHAT_LOGIC_VERIFIED.md`, `GROUP_CHAT_ANALYSIS.md`, `ENDPOINT_COVERAGE.md`, `CALL_DIAG.md`, `IMAGE_VERIFY.md`. Không tìm thấy AGENTS.md hoặc CLAUDE.md trong dự án.

Phiên bản cài đặt khi thử nghiệm gồm Java 17, Spring Boot 3.5.1, Spring Security, Spring Data MongoDB, MongoDB 8.3, React 18.3.1, Tailwind 3.4.19, Framer Motion 14.14, Lucide React 1.87, Axios 1.20, i18next 26.5, STOMP.js 7.5 và SockJS 1.6. Không thêm thư viện.

Trước thay đổi, `MainLayout` dành toàn bộ chiều cao còn lại cho Messages. Trang tải 100 tin đầu, gửi qua Axios và nhận sự kiện từ singleton WebSocket. `ChatService.sendMessage` lưu Message, cập nhật preview và thời gian của Conversation, phát `message:new` và tăng chưa đọc. Các truy vấn lịch sử, tìm kiếm và đọc dựa vào conversationId. Ô trích dẫn gửi nhầm `parentCommentId`, nên trích dẫn qua nút gửi thông thường không được lưu. Các thao tác sửa, xóa và reaction chưa kiểm tra đầy đủ ID hội thoại trên đường dẫn.

```mermaid
flowchart TD
  A[Messages / ThreadPanel] --> B[ThreadComposer và chatService]
  B --> C[ChatController và ChatService]
  C --> D{Có threadRootId?}
  D -->|Không| E[Luồng chat chính]
  D -->|Có| F[ThreadService kiểm tra quyền và phạm vi]
  F --> G[(messages)]
  F --> H[(thread_states)]
  F --> I[STOMP queue cá nhân]
  F --> J[NotificationService cho người theo dõi]
  I --> K[useThreads và ThreadPanel]
  K --> L[ThreadController và ThreadActivity]
  L --> G
  L --> H
```

## Lưu trữ và phân quyền

- ID của tin gốc là ID chuỗi. Một phản hồi là một document trong `messages` có `conversationId`, `threadRootId`, `senderId`, `createdAt`, nội dung và tệp. `replyToMessageId` chỉ nhận tin trích dẫn cùng phạm vi. Mở chuỗi trống không ghi database. Không tạo Conversation và không lưu mảng phản hồi trên tin gốc.
- MongoDB khớp `threadRootId: null` với cả document cũ thiếu trường này. Lịch sử, reconnect, tìm kiếm, số chưa đọc và đánh dấu đã đọc áp dụng điều kiện đó ở backend. Ghim và chuyển tiếp từ chuỗi bị chặn. Luồng gửi chuỗi trả về trước khi thay đổi preview, thứ tự và số chưa đọc của chat chính.
- `thread_states` dùng khóa duy nhất `userId:rootId`, kèm conversationId, rootCreatedAt, participant, following, lastReadId. Tác giả và người gửi được theo dõi mặc định khi có phản hồi. Lựa chọn bỏ theo dõi được giữ khi tham gia lại. Người khác có thể xem, sau đó chủ động theo dõi. Chỉ người đang theo dõi có số chưa đọc. Tắt thông báo hội thoại giữ nguyên số chưa đọc. Mốc đọc chỉ tiến bằng `$max` đến ID đã hiển thị khi tab hiện và cuộn gần cuối.
- Chỉ mục tự tạo qua Spring Data gồm `conversation_thread_time`, `thread_activity`, `thread_retry` (unique có điều kiện theo senderId, threadRootId, clientMessageId), `thread_inbox` và `thread_followers`. Cần bật auto-index-creation như cấu hình dự án. Không có migration phá hủy dữ liệu.
- ThreadActivity tổng hợp theo tin gốc và người gửi, trả về số phản hồi còn hiệu lực, ba người gần nhất, thời gian và ID cuối, trạng thái theo dõi và số chưa đọc. Hai lần ghi đầu đồng thời tạo hai phản hồi có cùng khóa gốc. Truy vấn đếm trực tiếp trên dữ liệu đã lưu tránh mất lần tăng bộ đếm. Pipeline dùng `$firstN`, cần MongoDB 5.2 trở lên, nên dùng 7+ theo README.
- Mọi API dùng principal của JWT. Backend kiểm tra thành viên hiện tại, chặn hai chiều trong chat cá nhân, mốc xóa lịch sử cá nhân, tin gốc đúng hội thoại và đúng cấp. Trong nhóm, quyền xem dựa trên tư cách thành viên nhóm. Chỉ người gửi được sửa, xóa và thu hồi. Client không được dùng một tin khác chuỗi làm trích dẫn.
- Xóa một phản hồi loại nó khỏi cơ sở dữ liệu. Thu hồi xóa nội dung, tệp và reaction, giữ dấu thu hồi. Cả hai bị loại khỏi số đếm và danh sách phản hồi. Xóa tin chính đã có phản hồi giữ lại tin gốc dưới dạng thu hồi. Khi vẫn có phản hồi hợp lệ, thành viên có thể tiếp tục thảo luận. Không thể tạo chuỗi mới trên tin đã thu hồi.

## REST API

Mọi đường dẫn sau có tiền tố `/api`, yêu cầu Bearer JWT và dùng `ApiResponse`. `cid` là ID Conversation và `root` là ID tin chính.

| Phương thức và đường dẫn | Cách dùng |
| --- | --- |
| GET /threads | page từ 0, size mặc định 20, unreadOnly và followingOnly mặc định false. Trả về content gồm conversation, root, latest và cờ hasMore. |
| GET /conversations/{cid}/messages/{root}/thread | Trả root, replies từ cũ đến mới và hasMore. Trang 0 lấy 30 tin mới nhất. Để lấy thêm truyền before bằng ID cũ nhất đang hiển thị, hoặc dùng page và size. Giới hạn size từ 1 đến 100. |
| GET /conversations/{cid}/threads?roots=id1,id2 | Tóm tắt theo lô, tối đa 100 ID. Chuỗi rỗng không có phần tử tương ứng. |
| PUT /conversations/{cid}/threads/{root}/read?lastMessageId=... | Xác thực con trỏ thuộc đúng chuỗi và cập nhật mốc đọc riêng. |
| PUT hoặc DELETE /conversations/{cid}/threads/{root}/follow | Theo dõi hoặc ngừng theo dõi. |
| POST /conversations/{cid}/messages | Dùng chung cho tin chính và phản hồi. Có thể đính kèm tối đa 10 tệp từ POST /media/upload. |
| GET /conversations/{cid}/messages | Thêm thread trên từng tin có phản hồi. latest=true lấy trang cuối, anchor lấy trang chứa ID tin chính. Giữ page, size, after. |
| PUT hoặc DELETE /conversations/{cid}/messages/{id} | Sửa hoặc xóa. Các đường dẫn con /unsend và /reactions giữ phương thức cũ cho cả hai phạm vi. |

Ví dụ gửi phản hồi, bỏ trường replyToMessageId khi không trích dẫn. Giữ nguyên clientMessageId khi thử lại cùng một lần gửi.

```json
{
  "threadRootId": "6b269c2e6a27067f0f43edb6",
  "messageType": "TEXT",
  "content": "Họp online nhé.",
  "clientMessageId": "example-20261219-001",
  "attachments": []
}
```

## STOMP và giao diện

- Vẫn kết nối `/ws` và dùng hàng đợi `/user/queue/messages`. Các sự kiện `thread:new`, `thread:edited`, `thread:deleted`, `thread:unsent`, `thread:reaction` mang conversationId, threadRootId, messageId và message. Client hợp nhất theo ID giữa REST và STOMP. Không nhận phản hồi vào mảng tin chính. Cập nhật tóm tắt được gom theo lô.
- `thread:state` đồng bộ đọc và theo dõi giữa các phiên. `thread:revoked` đóng hội thoại cho người rời hoặc bị loại. `thread:typing` gửi riêng đến thành viên từ `/app/chat/typing` có threadRootId. Không có topic công khai cho nội dung chuỗi. Các sự kiện edited, deleted, unsent và reaction cập nhật tin gốc.
- `thread:notification` đi qua `NotificationService` tới `/topic/notifications/{userId}`. Bỏ qua người gửi, người không theo dõi, người tắt thông báo và người không còn quyền xem. Đây là thông báo tức thời như chat. Khi ngoại tuyến, lịch sử và số chưa đọc là nguồn đồng bộ.
- Panel dùng cột riêng từ 1400 px, drawer ở màn hình hẹp và toàn bộ vùng chat trên điện thoại. Chạm bong bóng để hiện thanh công cụ. Hai ô nhập dùng state riêng, chung upload và cách tạo payload. Listener được gỡ khi rời trang hoặc đóng panel. Khi mạng trở lại, panel lấy lại trang mới nhất, phần tóm tắt được đồng bộ lại và bản nháp còn nguyên khi panel vẫn mở.

## Chạy thử bằng hai tài khoản

1. Chạy MongoDB và đặt MONGODB_URI, JWT_SECRET theo hướng dẫn trong README. Từ `socialhub-backend` chạy `.\mvnw.cmd spring-boot:run`. Từ `socialhub-frontend` chạy `npm run dev` sau khi đã cài các dependency bằng npm ci.
2. Mở `https://localhost:5173/messages` trong hai hồ sơ trình duyệt riêng, đăng nhập A và B. Tạo cuộc trò chuyện, A gửi tin gốc và nhập dở một bản nháp.
3. B rê chuột hoặc chạm tin, chọn biểu tượng hai bong bóng. Gửi phản hồi, kiểm tra A thấy số phản hồi và chưa đọc, preview chính vẫn là tin gốc. A mở chuỗi bằng phần tóm tắt. Gửi thêm một tin từ mỗi phía, thử Shift+Enter, reaction, trích dẫn, sửa, thu hồi và gửi tệp.
4. Đóng bằng Escape, đối chiếu bản nháp và vị trí cuộn. Mở danh sách chuỗi, thử lọc và bỏ theo dõi. Tắt thông báo bằng menu hội thoại. Thử thêm trong nhóm với người thứ ba rồi loại một thành viên.
5. Để chạy kiểm thử dùng MongoDB **riêng** cho `socialhub_test`. AbstractApiTest dọn các collection của database thử nghiệm. Chạy `.\mvnw.cmd verify` và `npm run build`, `node scripts/ui-check.mjs`, `npm run lint` ở đúng thư mục tương ứng.

## Phạm vi mã nguồn

Đường dẫn backend tương đối với `socialhub-backend/src/main/java/com/socialhub`, frontend tương đối với `socialhub-frontend/src`. Số dòng tham chiếu theo bản triển khai.

| Tệp tạo mới | Trách nhiệm |
| --- | --- |
| chat/controller/ThreadController.java | REST đọc chuỗi, danh sách, tóm tắt, theo dõi và mốc đọc |
| chat/document/ThreadState.java | Trạng thái riêng từng thành viên |
| chat/dto/ThreadSummary.java | DTO tóm tắt trên tin chính |
| chat/service/ThreadService.java | Quyền, phân trang, gửi, thu hồi, danh sách và phát sự kiện |
| chat/service/ThreadActivity.java | Pipeline tổng hợp MongoDB |
| chat/service/MessageMapper.java | Trích từ ChatService, lấy người gửi và trích dẫn theo lô, ẩn dữ liệu đã thu hồi |
| socialhub-backend/src/test/java/com/socialhub/chat/ThreadControllerTest.java | Kiểm thử tích hợp MockMvc và MongoDB |
| socialhub-backend/src/test/java/com/socialhub/chat/WebSocketThreadTest.java | Kiểm thử đơn vị quyền STOMP |
| components/chat/MessageBody.jsx | Nội dung tin, preview, upload và tạo payload dùng chung |
| components/chat/ThreadPanel.jsx | Panel, lịch sử, action, mốc đọc, phím tắt |
| components/chat/ThreadComposer.jsx | Bản nháp, emoji, retry, typing, tệp |
| components/chat/ThreadList.jsx | Danh sách, bộ lọc và tóm tắt |
| components/chat/useThreads.js | Nhận sự kiện, gom cập nhật, hợp nhất phản hồi theo ID |
| docs/CONVERSATION_THREADS.md | Tài liệu API, vận hành và nghiệm thu |

| Tệp chỉnh sửa | Trước và sau |
| --- | --- |
| chat/document/Message.java | Từ tin chính và trích dẫn sang hỗ trợ thêm khóa gốc, khóa gửi lại và chỉ mục |
| chat/dto/MessageDto.java, chat/dto/SendMessageRequest.java | Thêm dữ liệu chuỗi, trích dẫn và cờ thu hồi đúng tên frontend |
| chat/dto/TypingEvent.java, chat/dto/WebSocketMessageEvent.java | Thêm threadRootId phân biệt phạm vi |
| chat/repository/MessageRepository.java | Từ lọc theo hội thoại sang loại phản hồi ngay ở MongoDB, tính trang và tra khóa retry |
| chat/service/ChatService.java dòng 222, 257, 284, 478, 688, 745 | Chuyển nhánh gửi, phân trang, dùng mapper chung và kiểm tra phạm vi thao tác |
| chat/controller/ChatController.java | Truyền cả ID hội thoại khi sửa, xóa, chuyển tiếp, reaction, thu hồi. Validate gửi và bổ sung tham số lịch sử |
| chat/controller/WebSocketChatController.java | Định tuyến typing theo phạm vi đã kiểm tra |
| websocket/config/WebSocketConfig.java | Chặn frame trái quyền thay vì chỉ ghi log. Vẫn dùng JWT và hàng đợi cũ |
| pages/Messages.jsx dòng 1869, 2403, 2479, 2685 | Tách sự kiện, bỏ phản hồi cũ khi đổi chat, sửa trích dẫn, phân trang và nhảy đến tin gốc |
| pages/Messages.jsx dòng 3164, 3541, 3608, 3694, 3904 | Gắn danh sách, nội dung dùng chung, nút trên thanh nổi, tóm tắt, panel |
| services/chatService.js dòng 36–55 | Thêm tham số lịch sử và API chuỗi qua Axios |
| services/websocketService.js dòng 69, 205 | Lấy lại token khi kết nối lại, thêm phạm vi cho typing |
| index.css | Bổ sung kiểu thanh công cụ khi chạm. Giữ quy tắc hover trên desktop |
| i18n/locales/vi.json, i18n/locales/en.json | Thêm nhóm threads và ba khóa còn thiếu dùng trong chat |
| docs/ENDPOINT_COVERAGE.md | Bổ sung trạng thái tích hợp API chat và chuỗi |

## Kết quả nghiệm thu ngày 19–20/12/2026

Đã dùng profile test trên MongoDB tạm ở ổ D, URI `mongodb://127.0.0.1:27197/socialhub_test`. Cổng 27017 mặc định từng báo OutOfDiskSpace khi tạo chỉ mục. Không reset database hiện tại. Kiểm thử trình duyệt sử dụng Edge headless qua Playwright với backend, Vite, JWT và STOMP thật. Các ảnh và kết quả trình duyệt dưới đây lấy từ các đợt kiểm tra trong lúc triển khai. Script Playwright chạy ở môi trường kiểm thử, dự án không cài thêm Playwright.

| Hạng mục | Kết quả | Bằng chứng và phạm vi |
| --- | --- | --- |
| Compile, unit, integration, regression | ĐẠT | Maven wrapper verify, 202 bài qua, 0 lỗi, 0 bỏ qua. Gồm 38 ChatController, 13 ChatGroupBehavior, 6 ThreadController và 2 WebSocketThread. |
| Hover, chọn tin, chạm trên mobile, focus, Escape | ĐẠT | Mở đúng panel, nút riêng, title VI/EN, giữ bản nháp chính khi đóng. |
| Mở trống không ghi, phản hồi đầu, nhiều tin và nhiều chuỗi | ĐẠT | Đếm collection trước gửi, hai lượt gửi đồng thời, kiểm tra đúng một khóa gốc và hai phản hồi. Không cho chọn phản hồi làm gốc. |
| Lưu trữ khi đóng, mở lại, tải lại trang | ĐẠT | Đóng và mở từ số phản hồi, tải lại và chọn từ danh sách. |
| Tách lịch sử chính, tìm kiếm, ghim, preview, đọc và trích dẫn | ĐẠT | MockMvc kiểm tra page, after, search, pin, lastMessage và đọc. Gửi trích dẫn thường qua giao diện. |
| Realtime hai người, đúng chuỗi, chống trùng | ĐẠT | Hai phiên trình duyệt riêng trên chat cá nhân và nhóm. Một tin sau khi gửi qua REST và nhận qua STOMP. Gửi lại với cùng khóa cũng chỉ lưu một tin. |
| Reaction, sửa, thu hồi, xóa, trích dẫn trong chuỗi | ĐẠT | Nội dung thay đổi ở phiên còn lại. Kiểm tra gốc đã thu hồi và trích dẫn không lộ lại nội dung. |
| Cuộn độc lập, phân trang và chuyển tới gốc | ĐẠT | Với 36 phản hồi, tọa độ tin neo trước và sau tải thêm đều là 301 px. Với hơn 100 tin chính, quay về tin gốc ở tọa độ 94 px. Gửi trong chuỗi không làm đổi scrollTop chính ở ca thử. |
| Theo dõi, bỏ theo dõi, mute, badge | ĐẠT | Hai thông báo cho hai phản hồi từ người khác trong nhóm, không tăng khi đã bỏ theo dõi hoặc mute. Mở hội thoại chính không đọc thay chuỗi. |
| Quyền, đổi ID, ngoài nhóm, chặn và thu hồi quyền | ĐẠT | Kiểm thử 400, 401, 403, 404, ngăn subscription trái phép và gửi sai kênh. Sau loại khỏi nhóm, phiên của người bị loại không nhận phản hồi tiếp theo. |
| Ngắt mạng, đồng bộ và bản nháp | ĐẠT | Ép offline trong Edge, gửi từ tài khoản khác, nối lại và kiểm tra nhận tin, giữ nội dung đang nhập. |
| Ảnh, MP4 và PDF | ĐẠT | Upload thật. Preview ảnh, gửi ảnh và xóa. Gửi chung MP4 H.264 và PDF. Trình phát trả về readyState 4, không có MediaError. |
| Tương thích WebM | CHƯA ĐẠT | POST /api/media/upload nhận tệp WebM do Edge tạo nhưng Tika trả application/x-matroska, API hiện tại trả 400. Giữ nguyên kiểm tra MIME. Cần phân biệt DocType webm và matroska trước khi chấp nhận định dạng này. |
| 375, 768, 1024, 1280, 1440 px | ĐẠT | Mỗi chiều rộng kiểm tra giao diện sáng VI và tối EN, cao 840 px. Không tràn ngang toàn trang, khung kính bo góc, ô nhập trong viewport, cuộn độc lập. Chưa xác minh bàn phím ảo trên thiết bị thật. |
| Khóa dịch và quy tắc UI | ĐẠT | Đối chiếu riêng 132 khóa tĩnh và bộ lọc với hai locale, không thiếu. Không có h-screen, border-x, divide-y hoặc sticky top cố định trong phần chat đã kiểm tra. Dùng Lucide cho thao tác, emoji dùng làm nội dung và reaction. |
| npm run build | ĐẠT | Vite hoàn thành, cảnh báo bundle JS lớn hơn 500 kB. |
| node scripts/ui-check.mjs | CHƯA ĐẠT | Trước 50 ERROR, 60 WARN. Sau 50 ERROR, 59 WARN. Không có lỗi ERROR trong tệp chat đã sửa. Script tìm nhầm đường dẫn i18n, nên đã kiểm tra riêng. Các alert/confirm cũ ngoài luồng chuỗi vẫn bị cảnh báo. |
| npm run lint | CHƯA ĐẠT | Script có sẵn nhưng không có executable eslint trong dự án. Không thêm dependency. |
| Console và cuộc gọi | CHƯA ĐẠT đầy đủ | Không có exception JavaScript trong các luồng thành công. Edge ghi Permissions policy violation về unload và lỗi mạng trong lúc ép offline. Chưa kiểm thử camera, mic, ICE hoặc cuộc gọi thật. Không sửa luồng WebRTC. |

Các lỗi đã chỉnh trong quá trình thử gồm trạng thái participant còn thiếu ở người chỉ theo dõi, lệch điểm neo khi tải lịch sử, tự cuộn khi chuyển tới gốc, trích dẫn dùng sai trường và upload thiếu tham số type. Một lượt chạy có cấu hình thư mục upload tạm gây 404 cho FileUploadConfigTest vì test ghi thẳng vào uploads/images. Đã chạy lại toàn bộ với thư mục mặc định, không thay đổi test cũ.

## Giới hạn vận hành

- Không có hai ảnh tham chiếu trong thư mục đính kèm, giao diện dựa trên sơ đồ yêu cầu và thiết kế sẵn có.
- Không đo tải hàng nghìn phản hồi hoặc nhiều máy chủ. Truy vấn tổng hợp không tải toàn bộ phản hồi về trình duyệt nhưng chi phí tính số đếm tăng theo số phản hồi. Inbox lấy các trạng thái của người dùng trước khi tổng hợp. Thứ tự và mốc đọc theo ObjectId của backend hiện tại.
- Các thao tác ghi phản hồi, trạng thái và phát sự kiện là các bước riêng trên MongoDB standalone. Khóa retry ngăn trùng phản hồi, chưa có hàng đợi bền vững để phát lại một thông báo bị mất nếu tiến trình dừng giữa các bước.
- Thông báo chuỗi đi theo cơ chế chat trực tuyến. Sau reconnect panel lấy trang mới nhất, cần tải lại các trang cũ nếu đang xem sâu. Bản nháp trong panel tồn tại trong phiên mở hiện tại.
- Kỹ năng socialhub-api-test yêu cầu ghi nhận lỗi của API đã có khi kiểm thử. Vì vậy lỗi nhận dạng WebM được ghi riêng ở trên, không nới lỏng whitelist tệp. Ma trận trạng thái HTTP bao phủ các đường dẫn và trường hợp tiêu biểu, chưa kiểm tra mọi tổ hợp mã lỗi trên từng đường dẫn.

## Ảnh thực tế

[Chat cá nhân và danh sách chuỗi](conversation-threads/final-desktop.png) · [Điện thoại chế độ tối](conversation-threads/final-mobile.png) · [Nhóm](conversation-threads/desktop.png) · [Chuỗi trống](conversation-threads/first.png) · [768 px](conversation-threads/size768true.png) · [1024 px](conversation-threads/size1024false.png) · [1280 px](conversation-threads/size1280true.png)
