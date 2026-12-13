# Chẩn đoán luồng tải lên, lưu trữ và hiển thị ảnh (`IMAGE_DIAG`)

> Tài liệu ghi nhận kết quả đọc mã nguồn và thử nghiệm đầu-cuối thực tế trên backend `:8080` và frontend `:5173` tại `D:\Me\MPJ\SocialHub`. Mọi kết luận đều trích kèm `file:dòng` hoặc output lệnh nguyên văn.

---

## Mục 0 — Bảng tóm tắt Q1–Q8

| Mục | Kết luận 1 dòng | Mức chắc chắn |
|---|---|---|
| Q1 | Toàn bộ 7 điểm chọn ảnh trên frontend đều upload multipart qua `/media/upload` (riêng đổi ảnh nhóm gọi thêm `/conversations/{id}/avatar`), không có `FileReader`/`readAsDataURL` hay base64 cho ảnh. | ĐÃ TRÍCH |
| Q2 | `MediaController`/`FileStorageService` lưu vào `uploads/<subdir>/<uuid>.<ext>` và `FileUploadService` lưu vào `uploads/<uuid>.<ext>`, cùng dựng URL với `file.upload.base-url=http://192.168.1.2:8080/uploads`; cấu hình multipart đặt nhầm dưới `server.servlet.multipart` nên runtime áp mức mặc định `1048576` bytes (1 MB). | ĐÃ TRÍCH |
| Q3 | `FileUploadConfig` ánh xạ `/uploads/**` tới `file:D:\Me\MPJ\SocialHub\socialhub-backend\uploads/`, `SecurityConfig` cho phép `GET /uploads/**` `permitAll()`, phản hồi trả `Content-Type` theo file, `Cache-Control: no-store, must-revalidate, no-cache, max-age=0`, `ACAO: http://localhost:5173`, không có `Content-Disposition` hay `CORP`. | ĐÃ TRÍCH |
| Q4 | `User` lưu `avatarUrl` và `coverUrl`; `UserProfileDto` trả thêm `@JsonProperty("avatar")` và `@JsonProperty("cover")`, còn `UserDto` chỉ có `avatarUrl` và `coverUrl`; `Conversation` và `ConversationDto` lưu và trả `groupAvatarUrl`. | ĐÃ TRÍCH |
| Q5 | Tất cả các nơi hiển thị ảnh trên frontend gắn thẳng `src` bằng URL thô nhận được mà không có hàm biến đổi/ghép tiền tố; chỉ `Avatar.jsx` và preview trong modal `Profile.jsx` có `onError`. | ĐÃ TRÍCH |
| Q6 | `vite.config.js` chỉ proxy `/api` và `/ws` sang `http://localhost:8080`, không proxy `/uploads`; `.env` đặt `VITE_API_URL` nhưng `api.js` lại đọc `VITE_API_BASE_URL`. | ĐÃ TRÍCH |
| Q7 | Trên đĩa chỉ có 1 thư mục gốc `D:\Me\MPJ\SocialHub\socialhub-backend\uploads` (cùng thư mục con `uploads\images` tạo thêm trong thử nghiệm Q8); tiến trình `java.exe` PID `16012` chạy `com.socialhub.SocialHubApplication` với thư mục làm việc `D:\Me\MPJ\SocialHub\socialhub-backend`. | ĐÃ TRÍCH |
| Q8 | Upload PNG ~50KB thành công (`200`), GET từ `:8080` và `192.168.1.2:8080` trả ảnh PNG chuẩn (`200`), GET qua `:5173` trả `index.html` (`text/html`), mọi ảnh >= 1.5MB thất bại `500` do vượt ngưỡng `1048576` bytes, `.exe` và `.svg` đổi đuôi `.jpg` bị từ chối `400`. | ĐÃ TRÍCH |

---

## Mục 1 — Q1: Luồng upload trên Frontend

### Kết luận
Frontend có **7 vị trí** người dùng chọn ảnh từ máy: avatar hồ sơ, ảnh bìa hồ sơ, avatar khi tạo nhóm, avatar khi quản lý nhóm, ảnh bài đăng mới, ảnh khi sửa bài đăng, và ảnh/tệp tin nhắn. Không có vị trí nào dùng `FileReader`, `readAsDataURL`, hay mã hóa ảnh base64 (`KHÔNG TÌM THẤY` cho ảnh; chuỗi `base64` duy nhất trong `src` là âm thanh WAV 64 ký tự tại `socialhub-frontend/src/utils/callStateMachine.js:315`).

### Bằng chứng

| Luồng | Vị trí chọn file (`file:dòng`) | Hàm service (`file:dòng`) | Endpoint & trường form-data | Lấy URL từ JSON (`file:dòng`) | API lưu tiếp theo (`file:dòng`) |
|---|---|---|---|---|---|
| 1. Avatar hồ sơ | `socialhub-frontend/src/pages/Profile.jsx:125-153`, `<input>` tại `1268-1274` | `postService.uploadMedia(file)` (`socialhub-frontend/src/services/postService.js:121-134`) | `POST /api/media/upload`, trường `file` | `const uploadedUrl = response?.data?.url \|\| response?.url;` (`Profile.jsx:139`) | `PUT /api/users/me/avatar` với `{ avatarUrl }` qua `userService.updateAvatar` (`Profile.jsx:511`, `userService.js:71-74`); trước đó gọi `PUT /api/users/me` với `{ displayName, bio }` (`Profile.jsx:507`, `userService.js:55-58`) |
| 2. Ảnh bìa (Cover) hồ sơ | `socialhub-frontend/src/pages/Profile.jsx:155-183`, `<input>` tại `1340-1346` | `postService.uploadMedia(file)` (`postService.js:121-134`) | `POST /api/media/upload`, trường `file` | `const uploadedUrl = response?.data?.url \|\| response?.url;` (`Profile.jsx:169`) | `PUT /api/users/me/cover` với `{ coverUrl }` qua `userService.updateCover` (`Profile.jsx:516`, `userService.js:87-90`) |
| 3. Ảnh nhóm (Tạo nhóm) | `socialhub-frontend/src/pages/Messages.jsx:297-318` (`CreateGroupModal`), `<input>` tại `388` | `chatService.uploadAttachment(file)` (`socialhub-frontend/src/services/chatService.js:27-33`) | `POST /api/media/upload`, trường `file` | `const data = res?.data ?? res` → `data?.url` (`Messages.jsx:303-308`) | `POST /api/conversations/group` với `{ groupName, memberIds, groupAvatarUrl }` qua `chatService.createGroup` (`Messages.jsx:338-346`, `chatService.js:74-75`) |
| 4. Ảnh nhóm (Đổi ảnh trong quản lý nhóm) | `socialhub-frontend/src/pages/Messages.jsx:597-618` (`GroupManagementModal`), `<input>` tại `693`, nút tab settings `834-842` | Gọi cả `chatService.uploadAttachment(file)` (`chatService.js:27-33`) và `chatService.uploadGroupAvatar(conversation.id, file)` (`chatService.js:159-165`) | Lần 1: `POST /api/media/upload`, trường `file`; Lần 2: `POST /api/conversations/{id}/avatar`, trường `avatar` | `const newAvatarUrl = avatarRes?.data ?? avatarRes ?? mediaData?.url` (`Messages.jsx:607`) | Endpoint `POST /api/conversations/{id}/avatar` trực tiếp lưu vào `Conversation.groupAvatarUrl` ở backend |
| 5. Ảnh bài đăng (Tạo bài) | `socialhub-frontend/src/components/CreatePostBar.jsx:72-122`, `<input>` tại `282-290` | `postService.uploadMedia(imageFiles[i])` (`postService.js:121-134`) | `POST /api/media/upload`, trường `file` | `const uploadedData = response?.data \|\| response; if (uploadedData.url)` (`CreatePostBar.jsx:102-103`) | `POST /api/posts` với `{ content, visibility, media: [{ type: 'IMAGE', url }], hashtags }` qua `postService.createPost` (`CreatePostBar.jsx:44-49`) |
| 6. Ảnh bài đăng (Sửa bài) | `socialhub-frontend/src/components/PostCard.jsx:253-280`, `<input>` tại `715-722` | `postService.uploadMedia(file)` (`postService.js:121-134`) | `POST /api/media/upload`, trường `file` | `const data = await postService.uploadMedia(file); if (data?.url)` (`PostCard.jsx:264-265`) | `PUT /api/posts/{id}` với `{ content, visibility, media }` qua `postService.updatePost` (`PostCard.jsx:296-305`) |
| 7. Ảnh tin nhắn | `socialhub-frontend/src/pages/Messages.jsx:1753-1777`, `<input>` tại `2506` | `chatService.uploadAttachment(file)` (`chatService.js:27-33`); hàm `chatService.uploadFile` (`chatService.js:150-156`) không được gọi trong giao diện | `POST /api/media/upload`, trường `file` | `const data = res?.data ?? res` → `...data` chứa `url` (`Messages.jsx:1765-1766`) | `POST /api/conversations/{id}/messages` với `{ messageType: 'TEXT', content, attachments: [{ id, type, url, fileName, fileSize, thumbnailUrl }] }` qua `chatService.sendMessage` (`Messages.jsx:1793-1800`, `chatService.js:40-41`) |

