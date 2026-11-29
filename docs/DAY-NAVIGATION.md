# Dẫn đường theo từng ngày

Cập nhật luồng mới nhất: [mở thẳng chỉ đường, mặc định xe máy](DIRECT-DAY-NAVIGATION.md). Giao diện: [màn theo ảnh tham chiếu](ANDROID-NAVIGATION-REFERENCE-UI.md).

Mở chuyến đi đang lập kế hoạch hoặc đang diễn ra, chọn ngày rồi bấm **Dẫn đường theo lịch trình**.
App mở thẳng màn chỉ đường, mặc định **xe máy**, lấy GPS/tuyến rồi tự bắt đầu khi bản đồ sẵn sàng. Cấp quyền vị trí chính xác nếu hệ điều hành yêu cầu.

- Mở ngày sẽ chọn điểm chưa ghé đầu tiên trong thứ tự đã lưu. Dẫn đường từ GPS hiện tại → điểm đó; bản đồ và ETA chỉ hiển thị chặng hiện tại. Đến nơi, bấm đi tiếp để chuyển sang điểm kế tiếp. Không đi vòng về điểm bắt đầu đã lưu trước khi tới điểm tham quan.
- Nếu bật quay về, chặng cuối tới điểm bắt đầu đã lưu vẫn được giữ. Nếu đã ghé hết điểm trong ngày, có thể dẫn đường từ GPS về điểm bắt đầu này.
- GPS native cập nhật vị trí, hướng di chuyển và tốc độ; camera bám theo vị trí, có nút đưa bản đồ về vị trí hiện tại.
- Dùng một loại bản đồ mặc định, nút cuối bên phải xem toàn chặng hiện tại. Chạm la bàn về Bắc, nhấn giữ chọn Bắc/Đông/Nam/Tây; bấm “Về giữa” để zoom gần và bám GPS trở lại.
- Hiển thị hướng rẽ, chặng hiện tại, khoảng cách và thời gian ước tính; đọc hướng dẫn tiếng Việt nếu thiết bị có giọng tương ứng.
- Lệch tuyến đủ lâu với GPS đáng tin cậy sẽ tính lại từ vị trí mới, giữ các điểm chưa đi. Đến điểm dừng thì chờ người dùng bấm đi tiếp.
- Việc dẫn đường không tự sửa lịch trình hoặc đánh dấu địa điểm đã ghé.

## Cấu hình

Mobile dùng `EXPO_PUBLIC_NAVIGATION_ENABLED=true` và public token Mapbox hiện có để hiển thị bản đồ.
Backend dùng `GEOAPIFY_API_KEY`, `NAVIGATION_ENABLED=true`, `NAVIGATION_FREE_PLAN_CONFIRMED=true` và ngân sách gọi API hiện có.
Key Geoapify chỉ nằm trên backend. Khởi động lại backend khi cập nhật API; rebuild Android để có module `expo-speech`.

`trip.includeDayOrigin` là trường request tùy chọn để tương thích client cũ; màn dẫn đường hiện tại không gửi trường này.
Khi tính lại chặng quay về, `nextStopIndex` có thể bằng số điểm tham quan; trường hợp này không hợp lệ nếu ngày không bật quay về.
Tối đa 24 chặng còn lại, bao gồm chặng quay về. Xem hợp đồng tại `travel-system/backend/docs/NAVIGATION_API.md`.

## Kiểm tra ngày 29/11/2026

- `npm test`: 514/514 đạt.
- `npx tsc --noEmit`: đạt. ESLint phần navigation và các test thay đổi: đạt.
- `npm run lint`: còn 59 lỗi và 10 cảnh báo có sẵn, bằng baseline trước thay đổi.
- `npx expo-doctor`: 19/21 mục đạt; kiểm tra schema gặp lỗi TLS và 14 gói hiện có lệch phiên bản vá. Không tự nâng cấp các gói này.
- Backend Java 21: `NavigationIntegrationTest,GeoapifyNavigationClientTest` đạt 14/14, dùng PostgreSQL Testcontainers.
- Shared Axios thật qua HTTP local: cả hai loại xe, điểm bắt đầu, điểm tham quan, quay về và từ chối ngày cũ đều đạt. Chạy `scripts/verify-day-navigation-http.ts` với mock mô tả ở đầu file.
- Postman simulation chưa chạy được vì CLI không đọc được managed Private Cloud manifest; bài kiểm tra HTTP dùng cùng mock chạy bằng Node. Không coi đây là Postman simulation đạt.
- Geoapify thật với tọa độ mẫu công khai: HTTP 200, giữ đủ ba chặng khi GPS trùng điểm bắt đầu, bao gồm chặng đầu dài 0 m. Không gửi tọa độ cá nhân.
- Build Android release và APK QA riêng: đạt; Hermes Android export đạt. Artifact nội bộ ở `.expo/day-navigation/`; bản x86_64 dành cho emulator, dùng cấu hình ký hiện có.
- Android release QA: GPS native nhận 33 mẫu trong khoảng một phút, một watcher hoạt động tại mỗi thời điểm, không gọi provider trong bài kiểm tra GPS. Đây là GPS mô phỏng của emulator.
- Kiểm tra trước đó đã quan sát bản đồ native và tuyến ngày tại `.expo/day-navigation/host.png`; giao diện hiện tại chỉ vẽ chặng tới điểm tiếp theo. Emulator headless dùng `-gpu host` trên máy này vì chế độ tự động/SwiftShader không đủ vertex uniform vectors cho shader Mapbox.

## Giới hạn

Hiện hỗ trợ Android và theo dõi khi màn hình dẫn đường đang mở. Khi ứng dụng ra nền hoặc rời màn hình, GPS/giọng nói được dừng; quay lại sẽ lấy vị trí mới.
Chưa kiểm tra hành trình ngoài đường, Bluetooth và chất lượng giọng nói trên điện thoại thật.
Thời gian là ước tính; chưa có giao thông trực tiếp hoặc dữ liệu cảnh báo tốc độ/camera được xác minh.

## Mã thay đổi

- `src/features/trip/screens/connected-trip-details-screen.tsx`: nút mở đúng ngày đang chọn.
- `src/features/navigation/utils/navigation-entry.ts`, `types/navigation-contract.ts`, `api/navigation-api.ts`, `services/foreground-navigation.ts`, `services/navigation-offline.ts`: hợp đồng điểm bắt đầu và tiến độ chuyển/tính lại chặng.
- `src/features/navigation/components/navigation-entry-button.tsx`, `components/navigation-drive-view.tsx`, `screens/navigation-screen.tsx`, `i18n/navigation-copy.ts`: thông tin ngày, hai đầu tuyến, chặng hiện tại, nhãn GPS và giao diện theo theme.
- `package.json`, `package-lock.json`, `.env.example`: khai báo `expo-speech` đúng SDK 57 và cấu hình mẫu dẫn đường.
- Các test navigation/liên kết lịch trình, `scripts/verify-day-navigation-http.ts` và fixture trong `postman/`: hồi quy và kiểm tra HTTP.
- Backend `NavigationRequest.java`, `NavigationService.java`, `TripRouteRepository.java`, hai bộ test navigation/provider và `docs/NAVIGATION_API.md`: lấy điểm bắt đầu từ ngày thuộc người dùng, giữ tên địa điểm, hỗ trợ tính lại chặng quay về.
