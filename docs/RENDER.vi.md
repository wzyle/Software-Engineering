# Triển khai Homie trên Render

Blueprint ở `render.yaml` tạo API Node.js và web tĩnh. Khi tạo Blueprint trong Render, kết nối repo GitHub và chọn nhánh muốn triển khai. Tên dịch vụ có thể đổi nếu trùng. [Hướng dẫn Render Blueprint](https://render.com/docs/infrastructure-as-code)

## Biến môi trường

Lấy giá trị từ `apps/api/.env` trên máy hoặc từ kho bí mật của nhóm. Nhập chúng trong mục **Environment** của API. [Cách nhập biến môi trường trên Render](https://render.com/docs/configure-environment-variables)

| Dịch vụ | Biến | Giá trị |
| --- | --- | --- |
| API | `MONGODB_URI` | URI của tài khoản Atlas có quyền đọc và ghi database triển khai. Dùng `HOMIE_DEMO_MONGODB_URI` cục bộ nếu triển khai bộ dữ liệu PA5. |
| API | `MONGODB_DB_NAME` | Blueprint dùng `homie_demo`. Đổi tên nếu URI đã chọn trỏ tới môi trường khác. |
| API | `GEMINI_API_KEY` | Giá trị hiện có cho tìm kiếm bằng ngôn ngữ tự nhiên. |
| API | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Bộ ba giá trị hiện có để tải ảnh lên. |
| API | `CORS_ORIGIN` | HTTPS origin chính xác của web Render, ví dụ `https://homie-web.onrender.com`. Có thể thêm origin web khác bằng dấu phẩy. |
| Web | `VITE_API_ORIGIN` | HTTPS origin của API Render, ví dụ `https://homie-api.onrender.com`. Cần build lại web khi đổi giá trị. |

Nếu URL Render được cấp khác URL dự kiến, cập nhật hai origin theo URL trên Dashboard. Nếu đang dùng cấu hình dịch vụ riêng, sao chép thêm các biến runtime có giá trị trong `apps/api/.env.example` như `GEMINI_MODEL`, `MAPBOX_TOKEN`, `NOMINATIM_URL`, `OVERPASS_URL`, `OVERPASS_FALLBACK_URL`, `ROUTING_URL` và `ROUTING_FOOT_URL`. Render cấp `PORT`, Blueprint đặt `HOST=0.0.0.0`. Các URI dành cho kiểm thử và preview chỉ cần cho đúng môi trường tương ứng.

Trong Atlas, thêm các dải địa chỉ outbound của dịch vụ API vào **IP Access List**. Sau deploy, mở `/health` trên origin của API và xác nhận kết quả `{"status":"ok","dataSource":"mongo"}`. API ở production chỉ khởi động khi MongoDB sẵn sàng nếu `DATA_SOURCE=mongo`, để tài khoản, phiên và tin đăng có dữ liệu bền vững. [Cách xem IP outbound trên Render](https://render.com/docs/outbound-ip-addresses)

Trên web, đăng nhập bằng tài khoản chủ trọ, đăng một tin có hai ảnh và để trống hai link, rồi tải lại trang Tin của tôi. Đăng xuất, đăng nhập bằng tài khoản tìm phòng, mở tin vừa đăng và kiểm tra cả hai ảnh sau khi tải lại trang.
