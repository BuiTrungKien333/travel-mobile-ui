# Kết quả S0 — dẫn đường Android

Vị trí code hiện đã chuyển về hai repo gốc; các đường dẫn worktree phía dưới là
lịch sử lượt S0. Xem [kết quả S2](ANDROID-NAVIGATION-S2-RESULTS.md) cho vị trí/check mới.

Ngày: **23/11/2026**, múi giờ Asia/Saigon.

Kế hoạch: [ANDROID-NAVIGATION-IMPLEMENTATION-PLAN.md](ANDROID-NAVIGATION-IMPLEMENTATION-PLAN.md).
Danh mục: [ANDROID-NAVIGATION-TEST-CASES.md](ANDROID-NAVIGATION-TEST-CASES.md).

**Kết luận: S0 đã thực hiện một phần; G0 chưa đủ điều kiện hoàn thành. Chưa chuyển
sang implementation navigation S1 và chưa nghiệm thu toàn bộ 101 case.**

## 1. Baseline và nơi làm việc

| Repo | Baseline | Worktree / trạng thái |
| --- | --- | --- |
| Mobile | Remote `refactor/memory` tại `850ae19`, sau fetch; mới hơn working copy ban đầu `d459f8a` hai commit. | `D:/WWW_JAVA/travel-mobile-directions`, branch `codex/navigation-android`. Dùng lại node_modules bằng junction local; không cài/đổi dependency. |
| Backend | `cb3d8e4`, branch `feature/directions`. | `D:/WWW_JAVA/travel-system-directions`. Thay đổi chưa commit trong lượt thực hiện S0. |

Working copy mobile gốc giữ nguyên `.gitignore`, `app.json`, `eas.json` người dùng
đang sửa. Tài liệu kế hoạch/test được mang sang worktree mới. Key Geoapify được lưu
ở `GEOAPIFY_API_KEY` trong file `travel-system/backend/.env` đã được Git ignore;
không ghi key vào báo cáo, fixture, response lỗi hoặc Git.

## 2. Kết quả kiểm tra baseline

| Kiểm tra | Kết quả | Bằng chứng / phạm vi |
| --- | --- | --- |
| Mobile `npm test` | PASS — 429 tests, 0 fail/skip/todo. | Suite có sẵn trên baseline `850ae19`; không phải 429 test navigation mới. |
| Mobile `npm run lint` | FAIL có sẵn — 65 errors, 5 warnings. | Trước thay source mobile; chủ yếu React hook/ref/shared-value rules tại motion/sheet/home và các file khác. Không tắt rule để làm xanh. |
| Mobile `npx tsc --noEmit` | FAIL có sẵn. | TS2882 tại `src/features/trip/components/trip-mapbox-view.web.tsx:3`: side-effect CSS import `mapbox-gl-web/mapbox-gl.css` chưa resolve type. |
| Android device inventory | NOT RUN cho test thiết bị. | Tìm được adb trong Android SDK nhưng `adb devices` không có thiết bị/emulator kết nối. |
| Docker | Có thể chạy PostgreSQL test container. | Engine 29.5.2; Java 21; Maven wrapper. |
| Postman CLI | 1.73.0; `status` không được hỗ trợ trong bản cài thực tế. | Không giả định đã đăng nhập hoặc dùng Context Graph. Orbit search đã chạy nhưng không trả nguồn Geoapify phù hợp; dùng tài liệu vendor chính thức để đối chiếu. |

Log mobile local (không commit): `%TEMP%/wego-navigation-mobile-baseline-tests.log`,
`wego-navigation-mobile-baseline-lint.log`, `wego-navigation-mobile-baseline-types.log`.

## 3. Nguồn tính tuyến: kết quả thật

Đã nhận key theo xác nhận người dùng sẽ dùng gói Free. Probe với tọa độ mẫu công
khai, không lấy vị trí/hành trình cá nhân, không thay đổi plan thanh toán.

- 27 lượt probe Geoapify tổng cộng: 2 lượt thử `lang=vi` trả HTTP 400;
  1 lượt `drive/lang=en` để kiểm cấu trúc; 24 lượt cho 12 cặp xe.
