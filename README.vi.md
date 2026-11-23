# Homie

[English](README.md) · **Tiếng Việt**

Homie giúp người dùng tìm và so sánh phòng trọ tại TP.HCM. Bộ khung web PA4 dùng React và TypeScript cho frontend, Express trên Node.js và TypeScript cho API. Trang hiện tại dùng để kiểm tra kết nối API. Tích hợp MongoDB Atlas và hai luồng demo PA4 sẽ được triển khai ở bước sau.

## Cấu trúc thư mục

```text
.
├── apps/
│   ├── web/                  # Frontend React
│   │   ├── index.html
│   │   ├── src/
│   │   │   ├── main.tsx      # Giao diện và kiểm tra kết nối API
│   │   │   └── styles.css
│   │   ├── vite.config.ts   # Server phát triển và proxy /health
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── api/                  # Backend Express
│       ├── src/
│       │   └── server.ts     # GET /health
│       ├── package.json
│       └── tsconfig.json
├── .gitignore
├── package.json             # Cấu hình workspace và lệnh npm
├── package-lock.json        # Phiên bản dependency của cả hai workspace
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

Mở [http://localhost:5173](http://localhost:5173). Trang sẽ hiện **Homie PA4** và **Đã kết nối với API.** Trình duyệt gọi `/health` qua proxy phát triển của Vite. Bạn cũng có thể mở trực tiếp [http://localhost:3000/health](http://localhost:3000/health) để nhận HTTP 200 và `{"status":"ok"}`.

Setup mặc định chạy được mà không cần file môi trường. Nếu trang báo chưa kết nối được, hãy kiểm tra cửa sổ chạy API và tải lại trang. Web dùng cổng `5173`, API dùng cổng `3000`.

## Kiểm tra và build

Chạy từ thư mục gốc.

```powershell
npm.cmd run typecheck
npm.cmd run build
```

Kết quả build nằm ở `apps/web/dist/` và `apps/api/dist/`.

## Nhóm 05

| MSSV | Họ và tên |
|---|---|
| 24125028 | Trương Thị Mỹ Duyên |
| 24125080 | Huỳnh Lê Bảo Thi |
| 24125085 | Lê Quốc Vĩ |
| 24125023 | Nguyễn Trọng Văn Viết |
