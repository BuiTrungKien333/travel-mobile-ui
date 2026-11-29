# S4 — biển tốc độ, camera và cảnh báo OSM

Ngày thực hiện: 23–24/11/2026. Sửa trực tiếp hai repo gốc, không tạo worktree.

**Cập nhật Android 24/11:** 12/12 kiểm tra telemetry emulator PASS với fixture + GPS/TTS/rung native.
Xem [báo cáo Android bổ sung](ANDROID-NAVIGATION-S4-ANDROID-RECHECK.md). Các ghi chú NOT RUN bên dưới là trạng thái của lượt code/test ban đầu;
chỉ phần có bằng chứng ở báo cáo bổ sung được nâng mức, chưa nghiệm thu nguồn thật hoặc thực địa.

## Trạng thái nghiệm thu

**Đã triển khai luồng nhập OSM và logic cảnh báo; chưa nghiệm thu S4 ngoài thực địa.**
Không đánh dấu nguồn dữ liệu/cảnh báo toàn Việt Nam hoàn thành từ fixture hoặc từ HTTP 200.
Mẫu OSM thực có dữ liệu ứng viên, chưa có mục được kiểm tra đủ chiều/xe/phạm vi/độ mới để bật cảnh báo thật.

## Thay đổi

- Backend nhận catalog local đã duyệt, gắn dữ liệu theo chiều đường vào từng chặng; không gọi thêm Geoapify/Overpass khi nhận GPS.
- Contract `safety` gắn `routeId`, chỉ số chặng, mét dọc tuyến, xe, khoảng thời gian, giới hạn/cảnh báo và nguồn.
- Thiếu hoặc dữ liệu lỗi trả `UNKNOWN`; có dữ liệu cũng chỉ `PARTIAL`, không khẳng định phủ toàn tuyến.
- Mobile so sánh km/h chưa làm tròn. Vượt giới hạn đang biết chỉ đổi số tốc độ sang màu đỏ; có nhãn accessibility, không live announcement cho overspeed.
- Khoảng sai số GPS phải nằm trọn trong đoạn giới hạn. Gần ranh giới/khác chiều/khác xe/quá hạn/mâu thuẫn trả unknown.
- Biển tốc độ, kết thúc đoạn giới hạn đã biết, camera tốc độ, camera đèn đỏ, vật cản, đường sửa có nhãn tiếng Việt và biểu tượng riêng; khoảng cách tương đối dọc tuyến.
- Hướng dẫn rẽ ưu tiên TTS; event chờ lời đọc hoàn tất, không có hàng đợi tăng vô hạn. Chống lặp theo nguồn/event/xe trong 120 giây, tối đa 256 identity/phiên.
- Có nút bật/tắt giọng nói và rung độc lập; background/stop/logout/GPS yếu/cũ hủy tín hiệu. Native speech dùng `onDone` có generation guard.
- Tick kiểm tra thời hạn cả khi chưa có fix mới. Reroute/chặng/mode/phiên mới không giữ giới hạn hoặc âm thanh cũ.
- Giữ attribution và liên kết bản quyền OSM. Không thêm thư viện; manifest Android đã có `android.permission.VIBRATE`.

## Test viết trước code

RED ban đầu được lưu trong `.expo/navigation-s4/red-safety.log`, `red-session.log`, `red-ui.log`;
backend `target/navigation-s4/red-catalog.log`, `red-osm.log`, `red-osm-server.log`.
Các log ở thư mục bị ignore, không chứa key Geoapify/token người dùng.

