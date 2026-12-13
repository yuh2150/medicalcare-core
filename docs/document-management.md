# Admin Document Management

Trang quản trị: `/admin/documents`. Chỉ tài khoản Admin được gọi API, kể cả tải xuống.

## Kiến trúc đã kiểm tra và tái sử dụng

- Core dùng NestJS/Mongoose, JWT + RolesGuard, validation và response envelope hiện có.
- Frontend dùng AdminApp/AdminLayout, React Query và apiClient có refresh token hiện có.
- Module ảnh hiện lưu binary trong MongoDB nên không dùng làm storage tài liệu.
- AI đã có canonical ingestion với parser/OCR, embedding, PostgreSQL, S3/MinIO,
  Qdrant và optional sparse index. Adapter mới gọi lại pipeline này, không tạo pipeline thứ hai.
- MongoDB `documents` là catalog quản trị và hàng đợi đồng bộ. PostgreSQL tiếp tục
  quản lý metadata/chunks và kiểm duyệt tri thức của RAG.

## Metadata và API

Collection có ID, `filename`, `storage_key`, `mime_type`, `size`, `category`,
`checksum` SHA-256, `uploaded_by`, `processing_status`, `created_at`, `updated_at`.
Các trường nội bộ gồm tenant, ID kết nối AI, người yêu cầu công việc, lease, số lần
xử lý, trạng thái kiểm duyệt tại lần ingestion và thông báo lỗi. Không lưu binary trong MongoDB.

| API dưới `/api/v1` | Chức năng |
| --- | --- |
| `POST /documents` | Multipart `file` + `category`, tối đa 20 MB |
| `GET /documents` | `page`, `limit`, `search`, `category`, `status` |
| `GET /documents/:id` | Metadata tài liệu |
| `GET /documents/:id/download` | Binary attachment, có kiểm tra quyền |
| `PATCH /documents/:id` | Sửa tên hiển thị và danh mục |
| `DELETE /documents/:id` | HTTP 202, yêu cầu đồng bộ xóa |
| `POST /documents/:id/retry` | HTTP 202, thử lại công việc lỗi |

PDF/DOCX/TXT được kiểm tra extension, MIME, dung lượng và nội dung bằng validator
AI hiện có; PDF có giới hạn trang, DOCX kiểm tra cấu trúc ZIP, TXT phải là UTF-8.
Unique index checksum theo tenant chặn cả upload trùng đồng thời, kể cả đổi tên file.
Upload nhiều file ở FE gửi tuần tự, báo kết quả riêng từng file.
Next.js proxy cho phép body 21 MB (bao gồm multipart overhead) và timeout 90 giây;
giới hạn thực tế mỗi tài liệu vẫn được BE/AI kiểm tra ở mức 20 MB.

PATCH chỉ sửa metadata hiển thị của catalog. Nội dung, storage key và định danh
RAG bất biến, nên đổi tên/danh mục không tạo lại embedding. Thay nội dung bằng
một upload mới; tài liệu mới vẫn cần quy trình kiểm duyệt hiện có.

## Tính nhất quán và khôi phục

1. Core giữ chỗ checksum trong MongoDB rồi gửi file tới shared S3/MinIO thông qua
   AI. Manifest phục hồi được ghi trước binary. Upload thất bại có thể tải lại cùng file.
2. Worker Core chạy mỗi 10 giây, claim công việc bằng thao tác MongoDB atomic và
   lease 35 phút. Ingestion dùng ID ổn định, tránh tạo trùng khi retry sau mất kết nối.
3. Canonical ingestion giữ nguyên kiểm duyệt; `indexed` không đồng nghĩa với được
   phép dùng để trả lời. API mới không tự approve/promote tài liệu.
4. Xóa chặn tải xuống ở Core ngay khi nhận yêu cầu. Worker tạo tombstone và bỏ
   current-source trong PostgreSQL trước, sau đó xóa dense/sparse vectors, raw,
   normalized artifact và manifest. MongoDB chỉ đánh dấu `deleted` khi hoàn tất.
