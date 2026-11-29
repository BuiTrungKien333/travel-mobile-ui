# Kiểm tra lại S2/S3 trên Android — 23/11/2026

## Phạm vi và môi trường

Kiểm tra trực tiếp app `com.travel.mobile` trên `emulator-5554`, Android x86_64 do người dùng đã mở, dùng Metro repo gốc `D:/WWW_JAVA/travel-mobile-ui`. Backend gốc `D:/WWW_JAVA/travel-system` qua ngrok của người dùng. Không tạo worktree, không đăng nhập hộ, không thay đổi thứ tự lịch trình.

Người dùng đã xác nhận bật demo cục bộ tối đa **768 credit/24 giờ** bằng key Geoapify Free có sẵn, không nâng gói. Cấu hình nằm trong các file env bị Git bỏ qua, không ghi key vào tài liệu. Mặc định repo `.env.example` vẫn tắt tính năng. Giới hạn này chỉ bao phủ navigation API, chưa thay thế gate tổng chi phí legacy/SDK.

## S2 đã quan sát

- Đã đăng nhập; màn hình chỉ đường bị chặn khi feature flag tắt, không crash.
- Sau bật env và người dùng restart Metro, Reload từ dev menu nạp được nút Chỉ đường nhanh và màn hình chọn ô tô/xe máy.
- Native Mapbox tải bản đồ, hiển thị attribution; tìm địa điểm công cộng qua `/api/v1/navigation/places` trả 200 và chọn điểm cập nhật marker/camera.
- Android xin quyền vị trí; dùng quyền chính xác tạm thời. GPS replay tại tọa độ công cộng ở Việt Nam nhận accuracy 5m.
- Preview ô tô trả 200, vẽ tuyến, khoảng 2.4km/3 phút; Start dùng fix mới, theo dõi GPS, tốc độ 0 và khoảng 15km/h khi replay vận tốc 8 knot, hướng dẫn rẽ tiếng Việt hiện trên màn hình.
- Preview xe máy trả 200 với request `TWO_WHEELER`, không đổi thành DRIVE.
- Biển tốc độ/camera/sự cố vẫn hiện chưa có dữ liệu đã xác minh.
- TTS tiếng Việt **chưa nghiệm thu âm thanh**: app hiện thông báo chưa có giọng Việt. Emulator có Google TTS package nhưng chưa có default synth; không tự cài/cấu hình giọng và không kết luận mọi thiết bị đều thiếu giọng.

## S3 đã quan sát

- Một mẫu lệch đơn rồi quay lại tuyến: số request route vẫn 1.
- Tắt wifi/mobile data trên emulator rồi gửi GPS lệch liên tục: app giữ route/marker, hiện cần mạng, không gửi route mới; retry khóa trong cooldown rồi mở lại.
- Khôi phục mạng theo trạng thái ban đầu: không tự lặp request; bấm retry nhận tuyến mới từ vị trí hiện tại, UI bỏ cảnh báo.
- Lệch tuyến liên tục khi online sau cooldown: tự thêm đúng một request 200, giữ DRIVE và cùng destination. Đã quan sát 3 route ô tô thành công gồm preview/retry/automatic reroute.
- Home → Recents → quay lại app: app tiếp tục hướng dẫn với fix mới; không tự lấy lại route. Chưa dùng số dòng dumpsys (có cả history) làm bằng chứng watcher đã được hủy hoàn toàn.
- Saved-trip entry mở đúng ngày, hiển thị giữ thứ tự; lần lấy tuyến nhiều chặng đầu gặp 502/PLACE_005 và hiển thị lỗi, không crash. Chi tiết lỗi/fix phía dưới.
- **Sau fix, arrival/next PASS trên emulator**: replay chính geometry chặng đầu 96m; quan sát “Đã đến điểm dừng” và nút “Đi đến điểm tiếp theo”. Tiếp tục gửi fix đứng yên thêm 7 giây vẫn chờ, không tự chuyển chặng.
- Tắt wifi/mobile data, bấm nút next hai lần nhanh, gửi fix mới: chỉ chuyển sang chặng thứ hai đã tải (khoảng 64.8km / 57 phút), không bỏ qua sang chặng cuối và không thêm HTTP route. Đã chụp `controlled-end-before-dwell.png`, `arrival-waiting.png`, `offline-next.png`.
- Dừng navigation sau test và khôi phục mạng/vị trí GPS emulator đã lưu trước replay. Không đăng xuất tài khoản người dùng.

## Lỗi đã tái hiện và sửa bằng test trước

### Arrival có thể đứng chờ mãi khi xe dừng

Adapter native dùng `distanceInterval=5`, trong khi arrival cần nhiều timestamp ở cùng vị trí trong 5 giây. Android ánh xạ giá trị này thành `setMinUpdateDistanceMeters`, có thể chặn fix đứng yên. Test kết nối runtime với native adapter giả lập bộ lọc quãng đường FAIL ở trạng thái navigating thay vì arrived. Đổi riêng watch đang chỉ đường thành `distanceInterval=0`, vẫn giữ `timeInterval=1000`; test chuyển arrived và remove watcher đúng. Log RED: `.expo/navigation-s2-s3-recheck/red-stationary.log`.

### Tuyến nhiều chặng bị 502

