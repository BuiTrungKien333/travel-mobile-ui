# Màn dẫn đường theo ảnh tham chiếu — 29/11/2026

## Giao diện và hành vi

- Dùng một bản đồ đường phố mặc định, tự theo theme sáng/tối. Bỏ các nút chọn loại bản đồ và xoay bản đồ khỏi bảng phương tiện phía dưới.
- Cột nút bên phải theo thứ tự: la bàn, về GPS, âm thanh, hiển thị toàn tuyến. Nút cuối fit toàn bộ chặng GPS → điểm tiếp theo, giữ khoảng trống cho bảng chỉ dẫn/ETA.
- La bàn xoay theo góc bản đồ; chạm xoay về Bắc, nhấn giữ chọn Bắc/Đông/Nam/Tây.
- Kéo bản đồ, chọn hướng cố định hoặc xem toàn tuyến sẽ hiện nút “Về giữa” ở bên trái. Bấm nút này zoom 17.5, nghiêng 45 độ, đưa camera tới GPS mới nhất và khôi phục bám vị trí. Không gọi Geoapify chỉ để thay đổi camera.
- Bảng chỉ dẫn teal ở trên, nhánh “Sau đó” gọn bên trái; bảng ETA/Thoát ở dưới. Chi tiết tuyến mở bằng cách bấm ETA. Phương tiện và lỗi lấy tuyến vẫn có trên màn trước khi bắt đầu.
- Tái dùng theme, AppIcon, AppText; các nút 48×48, có tên truy cập và vùng nút bên phải cuộn được khi thiếu chiều cao.

## Kiểm tra mã

- `npm test`: 515/515 đạt.
- `npx tsc --noEmit`: đạt.
- ESLint navigation và các test/QA thay đổi: đạt. `npm run lint` toàn dự án còn baseline 59 lỗi, 10 cảnh báo.
- QA release x86_64: build đạt. Mã QA nằm trong `tests/navigation-s6-app`, dùng package riêng, GPS/tuyến fixture và bản đồ native thật.

## Kiểm tra Android thực tế

Đã cài APK QA cuối trên Medium_Phone và thao tác bằng Android SDK/ADB: cột bốn nút đúng thứ tự bên phải, xem toàn chặng, Về giữa, kéo bản đồ để ngắt bám GPS, la bàn, tắt/bật giọng nói và màn xem trước ngày. Không có native crash trong các ca này. Ở cỡ chữ hệ thống 1.5×, các nút điều khiển và Thoát nằm trong màn hình; đã khôi phục font scale 0.85.

Kết quả tại `.expo/maps-reference-review/result.json`, ảnh `following-dark.png`, `overview-dark.png`, `recenter-dark.png`, `large-font-light.png`, `day-preview.png`. Tên file large-font-light là tên kịch bản: telemetry thực tế của lần kiểm tra cuối vẫn báo theme tối, nên không coi đây là bằng chứng native theme sáng. Màn trước khi bắt đầu theo theme hệ thống. Telemetry kết thúc ở `mapReady=true`, `phase=navigating`, `gps=ready`, một watcher hoạt động, không gọi provider trong ca giao diện. Vị trí fixture ở khu vực ít đường; chưa xác nhận UI bằng tuyến phố thực tế của người dùng.

## File chính

- `src/features/navigation/components/navigation-map-controls.tsx`: cột nút và nút Về giữa.
- `components/navigation-drive-view.tsx`, `components/navigation-day-preview.tsx`, `screens/navigation-screen.tsx`: bố cục và nối tương tác.
- `components/navigation-map.native.tsx`, `components/navigation-map.tsx`: camera, báo góc và thao tác kéo.
- `src/theme/colors.ts`, `tokens.ts`: màu và kích thước nút dùng chung.
- `tests/navigation-drive-view.test.ts`: thứ tự nút, trạng thái Về giữa, zoom/pitch và chặng hiện tại.

## Lỗi lấy tuyến Geoapify

Đã gọi đúng client Java backend với JDK của ứng dụng và key trong cấu hình hiện tại: ô tô/xe máy, balanced/short đều lấy được tuyến mẫu công khai Hà Nội. Không gửi GPS cá nhân trong bài kiểm tra này. Điều này chưa tái hiện lỗi của địa điểm trong ảnh người dùng.

Backend trước đó gộp mọi lỗi HTTP ngoài 429 và mọi lỗi kết nối thành `PLACE_004`, không giữ thông tin để chẩn đoán. Đã thêm log chỉ chứa HTTP status hoặc tên loại exception, phương tiện và loại tuyến; không log URL/key/tọa độ/body. Phân biệt `NAV_004` dịch vụ tuyến chưa sẵn sàng, `NAV_005` timeout, 401/403 thành cấu hình chưa sẵn sàng, 429 thành hết hạn mức. Mobile hỗ trợ cả mã cũ và mã mới với thông báo rõ hơn. Không tự retry hoặc tăng hạn mức.

`GeoapifyNavigationClientTest`: 5/5 đạt. `NavigationIntegrationTest` chưa chạy được: Testcontainers không nhận Docker environment trên máy, lỗi khởi tạo trước các assertion; không thay cấu hình dự án để né lỗi. Cần dòng `Geoapify routing failed` của lần lỗi thực tế để xác định nguyên nhân trường hợp người dùng. Không coi đổi thông báo lỗi là đã khắc phục nguyên nhân đó.

Backend thay đổi ở `GeoapifyNavigationClient.java`, `ErrorCode.java`, hai file i18n, test client và `docs/NAVIGATION_API.md`; không thay API request, DB hoặc dependency. Chưa thử hành trình ngoài đường trên điện thoại thật.
