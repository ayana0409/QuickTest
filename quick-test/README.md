# QuickTest Backend Engine 🚀

> **Core REST API & Background Processing Service for the QuickTest Online Exam Platform**  
> Built with **Spring Boot**, **Java**, **PostgreSQL**, **Redis**, **RabbitMQ**, **Google Gemini AI**, and **Cloudinary**.

---

## 📑 Mục lục
- [1. Giới thiệu tổng quan](#1-giới-thiệu-tổng-quan)
- [2. Tính năng cốt lõi (Key Features)](#2-tính-năng-cốt-lõi-key-features)
- [3. Ngăn xếp công nghệ (Technology Stack)](#3-ngăn-xếp-công-nghệ-technology-stack)
- [4. Cấu trúc thư mục (Package-by-Feature Structure)](#4-cấu-trúc-thư-mục-package-by-feature-structure)
- [5. Yêu cầu hệ thống (Prerequisites)](#5-yêu-cầu-hệ-thống-prerequisites)
- [6. Hướng dẫn cài đặt & Khởi chạy (Getting Started)](#6-hướng-dẫn-cài-đặt--khởi-chạy-getting-started)
- [7. Biến môi trường & Cấu hình (Environment Variables)](#7-biến-môi-trường--cấu-hình-environment-variables)
- [8. Tài liệu API & Kiểm thử (API Documentation & Bruno Testing)](#8-tài-liệu-api--kiểm-thử-api-documentation--bruno-testing)
- [9. Tài khoản mặc định (Default Seed Accounts)](#9-tài-khoản-mặc-định-default-seed-accounts)

---

## 1. Giới thiệu tổng quan

**QuickTest Backend Engine** là hệ thống máy chủ cung cấp toàn bộ API, logic nghiệp vụ, hàng đợi xử lý bất đồng bộ và cơ chế bảo mật cho nền tảng thi trực tuyến QuickTest. Hệ thống được thiết kế theo kiến trúc **Package-by-Feature Modular Monolith**, tối ưu hóa hiệu năng cao, chịu tải lớn khi hàng ngàn thí sinh nộp bài cùng lúc, tích hợp công nghệ AI tiên tiến phục vụ soạn đề và chấm thi tự động.

---

## 2. Tính năng cốt lõi (Key Features)

### 🔐 1. Xác thực & Phân quyền (IAM & Security)
- **Chuẩn JWT HMAC-SHA256 & Token Revocation:** Quản lý phiên làm việc không trạng thái (Stateless Authentication) kết hợp Redis Blacklist (`TokenRevocationService`), `tokenVersion` và Refresh Token Rotation.
- **Phân quyền dựa trên vai trò (RBAC):** `ROLE_STUDENT`, `ROLE_TEACHER`, `ROLE_ADMIN`.
- **Thí sinh vãng lai (Guest Mode):** Cho phép thí sinh không cần tài khoản tham gia làm bài thi chỉ với Tên, Mã định danh (MSSV/SĐT/Email) và Mã truy cập phòng thi (`accessCode`).
- **Sẵn sàng kết nối Single Sign-On (SSO):** Đóng vai trò OAuth2/OIDC Resource Server, tương thích với ABP Framework / OpenIddict.

### 📝 2. Quản lý Đề thi & Ngân hàng câu hỏi (Exams & Question Bank)
- **Hỗ trợ 4 loại câu hỏi chuẩn sư phạm:**
  1. `SINGLE_CHOICE`: Trắc nghiệm 1 đáp án đúng (tự động chấm điểm).
  2. `MULTIPLE_CHOICE`: Trắc nghiệm nhiều đáp án đúng (chấm điểm tuyệt đối hoặc từng phần).
  3. `NUMERIC`: Điền số chính xác (hỗ trợ kiểm tra dung sai sai số $\pm \epsilon$).
  4. `ESSAY_TEXT`: Tự luận văn bản (hỗ trợ Rubric chấm điểm và đáp án mẫu).
- **Đính kèm đa phương tiện:** Tải ảnh câu hỏi và từng phương án đáp án trực tiếp lên **Cloudinary**.
- **Ngân hàng câu hỏi cá nhân:** Tìm kiếm toàn văn (PostgreSQL FTS), lọc theo chủ đề và import câu hỏi sang đề thi mới (deep copy dữ liệu và ảnh).
- **Nhân bản đề thi:** Clone đề thi bản nháp bất đồng bộ qua RabbitMQ.

### ⏱️ 3. Phiên thi & Viễn trắc chống gian lận (Session & Proctoring)
- **Bộ đệm lưu nháp Redis Hash:** Tự động lưu từng câu trả lời của thí sinh vào Redis, giảm tải 95% áp lực ghi trực tiếp xuống PostgreSQL trong giờ cao điểm.
- **Server-Side Countdown Timer:** Đếm ngược thời gian làm bài an toàn từ server, ngăn chặn hành vi chỉnh sửa đồng hồ trình duyệt của thí sinh.
- **Viễn trắc giám sát gian lận thời gian thực (Telemetry & Heartbeat):**
  - Ghi nhận vi phạm: Chuyển tab (`TAB_SWITCH`), thoát toàn màn hình (`EXIT_FULLSCREEN`), mở F12/Inspect (`DEVTOOLS_OPEN`), không có mặt / nhiều khuôn mặt trước camera.
  - Tự động đình chỉ thi (`disqualify`) nếu vượt ngưỡng vi phạm tối đa cho phép.
  - Giáo viên theo dõi danh sách phòng thi live và chỉ số tập trung của từng học sinh.

### 🤖 4. Phân hệ Trí tuệ Nhân tạo (Google Gemini AI Engine)
- **Hệ thống Xoay vòng Khóa AI Thông minh (Gemini Rotation Pool):**
  - Quản lý đa khóa API Key và đa model linh hoạt từ Database.
  - Theo dõi hạn mức RPM/TPM theo thời gian thực qua cơ chế **Redis Sliding Window**.
  - Tự động xoay sang slot kế tiếp khi gặp lỗi HTTP 429 (Rate Limit) hoặc máy chủ Google quá tải (HTTP 5xx).
- **Tự động chấm thi tự luận bằng AI (AI Essay Grading):**
  - Hàng đợi xử lý đơn luồng bất đồng bộ (`aiGradingExecutor`) kết hợp khóa phân tán Redis `EXAM_LOCK` chống xung đột.
  - Tính toán ngân sách token động (`Optimal Token Budgeting`), chia đợt chấm an toàn (tối đa 25 bài/batch).
  - So khớp bài làm với đáp án mẫu và Rubric, trả về điểm số đề xuất (`aiSuggestedScore`), độ tương đồng ngữ nghĩa (`aiSimilarityScore`) và giải thích sư phạm chi tiết (`aiGradingExplanation`).
- **Soạn đề thi tự động từ tài liệu (AI Document-to-Exam Generator):**
  - Trích xuất tệp PDF, Word (DOCX), Text (TXT) qua Apache PDFBox & Apache POI.
  - Cơ chế **Adaptive Multi-Pass & Rotation Continuation**: Chia đợt tạo an toàn (tối đa 15 câu/lượt để không chạm trần 8,192 tokens của Gemini), tự động xoay API key, prompt chống trùng lặp, graceful fallback giữ trọn vẹn câu hỏi hoàn chỉnh.
  - Giáo viên xem trước, chỉnh sửa và commit trực tiếp vào đề thi.
- **Kiểm duyệt nội dung câu hỏi (AI Question Content Moderation):**
  - Quét nền hàng loạt câu hỏi chưa kiểm duyệt, tự động phát hiện và gắn cờ câu hỏi vi phạm tiêu chuẩn cộng đồng.

### 📊 5. Chấm thi linh hoạt & Quản trị hệ thống (Grading & Admin Management)
- **Mô hình chấm thi đa dạng:**
  - *Attempt-Centric:* Chấm theo từng bài thi của học sinh.
  - *Question-Centric:* Chấm tập trung theo từng câu hỏi cho toàn bộ học sinh để đảm bảo tính công bằng và tốc độ chấm nhanh.
- **Xuất báo cáo Excel (.xlsx):** Xuất bảng điểm tổng quan phòng thi và chi tiết từng bài làm học sinh bằng Apache POI.
- **Giám sát tác vụ AI ngầm (`/teacher/ai-tasks`):** Lưu vết snapshot tiến trình 48 giờ trên Redis, cập nhật phần trăm và bước thực thi thời gian thực.
- **Centralized Audit Logging (`system_logs`) & Dynamic Configs (`system_configs`):** Ghi vết kiểm toán tự động qua `@AuditLog` AOP (IP, User Agent, Execution Time, Payload, Stacktrace) và cấu hình động runtime đồng bộ DB + Redis (`AdminSystemConfigController`).
- **Admin Proctoring Media Governance (`/api/admin/proctoring-media`):** Quản trị, thống kê và dọn dẹp ảnh bằng chứng viễn trắc trên Cloudinary qua RabbitMQ Batch.
- **Admin System Health & Metrics:** Giám sát trạng thái kết nối PostgreSQL, Redis, CPU, RAM, Disk, JVM Uptime qua OSHI & Spring Actuator.

---

## 3. Ngăn xếp công nghệ (Technology Stack)

| Thành phần | Công nghệ / Thư viện | Vai trò |
|:---|:---|:---|
| **Core Framework** | Spring Boot (Java) | Khung ứng dụng REST API & Micro-services |
| **Persistence** | Spring Data JPA / Hibernate | Tương tác cơ sở dữ liệu quan hệ, Optimistic Locking |
| **Database** | PostgreSQL & **Flyway** | Cơ sở dữ liệu chính, hỗ trợ Full-Text Search FTS và migration chuẩn hóa (`V1`, `V2`) |
| **In-Memory Cache** | Redis (Spring Data Redis) | Session cache (0–1 DB query khi auto-save), Timer, Distributed Lock, Token metrics, AI Task Snapshot |
| **Messaging & Realtime** | RabbitMQ / Spring AMQP, **QuickNotify (Go WS Hub)**, STOMP (`/ws-exam`) | Hàng đợi nộp bài, nhân bản đề, media queue (`prefetch=1, concurrency=1`), Dual-WS realtime proctoring |
| **AI Integration** | Google Gemini API (đa model cấu hình động) | Phân tích bài giảng, tạo câu hỏi đề thi và chấm điểm tự luận |
| **Security** | Spring Security, JJWT | Xác thực Bearer JWT, phân quyền RBAC |
| **Media Storage** | Cloudinary Java SDK | **Signed Direct Upload** từ trình duyệt kèm transformation & whitelist URL |
| **Office/PDF Parser**| Apache POI (`SXSSFWorkbook`), Apache PDFBox | Đọc Word/PDF (temp-file stream cache) và xuất báo cáo Excel streaming tối ưu 512MB RAM |
| **System Diagnostics**| OSHI, Spring Boot Actuator | Giám sát phần cứng, RAM, Disk, Uptime |

---

## 4. Cấu trúc thư mục (Package-by-Feature Structure)

```text
com.quicktest
├── config/                         # Cấu hình Security, Redis, WebSocket (/ws-exam), RabbitMQ, GeminiPoolProperties, CacheConfig
├── core/                           # Thành phần hạ tầng dùng chung toàn hệ thống
│   ├── common/                     # ApiResponse, PageResponse
│   ├── config/                     # Cấu hình hệ thống động (SystemConfig, SystemConfigRepository, SystemConfigService)
│   ├── controller/                 # SystemPingController (/api/ping)
│   ├── exception/                  # GlobalExceptionHandler, AppException, ResourceNotFoundException...
│   ├── logging/                    # Centralized Audit Logging (SystemLog, @AuditLog, SystemLoggingAspect, SystemLogService)
│   ├── notify/                     # QuickNotifyDispatcherService, QuickNotifyTokenService
│   ├── ratelimit/                  # Distributed Rate Limiting (@RateLimit, GlobalRateLimitFilter, RedisRateLimitServiceImpl)
│   ├── security/                   # JwtAuthenticationFilter, JwtTokenProvider, TokenRevocationService, UserDetailsImpl, JwtAccessDeniedHandler, sso/
│   ├── service/                    # GeminiRotationService, GeminiGradingService, AiModerationService, AiMetricsRedisService, CloudinaryStorageService, CloudinaryUploadConsumer, MediaBatchUploadService, MediaDeleteProducer/Consumer, UserAiTaskConcurrencyLimiter
│   └── util/                       # GeminiTokenEstimator, NativeQueryResultUtils
├── modules/                        # Phân rã nghiệp vụ theo module độc lập
│   ├── admin/                      # Quản trị hệ thống, người dùng, kỳ thi, logs, media, cấu hình động và AI Pool
│   │   ├── controller/             # AdminAiController, AdminQuestionModerationController, AdminSystemHealthController, AdminSystemLogController, AdminSystemConfigController, AdminProctoringMediaController, AdminUserController, AdminExamController, AdminDashboardController
│   │   ├── dto/                    # Các DTO quản trị AI, kiểm duyệt, logs, user, stats, media
│   │   ├── entity/                 # AiApiKey, AiModelConfigEntity
│   │   ├── repository/             # AiApiKeyRepository, AiModelConfigRepository
│   │   └── service/                # AdminAiService, AdminQuestionModerationService, AdminSystemHealthService, AdminProctoringMediaService, AdminService, AiModerationProducer/Consumer/AsyncWorker
│   ├── assessment/                 # Ngân hàng đề, câu hỏi, media và AI Document Generator
│   │   ├── ai/                     # Phân hệ Soạn đề AI & Giám sát tác vụ ngầm
│   │   │   ├── controller/         # AiGenerateController, TeacherAiTaskController
│   │   │   ├── dto/                # AiGenerateQuizRequest, AiGeneratedQuestionDto, TeacherAiTaskDto...
│   │   │   └── service/            # AiGenerateService, AiQuizGeneratorService, TeacherAiTaskService, DocumentParserService, AiQuizGeneratorAsyncWorker
│   │   ├── controller/             # ExamController, PublicExamController, QuestionController, TeacherMediaController, QuestionGradingController
│   │   ├── dto/                    # ExamCreateRequest, QuestionCreateRequest, AnswerOptionDto...
│   │   ├── entity/                 # Exam, ExamStatus, Question, QuestionType, AnswerOption
│   │   ├── repository/             # ExamRepository, QuestionRepository, AnswerOptionRepository
│   │   └── service/                # ExamService, QuestionService, ExamCloneConsumer
│   ├── iam/                        # Xác thực & Quản lý danh tính
│   │   ├── controller/             # AuthController
│   │   ├── dto/                    # LoginRequest, RegisterRequest, AuthResponse...
│   │   ├── entity/                 # User, Role, AuthProvider
│   │   ├── repository/             # UserRepository
│   │   └── service/                # AuthService, SsoUserProvisioningService
│   ├── proctoring/                 # Viễn trắc giám sát & phát hiện gian lận
│   │   ├── controller/             # CandidateProctoringController, TeacherProctoringController, ViolationIngestionController, ProctoringWebSocketController
│   │   ├── dto/                    # ViolationReportMessage, HeartbeatMessage, ViolationAlertMessage...
│   │   ├── entity/                 # ViolationLog, ViolationType
│   │   ├── repository/             # ViolationLogRepository
│   │   └── service/                # ProctoringService, RedisProctoringService, ProctoringQueryService
│   └── session/                    # Phiên làm bài thi, nộp bài, chấm thi & dashboard
│       ├── controller/             # ExamSessionController, StudentAttemptController, StudentDashboardController, TeacherDashboardController, TeacherGradingController
│       ├── dto/                    # StartExamRequest, SaveAnswerRequest, SubmitExamRequest, GradeEssaySubmissionRequest...
│       ├── entity/                 # ExamAttempt, AttemptStatus, CandidateAnswer, GradingStatus
│       ├── repository/             # ExamAttemptRepository, CandidateAnswerRepository
│       ├── scheduler/              # ExamLifecycleScheduler
│       └── service/                # ExamSessionService, CandidateAccessGuard, ExamPersistenceService, StudentAttemptService, TeacherDashboardService, TeacherGradingService, QuestionGradingService, QuestionGradingAsyncWorker, RedisExamSessionService, ExamSubmissionProducer/Consumer, ExamExportService
└── QuickTestApplication.java       # Main Spring Boot Entry Point
```

---

## 5. Yêu cầu hệ thống (Prerequisites)

- **Java Development Kit (JDK):** Khuyên dùng bản **Java LTS**.
- **Apache Maven:** Hoặc dùng Maven Wrapper `./mvnw` đính kèm sẵn trong mã nguồn.
- **PostgreSQL Database:** Tạo sẵn database tên `quick_test_db`.
- **Redis Server:** Port mặc định `6379`.
- **RabbitMQ:** Port `5672` (tùy chọn bật web management `15672`).
- **API Keys:**
  - Google Gemini API Key (lấy miễn phí tại [Google AI Studio](https://aistudio.google.com/)).
  - Cloudinary credentials (tùy chọn để lưu trữ hình ảnh).

---

## 6. Hướng dẫn cài đặt & Khởi chạy (Getting Started)

### Bước 1: Chuẩn bị mã nguồn
```bash
# Điều hướng vào thư mục backend
cd quick-test
```

### Bước 2: Tạo tệp cấu hình môi trường
Sao chép tệp cấu hình mẫu:
```bash
cp src/main/resources/application.properties.example src/main/resources/application.properties
```
Mở file `src/main/resources/application.properties` và cập nhật thông tin kết nối Database, Redis và Gemini API Key của bạn.

### Bước 3: Biên dịch dự án
```bash
# Trên Linux/macOS
./mvnw clean compile

# Trên Windows (PowerShell)
.\mvnw.cmd clean compile
```

### Bước 4: Chạy kiểm thử tự động (Unit & Integration Tests)
```bash
# Chạy toàn bộ test suites
.\mvnw.cmd test

# Chạy riêng biệt test phân hệ AI
.\mvnw.cmd test -Dtest=AiQuizGeneratorServiceTest
```

### Bước 5: Khởi động ứng dụng
```bash
# Chạy trực tiếp qua Spring Boot Maven Plugin
.\mvnw.cmd spring-boot:run

# Hoặc đóng gói thành JAR và thực thi
.\mvnw.cmd clean package -DskipTests
java -jar target/quick-test-0.0.1-SNAPSHOT.jar
```
Server sẽ khởi động tại: `http://localhost:8080` (các endpoint API sử dụng prefix `/api/...`, còn WebSocket STOMP lắng nghe tại `/ws-exam`).

---

## 7. Biến môi trường & Cấu hình (Environment Variables)

Hệ thống hỗ trợ ghi đè cấu hình linh hoạt thông qua các biến môi trường:

| Tên biến môi trường | Giá trị mặc định | Mô tả |
|:---|:---|:---|
| `SERVER_PORT` | `8080` | Cổng HTTP của ứng dụng |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://localhost:5432/quick_test_db` | URL kết nối PostgreSQL |
| `SPRING_DATASOURCE_USERNAME` | `postgres` | Tài khoản cơ sở dữ liệu |
| `SPRING_DATASOURCE_PASSWORD` | `your_password` | Mật khẩu cơ sở dữ liệu |
| `SPRING_FLYWAY_ENABLED` | `true` | Bật/tắt Flyway migration tự động khi khởi động (`baseline-on-migrate=true`) |
| `SPRING_DATA_REDIS_HOST` | `localhost` | Địa chỉ máy chủ Redis |
| `SPRING_DATA_REDIS_PORT` | `6379` | Cổng máy chủ Redis |
| `SPRING_RABBITMQ_HOST` | `localhost` | Địa chỉ máy chủ RabbitMQ |
| `SPRING_RABBITMQ_PORT` | `5672` | Cổng máy chủ RabbitMQ |
| `APP_JWT_SECRET` | *(256-bit Hex Key)* | Khóa bí mật ký mã hóa JWT token |
| `APP_JWT_EXPIRATION_MS` | `86400000` (24 giờ) | Thời gian sống của Access Token |
| `APP_CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:5173,...` | Danh sách domain client được phép gọi API (phân tách bởi dấu phẩy) |
| `APP_CORS_ALLOWED_ORIGIN_PATTERNS` | `""` | Mẫu wildcard domain cho phép (ví dụ: `https://*.yourdomain.com`) |
| `GEMINI_API_KEY` | `""` | Khóa API Google Gemini dự phòng (Env fallback) |
| `CLOUDINARY_CLOUD_NAME` | `""` | Tên Cloudinary Cloud Name |
| `CLOUDINARY_API_KEY` | `""` | Cloudinary API Key |
| `CLOUDINARY_API_SECRET` | `""` | Cloudinary API Secret |
| `QUICKNOTIFY_BASE_URL` | `http://localhost:8080` | URL REST API của QuickNotify Go Hub |
| `QUICKNOTIFY_WS_URL` | `ws://localhost:8080/ws` | URL WebSocket của QuickNotify Go Hub |
| `QUICKNOTIFY_API_KEY` | `""` | API Key xác thực gọi sang QuickNotify |
| `QUICKNOTIFY_JWT_SECRET` | `""` | Secret ký JWT kết nối QuickNotify |
| `SSO_QUICKBITE_ENABLED` | `false` | Bật/tắt OAuth2/OIDC SSO QuickBite |
| `APP_ADMIN_SEED_ENABLED` | `false` | Bật/tắt tự động khởi tạo tài khoản Admin mặc định |
| `APP_ADMIN_PASSWORD` | `""` | Mật khẩu khởi tạo cho tài khoản Admin (khi `APP_ADMIN_SEED_ENABLED=true`) |

---

## 8. Tài liệu API & Kiểm thử (API Documentation & Bruno Testing)

### 📖 1. Tài liệu đặc tả API chuẩn
- Xem tài liệu đặc tả chi tiết toàn bộ **118+ Endpoints & WebSocket Protocols** tại: [API_ENDPOINTS.md](../API_ENDPOINTS.md).
- Xem sơ đồ luồng nghiệp vụ hệ thống (Mermaid Sequence Diagrams) tại: [quick-test-system-flows.md](../quick-test-system-flows.md).
- Xem tài liệu thiết kế kỹ thuật kiến trúc toàn diện tại: [quick-test-architecture.md](../quick-test-architecture.md).

### 🧪 2. Bộ kiểm thử API Bruno Collection
Toàn bộ API của QuickTest được đóng gói sẵn trong thư mục `../bruno/` với 14 bộ sưu tập có sẵn script đăng nhập tự động và assertions:
1. `01-Auth-IAM`: Đăng ký, đăng nhập, lấy thông tin cá nhân.
2. `02-Teacher-Exams`: Tạo đề, xuất bản, đóng đề, nhân bản, xóa đề thi.
3. `03-Teacher-Questions`: Thêm, sửa, xóa, tìm kiếm FTS ngân hàng câu hỏi.
4. `04-Candidate-Session`: Bắt đầu thi, auto-save nháp vào Redis, nộp bài, xem kết quả.
5. `05-Teacher-Grading`: Lấy bài nộp, chấm điểm, xuất Excel danh sách bài thi và bài thi lẻ.
6. `06-Proctoring`: Giám sát thí sinh realtime, báo cáo vi phạm, heartbeat, đình chỉ thi.
7. `07-Media-Upload`: Upload ảnh câu hỏi đơn lẻ và hàng loạt qua Cloudinary.
8. `08-Question-Centric-Grading`: Chấm bài tập trung theo từng câu hỏi, trigger AI chấm tự luận.
9. `09-Admin-Management`: Quản trị User, Exam, System Logs FTS, System Health.
10. `10-Student-History`: Tra cứu lịch sử thi, xem lại bài làm chi tiết của sinh viên.
11. `11-Rate-Limiting`: Kiểm thử giới hạn tần suất yêu cầu HTTP 429.
12. `12-Teacher-Ai-Quiz-Generation`: Tạo đề thi ngầm từ file/text, poll tiến độ, commit câu hỏi.
13. `13-Teacher-Ai-Tasks-Monitor`: Giám sát tiến trình AI, hủy task, xóa lịch sử task 48h.
14. `14-Admin-Ai-Management`: Thống kê live metrics (RPM/TPM), CRUD AI Keys, reload pool, hủy jobs.

### 🩺 3. Kiểm tra sức khỏe hệ thống (Health Check)
```http
GET http://localhost:8080/actuator/health
GET http://localhost:8080/api/admin/system/health
```

---

## 9. Tài khoản khởi tạo (Seed Accounts)

Chế độ tự động tạo tài khoản Admin khi khởi động (`app.admin.seed.enabled`) mặc định **tắt (`false`)**. Khi cần khởi tạo trên môi trường mới, hãy bật `APP_ADMIN_SEED_ENABLED=true` và truyền mật khẩu mạnh qua biến môi trường `APP_ADMIN_PASSWORD`:

| Vai trò | Email đăng nhập | Tên người dùng | Mật khẩu |
|:---|:---|:---|:---|
| **Quản trị viên (ADMIN)** | `admin@quicktest.com` | `admin` | Cấu hình qua `APP_ADMIN_PASSWORD` |
| **Giáo viên (TEACHER)** | Tự đăng ký / Admin tạo | — | Do người dùng đặt |
| **Sinh viên (STUDENT)** | Tự đăng ký / Admin tạo | — | Do người dùng đặt |

---

## 📄 Bản quyền & Giấy phép (License)

Dự án này được phân phối dưới giấy phép **Proprietary & Confidential — All Rights Reserved**.  
Toàn bộ mã nguồn và tài sản trí tuệ thuộc quyền sở hữu của **QuickTest**.

---

*QuickTest Engine — Developed with excellence.*