| Test case kế hoạch | Bằng chứng tự động | Giới hạn nghiệm thu |
|---|---|---|
| SPEED-01…03 | `navigation-safety.test.ts`, `navigation-safety-session.test.ts`, `navigation-ui.test.ts`: 36/40/40.01/39.99, đỏ đúng số hiện tại, spy overspeed không gọi thêm TTS/rung | Android/GPS/âm thanh ngoài thực địa NOT RUN |
| SPEED-04…05 | Unknown/khác xe, ô tô 60 và xe máy 40, chuyển mode không dùng lại cảnh báo | Cần kiểm tra nguồn thực cho cả hai phương tiện |
| SPEED-06…08 | Ranh giới ±accuracy; bắt đầu/kết thúc; thiếu end evidence/điều kiện/expiry bị loại, không hiển thị “không giới hạn” | Hình học đã kiểm duyệt và hiệu lực pháp lý thực NO DATA |
| SPEED-09…10 | Sai routeId/chiều/GPS/đoạn/xe không áp dụng; router ETA/max_speed không được đưa vào safety | Road ID/cầu vượt/đường sát nhau cần kiểm chứng thiết bị |
| EVENT-01 | Parameterized đủ 5 nhóm: nhãn Việt/khoảng cách; TTS/rung một lần và theo mute; UI có biểu tượng | Chưa nghe TTS và cảm nhận rung trên thiết bị |
| EVENT-02…04 | Backend loại đường song song lệch khoảng 20 m/chiều ngược; mobile loại sau lưng, khác chặng/xe, vị trí/GPS không chắc; tính mét dọc tuyến | GPS thực trên đường song song/cầu vượt NOT RUN |
| EVENT-05…06 | Nhiều fix không lặp; rẽ ưu tiên; event đã đi qua không đọc muộn; không giữ queue dài | Calibrate khoảng báo trước trên đường thực NOT RUN |
| EVENT-07…09 | Expiry trên tick; thiếu giọng Việt vẫn có UI; stop/background/logout bỏ trạng thái và callback cũ | Android background/native audio thực NOT RUN ở lượt S4 |
| EVENT-10, SRC-02/05 | Nguồn thiếu giữ UNKNOWN, không dùng fixture production; import thực chỉ tạo PENDING | BLOCKED/NO DATA cho cảnh báo thực đã kiểm duyệt |
| SRC-01 | Không phát sinh lần lấy tuyến có phí trong S4; giữ kết quả S0/S1 riêng | Không chạy lại 12 cặp tuyến; kiểm chứng hạn chế xe độc lập vẫn còn thiếu |
| SRC-03 | OSM source/license/attribution được giữ; có liên kết ODbL; source chưa duyệt/không cho cache/phân phối bị loại | Chưa phân phối catalog phái sinh hoặc phát hành Play Store |
| SRC-04 | Import cùng snapshot không tạo ID mới; version/snapshot cũ bị chặn; không ghi đè file reviewed | Catalog nạp lúc startup; chưa có push thu hồi tuyến offline |
| PRIV-01…04 | Regression auth/session; public-area import không chứa tài khoản/trace; không gửi từng fix; source/schema/URL/control characters được kiểm tra | Chưa capture traffic toàn phiên trên Android S4 |

## Nguồn OSM thực

Đã tải `16.045,108.20,16.075,108.24` tại Đà Nẵng: 367 ứng viên,
gồm 364 biển/giới hạn đường và 3 đường xây dựng, không có camera trong kết quả vùng này.
File: `D:\WWW_JAVA\travel-system\backend\target\navigation-s4\osm-danang.candidates.json`.
Không suy diễn số camera thực địa từ kết quả rỗng. Không tự dùng ngày tải làm ngày xác minh biển.

Catalog chưa được bật trong `.env`; app hiện vẫn hiển thị chưa có dữ liệu đã xác minh.
Hướng dẫn tải, kiểm duyệt, cấu hình và giấy phép:
[NAVIGATION_OSM_SAFETY.md](../../travel-system/backend/docs/NAVIGATION_OSM_SAFETY.md).

## Kiểm tra và log

Code nền tại HEAD backend `cb3d8e4` (`feature/directions`) và mobile `850ae19` (`refactor/memory`),
các thay đổi S0–S4 đang ở working tree, chưa commit/push. Java 21, Node 24, PostgreSQL 17 Testcontainers.

