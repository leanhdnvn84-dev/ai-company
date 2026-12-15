# BÀN GIAO AI COMPANY 3D V3

Website: https://ai-company-3d.leanhdnvn85.workers.dev/
GitHub: https://github.com/leanhdnvn85-hub/ai-company
Nhánh phát triển: v3-professional (các thay đổi mới trong gói có thể chưa được đẩy lên GitHub).
Worker hiện có: ai-company-3d; tài khoản Cloudflare: leanhdnvn85@gmail.com. Không tạo Worker mới.
D1 hiện có: company_db; binding DB; ID ae671b74-abb3-46df-8575-24cabdb0cbab. Không xóa dữ liệu.
Secrets đã biết trên Worker: OPENAI_API_KEY, GEMINI_API_KEY. Giá trị bí mật không có trong gói. ANTHROPIC_API_KEY chưa có.

## Tiếp tục triển khai
1. Giải nén, chạy npm ci, npm test, npm run bundle:worker.
2. Đối chiếu wrangler.jsonc với tài khoản Cloudflare và D1 trước khi triển khai.
3. Nếu Wrangler được xác thực đúng tài khoản, chạy npm run deploy lên Worker ai-company-3d. Giữ nguyên secrets/bindings hiện có.
4. Kiểm tra /, /api/health, /sw.js, /manifest.webmanifest và đăng nhập.

## Tình trạng
- Bản giao diện sang trọng, nội thất 3D, trạng thái phòng từ công việc, lọc nhiệm vụ, PWA đã triển khai lên Worker hiện có.
- npm test: 9/9; npm run bundle:worker thành công; các URL công khai trên trả HTTP 200 trong lần kiểm tra trước.
- Có bản build ở dist/ và module đơn deploy/worker.js.
- Chưa có tự khôi phục mật khẩu. Owner đã tạo, mật khẩu không có trong gói và không thể đọc từ D1 vì chỉ lưu bản băm.
- Agent nền, quota chi phí AI, đồng bộ offline, tích hợp GitHub/Supabase trong ứng dụng chưa hoàn thành. Xem docs/UPGRADE-V3-2026-12-11.md.
- Không có bản sao D1 trong gói; dữ liệu sống ở Cloudflare D1.

## Bảo mật
Gói không chứa node_modules, .git, .env, .dev.vars, cookie, mật khẩu hoặc giá trị API key. Không đưa mật khẩu vào chat/repo.