Phản hồi Geoapify thật cho ba chặng có tổng detail distance lệch leg total 1m, 78m và 41m; chặng 64,857m có 32 step nên vượt giới hạn cũ 32m. Chỉ số geometry hợp lệ, waypoint đúng thứ tự, sai số trả tọa độ dưới 1e-6 độ. Diagnostic đúng một request, dự phòng **16 credit** vào cùng ledger dưới trần 768, không ghi response gốc/credential vào Git. Fixture dịch tọa độ và bỏ tên đường/thông tin chuyến đi lưu ở backend test resources.

Backend và mobile chỉ nới so sánh tổng khoảng cách detail với leg thành `max(1m, số step m, 0.5% khoảng cách leg)`. Không chỉnh tổng route/leg, không nội suy thêm hướng rẽ, không nới xác thực vehicle/order/geometry/time. Test fixture trước sửa 502, sau sửa 200; test sai lệch lớn vẫn 502. Log backend `target/navigation-recheck/red-multileg.log` và `green-navigation.log`.

## Kết quả kiểm tra tự động

- 33/33 backend navigation/budget integration test PASS, PostgreSQL 17 Testcontainers; không gọi provider thật trong suite.
- 65/65 test navigation mobile PASS sau hai fix.
- TypeScript và lint feature navigation PASS.
- Full regression mobile **494/494 PASS**, không skip/cancel/todo; backend **572/572 PASS**, không skip/error/failure.
- Bundle Android Hermes 7.1MB PASS; full lint vẫn 65 lỗi / 5 cảnh báo nền, feature navigation không có lỗi/cảnh báo.
- Sau restart backend, saved-trip API thật trả 200 với 3 leg, khớp toàn bộ expectedPlaceIds. Sau Reload bundle mobile mới, preview và Start theo lịch trình hiển thị thành công; không dùng phản hồi mock trong app.

## Flyway và dữ liệu

Read-only query xác minh database đang chạy có V25/V26/V27 success=true; V27 đã được backend áp dụng khi người dùng restart bình thường. Không repair hoặc sửa checksum, không migration mới của lượt fix. Ledger trước test là 0. Hash read-only của trips/trip_places/itineraries/itinerary_items/itinerary_day_settings sau các lượt preview/reroute/saved Start khớp hoàn toàn baseline trước kiểm thử. Không có thay đổi check-in, thứ tự lịch trình hoặc complete-trip từ navigation.

Cấu hình demo hiện dùng `NAVIGATION_CREDITS_PER_CALL=16`: mỗi lần lấy route dự phòng 32 credit cho hai candidate; chỉ cho tối đa 3 chặng vì bộ kiểm tra chi phí yêu cầu `2*legs+10`. Đây là giới hạn riêng cho buổi nghiệm thu; route nhiều hơn bị chặn trước provider. Tổng rolling 24 giờ vẫn 768, không reset/xóa ledger hay tăng trần để retry. Một request quota 429 khi còn reservation mặc định 64 đã bị chặn trước upstream và không được hoàn/ghi giảm credit.

Kết thúc lượt kiểm tra, ledger **753/768 credit dự phòng** trong cửa sổ 24 giờ (bao gồm các request lỗi đã dự phòng và diagnostic 16 credit), còn 15 nên **không đủ một route mới** với reservation 32. Đây là số dự phòng ứng dụng, không khẳng định số credit hóa đơn Geoapify. Không tăng hạn mức khi chưa có yêu cầu mới. Read-only kiểm tra cuối: 0 migration thất bại; cả 5 fingerprint bảng vẫn khớp baseline, gồm sau arrival/next.

Các ca NOT RUN ở báo cáo S2/S3 cũ chỉ được nâng mức khi có bằng chứng ở báo cáo này. GPS replay emulator không thay kiểm thử GPS đường thật, cầu vượt/đường song song, TTS âm thanh hoặc offline map/cache đầy đủ.

## Bằng chứng và phạm vi còn lại

Log mobile/ảnh emulator nằm trong `.expo/navigation-s2-s3-recheck/` (Git ignore); log backend tại `backend/target/navigation-recheck/`. Chạy RED trước hai fix rồi GREEN, không thay assertion để nhận sai tọa độ hoặc dữ liệu hỏng. Các file code chính sửa ở `native-navigation-ports.ts`, `navigation-contract.ts`, backend `GeoapifyNavigationClient.java`; bổ sung native adapter/contract test và hai integration test parser.

Lượt này xác minh được API thật, ô tô/xe máy preview, GPS/speed/text guidance, offline giữ tuyến, retry/cooldown, reroute tự động online, saved-trip preview/Start, arrival chờ và next chống double tap offline. Chưa nghiệm thu âm thanh TTS Việt, thao tác logout đổi tài khoản, pending response đúng lúc background, đến điểm cuối và đường song song trên phần cứng Android; các phần logic tương ứng vẫn được bộ test tự động kiểm tra. Chưa có dữ liệu tốc độ/camera đã xác minh, chưa phát hành CH Play.

Kết luận: hai bug đã sửa và kiểm chứng; S2/S3 đã có smoke Android + API thật theo các ca trên, chưa nghiệm thu toàn bộ tiêu chí thiết bị/thực địa. Lint nền 65 lỗi/5 cảnh báo không bị che hoặc tắt.
