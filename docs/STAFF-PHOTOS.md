# Nhân viên bằng ảnh thật trong văn phòng

Văn phòng 3D và phòng sang trọng hiển thị nhân viên bằng ảnh toàn thân đã tách nền (`public/staff/<n>-cut.webp`), luôn xoay về phía người xem.

- `src/photo-person.js`: ai đứng ở phòng nào (`PHOTO_ROOMS`), chọn ảnh theo giới tính nhân viên (`photosFor`).
- `src/office.js` (`SPOTS`): vị trí đứng trong từng phòng.
- Tách nền ảnh mới: `python scripts/build-staff-cutouts.py <thư mục ảnh 01.png..> <selfie_multiclass_256x256.tflite> <thư mục ra> [số ảnh]`, chép kết quả vào `public/staff/` và cập nhật `SIZES`.

Người 3D (`src/human.js`, docs/PEOPLE-3D.md) chỉ còn dùng ở nút 3D của `/lookbook`.
