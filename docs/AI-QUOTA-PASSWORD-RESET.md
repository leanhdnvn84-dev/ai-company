# Hạn mức AI phía server và đặt lại mật khẩu

## Triển khai

1. Áp dụng migration bổ sung (không xóa bảng cũ):
   `npx wrangler d1 execute company_db --remote --file=migrations/0002_ai_usage.sql`
   Phải chạy **trước** khi deploy mã mới, nếu không `POST /api/ai/run` và `GET /api/ai/usage` báo lỗi thiếu bảng `v3_ai_usage`.
2. Tùy chọn đặt biến (không phải secret) cho Worker:
   - `AI_DAILY_RUN_LIMIT` — số lượt gọi AI tối đa mỗi ngày UTC, mặc định `20`. Đặt `0` để chặn toàn bộ lượt gọi AI.
   - `AI_MONTHLY_TOKEN_LIMIT` — tổng token (vào + ra) mỗi tháng UTC, mặc định `300000`.
3. Để dùng khôi phục chủ sở hữu, cần secret `ADMIN_BOOTSTRAP_TOKEN` trên Worker (`npx wrangler secret put ADMIN_BOOTSTRAP_TOKEN`). Dùng chuỗi ngẫu nhiên dài; không đưa vào repo hay chat.

## API mới

| Route | Quyền | Mô tả |
| --- | --- | --- |
| `GET /api/ai/usage` | manager+ | Hạn mức, số lượt hôm nay, token tháng này, 100 lượt gần nhất |
| `POST /api/users/:id/password` `{newPassword}` | admin+ | Đặt lại mật khẩu người khác; xóa mọi phiên của họ. Không áp dụng cho owner hoặc chính mình; chỉ owner đặt lại được admin |
| `POST /api/recover-owner` `{token,email,newPassword}` | không cần đăng nhập | Đặt mật khẩu mới cho owner bằng `ADMIN_BOOTSTRAP_TOKEN`; xóa mọi phiên của owner; ghi nhật ký cả lượt bị từ chối |

`POST /api/ai/run` nay ghi một dòng `v3_ai_usage` **trước** khi gọi nhà cung cấp bằng một câu lệnh `INSERT … SELECT … WHERE` duy nhất, nên hai yêu cầu đồng thời không vượt hạn mức lượt. Lượt lỗi vẫn được tính vào giới hạn lượt/ngày. Token được lấy từ phản hồi nhà cung cấp (`usage` của OpenAI/Anthropic, `usageMetadata` của Gemini).

## Giới hạn đã biết

- Hạn mức là **token**, không phải tiền: mã không chứa bảng giá nên không tự quy đổi chi phí.
- Hạn mức token được kiểm tra trước lượt gọi, nên một lượt cuối có thể vượt tối đa khoảng (token đầu vào + token ra tối đa): Claude và DeepSeek 8000 token ra (gồm cả phần suy nghĩ), OpenAI và Gemini 2000.
- Không có giới hạn tần suất cho `recover-owner`; an toàn dựa vào độ dài/ngẫu nhiên của `ADMIN_BOOTSTRAP_TOKEN`.
- Vẫn chưa có khôi phục qua email cho người dùng thường; admin đặt lại thủ công.

## Kiểm tra

- `npm test`: 18 test, gồm kiểm thử API trên SQLite (`node:sqlite`) chạy chính SQL của Worker và migration 0001 + 0002.
- Kiểm tra giao diện bằng Chromium với Worker cục bộ: khôi phục owner → đăng nhập → tạo người dùng → đặt lại mật khẩu → xem tab Hạn mức AI.
