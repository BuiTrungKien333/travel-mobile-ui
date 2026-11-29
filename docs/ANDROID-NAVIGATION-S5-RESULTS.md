# S5 — offline, tài khoản và giới hạn

Ngày kiểm tra: 24/11/2026. S5 có implementation; nghiệm thu đầy đủ bản đồ offline và gate chi phí tài khoản vẫn chưa đạt.

## Hành vi đã triển khai

- Lưu một gói tuyến/hướng dẫn trên thiết bị bằng `expo-secure-store` đang có. Không thêm dependency.
- Snapshot chứa owner, vehicle, routeId, schema version, ordered stops, nguồn, thời gian và thời hạn riêng của cảnh báo. Không lưu GPS track hoặc token.
- Hai vùng ghi luân phiên và manifest được ghi cuối: lỗi ghi không thay gói tốt. Nội dung chuyển sang ASCII JSON, mỗi khóa tối đa 1.800 byte; một snapshot tối đa 128 KiB, hai vùng tối đa 256 KiB nội dung. Checksum phát hiện hỏng; bảo vệ dữ liệu lưu trữ thuộc SecureStore, checksum không phải cơ chế chống giả mạo.
- Mở lại snapshot hợp lệ vào preview sau khi xác thực; không tự chạy GPS/TTS. Sai owner/vehicle/order/schema/checksum hoặc quá 24 giờ bị từ chối. Đổi phiên chặn callback cũ; logout xóa gói, chunk và pack thuộc tính năng.
- Mất mạng khi lấy tuyến mới không gọi routing provider và giữ tuyến đang có. Search kiểm tra kết nối trước request; không tự retry khi reconnect. Reroute/đi tiếp tiếp tục dùng chính sách S3, có cooldown và giữ thứ tự.
- Tuyến/hướng dẫn lưu riêng có trạng thái **một phần**. Chỉ báo đầy đủ khi snapshot và native map pack đều được xác nhận hoàn tất; không suy từ polyline hay phần trăm tải đơn thuần.
- Map pack dùng RNMapbox 10.3.17 hiện có, cùng style `mapbox://styles/mapbox/streets-v12`, zoom 12–16; vùng bao tuyến giới hạn 0,12 độ mỗi chiều, thêm đệm 0,005 độ. Tuyến quá rộng vẫn có thể lưu hướng dẫn nhưng không tải bản đồ.
- Giới hạn mỗi pack 25 MiB tài nguyên SDK báo cáo; hủy khi vượt, lỗi hoặc timeout 180 giây. Giữ tối đa pack tốt trước và pack đang thay thế; dọn pack dở trước lần tải tiếp. Có hủy/thử lại/xóa; ra nền hủy tải, gói đến muộn cũng phải dừng/xóa.
- Đây là giới hạn tài nguyên theo telemetry, **không phải trần tuyệt đối của toàn bộ database/cache Mapbox**: block đang tải, style và ambient cache có thể chiếm thêm bộ nhớ. Android cần kiểm chứng mức sử dụng đĩa thực tế trước rollout.
- Hết thời hạn speed/event vẫn trở về unknown; giữ geometry không làm dữ liệu cảnh báo cũ trở thành mới.

## Cấu hình và nguồn

`EXPO_PUBLIC_NAVIGATION_OFFLINE_MAPS_CONFIRMED=false` mặc định. Không thay `.env.local` hoặc tự bật flag.
Chỉ bật sau khi có bằng chứng gói Maps/offline, hạn mức tài khoản, điều khoản và kiểm soát overage đáp ứng yêu cầu miễn phí.

