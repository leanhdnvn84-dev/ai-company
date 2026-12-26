# Nhân vật 3D

- Nguồn: dữ liệu MakeHuman 1.1.1 (gói Ubuntu `makehuman-data_1.1.1-1_all.deb`). Theo `copyright` trong gói và
  [LICENSE.md của MakeHuman](https://raw.githubusercontent.com/makehumancommunity/makehuman/master/LICENSE.md), hình xuất ra và tài sản đi kèm dùng giấy phép CC0.
- Tạo lại: `PYLIB=<thư mục có meshoptimizer> python3 scripts/build-people.py <makehuman>/data public/people src/people-data.json`
- Kết quả: `public/people/` (lưới + ảnh da, tóc, vải) và `src/people-data.json` (khớp xương, vị trí từng phần).
- `src/human.js` ghép người lúc chạy; mỗi phần có thêm bản lưới nhẹ, tự dùng khi nhân vật ở xa máy quay.