| Lệnh đã chạy | Kết quả |
|---|---|
| `npm test` | **514/514 PASS**, 0 skipped; bao gồm toàn bộ regression và 20 test mới trong lượt S4 |
| `node --experimental-strip-types --test tests/navigation-*.test.ts` | **85/85 PASS**, 0 skipped |
| `npx tsc --noEmit` | PASS, không có lỗi |
| `npx eslint src/features/navigation src/components/ui/app-icon.tsx` | PASS, không lỗi/cảnh báo |
| `npm run lint` | FAIL baseline toàn repo: 65 errors/5 warnings, ngoài phần S4 được lint riêng |
| `node --test scripts/navigation/import-osm.test.mjs` (backend) | **6/6 PASS**, 0 skipped |
| `.\mvnw.cmd '-Dapi.version=1.44' test` (backend) | **581/581 PASS**, 0 skipped, trước lần bổ sung kiểm tra kiểu số/boolean cuối cùng |
| `.\mvnw.cmd '-Dapi.version=1.44' '-Dtest=NavigationSafetyCatalogTest,NavigationRoutingIntegrationTest,NavigationBudgetIntegrationTest,FlywayHistoryConfigurationTest' test` | **50/50 PASS** trên code backend cuối, gồm 11 catalog tests, 27 routing, 6 budget và 6 Flyway |
| `npx expo export --platform android --output-dir .expo/navigation-s4/android-export` | Android Hermes export PASS; không phải kiểm thử chạy trên thiết bị |

Backend kiểm tra kiểu số có RED thực: 40.5 từng bị ép xuống 40, nay bị loại; string `"true"` không thay cho boolean xác nhận quyền dùng dữ liệu.
Không cộng 581 và 50 vì có các test chạy trùng; chưa chạy lại toàn bộ backend sau lần hardening cuối, đã chạy lại nhóm bị ảnh hưởng như trên.

- Mobile: log `.expo/navigation-s4/mobile-regression.log`, `navigation-tests.log`, `green-final-session.log`.
- TypeScript: `.expo/navigation-s4/typecheck.log`.
- Lint feature + AppIcon: `.expo/navigation-s4/feature-lint.log`; lint toàn repo `.expo/navigation-s4/full-lint.log` còn baseline 65 errors/5 warnings ngoài phần này.
- Android Hermes export: `.expo/navigation-s4/android-export.log`, bundle 7,2 MB trong `android-export/`.
- Backend: `target/navigation-s4/backend-regression.log`, catalog và OSM importer logs cùng thư mục.
  Kết quả backend cuối: `target/navigation-s4/green-final-backend.log`; RED hardening: `red-strict-values.log`.
- Không thêm migration, không reset/repair Flyway; regression backend kiểm tra cả hai lịch sử Flyway trong DB test cô lập.
- Không đổi hạn mức/ledger/key Geoapify, không chi credit provider trong các test này.

## Điều kiện còn lại để nghiệm thu S4

1. Có ít nhất mẫu dữ liệu thật đã kiểm tra cho từng loại được bật, đúng chiều/phương tiện/phạm vi và còn mới; các loại thiếu nguồn tiếp tục UNKNOWN.
2. Android replay rồi chạy thực có kiểm soát: đỏ đúng số tốc độ, không âm thanh/rung overspeed, biểu tượng/khoảng cách, thứ tự TTS, quyền rung, background/logout và reroute.
3. Kiểm tra nguồn trên đường song song/giao cắt/cầu vượt và phạm vi biển; chưa có road ID chung nên không tuyên bố bảo đảm chính xác toàn quốc.
4. Khi phát hành dữ liệu OSM phái sinh: cung cấp attribution, giấy phép và quyền truy cập dữ liệu theo ODbL; kiểm tra điều khoản public Overpass cho vận hành thương mại.

S5 chỉ được đánh dấu đạt sau khi hoàn thành các điều kiện còn thiếu tương ứng, không đổi BLOCKED thành PASS để chuyển bước.
