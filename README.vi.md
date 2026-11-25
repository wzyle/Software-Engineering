# Homie

[English](README.md) · **Tiếng Việt**

Homie giúp người dùng tìm và so sánh phòng trọ tại TP.HCM. Bộ khung web PA4 dùng React và TypeScript cho frontend, Express trên Node.js và TypeScript cho API. Ứng dụng web hiện là bản chuyển giao diện Homie (trang chủ, kết quả tìm kiếm, chi tiết phòng, so sánh), chạy trên dữ liệu giả lập đặt sau các interface service. API đã có tìm kiếm, đặt điểm đến, chi tiết phòng và so sánh (xem [apps/api/README.md](apps/api/README.md)); nối web với API sẽ làm ở bước sau.

Bạn tham gia viết code? Đọc [CONTRIBUTING.vi.md](CONTRIBUTING.vi.md) để biết quy trình Git, quy tắc commit và quy trình pull request.

## Cấu trúc thư mục

```text
.
├── apps/
│   ├── web/                       # Frontend React (Vite, TypeScript strict)
│   │   ├── index.html             # Nạp Be Vietnam Pro và Material Symbols
│   │   ├── eslint.config.js       # Cấu hình ESLint (flat config)
│   │   ├── vite.config.ts         # Server phát triển, alias @/, proxy /health
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── main.tsx           # Điểm vào
│   │       ├── app/               # App, router, đường dẫn route, providers
│   │       ├── pages/             # Mỗi route một component
│   │       ├── features/          # Mã theo tính năng, mỗi nơi có components và hooks
│   │       │   ├── search/        # Ô tìm kiếm, bộ lọc, kết quả, phân tích AI, thanh so sánh
│   │       │   ├── room-details/  # Các phần của trang chi tiết phòng và thanh bên
│   │       │   ├── compare/       # Cột so sánh, gợi ý AI, chọn từ phòng đã lưu
│   │       │   └── map/           # Bản đồ SVG minh họa và hộp thoại bản đồ
│   │       ├── components/        # Component dùng chung
│   │       │   ├── ui/            # Button, Chip, Dialog, Toast, ...
│   │       │   ├── layout/        # Header, footer, breadcrumb, bố cục chung
│   │       │   ├── rooms/         # Thẻ phòng và lời nhắc
│   │       │   └── destination/   # Chip, hộp thoại và thông báo điểm đến
│   │       ├── services/          # API client và service giả lập sau interface
│   │       ├── data/              # Dữ liệu giả lập phòng, địa điểm và bản đồ TP.HCM
│   │       ├── lib/               # Logic thuần: chấm điểm, di chuyển, định dạng
│   │       ├── hooks/             # Hook React và store dùng chung
│   │       ├── types/             # Kiểu TypeScript dùng chung
│   │       └── styles/            # Design token và CSS toàn cục
│   └── api/                       # Backend Express (xem apps/api/README.md)
│       ├── src/
│       │   ├── app.ts             # createApp(): ứng dụng Express, không listen
│       │   ├── server.ts          # Khởi động, tắt an toàn
│       │   ├── container.ts       # Điểm lắp ráp dependency
│       │   ├── config/            # Biến môi trường đã kiểm tra
│       │   ├── common/            # Lỗi, kiểm tra dữ liệu, logger, hàm hỗ trợ
│       │   ├── domain/            # Kiểu Room, Search, Commute, Evaluation
│       │   ├── modules/           # Các module tính năng
│       │   │   ├── searches/      # Endpoint tìm kiếm
│       │   │   ├── places/        # Gợi ý địa điểm
│       │   │   ├── rooms/         # Chi tiết phòng và so sánh
│       │   │   ├── scoring/       # Logic chấm điểm thuần
│       │   │   ├── commute/       # Ước tính và dịch vụ di chuyển
│       │   │   └── nlp/           # Phân tích câu truy vấn (luật, Gemini)
│       │   ├── infrastructure/    # Hệ thống bên ngoài
│       │   │   ├── repositories/  # Repository bộ nhớ và MongoDB
│       │   │   ├── clients/       # Gemini, định tuyến, geocoding
│       │   │   └── db/            # Schema mongoose, index, seed
│       │   ├── scripts/           # Lệnh seed dữ liệu
│       │   ├── data/seed/         # Phòng mẫu, địa điểm, ga metro
│       │   └── test-utils/        # Hàm hỗ trợ test end-to-end
│       ├── .env.example           # Mẫu biến môi trường
│       ├── .prettierignore        # File Prettier bỏ qua
│       ├── README.md              # Cách chạy, endpoint, quyết định thiết kế
│       ├── eslint.config.js
│       ├── vitest.config.ts
│       ├── package.json
│       ├── tsconfig.json
│       └── tsconfig.build.json    # Cấu hình build không gồm test
├── .editorconfig                  # Cài đặt editor (LF, 2 dấu cách)
├── .gitattributes                 # Ép dùng xuống dòng LF
├── .github/                       # CI và mẫu pull request
│   ├── workflows/
│   │   └── ci.yml                 # CI: typecheck, lint, test, build
│   └── pull_request_template.md   # Mẫu pull request
├── .gitignore
├── .prettierignore                # File Prettier bỏ qua
├── .prettierrc.json               # Cấu hình Prettier
├── CONTRIBUTING.md                # Quy trình Git, commit, pull request
├── CONTRIBUTING.vi.md             # Cùng nội dung bằng tiếng Anh
├── package.json                   # Cấu hình workspace và lệnh npm
├── package-lock.json              # Phiên bản dependency của cả hai workspace
├── README.md
└── README.vi.md
```

## Chạy trên Windows

Dùng Node.js 24 LTS (từ 24.22.3 trong nhánh 24.x) và npm 11. Mở PowerShell tại thư mục gốc của repo, nơi chứa README này và `package.json`.

```powershell
node --version
npm.cmd --version
npm.cmd ci
```

Chạy API trong cửa sổ PowerShell thứ nhất, từ thư mục gốc.

```powershell
npm.cmd run dev:api
```

Chạy frontend trong cửa sổ PowerShell thứ hai, cũng từ thư mục gốc.

```powershell
npm.cmd run dev:web
```

Mở [http://localhost:5173](http://localhost:5173) để xem trang chủ Homie. Web chưa gọi API; proxy phát triển của Vite vẫn chuyển tiếp `/health`. Bạn có thể mở trực tiếp [http://localhost:3000/health](http://localhost:3000/health) để nhận HTTP 200 và `{"status":"ok"}`.

Setup mặc định chạy được mà không cần file môi trường. Web dùng cổng `5173`, API dùng cổng `3000`.

## Kiểm tra và build

Chạy từ thư mục gốc.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Định dạng code bằng `npm.cmd run format`.

Kết quả build nằm ở `apps/web/dist/` và `apps/api/dist/`.

## Nhóm 05

| MSSV | Họ và tên |
|---|---|
| 24125028 | Trương Thị Mỹ Duyên |
| 24125080 | Huỳnh Lê Bảo Thi |
| 24125085 | Lê Quốc Vĩ |
| 24125023 | Nguyễn Trọng Văn Viết |