Trích `socialhub-frontend/src/services/api.js:3,55-56`:
```js
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
...
api.interceptors.response.use(
  (response) => response.data,
```

Trích `socialhub-frontend/src/services/postService.js:121-134`:
```js
  uploadMedia: async (file) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await apiClient.post('/media/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },
```

Trích `socialhub-frontend/src/services/chatService.js:27-33,159-165`:
```js
  uploadAttachment: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post('/media/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },
...
  uploadGroupAvatar: (conversationId, file) => {
    const formData = new FormData()
    formData.append('avatar', file)
    return apiClient.post(`/conversations/${conversationId}/avatar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },
```

Trích `socialhub-frontend/src/pages/Messages.jsx:597-610`:
```jsx
  const handleUploadGroupAvatar = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingAvatar(true)
    try {
      // 1) Upload qua /api/media/upload trước
      const mediaRes = await chatService.uploadAttachment(file)
      const mediaData = mediaRes?.data ?? mediaRes
      // 2) Cập nhật avatar nhóm qua POST /api/conversations/{id}/avatar
      const avatarRes = await chatService.uploadGroupAvatar(conversation.id, file)
      const newAvatarUrl = avatarRes?.data ?? avatarRes ?? mediaData?.url
      const updated = { ...convData, groupAvatarUrl: newAvatarUrl }
      setConvData(updated)
      onUpdate?.(updated)
```

Kiểm tra `FileReader|readAsDataURL|base64` trong `socialhub-frontend/src`:
```text
socialhub-frontend\src\utils\callStateMachine.js:315:      this.ringtone = new Audio('data:audio/wav;base64,<64 ký tự>')
```
(`FileReader` và `readAsDataURL`: `KHÔNG TÌM THẤY`.)

---

## Mục 2 — Q2: Backend lưu file và giới hạn kích thước

### Kết luận
1. `MediaController` (`POST /api/media/upload`, `POST /api/media/upload/batch`) gọi `FileStorageService`, lưu file vào `Paths.get(uploadDir, subdir)` với `subdir = "images" | "videos" | "documents"`, trả về `url = baseUrl + "/" + subdir + "/" + filename`.
2. `FileUploadController` (`POST /api/conversations/{id}/messages/upload`, `POST /api/conversations/{id}/avatar`) gọi `FileUploadService`, lưu file trực tiếp vào `Paths.get(uploadDir)` (không có thư mục con `images`), trả về `baseUrl + "/" + savedFilename`.
3. `uploadDir` cấu hình là giá trị tương đối `uploads`, được `Paths.get(uploadDir)` phân giải theo thư mục làm việc của tiến trình Java (`D:\Me\MPJ\SocialHub\socialhub-backend`). `baseUrl` cấu hình là `http://192.168.1.2:8080/uploads`.
4. Trong `application.yml`, khóa `servlet.multipart` bị đặt dưới `server:` thay vì `spring:`. Profile chạy thực tế là `"default"` nên `spring.servlet.multipart.*` không được cấu hình; Spring Boot dùng mặc định `1048576` bytes (1 MB) cho mỗi file.

### Bằng chứng

#### 2.1 `MediaController` (`socialhub-backend/src/main/java/com/socialhub/media/controller/MediaController.java:24-58,63-67`)
```java
@RestController
@RequestMapping("/api/media")
@RequiredArgsConstructor
public class MediaController {

    private final FileStorageService fileStorageService;

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<FileUploadResponse>> uploadFile(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "type", defaultValue = "image") String type,
            Authentication authentication) {

        try {
            String userId = (String) authentication.getPrincipal();
            log.info("Upload request from user {} - file: {}, type: {}", userId, file.getOriginalFilename(), type);

            FileUploadResponse response = switch (type.toLowerCase()) {
                case "image" -> fileStorageService.saveImageFile(file);
                case "video" -> fileStorageService.saveVideoFile(file);
                case "document" -> fileStorageService.saveDocumentFile(file);
                default -> throw new IllegalArgumentException("Invalid file type: " + type);
            };

            return ResponseEntity.ok(ApiResponse.success(response, "File uploaded successfully"));

        } catch (Exception e) {
            log.error("Upload failed: {}", e.getMessage());
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error(e.getMessage(), "/api/media/upload"));
        }
    }
```

#### 2.2 `FileStorageService` (`socialhub-backend/src/main/java/com/socialhub/media/service/FileStorageService.java:27-99`)
```java
    @Value("${file.upload.dir:uploads}")
    private String uploadDir;

    @Value("${file.upload.base-url:http://localhost:8080/uploads}")
    private String baseUrl;
...
    public FileUploadResponse saveImageFile(MultipartFile file) throws ValidationException, IOException {
        fileValidationService.validateImageFile(file);
        return saveFile(file, "images");
    }
...
    private FileUploadResponse saveFile(MultipartFile file, String subdir) throws IOException {
        // Generate UUID filename (discard original to prevent information leak)
        String uuid = UUID.randomUUID().toString();
        String extension = getFileExtension(file.getOriginalFilename());
        String filename = uuid + (extension != null ? extension : "");

        // Create directory if not exists
        Path dirPath = Paths.get(uploadDir, subdir);
        Files.createDirectories(dirPath);

        // Save file
        Path filePath = dirPath.resolve(filename);
        Files.copy(file.getInputStream(), filePath);

        // Get MIME type
        String mimeType = fileValidationService.detectMimeType(file);

        // Generate public URL
        String url = baseUrl + "/" + subdir + "/" + filename;

        log.info("File saved: {} (size: {} bytes, type: {})", filename, file.getSize(), mimeType);

        return FileUploadResponse.builder()
                .id(uuid)
                .url(url)
                .type(mimeType)
                .size(file.getSize())
                .filename(filename)
                .uploadedAt(Instant.now())
                .build();
    }
```

#### 2.3 `FileUploadController` và `FileUploadService`
Trích `socialhub-backend/src/main/java/com/socialhub/chat/controller/FileUploadController.java:26-58`:
```java
    @PostMapping("/{id}/messages/upload")
    public ResponseEntity<ApiResponse<MessageDto>> uploadFile(
            @PathVariable String id,
            @AuthenticationPrincipal String userId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) String caption) {
...
    @PostMapping("/{id}/avatar")
    public ResponseEntity<ApiResponse<String>> uploadGroupAvatar(
            @PathVariable String id,
            @AuthenticationPrincipal String userId,
            @RequestParam("avatar") MultipartFile avatar) {
        String avatarUrl = fileUploadService.uploadGroupAvatar(id, userId, avatar);
        return ResponseEntity.ok(ApiResponse.success(avatarUrl, "Avatar uploaded successfully"));
    }
```

Trích `socialhub-backend/src/main/java/com/socialhub/chat/service/FileUploadService.java:36-40,72-73,104-167`:
```java
    @Value("${file.upload.dir:uploads}")
    private String uploadDir;

    @Value("${file.upload.base-url:http://localhost:8080/uploads}")
    private String baseUrl;
...
        String savedFilename = saveFile(file);
        String fileUrl = baseUrl + "/" + savedFilename;
...
    public String uploadGroupAvatar(String conversationId, String userId, MultipartFile avatar) {
...
        if (avatar.getSize() > 5 * 1024 * 1024) {
            throw new ValidationException("Avatar size must be less than 5MB");
        }

        // Save avatar
        String savedFilename = saveFile(avatar);
        String avatarUrl = baseUrl + "/" + savedFilename;

        // Update conversation
        conv.setGroupAvatarUrl(avatarUrl);
        conversationRepository.save(conv);
        return avatarUrl;
    }

    private String saveFile(MultipartFile file) {
        try {
            Path uploadPath = Paths.get(uploadDir);
            if (!Files.exists(uploadPath)) {
                Files.createDirectories(uploadPath);
            }
            String originalFilename = file.getOriginalFilename();
            String extension = "";
            if (originalFilename != null && originalFilename.contains(".")) {
                extension = originalFilename.substring(originalFilename.lastIndexOf("."));
            }
            String savedFilename = UUID.randomUUID().toString() + extension;
            Path filePath = uploadPath.resolve(savedFilename);
            Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);
            return savedFilename;
        } catch (IOException e) {
            throw new ValidationException("Failed to upload file: " + e.getMessage());
        }
    }
```

#### 2.4 Cấu hình và giới hạn kích thước
Trích `socialhub-backend/src/main/resources/application.yml:62-71,101-105`:
```yaml
server:
  address: 0.0.0.0
  port: 8080
  servlet:
    multipart:
      max-file-size: 50MB
      max-request-size: 100MB
  tomcat:
    max-http-form-post-size: 52428800
    max-swallow-size: 52428800
...
# File Upload Configuration
file:
  upload:
    dir: uploads
    base-url: http://192.168.1.2:8080/uploads
```
- `application-local.yml`: `KHÔNG TÌM THẤY`.
- `socialhub-backend/src/test/resources/application-test.yml:18-25` (chỉ áp dụng khi profile `test`):
```yaml
  servlet:
    multipart:
      max-file-size: 1MB
      max-request-size: 2MB

server:
  tomcat:
    max-http-form-post-size: 1048576  # 1MB
```
- Hằng số trong code:
  - `FileValidationService.java:43-45`: `IMAGE_MAX_SIZE = 10 * 1024 * 1024` (10 MB), `VIDEO_MAX_SIZE = 50 * 1024 * 1024` (50 MB), `DOCUMENT_MAX_SIZE = 5 * 1024 * 1024` (5 MB).
  - `FileUploadService.java:64`: `50 * 1024 * 1024` (50 MB cho tin nhắn chat).
  - `FileUploadService.java:121`: `5 * 1024 * 1024` (5 MB cho avatar nhóm).
- Danh sách khóa trong `socialhub-backend/.env` không có biến `FILE_UPLOAD_DIR`, `FILE_UPLOAD_BASE_URL` hay `SPRING_SERVLET_MULTIPART_*`.
- Giá trị thực dùng khi chạy (trích log backend `task-870.log`):
  ```text
  12:50:55.357 [restartedMain] INFO  com.socialhub.SocialHubApplication - No active profile set, falling back to 1 default profile: "default"
  ...
  Caused by: org.apache.tomcat.util.http.fileupload.impl.FileSizeLimitExceededException: The field file exceeds its maximum permitted size of 1048576 bytes.
  ```
  Giá trị thực dùng cho `spring.servlet.multipart.max-file-size` khi chạy là **`1048576` bytes (1 MB)**.

---

## Mục 3 — Q3: Backend phục vụ file, SecurityConfig, CORS và Headers

### Kết luận
`FileUploadConfig` phục vụ `/uploads/**` qua `ResourceHandlerRegistry` từ `file:D:\Me\MPJ\SocialHub\socialhub-backend\uploads/`. `SecurityConfig` đặt `GET /uploads/**` là `permitAll()`, bật CORS cho danh sách origin dev (`localhost:5173`, `192.168.1.2:5173`, ...), và áp các header bảo mật mặc định của Spring Security (`Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`). Không có `Content-Disposition` hay `Cross-Origin-Resource-Policy`.

### Bằng chứng

Trích `socialhub-backend/src/main/java/com/socialhub/config/FileUploadConfig.java:11-23`:
```java
@Configuration
public class FileUploadConfig implements WebMvcConfigurer {

    @Value("${file.upload.dir:uploads}")
    private String uploadDir;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path uploadPath = Paths.get(uploadDir).toAbsolutePath().normalize();
        
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations("file:" + uploadPath.toString() + "/");
    }
}
```

Trích `socialhub-backend/src/main/java/com/socialhub/config/SecurityConfig.java:37-46,89-90,127-156`:
```java
        http
            // CORS configuration
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            
            // CSRF disabled for stateless API (using JWT)
            .csrf(csrf -> csrf.disable())
            
            // Stateless session (no server-side session)
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
...
                // Public media files (uploaded content)
                .requestMatchers(HttpMethod.GET, "/uploads/**").permitAll()
...
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(Arrays.asList(
            "http://localhost:5173",
            "http://localhost:5174",
            "http://localhost:3000",
            "http://127.0.0.1:5173",
            "http://127.0.0.1:5174",
            "http://127.0.0.1:3000",
            "http://192.168.1.2:5173",
            "http://192.168.1.2:5174"
        ));
        configuration.setAllowedMethods(Arrays.asList(
            "GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"
        ));
        configuration.setAllowedHeaders(Arrays.asList(
            "Content-Type", "Authorization", "X-Requested-With",
            "X-User-Id", "Cache-Control", "Accept", "Origin",
            "Access-Control-Request-Method", "Access-Control-Request-Headers"
        ));
        configuration.setExposedHeaders(Arrays.asList(
            "Authorization", "Content-Type", "X-User-Id"
        ));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
```

Header thực tế khi `GET http://localhost:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png` kèm `Origin: http://localhost:5173`:
```text
Vary: Origin,Access-Control-Request-Method,Access-Control-Request-Headers
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Authorization, Content-Type, X-User-Id
Access-Control-Allow-Credentials: true
X-Content-Type-Options: nosniff
X-XSS-Protection: 0
Pragma: no-cache
X-Frame-Options: DENY
Accept-Ranges: bytes
Cache-Control: no-store, must-revalidate, no-cache, max-age=0
Content-Length: 50953
Content-Type: image/png
Expires: 0
```
- `Content-Disposition`: `NONE` (không có).
- `Cross-Origin-Resource-Policy` (CORP): `NONE` (không có).

---

## Mục 4 — Q4: Lưu ảnh vào `User` và `Conversation`

### Kết luận
`User` chỉ có 2 trường ảnh là `avatarUrl` và `coverUrl` (không có trường `avatar` và `cover` trên document). `PUT /api/users/me/avatar` và `PUT /api/users/me/cover` ghi vào `User.avatarUrl`/`User.coverUrl` và trả `UserDto` (chỉ có `avatarUrl`/`coverUrl`). `GET /api/users/{username}` và `PUT /api/users/me` trả `UserProfileDto` (có cả `avatarUrl`, `coverUrl` và 2 getter `@JsonProperty("avatar")`, `@JsonProperty("cover")`). Nhóm chat dùng trường `groupAvatarUrl` trên cả `Conversation`, `CreateGroupChatRequest`, `UpdateGroupRequest`, `FileUploadService.uploadGroupAvatar` và `ConversationDto`.

### Bằng chứng

#### 4.1 `User.java` (`socialhub-backend/src/main/java/com/socialhub/user/document/User.java:41-44`)
```java
    private String displayName;
    private String avatarUrl;
    private String coverUrl;
    private String bio;
```
(Các trường `avatar` và `cover` trên `User.java`: `KHÔNG TÌM THẤY`.)

#### 4.2 `UserController` và request DTO (`PUT /users/me`, `/users/me/avatar`, `/users/me/cover`)
Trích `socialhub-backend/src/main/java/com/socialhub/user/controller/UserController.java:60-70,159-184`:
```java
    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileDto>> updateProfile(
            @Valid @RequestBody UpdateProfileDto dto,
            Authentication authentication) {
        String currentUserId = extractCurrentUserId(authentication);
        if (currentUserId == null) {
            throw new ApiException("Vui lòng đăng nhập để thực hiện thao tác này", "UNAUTHORIZED", 401);
        }
        UserProfileDto updated = userService.updateMyProfile(currentUserId, dto);
        return ResponseEntity.ok(ApiResponse.success(updated, "Cập nhật profile thành công"));
    }
...
    @PutMapping("/me/avatar")
    public ResponseEntity<ApiResponse<UserDto>> updateAvatar(
            @Valid @RequestBody UpdateAvatarRequest req,
            Authentication authentication) {
        String userId = extractCurrentUserId(authentication);
        if (userId == null) {
            throw new ApiException("Vui lòng đăng nhập để thực hiện thao tác này", "UNAUTHORIZED", 401);
        }
        UserDto updated = userService.updateAvatar(userId, req.getAvatarUrl());
        return ResponseEntity.ok(ApiResponse.success(updated, "Avatar đã được cập nhật"));
    }

    @PutMapping("/me/cover")
    public ResponseEntity<ApiResponse<UserDto>> updateCover(
            @Valid @RequestBody UpdateCoverRequest req,
            Authentication authentication) {
        String userId = extractCurrentUserId(authentication);
        if (userId == null) {
            throw new ApiException("Vui lòng đăng nhập để thực hiện thao tác này", "UNAUTHORIZED", 401);
        }
        UserDto updated = userService.updateCover(userId, req.getCoverUrl());
        return ResponseEntity.ok(ApiResponse.success(updated, "Cover đã được cập nhật"));
    }
```

Trích `UpdateProfileDto.java:13-33`:
```java
public class UpdateProfileDto {
    @Size(max = 500, message = "Bio không được vượt quá 500 ký tự")
    private String bio;

    private String avatarUrl;
    private String avatar;

    private String coverUrl;
    private String cover;

    @Size(max = 100, message = "Tên hiển thị không được vượt quá 100 ký tự")
    private String displayName;

    public String getResolvedAvatarUrl() {
        return avatarUrl != null && !avatarUrl.isBlank() ? avatarUrl : avatar;
    }

    public String getResolvedCoverUrl() {
        return coverUrl != null && !coverUrl.isBlank() ? coverUrl : cover;
    }
}
```

Trích `UpdateAvatarRequest.java:13-17` và `UpdateCoverRequest.java:13-17`:
```java
public class UpdateAvatarRequest {
    @NotBlank(message = "URL Avatar là bắt buộc")
    private String avatarUrl;
}
```
```java
public class UpdateCoverRequest {
    @NotBlank(message = "URL Cover là bắt buộc")
    private String coverUrl;
}
```

#### 4.3 `UserService` — ghi và ánh xạ sang `UserProfileDto` / `UserDto`
Trích `socialhub-backend/src/main/java/com/socialhub/user/service/UserService.java:193-243,259-271,303-317`:
```java
    public UserProfileDto updateMyProfile(String currentUserId, UpdateProfileDto dto) {
        User user = findUserById(currentUserId);

        if (dto.getBio() != null) {
            user.setBio(dto.getBio());
        }
        if (dto.getResolvedAvatarUrl() != null) {
            user.setAvatarUrl(dto.getResolvedAvatarUrl());
        }
        if (dto.getResolvedCoverUrl() != null) {
            user.setCoverUrl(dto.getResolvedCoverUrl());
        }
        if (dto.getDisplayName() != null && !dto.getDisplayName().isBlank()) {
            user.setDisplayName(dto.getDisplayName().trim());
        }

        user.setUpdatedAt(Instant.now());
        User saved = userRepository.save(user);
        log.info("Updated profile for user: {}", saved.getUsername());

        return toProfileDto(saved, currentUserId);
    }

    public UserProfileDto toProfileDto(User user, String currentUserId) {
        ...
        return UserProfileDto.builder()
                .id(user.getId())
                .username(user.getUsername())
                .email(isSelf ? user.getEmail() : null)
                .displayName(user.getDisplayName())
                .avatarUrl(user.getAvatarUrl())
                .coverUrl(user.getCoverUrl())
                ...
                .build();
    }
...
    public UserDto updateAvatar(String userId, String avatarUrl) {
        User user = findUserById(userId);
        user.setAvatarUrl(avatarUrl);
        user.setUpdatedAt(Instant.now());
        return toDto(userRepository.save(user));
    }

    public UserDto updateCover(String userId, String coverUrl) {
        User user = findUserById(userId);
        user.setCoverUrl(coverUrl);
        user.setUpdatedAt(Instant.now());
        return toDto(userRepository.save(user));
    }
...
    public UserDto toDto(User user) {
        return UserDto.builder()
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .displayName(user.getDisplayName())
                .avatarUrl(user.getAvatarUrl())
                .coverUrl(user.getCoverUrl())
                .bio(user.getBio())
                .role(user.getRole())
                .status(user.getStatus())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .build();
    }
```

Trích `UserProfileDto.java:27-28,44-52`:
```java
    private String avatarUrl;
    private String coverUrl;
...
    @JsonProperty("avatar")
    public String getAvatar() {
        return avatarUrl;
    }

    @JsonProperty("cover")
    public String getCover() {
        return coverUrl;
    }
```

#### 4.4 Nhóm chat (`Conversation`, `ConversationDto`, `ChatService`)
- `Conversation.java:52-54`: `private boolean isGroup; private String groupName; private String groupAvatarUrl;`
- `CreateGroupChatRequest.java:14-18`: `private String groupName; private String groupAvatarUrl; private List<String> memberIds;`
- `UpdateGroupRequest.java:14-17`: `private String groupName; private String groupAvatarUrl;`
- `ConversationDto.java:27-30`: `@JsonProperty("isGroup") private boolean isGroup; private String groupName; private String groupAvatarUrl;` (và `ParticipantDto.avatarUrl` tại dòng `49`).
- Trích `ChatService.java:544,572-573,951-952`:
```java
                .groupAvatarUrl(req.getGroupAvatarUrl())
...
        if (req.getGroupAvatarUrl() != null)
            conv.setGroupAvatarUrl(req.getGroupAvatarUrl());
...
                .isGroup(c.isGroup()).groupName(c.getGroupName())
                .groupAvatarUrl(c.getGroupAvatarUrl()).adminIds(c.getAdminIds())
```

---

## Mục 5 — Q5: Mọi nơi render avatar, cover, ảnh nhóm trên Frontend

### Kết luận
**Không có bất kỳ hàm biến đổi hay ghép prefix URL nào** (`resolveUrl`, nối host, nối `/api`) trong toàn bộ `socialhub-frontend/src`. Mọi thẻ `<img>` đều truyền thẳng URL thô từ API vào thuộc tính `src`. Chỉ `Avatar.jsx` và 2 ảnh preview trong modal sửa hồ sơ của `Profile.jsx` có handler `onError`.

### Bằng chứng

| `file:dòng` | Component | Trường được đọc | Hàm biến đổi URL | `onError` / fallback |
|---|---|---|---|---|
| `src/components/ui/Avatar.jsx:46-55` | `Avatar` (dùng chung) | prop `src` | Không có (`src={src}`) | Có `onError={(e) => { e.currentTarget.style.display = 'none' }}`; fallback `initials` chỉ khi `!src` |
| `src/components/common/Header.jsx:57` | `Header` | `user?.avatarUrl` (truyền vào `<Avatar>`) | Không có | Kế thừa từ `Avatar.jsx` |
| `src/components/common/Sidebar.jsx:252,314` | `Sidebar` | `user?.avatarUrl`, `account.avatarUrl` (truyền vào `<Avatar>`) | Không có | Kế thừa từ `Avatar.jsx` |
| `src/pages/Profile.jsx:621-630` | `Profile` (ảnh bìa chính) | `profile.coverUrl` | Không có (`src={profile.coverUrl}`) | Không có `onError`; fallback icon `<Camera>` chỉ khi `!profile.coverUrl` |
| `src/pages/Profile.jsx:640-650` | `Profile` (avatar chính) | `profile.avatarUrl \|\| profile.avatar` | Không có (`src={profile.avatarUrl \|\| profile.avatar}`) | Không có `onError`; fallback `getInitialAvatar` chỉ khi cả 2 rỗng |
| `src/pages/Profile.jsx:897,902` | `Profile` (author của bài đăng) | `post.author` hoặc `profile.avatarUrl \|\| profile.avatar` | Không có | Kế thừa `PostCard` |
| `src/pages/Profile.jsx:1278-1289` | `Profile` (preview avatar trong Edit Modal) | `editForm.avatarUrl` | Không có (`src={editForm.avatarUrl}`) | Có `onError={(e) => { e.target.style.display = "none"; }}`; fallback `getInitialAvatar` chỉ khi `!editForm.avatarUrl` |
| `src/pages/Profile.jsx:1350-1361` | `Profile` (preview cover trong Edit Modal) | `editForm.coverUrl` | Không có (`src={editForm.coverUrl}`) | Có `onError={(e) => { e.target.style.display = "none"; }}`; fallback `<Camera>` chỉ khi `!editForm.coverUrl` |
| `src/pages/Profile.jsx:1449-1457` | `UserFollowCard` (trong `Profile.jsx`) | `user.avatarUrl \|\| user.avatar \|\| ''` | Không có | Không có `onError` |
| `src/components/GroupAvatar.jsx:21-28` | `GroupAvatar` (không được import ở đâu) | `conversation.groupAvatarUrl` | Không có (`src={conversation.groupAvatarUrl}`) | Không có `onError`; fallback chữ cái đầu 4 thành viên khi `!groupAvatarUrl` |
| `src/pages/Messages.jsx:378` | `CreateGroupModal` | `groupAvatarUrl` (qua `Messages.jsx` local `Avatar`) | Không có | Không có `onError` (xem dòng 1172) |
| `src/pages/Messages.jsx:427,458,746,760,938` | `CreateGroupModal`, `GroupManagementModal`, `NicknameModal` | `member.avatarUrl`, `user.avatarUrl`, `targetUser.avatarUrl` (qua local `Avatar`) | Không có | Không có `onError` |
| `src/pages/Messages.jsx:681` | `GroupManagementModal` (header) | `convData?.groupAvatarUrl` (qua local `Avatar`) | Không có | Không có `onError` |
| `src/pages/Messages.jsx:1164-1182` | `Avatar` (nội bộ `Messages.jsx`) | prop `src` | Không có (`src={src}`) | Không có `onError`; fallback `initials` chỉ khi `!src` |
| `src/pages/Messages.jsx:1192,1212` | `ConversationItem` | `conv.isGroup ? (conv.groupAvatarUrl \|\| conv.participants?.[0]?.avatarUrl) : other?.avatarUrl` | Không có | Không có `onError` |
| `src/pages/Messages.jsx:2122,2146` | Preview & tin nhắn ảnh trong `Messages` | `att.url`, `a.url` | Không có | Không có `onError` |
| `src/pages/Messages.jsx:2222,2289,2361,2445` | Danh sách tìm user, header chat, tin nhắn, typing | `u.avatarUrl`, `activeConv?.groupAvatarUrl`, `otherUser?.avatarUrl`, `senderInfo?.avatarUrl` | Không có | Không có `onError` |
| `src/components/PostCard.jsx:356-360` | `PostCard` (tác giả) | `post.author?.avatarUrl \|\| ''` | Không có | Không có `onError` |
| `src/components/PostCard.jsx:462-466` | `PostCard` (ảnh bài viết) | `post.imageUrl` | Không có | Không có `onError` |
| `src/components/PostCard.jsx:552-555` | `PostCard` (ô bình luận) | `currentUser.avatarUrl \|\| ""` | Không có | Không có `onError` |
| `src/components/PostCard.jsx:693` | `PostCard` (modal sửa bài) | `media.url` | Không có | Không có `onError` |
| `src/components/CreatePostBar.jsx:165-171,203-209,245` | `CreatePostBar` | `currentUser.avatarUrl \|\| "https://ui-avatars.com/..."`, `media.url` | Không có | Không có `onError` |
| `src/components/CommentItem.jsx:60-64,119-123` | `CommentItem` | `comment.authorAvatarUrl \|\| 'https://via.placeholder.com/32'`; ô reply cứng `'https://via.placeholder.com/32'` | Không có | Không có `onError` |
| `src/components/EngagementModal.jsx:74-78` | `EngagementModal` | `user.avatarUrl \|\| 'https://via.placeholder.com/32'` | Không có | Không có `onError` |
| `src/components/ShareButton.jsx:175-179,220-224` | `ShareButton` | `other?.avatarUrl \|\| 'https://via.placeholder.com/40'` / `32`; nhóm dùng icon `👥` | Không có | Không có `onError` |
| `src/components/AdvancedCallModal.jsx:189-195` | `AdvancedCallModal` | `otherUser.avatarUrl` | Không có | Không có `onError`; fallback chữ cái đầu chỉ khi `!otherUser?.avatarUrl` |
| `src/pages/Notifications.jsx:22-37,113` | `Avatar` nội bộ & `NotificationItem` | `notif.actorAvatarUrl` | Không có | Không có `onError`; fallback `initials` chỉ khi `!src` |
| `src/pages/Discover.jsx:305-315` | `Discover` (user gợi ý) | `user.avatarUrl` | Không có | Không có `onError`; fallback `initial` chỉ khi `!user.avatarUrl` |
| `src/pages/Search.jsx:193-203,232,260` | `Search` (users, posts, hashtags) | `user.avatarUrl`, `post.authorAvatarUrl` | Không có | Không có `onError` |
| `src/pages/Bookmarks.jsx:37,51-56` | `BookmarkCard` | `post.media?.find(m => m.type === 'IMAGE')?.url`, `post.authorAvatarUrl` | Không có | Không có `onError` |
| `src/pages/Settings.jsx:475-485` | `Settings` (blocked users) | `blockedUser.avatarUrl` | Không có | Không có `onError` |
| `src/pages/Feed.jsx:108`, `src/pages/PostDetail.jsx:60` | Mapping bài viết | `backendPost.authorAvatarUrl \|\| 'https://via.placeholder.com/40'` | Không có | Không có |
| `src/pages/CallTest.jsx:281-285` | `CallTest` | `user?.avatarUrl \|\| 'https://via.placeholder.com/40'` | Không có | Không có `onError` |

---

## Mục 6 — Q6: `vite.config.js` và các biến môi trường `VITE_*`

### Kết luận
`vite.config.js` chỉ proxy `/api` và `/ws` sang `http://localhost:8080`, **không proxy `/uploads`**. File `socialhub-frontend/.env` định nghĩa `VITE_API_URL` và `VITE_WS_URL`, nhưng `api.js` lại đọc `import.meta.env.VITE_API_BASE_URL` (khác tên biến, nên `api.js` luôn dùng fallback `'/api'`).

### Bằng chứng

Trích `socialhub-frontend/vite.config.js:9-23`:
```js
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '/api')
      },
      '/ws': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        ws: true
      }
    }
  }
```

Trích `socialhub-frontend/.env:1-2`:
```env
VITE_API_URL=http://192.168.1.2:8080
VITE_WS_URL=http://192.168.1.2:8080/ws
```

Các chỗ đọc `import.meta.env.VITE_*` trong `socialhub-frontend/src`:
- `socialhub-frontend/src/services/api.js:3`: `const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';`
- `socialhub-frontend/src/services/websocketService.js:4`: `const WS_URL = import.meta.env.VITE_WS_URL || '/ws'`
- `socialhub-frontend/src/pages/Login.jsx:8`: `const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID`

---

## Mục 7 — Q7: Thư mục `uploads` trên đĩa và tiến trình Backend đang chạy

### Kết luận
Chỉ có 1 thư mục `uploads` trong `D:\Me\MPJ\SocialHub` tại `D:\Me\MPJ\SocialHub\socialhub-backend\uploads`. Tiến trình `java.exe` lắng nghe cổng `8080` có PID `16012`, chạy `com.socialhub.SocialHubApplication` với thư mục làm việc `D:\Me\MPJ\SocialHub\socialhub-backend`.

### Bằng chứng

Output quét thư mục `uploads` trước thử nghiệm Q8:
```text
DIR: D:\Me\MPJ\SocialHub\socialhub-backend\uploads | FILE_COUNT: 3

FullName                                                                               Length LastWriteTime        
--------                                                                               ------ -------------        
D:\Me\MPJ\SocialHub\socialhub-backend\uploads\fc572b31-20e7-45ef-8497-60b6944dae22.png 458729 12/5/2026 10:21:30 PM
D:\Me\MPJ\SocialHub\socialhub-backend\uploads\7d0df56f-b45b-44b6-84f8-0672c5a5fee8.png  25213 12/5/2026 10:15:19 PM
D:\Me\MPJ\SocialHub\socialhub-backend\uploads\04eebb9a-bf63-4a81-8d3e-1073f0d2829e.png  80160 12/5/2026 9:57:23 PM 
```

Output sau khi Q8 upload thêm ảnh `(a)`:
```text
FullName                                                                                      Length LastWriteTime     
--------                                                                                      ------ -------------     
D:\Me\MPJ\SocialHub\socialhub-backend\uploads\images\981945b7-37fe-419b-85c8-0e8176419b50.png  50953 12/13/2026 1:05...
D:\Me\MPJ\SocialHub\socialhub-backend\uploads\fc572b31-20e7-45ef-8497-60b6944dae22.png        458729 12/5/2026 10:21...
D:\Me\MPJ\SocialHub\socialhub-backend\uploads\7d0df56f-b45b-44b6-84f8-0672c5a5fee8.png         25213 12/5/2026 10:15...
D:\Me\MPJ\SocialHub\socialhub-backend\uploads\04eebb9a-bf63-4a81-8d3e-1073f0d2829e.png         80160 12/5/2026 9:57:...
```

Output `Get-CimInstance Win32_Process` cho tiến trình nghe cổng `8080`:
```text
ProcessId   : 16012
Name        : java.exe
CommandLine : "C:\Program Files\Java\jdk-22\bin\java.exe" -XX:TieredStopAtLevel=1 -cp 
              @C:\Users\TUF\AppData\Local\Temp\spring-boot-17393267194010910593.argfile 
              com.socialhub.SocialHubApplication
```

Thư mục làm việc ghi nhận trong log khởi động của PID `16012` (`task-870.log`):
```text
12:50:55.354 [restartedMain] INFO  com.socialhub.SocialHubApplication - Starting SocialHubApplication using Java 22.0.2 with PID 16012 (D:\Me\MPJ\SocialHub\socialhub-backend\target\classes started by Pyy in D:\Me\MPJ\SocialHub\socialhub-backend)
```

---

## Mục 8 — Q8: Kết quả thử nghiệm đầu-cuối bằng PowerShell

### Kết luận
- Đăng nhập tài khoản `test@socialhub.com` (độ dài mật khẩu `9` ký tự) thành công (`HTTP 200`, `TOKEN_LENGTH=272`, `USERNAME=testuser`).
- Ảnh `(a)` PNG `50953` bytes upload thành công (`HTTP 200`), trả URL `http://192.168.1.2:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png`. GET URL này qua `:8080` (không Auth và có Auth) và qua URL thô `192.168.1.2:8080` đều trả `HTTP 200`, `image/png`, `50953` bytes, 8 byte đầu `89 50 4E 47 0D 0A 1A 0A`. GET cùng path qua `:5173` trả `HTTP 200`, `text/html`, `1013` bytes, 8 byte đầu `3C 21 64 6F 63 74 79 70` (`<!doctyp`).
- Lưu avatar bằng `PUT /api/users/me/avatar` trả `200`, sau đó `GET /api/users/testuser` trả cả `avatar` và `avatarUrl` đều là `http://192.168.1.2:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png`.
- Tất cả 4 ảnh JPEG `(b)` ~1.5MB, `(c)` ~3MB, `(d)` ~9MB, `(e)` ~12MB (kể cả khi thử cover với `(c)`) đều thất bại ở `/api/media/upload` với `HTTP 500` (`INTERNAL_ERROR`); log backend ghi `FileSizeLimitExceededException: The field file exceeds its maximum permitted size of 1048576 bytes.` -> `MaxUploadSizeExceededException`.
- Ảnh nhóm: `KHÔNG THỰC HIỆN` vì `GET /api/conversations?page=0&size=20` của `testuser` trả `GROUP_COUNT=0` (không có nhóm nào sẵn), và `ChatService.validateGroupRequest` (`ChatService.java:900-901`) yêu cầu tối thiểu 2 thành viên khác (`memberCount < 2`) để tạo nhóm mới.
- Upload file `.exe` và file `.svg` đổi đuôi thành `.jpg` đều bị từ chối với `HTTP 400`, message `"Invalid image format. Allowed: JPEG, PNG, WebP, GIF"`.

### Bằng chứng

#### 8.1 File thử nghiệm sinh bằng `System.Drawing`
```text
GENERATED_FILES (lần chạy 1):
  (a) a_50kb.png -> 50953 bytes
  (b) b_1_5mb.jpg -> 1540458 bytes
  (c) c_3mb.jpg -> 3028151 bytes
  (d) d_9mb.jpg -> 9039132 bytes
  (e) e_12mb.jpg -> 12006398 bytes

GENERATED_FILES (lần chạy 2 kiểm tra chi tiết HTTP response bằng curl.exe cho b-e và cover c):
  b=1540404 c=3028451 d=9035024 e=12107119
```

#### 8.2 Kết quả thử nghiệm ảnh `(a)` PNG ~50KB
```text
LOGIN_HTTP=200
TOKEN_LENGTH=272 USERNAME=testuser

=== TEST UPLOAD AVATAR: (a) PNG ~50KB ===
  UPLOAD_HTTP=200
  UPLOAD_BODY={"success":true,"message":"File uploaded successfully","data":{"id":"981945b7-37fe-419b-85c8-0e8176419b50","url":"http://192.168.1.2:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png","type":"image/png","size":50953,"filename":"981945b7-37fe-419b-85c8-0e8176419b50.png","uploadedAt":"2026-
  RETURNED_URL=http://192.168.1.2:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png
  GET [(1) :8080 no Auth] URL=http://localhost:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png => HTTP=200 ContentType=image/png Length=50953 Hex8=89 50 4E 47 0D 0A 1A 0A
  GET [(2) :5173 no Auth] URL=http://localhost:5173/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png => HTTP=200 ContentType=text/html Length=1013 Hex8=3C 21 64 6F 63 74 79 70
  GET [(3) :8080 with Auth] URL=http://localhost:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png => HTTP=200 ContentType=image/png Length=50953 Hex8=89 50 4E 47 0D 0A 1A 0A
  GET [(4) frontend raw URL] URL=http://192.168.1.2:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png => HTTP=200 ContentType=image/png Length=50953 Hex8=89 50 4E 47 0D 0A 1A 0A
  PUT_AVATAR_HTTP=200 BODY={"success":true,"message":"Avatar đã được cập nhật","data":{"id":"6ad6fca031bf529acced8233","username":"testuser","email":"test@socialhub.com","displayName":"Test User","avatarUrl":"http://192.168.1.2
  PROFILE_GET_HTTP=200 avatar='http://192.168.1.2:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png' avatarUrl='http://192.168.1.2:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png'
```

#### 8.3 Kết quả thử nghiệm `(b)`–`(e)` và cover `(c)`
```text
--- Avatar (b) ~1.5MB (1540404 bytes) ---
HTTP/1.1 500 
{"status":"INTERNAL_SERVER_ERROR","statusCode":500,"errorCode":"INTERNAL_ERROR","message":"An unexpected error occurred. Please try again later.","timestamp":"2026-12-13T13:06:28.4482979","pa

--- Avatar (c) ~3MB (3028451 bytes) ---
HTTP/1.1 500 
{"status":"INTERNAL_SERVER_ERROR","statusCode":500,"errorCode":"INTERNAL_ERROR","message":"An unexpected error occurred. Please try again later.","timestamp":"2026-12-13T13:06:28.5074393","pa

--- Avatar (d) ~9MB (9035024 bytes) ---
HTTP/1.1 500 
{"status":"INTERNAL_SERVER_ERROR","statusCode":500,"errorCode":"INTERNAL_ERROR","message":"An unexpected error occurred. Please try again later.","timestamp":"2026-12-13T13:06:28.555969","pat

--- Avatar (e) ~12MB (12107119 bytes) ---
HTTP/1.1 500 
{"status":"INTERNAL_SERVER_ERROR","statusCode":500,"errorCode":"INTERNAL_ERROR","message":"An unexpected error occurred. Please try again later.","timestamp":"2026-12-13T13:06:28.593351","pat

--- Cover  (c) ~3MB (3028451 bytes) ---
HTTP/1.1 500 
{"status":"INTERNAL_SERVER_ERROR","statusCode":500,"errorCode":"INTERNAL_ERROR","message":"An unexpected error occurred. Please try again later.","timestamp":"2026-12-13T13:06:28.6638267","pa
```
(Lưu ý khi gọi bằng `HttpClient` của PowerShell ở lần chạy 1, kết nối bị đóng đột ngột trên `(b)`, `(d)`, `(e)` và cover `(c)` nên `HttpClient` không nhận được phản hồi; khi gọi bằng `curl.exe` ở lần chạy 2, tất cả đều trả `HTTP/1.1 500` với `INTERNAL_ERROR`.)

Log backend tương ứng (`task-870.log`):
```text
Caused by: java.lang.IllegalStateException: org.apache.tomcat.util.http.fileupload.impl.FileSizeLimitExceededException: The field file exceeds its maximum permitted size of 1048576 bytes.
...
13:06:28.664 [http-nio-0.0.0.0-8080-exec-8] WARN  o.s.w.s.m.m.a.ExceptionHandlerExceptionResolver - Resolved [org.springframework.web.multipart.MaxUploadSizeExceededException: Maximum upload size exceeded]
```

#### 8.4 Kết quả kiểm tra từ chối `.exe` và `.svg` đổi đuôi `.jpg`
```text
=== CHECK GROUP CONVERSATIONS FOR GROUP AVATAR TEST ===
  GROUP_COUNT=0

=== TEST REJECTION: .exe AND .svg renamed to .jpg ===
  EXE_UPLOAD_HTTP=400 BODY={"success":false,"message":"Invalid image format. Allowed: JPEG, PNG, WebP, GIF","timestamp":"2026-12-13T13:05:34.8023676","path":"/api/media/upload"}
  SVG_AS_JPG_UPLOAD_HTTP=400 BODY={"success":false,"message":"Invalid image format. Allowed: JPEG, PNG, WebP, GIF","timestamp":"2026-12-13T13:05:34.8209038","path":"/api/media/upload"}
```
Log Apache Tika trên backend (`task-870.log`):
```text
13:05:34.820 [http-nio-0.0.0.0-8080-exec-2] WARN  c.s.m.service.FileValidationService - Invalid image MIME type: image/svg+xml for file: fake_svg.jpg
```

---

## Mục 9 — Ma trận kết quả Q8

| Ảnh / Tệp thử | Upload (`POST /api/media/upload`) | GET `:8080` không Auth | GET `:5173` không Auth | GET `:8080` có Auth | GET URL thô frontend (`192.168.1.2:8080`) | Giá trị lưu trong hồ sơ (`avatar` / `avatarUrl`) |
|---|---|---|---|---|---|---|
| (a) PNG ~50KB (`50953` B) | `200` (`url=http://192.168.1.2:8080/uploads/images/981945b7-...png`) | `200`, `image/png`, `50953` B, `89 50 4E 47 0D 0A 1A 0A` | `200`, `text/html`, `1013` B, `3C 21 64 6F 63 74 79 70` | `200`, `image/png`, `50953` B, `89 50 4E 47 0D 0A 1A 0A` | `200`, `image/png`, `50953` B, `89 50 4E 47 0D 0A 1A 0A` | `avatar` = `http://192.168.1.2:8080/uploads/images/981945b7-37fe-419b-85c8-0e8176419b50.png` ; `avatarUrl` = cùng giá trị |
| (b) JPEG ~1.5MB (`1540404` B) | `500` (`INTERNAL_ERROR` / `MaxUploadSizeExceededException` > `1048576` B) | KHÔNG THỰC HIỆN (upload lỗi) | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN |
| (c) JPEG ~3MB (`3028451` B) - Avatar | `500` (`INTERNAL_ERROR` / `MaxUploadSizeExceededException` > `1048576` B) | KHÔNG THỰC HIỆN (upload lỗi) | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN |
| (c) JPEG ~3MB (`3028451` B) - Cover | `500` (`INTERNAL_ERROR` / `MaxUploadSizeExceededException` > `1048576` B) | KHÔNG THỰC HIỆN (upload lỗi) | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN |
| (d) JPEG ~9MB (`9035024` B) | `500` (`INTERNAL_ERROR` / `MaxUploadSizeExceededException` > `1048576` B) | KHÔNG THỰC HIỆN (upload lỗi) | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN |
| (e) JPEG ~12MB (`12107119` B) | `500` (`INTERNAL_ERROR` / `MaxUploadSizeExceededException` > `1048576` B) | KHÔNG THỰC HIỆN (upload lỗi) | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN | KHÔNG THỰC HIỆN |
| Ảnh nhóm | KHÔNG THỰC HIỆN (`GROUP_COUNT=0` ở `testuser`, tạo nhóm cần >= 2 thành viên khác) | — | — | — | — | — |
| `bad.exe` | `400` (`Invalid image format. Allowed: JPEG, PNG, WebP, GIF`) | — | — | — | — | — |
| `fake_svg.jpg` (`.svg` đổi đuôi `.jpg`) | `400` (`Invalid image format. Allowed: JPEG, PNG, WebP, GIF`) | — | — | — | — | — |

---

## Mục 10 — Các mâu thuẫn giữa các tầng

1. **Giới hạn upload multipart khai báo sai tầng YAML (`application.yml:62-68` vs Spring Boot `spring.servlet.multipart`):**
   - `application.yml` ghi `server.servlet.multipart.max-file-size: 50MB`, `max-request-size: 100MB` (dưới `server:` thay vì `spring:`), trong khi `FileValidationService.java:43` đặt ngưỡng ảnh 10 MB và `FileUploadService.java:121` đặt 5 MB.
   - Thực tế chạy ở profile `default`, Spring Boot dùng mặc định `spring.servlet.multipart.max-file-size = 1048576` bytes (1 MB). Ảnh từ ~1.5MB trở lên bị Tomcat từ chối trước khi vào controller, `GlobalExceptionHandler` không bắt riêng `MaxUploadSizeExceededException` nên trả `500 INTERNAL_ERROR`.
2. **URL ảnh hardcode IP LAN và Vite không proxy `/uploads` (`application.yml:105` vs `vite.config.js:11-22`):**
   - Backend tạo URL chứa cứng `http://192.168.1.2:8080/uploads/...`.
   - Frontend truy cập qua `http://localhost:5173`, `vite.config.js` chỉ proxy `/api` và `/ws`. Nếu browser/client gọi đường dẫn tương đối `/uploads/...` qua `:5173`, Vite trả `index.html` (`200`, `text/html`). Nếu IP máy không phải `192.168.1.2`, URL tuyệt đối `http://192.168.1.2:8080/uploads/...` không kết nối được tới máy chủ hiện tại.
3. **Tên biến môi trường frontend không khớp (`socialhub-frontend/.env:1` vs `src/services/api.js:3`):**
   - `.env` định nghĩa `VITE_API_URL=http://192.168.1.2:8080`, trong khi `api.js:3` đọc `import.meta.env.VITE_API_BASE_URL || '/api'`. Do `VITE_API_BASE_URL` không tồn tại, frontend luôn gọi `/api` qua proxy của Vite (`localhost:5173`), còn ảnh lại trỏ thẳng sang `http://192.168.1.2:8080/uploads/...`.
4. **Đổi ảnh nhóm upload 2 lần vào 2 thư mục khác nhau và bỏ qua Tika ở endpoint thứ hai (`Messages.jsx:603-607` vs `FileStorageService` vs `FileUploadService`):**
   - `GroupManagementModal.handleUploadGroupAvatar` gọi `POST /api/media/upload` (lưu tại `uploads/images/<uuid1>.<ext>`, có kiểm tra Apache Tika) rồi gọi tiếp `POST /api/conversations/{id}/avatar` (lưu bản thứ 2 tại `uploads/<uuid2>.<ext>`, không kiểm tra Tika, chỉ kiểm tra `> 5MB`).
5. **Bất đồng nhất trường `avatar`/`cover` giữa `Profile.jsx`, `UserProfileDto`, `UserDto` và `AuthContext`:**
   - `Profile.jsx:228-229,640` đọc `data.avatarUrl || data.avatar` và `data.coverUrl || data.cover`, nhưng `Profile.jsx:621` chỉ đọc `profile.coverUrl`.
   - `Profile.jsx:510,515` chỉ gọi `updateAvatar` / `updateCover` khi `editForm.avatarUrl` / `editForm.coverUrl` truthy (`if (editForm.avatarUrl && ...)`), nên thao tác bấm "Xóa ảnh" (`avatarUrl: ""` tại dòng `1307`, `coverUrl: ""` tại dòng `1378`) không gọi API xóa ảnh trên backend.
   - `Profile.jsx:530-531` ghi `localStorage.setItem("user", ...)` nhưng không gọi `setUser` của `AuthContext` (`AuthContext.jsx:232`), trong khi `MainLayout.jsx:22` ưu tiên `authUser || localUser` để truyền xuống `Sidebar` và `Header`.
6. **Xử lý lỗi tải ảnh (`onError`) thiếu ở phần lớn component hiển thị:**
   - Chỉ `Avatar.jsx:51` và 2 ảnh preview trong modal của `Profile.jsx:1283,1355` có `onError` (ẩn `<img>` nhưng không chuyển sang fallback chữ cái/icon vì nhánh fallback chỉ render khi `!src`). `Messages.jsx` định nghĩa component `Avatar` riêng ở dòng `1164` không có `onError` và không dùng `Avatar.jsx` hay `GroupAvatar.jsx`.
