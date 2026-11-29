# Mở thẳng dẫn đường theo lịch trình — 29/11/2026

- Bấm “Dẫn đường theo lịch trình” mở ngay cùng giao diện chỉ đường: bảng hướng dẫn phía trên, bản đồ và nút điều hướng bên phải, ETA/Thoát phía dưới.
- Bỏ màn xem trước ngày và bước bấm “Bắt đầu chỉ đường”. Xóa component `navigation-day-preview.tsx` đã không còn dùng.
- Mặc định xe máy (`TWO_WHEELER`); bỏ chọn phương tiện trong màn navigation theo yêu cầu.
- Tự lấy GPS và tuyến một lần khi vào màn đang ở foreground. Có tuyến và bản đồ sẵn sàng thì tự bắt đầu theo dõi, dùng GPS mới trước khi dẫn đường. Không bỏ kiểm tra quyền vị trí, độ chính xác hoặc trạng thái tài khoản.
- Hiển thị tải GPS/tuyến ngay trên giao diện chỉ đường. Lỗi giữ thông báo và nút Thử lại; không tự lặp request. Thử lại lấy GPS/tuyến mới.
- Thoát đánh dấu rời màn, dừng runtime và quay về lịch trình; không bị tự khởi động lại khi runtime reset về idle.
- Bỏ “Powered by Geoapify” khỏi bảng dưới màn chính; thông tin nguồn vẫn có trong Chi tiết tuyến và attribution của bản đồ.

## File

- `src/features/navigation/screens/navigation-screen.tsx`: vào thẳng DriveView, tự chuẩn bị/bắt đầu, mặc định xe máy, bỏ chọn phương tiện và xử lý thoát.
- `components/navigation-drive-view.tsx`: trạng thái chuẩn bị trên giao diện dẫn đường; bỏ thẻ xác nhận bắt đầu trong luồng trực tiếp và dòng nguồn ở footer.
- `components/navigation-day-preview.tsx`: xóa.
- `i18n/navigation-copy.ts`: thêm lời thông báo tự bắt đầu.
- `tests/navigation-direct-start.test.ts`, `navigation-drive-view.test.ts`, `navigation-trip-preview.test.ts`: kiểm tra xe máy, gọi tuyến một lần, chờ bản đồ, lỗi, retry và thoát.
- `tests/navigation-s6-app/app/feedback.tsx`: cho phép kiểm tra giao diện direct qua tham số QA `direct=true`.

## Kiểm tra mã

`npm test`: 520/520 đạt; các test auto-start/xe máy cũng chạy lại sau khi bỏ bộ chọn phương tiện. `npm run lint`: baseline 59 lỗi, 10 cảnh báo; ESLint phần navigation thay đổi đạt. TypeScript được kiểm tra với `npx tsc --noEmit`.

QA Android release x86_64 build thành công; đã đối chiếu bundle chứa source cuối. Trên emulator, entry `saved-trip` dùng ConnectedNavigationScreen thật mở ngay DriveView, không có chọn phương tiện hoặc màn xem trước. Entry này cố ý không có tài khoản nên hiển thị lỗi đăng nhập; không coi đó là kiểm tra hành trình thật.

Entry `feedback?direct=true` dùng GPS/tuyến fixture và giọng nói native xác nhận không còn nút bắt đầu hoặc nguồn ở footer, không crash. Một lượt tải Mapbox trong ca này thất bại (`mapReady=false`), nên ca native chỉ xác nhận bố cục và lỗi được xử lý; điều kiện chờ mapReady trước auto-start được kiểm tra trong unit test ConnectedNavigationScreen. Ảnh/XML và telemetry tại `.expo/direct-navigation-review/`. Đã đóng/gỡ APK QA riêng và đưa app chính trở lại; không thay GPS emulator.

Log native xác định lỗi mạng `net::ERR_NAME_NOT_RESOLVED` từ Mapbox trong lần kiểm tra này; không coi ca đó là tải bản đồ thành công hoặc kiểm tra GPS ngoài đường.

Không thay đổi backend, database, dependency hoặc cấu hình Expo trong lần sửa giao diện/luồng này.