[Geoapify công bố quyền cache/lưu kết quả](https://www.geoapify.com/products-and-services/),
đồng thời [điều khoản](https://www.geoapify.com/terms-and-conditions/) yêu cầu attribution và có quy định overage.
App giữ attribution Geoapify/OSM và metadata cảnh báo đã duyệt.
[Mapbox xác nhận tài nguyên offline nằm trong billing MAU](https://docs.mapbox.com/help/dive-deeper/mobile-offline/);
quota routing PostgreSQL không kiểm soát lượt SDK, nên unit test không thể chứng minh tài khoản không phát sinh phí.

Lưu gói không đòi API hoặc migration mới. Không sửa backend/Flyway hoặc lịch trình trong S5.
Khởi động app hoàn toàn khi offline vẫn chịu chính sách auth hiện tại: không bỏ qua refresh/xác thực để mở dữ liệu riêng tư.
Luồng trip cần snapshot ngày hợp lệ trong bộ nhớ hoặc tải lại sau khi online; không tự coi lịch trình chưa xác minh là hiện hành.

## Kiểm chứng

- RED trước implementation: OFF-03 vẫn gọi provider khi offline; OFF-08 chưa có restore.
- RED bổ sung: bắt đầu tuyến khôi phục cho khoảng cách `NaN`; đã khởi tạo lại khoảng cách dọc geometry và chạy GREEN.
- Test cache: partial/ready, native pack bị thiếu, lưu lỗi giữ gói tốt, giới hạn bytes/vùng, owner/vehicle/order, checksum/schema, expiry, hủy và xóa dữ liệu hỏng.
- Test adapter: cùng style/zoom, chờ native creation và resource completion, timeout/error/size, hủy gói đến muộn, gate chặn trước download, privacy/lifecycle guard.
- Backend: `NavigationBudgetIntegrationTest,NavigationRoutingIntegrationTest` — **33 PASS**, PostgreSQL Testcontainers, Java 21. Lượt đầu không có Docker nên lỗi môi trường; chạy lại sau khi khởi động Docker thành công. Database thật của người dùng không được migrate/repair.
- Mobile: **535/535 PASS** (`npm test`), gồm 21 test S5 mới và hồi quy S2–S4. TypeScript và lint phần thay đổi PASS. Lint toàn repo giữ baseline **65 lỗi, 5 cảnh báo** ngoài phần S5; chưa giải quyết trong task này.
- `npx expo export --platform android --output-dir .expo/navigation-s5/android-export --max-workers 2`: **PASS**, bundle Hermes 7,2 MB với root production đã khôi phục. Không thay native dependency/config nên không chạy expo-doctor hoặc build lại APK; kết quả này không thay nghiệm thu release build S6.
- Lưu lại đúng snapshot đã có pack hoàn tất giữ nguyên pack; không vô tình xóa bản đồ khi bấm lưu tuyến/hướng dẫn lần nữa. Có test RED → GREEN riêng cho trường hợp này.

## Android native — 9/9 PASS trong airplane mode

AVD `Medium_Phone`, Android 17/API 37, binary `com.travel.mobile` đang có. Chạy headless, quan sát telemetry Android; không có visual QA hoặc thử điện thoại vật lý trong lượt này.
Driver tạm dùng tuyến giả lập công khai, `NavigationOffline`/`ForegroundNavigation` production, SecureStore và `expo-location` native thật.
Identity/route/connectivity và map ports là test ports; không dùng để chứng nhận auth thật, mạng provider hoặc bản đồ đã tải.
Storage có keychain service `tripzy.navigation.s5-test` riêng, không ghi/xóa gói của người dùng.

1. Lưu route/instructions bằng SecureStore: PARTIAL.
2. Tạo coordinator mới và đọc lại snapshot: hợp lệ. Đây không phải cold-start app hoàn toàn khi offline.
3. Khác vehicle: từ chối.
4. Khác owner test: từ chối, không logout tài khoản thật.
5. Restore vào preview: chưa có GPS và request provider bằng 0.
6. Bấm bắt đầu bằng driver: nhận GPS Android mới, khoảng cách local hữu hạn.
7. Yêu cầu preview offline: giữ tuyến cũ, trả NETWORK và không gọi routing provider.
8. Gate chưa xác minh: chặn tải bản đồ trước map port.
9. Xóa snapshot native test thành công.

Telemetry: **9 PASS, 0 FAIL; providerRequests=0, mapDownloads=0**. Emulator báo `airplane_mode_on=1` trong lượt chạy.
Driver dùng connectivity port trả offline; kết quả này không thay thế test chuyển mạng thật với backend/SDK bản đồ.
Lần đầu native cần khôi phục quyền vị trí one-time trên AVD; cấp fine/coarse tạm cho bài test, sau đó trả về denied như ban đầu.
Đã tắt airplane mode, xóa dữ liệu test và khôi phục root layout byte-for-byte (SHA-256 đối chiếu). Không còn import harness trong `src/`.
Artifacts Git-ignored: `.expo/navigation-s5/native-telemetry.log`, `final-tests.log`, `final-types.log`, `final-feature-lint.log`, `full-lint.log`, `driver-types.log` và `android-export.log`.

## Case còn thiếu để nghiệm thu

OFF-01 đầy đủ (style/glyph/tile trong airplane mode), OFF-05 bộ nhớ/SDK thật, COST-06 tài khoản Mapbox và thiết bị vật lý vẫn cần bằng chứng. Không bật gate hoặc tải tile chỉ để đạt test.
Các test có fake map ports chỉ chứng minh xử lý contract/lifecycle, không chứng minh bản đồ đã có offline trên Android.

## File chính

- `src/features/navigation/services/navigation-offline.ts`: snapshot, storage, owner và trạng thái gói.
- `src/features/navigation/services/native-navigation-offline.ts`: SecureStore, RNMapbox và privacy/lifecycle guard.
- `foreground-navigation.ts`, `use-navigation.ts`, `navigation-screen.tsx`, `navigation-map.native.tsx`, `navigation-offline-card.tsx`: nối lưu/mở lại, giữ tuyến khi offline và giao diện.
- `tests/navigation-offline*.test.ts`: kiểm tra S5; các test progress/native/root cũ cập nhật dependency tương ứng.
- `tests/android-navigation-s5-harness.tsx`: driver QA riêng, không được import vào production sau kiểm tra.
