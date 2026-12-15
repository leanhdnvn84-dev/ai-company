# Triển khai bản chính — ai-company-3d.leanhdnvn84.workers.dev

Tài khoản Cloudflare: **leanhdnvn84**. Worker `ai-company-3d`, D1 `company_db` (`dafa7ad1-c090-4232-9ce4-0f6159fff3bb`, đã khai báo trong `wrangler.jsonc`). Không tạo Worker/D1 mới; giữ nguyên secrets.

```bash
npm ci
npx wrangler login          # tài khoản leanhdnvn84
npx wrangler d1 migrations list company_db --remote   # hoặc chạy file migration mới bằng d1 execute --file
npm run deploy              # = npm test + build + wrangler deploy (keep_vars giữ biến trên dashboard)
```

Migration mới phải chạy **trước** khi deploy mã cần đến nó: `npx wrangler d1 execute company_db --remote --file=migrations/000X_....sql`.

Trong phiên Claude Code trên cloud, `wrangler deploy` bị lỗi 401 ở bước tải tài sản tĩnh (proxy thay header xác thực). Khi đó dùng `npm run bundle:worker` rồi `PUT /accounts/{id}/workers/scripts/ai-company-3d` (multipart: `metadata` với binding D1 `DB` + `deploy/worker.js` dạng ES module).

Quay lại bản trước: `npx wrangler rollback`.

Bản cũ trên tài khoản leanhdnvn85 (`ai-company-3d.leanhdnvn85.workers.dev`, D1 `ae671b74-…`) không còn được cập nhật từ repo này.
