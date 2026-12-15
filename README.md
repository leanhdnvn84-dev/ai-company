# AI COMPANY 3D V3 Professional

Rà soát nâng cấp mới nhất: [docs/UPGRADE-V3-2026-12-11.md](docs/UPGRADE-V3-2026-12-11.md). Hạn mức AI và đặt lại mật khẩu: [docs/AI-QUOTA-PASSWORD-RESET.md](docs/AI-QUOTA-PASSWORD-RESET.md). Giao diện 1 trang, phòng sang trọng, cận cảnh bàn làm việc: [docs/UI-REVIEW-2026-12-15.md](docs/UI-REVIEW-2026-12-15.md).

> V3 đang được dựng lại trong repo này từ website V2 công khai. Commit V2 gốc (`e5085ab`) chỉ chứa README, không chứa `public/index.html`, Worker hoặc `schema.sql` như mô tả bên dưới. Bản sao Git gốc: `/workspace/ai-company-v2-original.bundle`.

## V3 cục bộ

`npm ci`, `npm run dev`, `npm test`, `npm run build`.

`npm run bundle:worker` tạo `deploy/worker.js` chứa giao diện và API trong một module để có thể triển khai Worker hiện có qua Cloudflare API khi Wrangler không có phiên đăng nhập đúng tài khoản. Tệp bundle được bỏ qua bởi Git; mã nguồn và cấu hình vẫn nằm trong repo.

V3 có văn phòng Three.js với 12 phòng ban, nhân vật đơn giản, nội thất, ánh sáng và chuyển động; phòng Chủ tịch, phòng họp, trung tâm điều hành; màn 2D; quản lý công việc, dự án, nhân viên, tài liệu, lịch, ngân sách. Khi chưa có D1, dữ liệu chỉ nằm trong localStorage trên thiết bị hiện tại.

Worker V3 có D1, phiên đăng nhập bằng cookie, vai trò owner/admin/manager/member/viewer, tạo tài khoản qua API quản trị, nhật ký và phê duyệt trước khi gọi OpenAI, Claude hoặc Gemini. `POST /api/projects/:id/plan` tạo 5 công việc theo các bước lập kế hoạch, làm rõ, triển khai, kiểm thử và báo cáo. Không tự gọi AI khi thiếu phê duyệt. Khóa API chỉ được đặt dưới dạng Worker secrets.

### D1 hiện có

Chỉ thêm `d1_databases` vào `wrangler.jsonc` sau khi xác minh đúng database của dự án: `{"binding":"DB","database_name":"TEN_D1_HIEN_CO","database_id":"UUID_D1_HIEN_CO"}`. Migration `migrations/0001_v3.sql` chỉ tạo các bảng `v3_*`, không xóa bảng cũ. Kiểm tra bản sao hoặc D1 local trước khi áp dụng remote. Không tạo D1 mới.

Đặt `ADMIN_BOOTSTRAP_TOKEN` qua Wrangler secret. Gọi `POST /api/bootstrap` một lần với `token`, `email`, `password` dài từ 12 ký tự để tạo owner. Sau đó đăng nhập qua giao diện. Tùy chọn đặt `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` và model env tương ứng.

Đã triển khai lên Worker `ai-company-3d` trong tài khoản `leanhdnvn85@gmail.com` với D1 `company_db`. Tài khoản owner đã được tạo. Tệp `.owner-access.json` ban đầu được loại khỏi Git và có thể không còn trên checkout mới; hãy giữ mật khẩu riêng tư và thay sau lần đăng nhập đầu. Chưa có tích hợp GitHub API, agent chạy nền, quota chi phí phía server, Cloudflare Access, lưu file ngoài D1 hay đồng bộ dữ liệu V2. PWA hiện chỉ cache giao diện tĩnh; không đồng bộ D1 khi offline.


Tài liệu V2 trước khi dựng lại: [README-V2-ORIGINAL.md](README-V2-ORIGINAL.md).