- 24/24 lượt trong bộ 12 cặp trả HTTP 200, đúng `mode` được yêu cầu.
- Dùng `type=balanced`, `optimize_stops=false`,
  `details=instruction_details,route_details,polyline5`, `lang=en` cho bộ 12 cặp.
- Đã nhận metadata maneuver và polyline. Response có `speed_limit` nhưng chưa
  chứng minh nguồn/độ mới/phạm vi pháp lý và tính riêng cho xe máy; chưa bật làm
  giới hạn tốc độ thật trong app.
- Không đo số credits đã tiêu thụ từ console; không suy ra phí bằng HTTP count.
  `route_details` làm tăng credits theo chặng như vendor công bố.

| Tuyến mẫu | Ô tô: mét / giây | Xe máy: mét / giây | Kết luận giới hạn |
| --- | --- | --- | --- |
| Hà Nội — trung tâm | 3500 / 244.21 | 3500 / 244.21 | Hai mode có thể cùng tuyến; chưa đối chiếu điều kiện đường thật. |
| Hà Nội — xuyên đô thị | 6701 / 459.26 | 6701 / 459.26 | Chỉ xác nhận HTTP/structure. |
| Hà Nội — vùng đường song song | 2974 / 227.35 | 2292 / 182.71 | Có khác biệt kết quả giữa mode; chưa chứng minh mọi hạn chế đúng. |
| Hải Phòng | 2836 / 303.34 | 2836 / 303.34 | Chỉ xác nhận HTTP/structure. |
| Huế | 3127 / 239.77 | 3127 / 239.77 | Chỉ xác nhận HTTP/structure. |
| Đà Nẵng — Sơn Trà | 10987 / 760.46 | 10987 / 760.46 | Chỉ xác nhận HTTP/structure. |
| Đà Nẵng — qua sông | 4218 / 247.65 | 4218 / 247.65 | Chỉ xác nhận HTTP/structure. |
| Đà Lạt | 5738 / 324.37 | 5738 / 324.37 | Chỉ xác nhận HTTP/structure. |
| Nha Trang | 4718 / 332.90 | 4139 / 278.99 | Có khác biệt mode; chưa đối chiếu hạn chế độc lập. |
| TP.HCM — trung tâm | 4699 / 369.29 | 4630 / 370.93 | Có khác biệt mode; chưa đối chiếu hạn chế độc lập. |
| TP.HCM — vùng đường song song | 5356 / 306.39 | 5239 / 312.20 | Có khác biệt mode; chưa đối chiếu hạn chế độc lập. |
| Hà Nội → Hải Phòng | 123596 / 4195.73 | 110864 / 4347.03 | Hai mode có tuyến khác nhau; chưa xác nhận hình tuyến và quy định từng đoạn. |

Evidence đã bỏ credentials: [navigation-s0-route-probes.json](navigation-s0-route-probes.json).
Các trường `restrictionIndependentlyVerified` và `speedLimitsVehicleSpecificVerified`
được giữ **false**; không đổi thành true chỉ vì các request pass.

### Phát hiện ảnh hưởng tới thiết kế

Geoapify không nhận `lang=vi` trong danh sách ngôn ngữ routing hiện tại. Vì vậy
không dùng lời tiếng Anh làm lời dẫn tiếng Việt. Nếu chọn nguồn này, S1 cần lấy
mã maneuver/tên đường/exit và S2 viết formatter tiếng Việt có test cho từng maneuver
được hỗ trợ; maneuver lạ phải báo thiếu dữ liệu, không bịa hướng dẫn.

`balanced` là cân bằng thời gian/chi phí/khoảng cách, không phải một cam kết API
"fastest" tuyệt đối. Việc chọn phương án thời gian nhỏ nhất chỉ thực hiện trong
các phương án hợp lệ đã lấy được và cần test; không quảng cáo có giao thông live.