5. Lỗi giữ nguyên metadata với `failed`/`delete_failed`, Admin có thể thử lại.
   Worker chết được claim lại khi hết lease. Upload hết lease chuyển `upload_failed`.
   Token ingestion đã bị xóa bị vô hiệu; worker chạy muộn phải dọn các ghi phát sinh.
6. Metadata/chunks/audit PostgreSQL và tombstone MongoDB được giữ để truy vết;
   chúng không được retrieval sử dụng sau xóa. Đồng bộ là eventual, không phải
   transaction phân tán. Sự cố hạ tầng kéo dài cần kiểm tra lỗi và dùng reconciliation
   hiện có. Canonical ingestion giữ giới hạn retry hiện có (3 lần).

UI tự làm mới danh sách/chi tiết mỗi 5 giây và chỉ ẩn tài liệu sau khi xóa hoàn tất.

## Cấu hình và triển khai

1. Đặt `MEDICAL_AI_URL`, `MEDICAL_AI_JWT_SECRET`, `MEDICAL_AI_JWT_ISSUER`,
   `MEDICAL_AI_JWT_AUDIENCE`, `MEDICAL_AI_TENANT_ID` trên Core; xem
   `.env.assistant.example`. Origin AI dùng HTTPS, cho phép HTTP loopback khi phát triển.
   Giá trị secret/issuer/audience phải khớp JWT settings trên AI. Không đưa secret vào FE.
2. Chạy migration AI trước khi phục vụ ingestion:
   `python -m medical_ai.platform.persistence.migrations`.
   Migration `0009_rag_managed_deletions.sql` thêm tombstone không có foreign key,
   hỗ trợ xóa upload chưa có bản ghi `rag_documents`; không thay đổi migration cũ.
3. Build Core và áp dụng additive indexes bằng quy trình hiện có:
   `npm run build`, sau đó `npm run index:apply` với `MONGO_URI` đã cấu hình.
   Production readiness sẽ từ chối khởi động nếu thiếu index bắt buộc.
4. Deploy cả Core/AI/FE. Cấu hình storage/Qdrant/PostgreSQL giữ nguyên. Ingestion-only
   bootstrap đã cho phép các route quản trị mới, không mở route clinical/review/promotion.

## Kiểm thử

Kết quả xác nhận ngày 12/12/2026: FE 49/49 test, BE unit 75/75,
BE end-to-end 37/37, AI/RAG/upload/migration 59/59. FE/BE typecheck và lint
phần thay đổi đều qua; BE build và FE build bằng Webpack đều qua.
Chưa áp dụng migration/index vào database đang dùng và chưa triển khai lên server.

- FE: `npm test`, `npm run typecheck`; test mới bao phủ multi-upload, lỗi/trùng,
  tìm kiếm/filter/pagination, chi tiết, sửa, retry, xóa và tải binary qua auth client.
- BE: `npm test`, `npm run build`, `npm run test:e2e`.
- E2E mới `test/documents.e2e-spec.ts` chạy MongoDB replica set tạm, JWT/guards thật,
  HTTP Core → AI fixture, canonical pipeline, SQL schema migrations có bật foreign key,
  S3 adapter với object transport bộ nhớ và Qdrant local. Cần Python venv của repo AI.
- AI: `tests/rag/test_managed_documents.py` và `tests/unit/test_migrations.py`, cùng
  regression canonical runtime, consistency, lifecycle, governance và upload validation.

Giới hạn kiểm chứng: Docker không hoạt động trong phiên này nên chưa chạy smoke
trên MinIO/PostgreSQL/Qdrant server thực tế, cũng chưa chạy full-stack bằng trình duyệt.
Turbopack bị chặn loopback/junction trong môi trường hiện tại; production build FE
được xác nhận bằng `next build --webpack`. Hai kiểu `params` trên route bác sĩ và
chuyên khoa đã sửa thành Promise để production typecheck qua trên Next.js hiện tại.
