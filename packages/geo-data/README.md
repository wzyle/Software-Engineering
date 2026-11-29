# Homie location catalogue

[catalog.json](catalog.json) provides 31 places and 14 Metro Line 1 stations for the web and API to integrate. The stations are ordered from Bến Thành to Bến xe Suối Tiên. Coordinates are WGS 84 latitude and longitude fields. A record marked `entrance` uses a mapped access point. A `representative` record uses a mapped facility point or the original demo reference point.

The Metro names and stop order follow the [city's Line 1 station list](https://ubmttq.hochiminhcity.gov.vn/tin-tuc/chitiet/6946/quan-5-tham-quan-trai-nghiem-tuyen-metro-so-1-ben-thanh--suoi-tien). Each station uses one representative entrance. The `sourceUrl` on new entries points to the OpenStreetMap feature used to position the marker. The UIT address follows the [university's updated address](https://www.uit.edu.vn/bai-viet/truong-dai-hoc-cong-nghe-thong-tin-thong-bao-cap-nhat-dia-chi-tru-so-lam-viec).

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Data derived from OpenStreetMap is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

## Bàn giao backend

- Đọc `places` và `metroLine1` từ `catalog.json`. Cho `/api/v1/places/suggest` tìm theo tên, bí danh và địa chỉ, đồng thời giữ phản hồi `{ name, address, lat, lng }`.
- Dùng đủ 14 ga để tìm ga gần hai đầu chuyến đi. Giữ ngưỡng 1,3 km mỗi đầu và hai ga khác nhau. Tính lại phần Metro ở lượt tìm mới kể cả khi thời gian đường bộ lấy từ cache.
- Kiểm tra gợi ý với `UIT`, `Tao Đàn` và `ga Phước Long`. Thử thêm một chặng giữa hai ga phía đông với dữ liệu đường bộ đã có trong cache.