Nguồn: [routing parameters](https://apidocs.geoapify.com/docs/routing/),
[pricing](https://www.geoapify.com/pricing/),
[terms](https://www.geoapify.com/terms-and-conditions/).

## 4. Cảnh báo, license và quota: chưa đạt gate

| Hạng mục | Trạng thái | Bằng chứng / việc còn lại |
| --- | --- | --- |
| Ô tô/xe máy và maneuver metadata | Có bằng chứng cấu trúc thật; chưa nghiệm thu độ đúng tuyến. | 12 cặp response; còn đối chiếu hạn chế độc lập và từng chặng/điểm nối. |
| Tiếng Việt trực tiếp từ routing | Không được hỗ trợ qua `lang=vi`. | Hai HTTP 400 và danh sách ngôn ngữ chính thức; dùng formatter metadata nếu tiếp tục nguồn này. |
| Giới hạn tốc độ riêng từng xe, hướng và hiệu lực | BLOCKED cho nghiệm thu FR-08. | Raw `speed_limit` chưa đủ căn cứ; không dùng tốc độ ETA/max_speed để điền. |
| Camera tốc độ/đèn đỏ, vật cản, đường sửa | BLOCKED cho nghiệm thu FR-10. | Chưa chọn được dataset miễn phí đủ provenance/freshness/phạm vi. |
| OSM sampling | BLOCKED — không có kết luận độ phủ. | Ba request Overpass cho bounding box Hà Nội/Đà Nẵng/TP.HCM bị HTTP 406. Không suy ra dữ liệu OSM trống. |
| Attribution/license/cache | Đã đọc nguồn chính thức, chưa đóng toàn gate. | Free plan yêu cầu Geoapify/OSM attribution; còn kiểm cách lưu dữ liệu, renderer/offline và các nguồn bổ sung đúng điều khoản. |
| Chống phát sinh phí | BLOCKED cho kết luận end-to-end FR-12. | Người dùng xác nhận Free; chưa kiểm hard cap/account usage và mọi request maps/offline do SDK phát ra. Terms có điều khoản về vượt hạn mức; không coi backend counter là bảo đảm toàn tài khoản. |

Không kích hoạt camera/biển giả, không dùng public Overpass để truy vấn cho mỗi fix
GPS người dùng. Nếu chưa đạt nguồn thì UI sau này phải unknown, nhưng không vì vậy
mà đánh dấu yêu cầu cảnh báo đã hoàn thành.

## 5. Flyway: test trước sửa code và kết quả

### RED — đã tái hiện đúng lỗi

Hai test mới được viết trước khôi phục source/config:

1. `recordedCatalogMigrationsAreResolvedWithoutRewritingHistory`: kỳ vọng
   SUCCESS, thực tế V25/V26 là FUTURE_SUCCESS.
2. `unknownCatalogChecksumStillFailsValidation`: kỳ vọng checksum sai bị từ chối,
   thực tế không có exception vì migration chưa được resolve.

Lệnh RED (backend):

```powershell
.\mvnw.cmd '-Dapi.version=1.44' '-Dtest=FlywayHistoryConfigurationTest#recordedCatalogMigrationsAreResolvedWithoutRewritingHistory+unknownCatalogChecksumStillFailsValidation' test
```

Kết quả: **2 tests, 2 failures, 0 errors/skip**. Log local:
`backend/target/navigation-s0-flyway-red.log`. Đây là assertion failure của hành vi,
không phải lỗi thiếu Docker/dependency/import.

### Implementation tối thiểu

- Khôi phục nguyên byte hai Java migration và hai JSON từ recovery local.
- CRC32 V25 = **-1526114177**; V26 = **355063705**, đúng bản ghi database.
- V1 có 104 place; V2 có 12.622 place trong tài nguyên phục hồi. Đây là tourism
  catalog đã tồn tại, không phải dataset biển/camera và không được coi là dữ liệu cảnh báo.
- Chỉ thêm location `db/catalog` cho legacy development database có bản ghi script
  V25/V26 đã phát hành. Không tự import catalog vào database mới/canonical.
- Profile production giữ nguyên; checksum lạ vẫn fail; Git không normalize byte
  JSON. Không thêm migration production mới.

### GREEN và kiểm chứng bổ sung

- Hai test trên + các test lịch sử/fresh DB/V11 upgrade: **10 tests PASS**.
- Bổ sung fixture V27 trong thư mục test tạm: thêm migration kế tiếp phải thành
  công, giữ fingerprint lịch sử và số media. Fixture dùng history V25/V26 ghi nhận
  để kiểm validation; không giả rằng đã chạy lại toàn bộ import tourism trên clone.
- Validate database local qua JDBC `default_transaction_read_only=on`: **27 entries
  validate, không còn V25/V26 future**. Không migrate/repair/clean hay rewrite history.
- Full backend regression: **539 tests PASS, 0 failures/errors/skip**, sau khi thêm
  kiểm tra V27. Thời gian Maven 2 phút 21 giây; đây là suite backend hiện có cộng
  test lịch sử, không phải toàn bộ 101 case navigation đã được triển khai.

Lệnh GREEN:

```powershell
.\mvnw.cmd '-Dapi.version=1.44' '-Dtest=FlywayHistoryConfigurationTest,TravelBackendApplicationTests' test
.\mvnw.cmd '-Dapi.version=1.44' test
```

Log local: `backend/target/navigation-s0-flyway-green.log`,
`backend/target/navigation-s0-backend-regression.log`. Source/test chính:
`backend/src/main/java/com/travel/config/FlywayHistoryConfiguration.java`,
`backend/src/test/java/com/travel/config/FlywayHistoryConfigurationTest.java`.

## 6. Ánh xạ test case đã động tới

| Case | Trạng thái toàn case | Phần đã kiểm / phần còn thiếu |
| --- | --- | --- |
| SRC-01 | BLOCKED | 24 HTTP/structure probes pass; đối chiếu hạn chế độc lập chưa đủ. |
| SRC-02 | BLOCKED | Có speed_limit raw; chưa xác minh riêng vehicle/hiệu lực hoặc đủ các loại event. |
| SRC-03 | BLOCKED | Đọc docs/terms; chưa hoàn tất quyền cache/offline, toàn SDK và hard cap account. |
| SRC-04 | NOT RUN | Chưa viết importer cảnh báo; không tính catalog tourism là importer này. |
| SRC-05 | BLOCKED | Đã ghi nguồn còn thiếu; UI/contract unknown của navigation chưa triển khai. |
| DB-01 | NOT RUN cho schema navigation | Fresh canonical baseline pass; chưa có migration navigation mới. |
| DB-02 | NOT RUN cho schema navigation | V11 upgrade/checksums baseline pass; chưa thêm schema navigation. |
| DB-03 | BLOCKED một phần | Source/checksum và bước version tiếp theo trong fixture pass; chưa migrate một clone đủ dữ liệu local. |
| DB-04 | PASS cho lát cắt S0 | Checksum V4 và catalog sai đều bị từ chối; config prod không kích hoạt compatibility. |
| DEVICE-01…06 | NOT RUN | Không có thiết bị kết nối, chưa có tính năng navigation để nghiệm thu. |
| Các case còn lại | NOT RUN | Chưa triển khai/chạy; không suy PASS từ baseline suite. |

## 7. Việc tiếp theo tại thời điểm chốt S0

Cập nhật sau S0: [ANDROID-NAVIGATION-S1-RESULTS.md](ANDROID-NAVIGATION-S1-RESULTS.md)
ghi nhận backend contract, migration ledger và các test mới. Các trạng thái trong
báo cáo S0 là lịch sử, không phản ánh thay cho kết quả S1.

1. Hoàn tất G0: đối chiếu tuyến độc lập, chốt nguồn/unknown cho từng loại dữ liệu,
   xác minh quota/license và kế hoạch xử lý baseline lint/TypeScript.
2. S1 bắt đầu bằng contract fixture và test API/vehicle/order/quota trước code.
   Formatter tiếng Việt sẽ dùng maneuver metadata thay `lang=vi`.
3. Chưa mở endpoint navigation cho dùng thật hoặc khẳng định free end-to-end khi
   các điều kiện source/quota chưa được chứng minh. Không bỏ các gate chỉ để đi nhanh.
