# AI COMPANY 3D — V2 tích hợp

## Chạy thử
Mở public/index.html để dùng Canvas và công việc cục bộ. Để dùng WebGL, chạy HTTP local: `python -m http.server 8080 --directory public` và mở localhost:8080. Three.js tải từ CDN, cần Internet. Không có API thật khi chạy static.

## Cloudflare Workers
Cài Node.js, chạy `npx wrangler login`, sau đó `npx wrangler secret put ACCESS_TOKEN` (chuỗi dài ngẫu nhiên, không dùng chung tài khoản khác). Đặt tùy chọn `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` bằng cùng lệnh. Chạy `npx wrangler deploy`. Trên web, nhập mã truy cập Worker và model ID đúng với tài khoản API. Kiểm tra máy chủ rồi chạy dự án. Có thể dùng GitHub Actions thủ công bằng hai repository secrets trong workflow. Không commit secrets. Chi phí API tính riêng với gói ChatGPT/Claude.

## Supabase
Chạy schema.sql trong SQL Editor của dự án riêng. Đặt Worker secrets SUPABASE_URL và SUPABASE_SERVICE_KEY. Đồng bộ thủ công một bảng trạng thái chung, ghi đè toàn bộ khi lưu. Đây là bản một chủ sở hữu, không phải SaaS nhiều người dùng.

## Phạm vi
Canvas offline cơ bản; WebGL 3D hình khối và avatar chuyển động lặp; 12 phòng ban; lưu công việc; thống kê; xuất JSON; quy trình mẫu hoặc 5 bước gọi AI tuần tự có truyền ngữ cảnh; giọng nói tùy trình duyệt; PWA cache cơ bản. Chat bên cạnh phòng ban vẫn là mô phỏng. AI chỉ trả nội dung, không thực thi code, truy cập GitHub hay triển khai tự động. Không có agent chạy nền, RBAC đa người dùng, giới hạn chi phí phía máy chủ, họp realtime hoặc push. Cần bổ sung những phần này trước khi sử dụng công khai. Worker dùng mã truy cập chung và giới hạn token mỗi yêu cầu; nên đặt quota nhà cung cấp, rate limiting và Cloudflare Access trước khi đưa vào vận hành. Không gửi dữ liệu bí mật qua prompt. Không kiểm thử API live khi chưa có tài khoản và secrets.
