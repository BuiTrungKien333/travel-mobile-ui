# Kiểm tra giao diện dẫn đường — 29/11/2026

## Sửa crash ảnh và dẫn đường tới điểm tiếp theo

- Tái hiện đúng lỗi `Canvas: trying to draw too large(192000000bytes)` bằng ảnh mẫu `assets/images/examples/IMG20260222172729.webp` trên cùng AVD. Ảnh này được dùng ở ảnh bìa/địa điểm trong lịch trình.
- Chỉ bật downscaling hoặc bỏ metadata kích thước nguồn không khắc phục được ảnh trong Android resources. Đã giảm ảnh từ 8000×6000 xuống 4000×3000, bitmap từ 192 MB xuống 48 MB; mã sản phẩm vẫn dùng nguồn ảnh đóng gói cũ. Không thêm dependency. Bộ test kiểm tra mọi ảnh WebP mẫu dưới ngân sách bitmap 64 MiB.
- Bản QA release sau sửa tải ảnh thành công (`BITMAP_QA_LOADED`), không có native fatal exception trong ca này. Bằng chứng trước/sau ở `.expo/nav-crash-review/before-fix-crash.log`, `bitmap-fixed.log`, `bitmap-fixed.png`, `bitmap-result.json`.
- Trình xem ảnh nhật ký cũng bật downscaling và dùng `contain`, tránh ép giải mã ảnh gốc khi phóng to.
- Mở ngày chọn điểm chưa ghé đầu tiên, lấy GPS mới rồi tính tuyến tới điểm đó. Đã bỏ chặng tự đi về điểm xuất phát đã lưu. Polyline, marker đích và ETA chỉ hiển thị chặng hiện tại; đến nơi chờ bấm đi tiếp. Chặng quay về cuối ngày vẫn được giữ nếu bật trong lịch trình.
- Thêm nút xem toàn chặng và xoay bản đồ theo Bắc/Đông/Nam/Tây. Chọn hướng cố định dừng xoay camera theo GPS; nút bám vị trí khôi phục camera theo GPS. Bấm xem trước nhiều lần vẫn fit lại tuyến.
- Đã thao tác bốn hướng trên bản đồ native và quan sát tuyến/marker xoay theo; ảnh `bearing-Bắc.png`, `bearing-Đông.png`, `bearing-Nam.png`, `bearing-Tây.png`. Xem trước chặng và bám GPS có ảnh `overview.png`, `recenter.png`.
- Đã bấm chọn lần lượt vệ tinh, địa hình và mặc định trên bản QA cuối. Tất cả hoàn tất không crash; kết thúc `phase=navigating`, `gps=ready`, `mapReady=true`, một watcher hoạt động. Kết quả tại `.expo/nav-crash-review/result.json`; ảnh `type-Vệ tinh.png`, `type-Địa hình.png`, `type-Mặc định.png`.
- Bản QA release x86_64 build thành công; `npm test`: **514/514 đạt**; TypeScript và ESLint phần navigation/các test thay đổi: đạt. `npm run lint` toàn dự án vẫn **59 lỗi, 10 cảnh báo cũ**. Không thay đổi cấu hình hoặc dependency trong lần sửa này.

Các bài native dùng APK riêng `com.travel.mobile.s6qa`, ADB và GPS fixture, không cài đè app chính hoặc dùng dữ liệu chuyến đi thật. Chưa kiểm tra hành trình trên điện thoại ngoài đường.

## Android Studio và thiết bị

Đã mở Android Studio với project `D:/WWW_JAVA/travel-mobile-ui` và khởi chạy AVD **Medium_Phone, Android 17 / API 37.2, x86_64** từ Device Manager.
Snapshot cũ bị treo; đã khởi động sạch cùng AVD với `-gpu host`, dùng NVIDIA Quadro T1000 / OpenGL ES 3.1. APK được build bằng Gradle CLI, cài và kiểm tra qua Android SDK/ADB.

Thao tác tự động đổi panel IDE gặp `computer-use request timed out: click/press_key`; ảnh và thao tác Android dưới đây được lấy qua ADB, không phải ảnh chụp màn hình IDE.

## Giao diện

Đối chiếu cấu trúc điều hướng trong [Google Maps](https://support.google.com/maps/answer/3273406?hl=en) và [ảnh giới thiệu chính thức của Google](https://blog.google/products-and-platforms/products/maps/gemini-navigation-features-landmark-lens/).
Giữ Ocean Teal, Roboto và semantic light/dark tokens của Tripzy.

- Màn xem trước: bản đồ tràn màn hình, điểm đầu/cuối ở bảng trên; phương tiện và nút xem tuyến ở bảng dưới.
- Màn dẫn đường: khoảng cách tới lần rẽ hiển thị lớn, tách khỏi lời dẫn; mũi tên, tên đường, vị trí/tốc độ, nút bản đồ/âm thanh/định vị và ETA/thoát cùng nằm trên bản đồ.
- Khoảng cách dài hiển thị km. Thông tin cảnh báo chi tiết ở bảng thông tin tuyến; liên kết Geoapify vẫn hiển thị.
- Sửa camera nhận padding hai lần khi fit tuyến xem trước. Hai đầu tuyến nằm trong vùng bản đồ giữa các bảng; chế độ bám vị trí vẫn dùng camera padding.
- Sửa entry QA đợi AppState active rồi mới chuẩn bị tuyến để kiểm tra đúng trạng thái đang dẫn đường.

## Kết quả thực tế

- QA release: `dev=false`, Hermes; `phase=navigating`, `gps=ready`, `mapReady=true`, một watcher hoạt động, `providerRequests=0` trong bài thử giao diện.
- Đã quan sát giao diện sáng và tối: chỉ dẫn rẽ **30 m**, tốc độ **36 km/h**, ETA, tuyến và marker cùng hiển thị. Vị trí/tuyến trong bài này là fixture QA, không phải GPS ngoài đường.
- Đã bấm tắt/bật giọng nói; menu loại bản đồ hiển thị ba lựa chọn và đóng sau khi chọn.
- Font hệ thống **1.5×**: nút thoát, loại bản đồ và bám vị trí nằm trọn trong màn hình. Đã khôi phục font scale ban đầu **0.85**.
- `npm test`: **509/509 đạt**; `npx tsc --noEmit`: đạt; ESLint các file navigation và test thay đổi: đạt.
- `npm run lint`: **59 lỗi, 10 cảnh báo cũ**, bằng baseline.
- Build APK QA và production release x86_64: đạt. APK nội bộ dùng cấu hình ký hiện có; chưa phát hành.

Artifacts tại `.expo/maps-ui-review/`: `preview-final.png`, `drive-dark.png`, `drive-light.png`, `large-font.png`, XML giao diện, kết quả điều khiển/font và APK.
Không cài đè app chính hoặc sửa dữ liệu chuyến đi của người dùng.

## File thay đổi

- `src/features/navigation/components/navigation-day-preview.tsx`: bố cục xem trước toàn màn hình.
- `src/features/navigation/screens/navigation-screen.tsx`: nối preview mới, tái dùng phần chọn xe và lỗi GPS.
- `src/features/navigation/components/navigation-drive-view.tsx`: bố cục hướng rẽ và ETA/thoát.
- `src/features/navigation/components/navigation-map.native.tsx`: padding camera theo chế độ bám vị trí.
- `src/features/navigation/services/foreground-navigation.ts`: công bố khoảng cách đến lần rẽ từ GPS.
- `src/features/navigation/utils/vietnamese-maneuver.ts`: định dạng m/km.
- Các test navigation tương ứng và `tests/navigation-s6-app/app/feedback.tsx`.
