# Xem lại tuyến lịch trình đã vẽ — 25/11/2026

Màn hình **Dẫn đường theo lịch trình** hiển thị ngay polyline đã vẽ của ngày được chọn. Bản đồ tự căn toàn bộ tuyến và hiển thị các điểm dừng; không cần bấm **Xem trước tuyến** hoặc cấp GPS để xem lại đường vẽ.

## Thay đổi

- Dùng chung query/cache với màn hình chi tiết lịch trình: cùng chủ sở hữu, trip, ngày, chế độ di chuyển và waypoint key. Nếu cache thiếu hoặc cũ, lấy lại qua endpoint lịch trình hiện có.
- Chỉ nhận tuyến READY có danh sách place ID khớp đúng thứ tự các điểm đang lưu. Giải mã polyline hiện có; không tự nối đường thẳng thay cho tuyến thiếu dữ liệu.
- Tách geometry xem lại khỏi phiên dẫn đường. Không tạo chỉ dẫn rẽ từ polyline, không truyền polyline qua URL, không tự gọi preview/GPS.
- Bỏ đoạn mô tả thứ tự điểm, thông tin giới hạn tốc độ, cảnh báo và khối mất mạng khỏi màn hình ban đầu. Các thao tác offline còn truy cập được qua **Tùy chọn tuyến**.
- Giữ chọn phương tiện và nút xem trước để người dùng chủ động chuyển sang luồng chỉ đường. Lỗi hoặc trạng thái tải vẫn có thông báo và thao tác thử lại.

## Kiểm tra tự động

| Kiểm tra | Kết quả |
|---|---|
| Toàn bộ test mobile | **553 PASS**, 0 fail/skip |
| Tuyến đã lưu trước khi bấm nút | PASS: decode đúng geometry, giữ hai stop marker, không gọi runtime.preview |
| Tuyến sai thứ tự điểm / chưa READY | PASS: không nhận làm tuyến đã vẽ |
| Bản đồ native | PASS: vẽ geometry và lấy bounds của toàn đường, kể cả đoạn cong ngoài hai đầu mút |
| TypeScript app và entry QA | PASS |
| ESLint các file tính năng/test liên quan | PASS |
| Lint toàn repo | Baseline **65 lỗi / 5 cảnh báo** còn tồn tại |
| Android QA release x86_64 | BUILD SUCCESSFUL, **4m56s** |
| Android production-entry release x86_64 | BUILD SUCCESSFUL, **3m19s** |

## Kiểm tra Android emulator

Trên `emulator-5554`, Android 17/API 37, kích thước vật lý 1080×2400, density 420, font 0,85: đã quan sát đường màu teal và hai điểm dừng nằm trọn trong bản đồ; nút xem trước và menu tùy chọn hiện, các khối thông tin phụ không còn ở màn hình chính.

QA dùng package riêng `com.travel.mobile.s6qa` và component production `ConnectedNavigationScreen`. Route QA `saved-trip` nạp cache READY với geometry/điểm giả lập, không đăng nhập và chặn request backend. Đây là bằng chứng hiển thị native với dữ liệu có kiểm soát; chưa mở lịch trình thực của người dùng. Test tự động kiểm tra liên kết cùng query/cache lịch trình.

Ảnh: [saved-trip-preview.png](../.expo/navigation-s6/20261125-trip-preview/saved-trip-preview.png). Nhãn QA trên cùng chỉ thuộc entry kiểm tra, không nằm trong màn hình production.

Artifacts tại `.expo/navigation-s6/20261125-trip-preview/`: `mobile-tests.log`, `full-lint.log`, `qa-build.log`, `production-build.log`, `preview-qa.apk`, `preview-release.apk`, `saved-trip-preview.xml`, `native-preview-verification.json` và `final-cleanup.json`.

Đã gỡ app QA, xác nhận chỉ còn package chính `com.travel.mobile` và font/kích thước giữ nguyên; cleanup **verified=true**. Không cài đè app chính, không đổi dependency/config/khóa ký, chưa commit hoặc publish. APK nội bộ dùng cấu hình ký hiện có.

Thay đổi này hoàn tất phần xem lại tuyến trên màn hình ban đầu; các gate S6 tổng thể trong [báo cáo S6](ANDROID-NAVIGATION-S6-RESULTS.md) vẫn giữ nguyên. Không quy bằng chứng GPS soak, Bluetooth hay thiết bị thật của bản khác cho APK này.
