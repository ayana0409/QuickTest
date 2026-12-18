# QuickTest ⚡ — AI-Powered Online Exam & Quiz Platform

> **Nền tảng thi trực tuyến nhanh gọn, giám sát vi phạm thời gian thực và hỗ trợ tạo đề & chấm bài tự động bằng AI (Google Gemini Rotation Pool).**

---

## 📌 Tổng quan dự án

**QuickTest** là một dự án cá nhân xây dựng **nền tảng thi trực tuyến** hiện đại, tinh gọn và linh hoạt. Hệ thống tập trung tối ưu hóa trải nghiệm cho giáo viên và học sinh: vào thi tức thì qua mã phòng thi (không bắt buộc đăng ký tài khoản), tự động lưu bài theo thời gian thực (auto-save), cảnh báo vi phạm viễn trắc và ứng dụng mô hình ngôn ngữ lớn (Google Gemini) để hỗ trợ tạo đề thi từ tài liệu cũng như chấm điểm tự luận với chi phí vận hành cực kỳ tối ưu.

```
QuickTest Workspace
├── quick-test/                  # Backend Service (Spring Boot, Java)
├── quick-test-frontend/         # Frontend Client (Next.js, Tailwind CSS)
├── bruno/                       # Bruno API Test Suite
├── API_ENDPOINTS.md             # Đặc tả chi tiết 100+ RESTful Endpoints & WebSocket Protocols
├── quick-test-architecture.md   # Tài liệu Kiến trúc Hệ thống & AI Rotation Engine
└── quick-test-system-flows.md   # Biểu đồ Luồng Nghiệp vụ
```

---

## 🌟 Tính năng nổi bật

### 1. Phân hệ Thí sinh & Phòng thi Chống gian lận (Candidate & Proctoring)
- **Vào thi tức thì (Guest Access):** Không bắt buộc tạo tài khoản, chỉ cần Mã truy cập đề thi (`accessCode`).
- **Phòng thi cưỡng chế Fullscreen:** Tự động phát hiện và cảnh báo vi phạm khi thoát màn hình.
- **Viễn trắc giám sát (Proctoring Telemetry):** Theo dõi chuyển tab (`TAB_SWITCH`), mất focus cửa sổ (`WINDOW_BLUR`), đa màn hình (`MULTI_SCREEN_DETECTED`), mở công cụ nhà phát triển (`DEVTOOLS_OPEN`), giám sát khuôn mặt qua webcam (MediaPipe AI), đếm số lần vi phạm và tự động đình chỉ nếu vượt ngưỡng cho phép. Kết nối thời gian thực qua **QuickNotify (Go WebSocket Hub)** với cơ chế **Dual-WS Fallback** sang Spring STOMP (`/ws-exam`).
- **Auto-Save Redis Buffering & Server-Sync Timer:** Tự động lưu đáp án sau mỗi thao tác chọn/nhập, đồng hồ đếm ngược đồng bộ chống tua giờ máy khách.

### 2. Phân hệ Giảng viên & Soạn đề Thông minh (Teacher Portal)
- **Soạn thảo đa dạng câu hỏi:** Trắc nghiệm 1 đáp án, nhiều đáp án, câu hỏi số (dung sai sai số $\pm \epsilon$), tự luận kèm biểu điểm Rubric.
- **AI Quiz Generator từ tài liệu (PDF, DOCX, TXT):** Tự động sinh câu hỏi theo độ khó và ngôn ngữ chỉ định với cơ chế Adaptive Multi-Pass & Rotation Continuation vượt giới hạn token Gemini.
- **Trung tâm Giám sát AI Tasks ngầm (`/teacher/ai-tasks`):** Theo dõi tiến độ chạy ngầm, hủy tác vụ hoặc duyệt câu hỏi nạp vào đề thi nháp (`DRAFT`).
- **Chấm thi linh hoạt (Attempt-Centric & Question-Centric):** Hỗ trợ chấm toàn diện hoặc chấm tập trung theo từng câu hỏi, kích hoạt AI chấm tự luận tự động và xuất bảng điểm Excel (`.xlsx`).

### 3. Phân hệ Quản trị viên (Admin Portal)
- **Gemini Rotation Pool Manager (`/admin/ai`):** Quản lý động các API Key và Model slot cấu hình từ Database, giám sát Live Metrics Sliding Window RPM/TPM trên Redis.
- **Kiểm duyệt nội dung câu hỏi (`/admin/moderation`):** AI scan quét phát hiện câu hỏi độc hại/nhạy cảm chạy ngầm và cho phép Admin can thiệp thủ công.
- **Quản trị cấu hình động & Media viễn trắc (`/admin/settings`, `/admin/media`):** Quản lý cấu hình hệ thống động (`system_configs` trên DB & Redis) và dọn dẹp ảnh bằng chứng viễn trắc trên Cloudinary.
- **Nhật ký kiểm toán tập trung (Audit Logs) & Giám sát sức khỏe phần cứng (`/admin/health`):** PostgreSQL, Redis, JVM Uptime, CPU, RAM.

---

## 🛠️ Ngăn xếp công nghệ (Technology Stack)

