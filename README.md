# Hệ thống quản lý lao động xã Núi Cấm

> Hệ này đã dừng, thay bằng `xanuicam/dancu` (`https://dancu.xanuicam.vn`). Cách mở lại: [docs/DA-DUNG.md](docs/DA-DUNG.md).

Hệ thống nhập liệu, kiểm tra và báo cáo cung - cầu lao động cấp xã/thôn. Web (PWA) chạy trên Windows, Android và mọi trình duyệt.

- Kiến trúc: [ADR-0001](docs/ADR/0001-kien-truc.md) · Vỏ Android: [ADR-0002](docs/ADR/0002-vo-android.md) · [Mô hình đe doạ](THREAT_MODEL.md)
- Kế hoạch theo Phase: [docs/PLAN.md](docs/PLAN.md)

Repo này **chỉ chứa mã nguồn**. Tuyệt đối không có dữ liệu lao động/công dân, khoá hay ảnh hệ thống thật; CI quét toàn bộ lịch sử Git.

## Phát triển

```
npm ci
npm run lint && npm run typecheck && npm test
npm run dev:api   # Worker cục bộ
npm run dev:web   # giao diện
```

Bật hook cục bộ: `git config core.hooksPath .githooks`.

## Giấy phép

Phần mềm độc quyền. Copyright (c) 2026 Nguyễn Trang Tình Sử (TsuMIND). Bảo lưu mọi quyền - xem [LICENSE](LICENSE).
