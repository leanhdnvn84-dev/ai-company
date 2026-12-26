# Nhân vật 3D

- Nguồn: dữ liệu MakeHuman 1.1.1 (gói Ubuntu `makehuman-data_1.1.1-1_all.deb`). Theo `copyright` trong gói và
  [LICENSE.md của MakeHuman](https://raw.githubusercontent.com/makehumancommunity/makehuman/master/LICENSE.md), hình xuất ra và tài sản đi kèm dùng giấy phép CC0.
- Tạo lại: `PYLIB=<thư mục có meshoptimizer> python3 scripts/build-people.py <makehuman>/data public/people src/people-data.json`
- Kết quả: `public/people/` (lưới + ảnh da, tóc, vải) và `src/people-data.json` (khớp xương, vị trí từng phần).
- `src/human.js` ghép người lúc chạy; mỗi phần có thêm bản lưới nhẹ, tự dùng khi nhân vật ở xa máy quay.

## Ảnh nhân viên (`public/staff`)

- 14 người hư cấu, tạo bằng mô hình mở [Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) (Apache 2.0). Cắt và nén bằng `scripts/build-staff-photos.py`.
- `src/staff-photos.js` quy định ảnh nào thuộc phòng nào và chọn mặt cho nhân viên theo giới tính.

## Gương mặt 3D theo ảnh

- `scripts/build-staff-heads.py` dò điểm mốc trên từng ảnh (MediaPipe Face Landmarker), nắn lưới đầu MakeHuman cho khớp rồi phủ ảnh lên.
  Kết quả: `public/people/staff.bin`, `public/people/face_<n>.webp`, `src/staff-heads.json`. Chạy lại sau mỗi lần chạy `build-people.py`.
- Lệnh: `python3 scripts/build-staff-heads.py <repo> <thư mục 01.png…14.png> <face_landmarker.task> <thư mục ảnh kiểm tra>`
- Kiểu tóc và màu tóc từng người: `STAFF_HAIR` trong `src/human.js`. Trang đồng phục xem 3D qua `src/staff-viewer.js`.
