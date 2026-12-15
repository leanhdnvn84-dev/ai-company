# Cập nhật bản chính ai-company-3d.leanhdnvn85.workers.dev

Chạy trên máy đã đăng nhập Cloudflare bằng **leanhdnvn85@gmail.com**. Không tạo Worker/D1 mới; giữ nguyên secrets.

```bash
git clone https://github.com/leanhdnvn84-dev/ai-company && cd ai-company
git checkout claude/youthful-pascal-shh8mc
npm ci
npx wrangler login          # chọn tài khoản leanhdnvn85
npx wrangler whoami         # phải thấy Leanhdnvn85@gmail.com's Account
npx wrangler d1 execute company_db --remote --command "SELECT name FROM sqlite_master WHERE name='v3_ai_usage'"
npx wrangler d1 execute company_db --remote --file=migrations/0002_ai_usage.sql   # chỉ tạo bảng mới, không xóa dữ liệu
npx wrangler secret list    # kiểm tra có ADMIN_BOOTSTRAP_TOKEN chưa
npm run deploy              # = npm test + build + wrangler deploy (keep_vars giữ biến trên dashboard)
```

Nếu `secret list` không có `ADMIN_BOOTSTRAP_TOKEN` và cần khôi phục mật khẩu owner: `npx wrangler secret put ADMIN_BOOTSTRAP_TOKEN` (chuỗi ngẫu nhiên dài), rồi dùng nút "Khôi phục chủ sở hữu" ở màn đăng nhập.

Sau khi deploy, kiểm tra: `/`, `/api/health`, `/sw.js`, `/manifest.webmanifest`, đăng nhập.

Quay lại bản trước nếu lỗi: `npx wrangler rollback` (Wrangler liệt kê các phiên bản đã triển khai). Bảng `v3_ai_usage` có thể giữ lại, mã cũ không dùng tới.
