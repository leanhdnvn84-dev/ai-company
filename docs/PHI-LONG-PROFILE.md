# Áp dụng thông tin Phi Long Technology (15/12/2026)

## Dữ liệu công khai đã đọc được (kèm nguồn)
| Thông tin | Nguồn |
|---|---|
| Tên: Công ty TNHH Công nghệ Tin học Phi Long (Phi Long Technology), thành lập 03/09/1997 | https://philong.com.vn/gioi-thieu |
| Lĩnh vực: máy tính để bàn, laptop, máy in, máy chiếu, thiết bị văn phòng, thiết bị mạng, an ninh, viễn thông; phụ kiện; tư vấn và thi công giải pháp CNTT, điện tử viễn thông; máy tính và mạng cho điểm truy cập internet / gaming center | https://philong.com.vn/gioi-thieu |
| Khối khách hàng doanh nghiệp: cơ quan nhà nước, trường học, bệnh viện, ngân hàng, quân đội, khu công nghiệp… | https://philong.com.vn/gioi-thieu |
| Hơn 300 nhân viên (theo trang giới thiệu) | https://philong.com.vn/gioi-thieu |
| Showroom 152–158 Hàm Nghi và 52 Nguyễn Văn Linh, Đà Nẵng; chi nhánh Huế 48 Hùng Vương (từ 14/09/2013) | https://philong.com.vn/gioi-thieu, https://philong.com.vn/dich-vu.html |
| MST 0400127402; ngành chính 4651 bán buôn máy vi tính, thiết bị ngoại vi và phần mềm | https://thuvienphapluat.vn/ma-so-thue/cong-ty-tnhh-cong-nghe-tin-hoc-phi-long-mst-0400127402.html |
| Tòa nhà 17 tầng tại 52 Nguyễn Văn Linh hoạt động từ 2017 (tin tuyển dụng) | https://vn.linkedin.com/jobs/view/nh%C3%A2n-vi%C3%AAn-kinh-doanh-at-philong-technology-133230324 |

Tìm kiếm bằng Exa (qua Composio) ngày 15/12/2026.

## Đã áp dụng vào app
- Tên hiển thị: "PHI LONG 3D · Trung tâm điều hành" (`src/main.js`, `index.html`, `public/manifest.webmanifest`). Không dùng logo hay hình ảnh của công ty.
- 12 phòng ban (`src/model.js`) theo lĩnh vực ở trên. **Giả định:** đây không phải sơ đồ tổ chức chính thức; trang công khai không công bố cơ cấu phòng ban nội bộ. Sửa lại tên cho đúng thực tế nếu cần — giữ nguyên id `d1`–`d12`.
- Tự phân việc theo từ khóa (bảo hành, báo giá, thi công, tồn kho, Zalo, khuyến mãi, công nợ, tuyển dụng, showroom, Huế, tòa nhà); việc không khớp đi về Ban Giám đốc. Có test trong `tests/model.test.js`.
- Phòng "Quản lý tòa nhà" nối với dự án quản lý tòa nhà Phi Long (repo `philongmng`) — mới ở mức tên phòng, chưa đồng bộ dữ liệu.