| Thành phần | Công nghệ chính |
|:---|:---|
| **Backend** | Java, Spring Boot, Spring Security (Stateless JWT + OAuth2/OIDC Resource Server), Spring Data JPA, Hibernate, WebSocket / STOMP (`/ws-exam`) |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, Zustand, Axios, MediaPipe (`@mediapipe/tasks-vision`), Recharts |
| **Database & Cache**| PostgreSQL (Relational DB, B-Tree / GIN Indexes, **Flyway Migrations**), Redis (Token Blacklist, Sliding Window Rate Limit, Distributed Lock, Auto-save Metadata 0–1 DB Query, Proctoring Buffer) |
| **Messaging & Realtime** | RabbitMQ (Spring AMQP — Async Submission, Exam Clone, Media Cleanup), **QuickNotify (Go WebSocket Hub)** với Dual-WS Fallback sang Spring STOMP |
| **AI Integration** | Google Gemini API (đa model cấu hình động qua Dynamic Rotation Pool) |
| **Object Storage** | Cloudinary API (**Signed Direct Upload** từ trình duyệt cho ảnh câu hỏi, đáp án & bằng chứng viễn trắc) |
| **512MB RAM Tuning** | Apache POI `SXSSFWorkbook(100)` streaming Excel, PDFBox temp-file stream cache, JVM tuned (`-Xmx160m`) |
| **API Testing** | Bruno Test Collection (`bruno/`) |

---

## 🚀 Hướng dẫn khởi chạy nhanh (Quick Start)

### Yêu cầu tiên quyết
- **Java:** JDK (khuyên dùng bản LTS)
- **Node.js:** Khuyên dùng bản LTS
- **PostgreSQL:** Port 5432 (Database: `quick_test_db`)
- **Redis Server:** Port 6379
- **RabbitMQ:** Port 5672 (AMQP, tùy chọn port 15672 cho Management UI)

---

### Bước 1: Khởi động Backend

```bash
# Di chuyển vào thư mục backend
cd quick-test

# Cấu hình biến môi trường trong file src/main/resources/application.properties (sao chép từ application.properties.example)
# SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME, SPRING_DATASOURCE_PASSWORD, SPRING_DATA_REDIS_HOST, APP_JWT_SECRET, GEMINI_API_KEY

# Khởi chạy ứng dụng bằng Maven Wrapper
./mvnw spring-boot:run
```
*Backend sẽ lắng nghe tại: `http://localhost:8080`*  
👉 **Chi tiết xem tại:** [quick-test/README.md](./quick-test/README.md)

---

### Bước 2: Khởi động Frontend Client

Mở cửa sổ dòng lệnh thứ hai:

```bash
# Di chuyển vào thư mục frontend
cd quick-test-frontend

# Cài đặt thư viện phụ thuộc
npm install

# Khởi chạy môi trường phát triển
npm run dev
```
*Giao diện người dùng sẽ khả dụng tại: `http://localhost:3000`*  
👉 **Chi tiết xem tại:** [quick-test-frontend/README.md](./quick-test-frontend/README.md)

---

## 🔑 Tài khoản kiểm thử & Quản trị viên (Seed Accounts)

> Chế độ tự động tạo tài khoản Admin khi khởi động (`app.admin.seed.enabled`) mặc định **tắt (`false`)**. Để khởi tạo ở môi trường phát triển, hãy đặt `APP_ADMIN_SEED_ENABLED=true` và cung cấp `APP_ADMIN_PASSWORD` (tối thiểu 8 ký tự).

| Vai trò | Email đăng nhập | Ghi chú | Phân quyền |
|:---|:---|:---|:---|
| **Quản trị viên (ADMIN)** | `admin@quicktest.com` | Cấu hình qua `APP_ADMIN_PASSWORD` | Toàn quyền Quản trị AI Pool, Users, Logs, Moderation |
| **Giáo viên (TEACHER)** | Tự đăng ký hoặc tạo bởi Admin | — | Soạn đề, AI Quiz, Giám sát, Chấm thi |
| **Sinh viên (STUDENT)** | Tự đăng ký | — | Làm bài thi, Lịch sử kết quả |

---

## 📚 Tài liệu kỹ thuật chi tiết

- 📖 [Frontend Client Documentation](./quick-test-frontend/README.md)
- ⚙️ [Backend Service Documentation](./quick-test/README.md)
- 🔌 [REST API Specification (118+ Endpoints & WebSocket Protocols)](./API_ENDPOINTS.md)
- 🏗️ [Hệ thống Kiến trúc & Cơ chế AI Gemini Pool](./quick-test-architecture.md)
- 🔄 [Biểu đồ Luồng nghiệp vụ & Viễn trắc thời gian thực](./quick-test-system-flows.md)
- ⚡ [Tái cấu trúc Giám sát Vi phạm & Nộp bài (QuickNotify & Redis Buffer)](./proctoring-realtime-rearchitecture.md)
- 🧪 [Bộ kiểm thử tự động Bruno](./bruno)

---

## 📄 Bản quyền & Giấy phép (License)

Dự án này được phân phối dưới giấy phép **Proprietary & Confidential — All Rights Reserved**.  
Toàn bộ mã nguồn, kiến trúc và tài sản trí tuệ thuộc quyền sở hữu của **QuickTest**. Nghiêm cấm sao chép, tái phân phối hoặc thương mại hóa mà không có sự đồng ý bằng văn bản của tác giả.

---

*QuickTest — Built for robust, scalable, and intelligent assessment systems.*
