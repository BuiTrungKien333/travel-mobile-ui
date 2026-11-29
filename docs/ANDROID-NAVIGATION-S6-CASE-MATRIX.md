# S6 — ma trận 101 test case

Baseline 24/11/2026, cập nhật UI/emulator 25/11/2026. Đây là trạng thái toàn case trong phạm vi đã có bằng chứng, không phải đếm tên test.

PASS chỉ áp dụng lớp/fixture ghi trong cột bằng chứng. PARTIAL có phần đã chạy nhưng thiếu lớp/điều kiện; BLOCKED có gate chưa đạt; NOT RUN chưa thực thi. S6 chưa đủ điều kiện phát hành.

Báo cáo chính: [S6](ANDROID-NAVIGATION-S6-RESULTS.md). Đặc tả gốc: [101 case](ANDROID-NAVIGATION-TEST-CASES.md). Bằng chứng lịch sử: [S1](ANDROID-NAVIGATION-S1-RESULTS.md), [S2–S3](ANDROID-NAVIGATION-S2-S3-RECHECK.md), [S4](ANDROID-NAVIGATION-S4-ANDROID-RECHECK.md), [S5](ANDROID-NAVIGATION-S5-RESULTS.md).

Giao diện và release mới: [UI theo ảnh mẫu, ngày 25/11](ANDROID-NAVIGATION-UI-RESULTS.md). Soak/auth smoke 24/11 không tự áp dụng cho APK mới.

| ID | Yêu cầu | Lớp | Trạng thái | Bằng chứng và giới hạn |
|---|---|---|---|---|
| AUTH-01 | FR-01 | P0 I+D | PASS | Backend 401 trước provider; production-entry smoke có JS bundle byte-identical APK chính: quick/trip deep link không đăng nhập về login, không có controls dẫn đường, quyền GPS chưa cấp. |
| AUTH-02 | FR-01, FR-14 | P0 I+D | PARTIAL | Backend auth/ownership và mobile session tests; release QA dùng identity giả lập, chưa thay cho login/token expiry thật trên release. |
| AUTH-03 | FR-01 | P0 I | PASS | Backend auth/ownership và mobile session tests; release QA dùng identity giả lập, chưa thay cho login/token expiry thật trên release. |
| AUTH-04 | FR-01 | P0 I | PASS | Backend auth/ownership và mobile session tests; release QA dùng identity giả lập, chưa thay cho login/token expiry thật trên release. |
| FLOW-01 | FR-02, FR-04 | P0 I+D | PARTIAL | Unit/UI + Android debug S2–S3 có bằng chứng; release QA chỉ kiểm controller/Guidance, không phải hai entry point production đầy đủ. |
| FLOW-02 | FR-02 | P0 I+D | PARTIAL | Unit/UI + Android debug S2–S3 có bằng chứng; release QA chỉ kiểm controller/Guidance, không phải hai entry point production đầy đủ. |
| FLOW-03 | FR-02 | P1 D | PARTIAL | Unit/UI + Android debug S2–S3 có bằng chứng; release QA chỉ kiểm controller/Guidance, không phải hai entry point production đầy đủ. |
| FLOW-04 | FR-03 | P0 I+D | PARTIAL | Unit/UI + Android debug S2–S3 có bằng chứng; release QA chỉ kiểm controller/Guidance, không phải hai entry point production đầy đủ. |
| FLOW-05 | FR-02, FR-17 | P0 I+D | PARTIAL | Unit/UI + Android debug S2–S3 có bằng chứng; release QA chỉ kiểm controller/Guidance, không phải hai entry point production đầy đủ. |
| FLOW-06 | FR-02 | P1 I+D | PARTIAL | Unit/UI + Android debug S2–S3 có bằng chứng; release QA chỉ kiểm controller/Guidance, không phải hai entry point production đầy đủ. |
| ROUTE-01 | FR-04 | P0 U+I | PASS | Backend routing/contract + navigation-contract/progress regression; phạm vi provider fixtures, không chứng nhận hạn chế giao thông ngoài thực địa. |
| ROUTE-02 | FR-04 | P0 U | PASS | Backend routing/contract + navigation-contract/progress regression; phạm vi provider fixtures, không chứng nhận hạn chế giao thông ngoài thực địa. |
| ROUTE-03 | FR-04 | P1 U | PASS | Backend routing/contract + navigation-contract/progress regression; phạm vi provider fixtures, không chứng nhận hạn chế giao thông ngoài thực địa. |
| ROUTE-04 | FR-03, FR-04 | P0 U+I | BLOCKED | Mode mismatch đã bị loại trong test; chưa có đối chiếu độc lập đường hạn chế phương tiện (SRC-01). |
| ROUTE-05 | FR-04, FR-15 | P0 U+I | PASS | Backend routing/contract + navigation-contract/progress regression; phạm vi provider fixtures, không chứng nhận hạn chế giao thông ngoài thực địa. |
| ROUTE-06 | FR-03 | P0 I+D | PARTIAL | Backend routing/contract + navigation-contract/progress regression; phạm vi provider fixtures, không chứng nhận hạn chế giao thông ngoài thực địa. |
| ROUTE-07 | FR-04 | P0 U+I | PASS | Backend routing/contract + navigation-contract/progress regression; phạm vi provider fixtures, không chứng nhận hạn chế giao thông ngoài thực địa. |
| ROUTE-08 | FR-04, FR-07 | P0 U+I | PASS | Backend routing/contract + navigation-contract/progress regression; phạm vi provider fixtures, không chứng nhận hạn chế giao thông ngoài thực địa. |
| GPS-01 | FR-05 | P0 D | PARTIAL | Navigation-location/session tests; S4/S5 native replay và S6 native GPS. Camera/Mapbox và đường song song ngoài thực địa còn thiếu. |
| GPS-02 | FR-05, FR-17 | P0 D | PARTIAL | Navigation-location/session tests; S4/S5 native replay và S6 native GPS. Camera/Mapbox và đường song song ngoài thực địa còn thiếu. |
| GPS-03 | FR-05 | P0 U+D | PARTIAL | Navigation-location/session tests; S4/S5 native replay và S6 native GPS. Camera/Mapbox và đường song song ngoài thực địa còn thiếu. |
| GPS-04 | FR-05, FR-09 | P0 U+D | PARTIAL | Navigation-location/session tests; S4/S5 native replay và S6 native GPS. Camera/Mapbox và đường song song ngoài thực địa còn thiếu. |
| GPS-05 | FR-05, FR-06 | P0 U+D | PARTIAL | Navigation-location/session tests; S4/S5 native replay và S6 native GPS. Camera/Mapbox và đường song song ngoài thực địa còn thiếu. |
| GPS-06 | FR-05 | P1 U+D | PARTIAL | Navigation-location/session tests; S4/S5 native replay và S6 native GPS. Camera/Mapbox và đường song song ngoài thực địa còn thiếu. |
| LIFE-01 | FR-13 | P0 I+D | PARTIAL | Session/progress/native tests; S6 release có start/stop và AppState. Auth integration, lock-screen/audio thật chưa đủ toàn case. |
| LIFE-02 | FR-13 | P0 I+D | PARTIAL | Session/progress/native tests; S6 release có start/stop và AppState. Auth integration, lock-screen/audio thật chưa đủ toàn case. |
| LIFE-03 | FR-13, FR-14 | P0 I+D | PARTIAL | Session/progress/native tests; S6 release có start/stop và AppState. Auth integration, lock-screen/audio thật chưa đủ toàn case. |
| LIFE-04 | FR-13 | P1 I+D | PARTIAL | Session/progress/native tests; S6 release có start/stop và AppState. Auth integration, lock-screen/audio thật chưa đủ toàn case. |
| REROUTE-01 | FR-06 | P0 U+I+D | PARTIAL | Navigation-progress tests + S2–S3 Android debug replay; release soak không gọi provider/reroute online thật. |
| REROUTE-02 | FR-06 | P0 U | PARTIAL | Navigation-progress tests + S2–S3 Android debug replay; release soak không gọi provider/reroute online thật. |
| REROUTE-03 | FR-06, FR-12 | P0 U+I | PARTIAL | Navigation-progress tests + S2–S3 Android debug replay; release soak không gọi provider/reroute online thật. |
| REROUTE-04 | FR-06 | P0 I | PARTIAL | Navigation-progress tests + S2–S3 Android debug replay; release soak không gọi provider/reroute online thật. |
| REROUTE-05 | FR-06, FR-11 | P0 I+D | PARTIAL | Navigation-progress tests + S2–S3 Android debug replay; release soak không gọi provider/reroute online thật. |
| REROUTE-06 | FR-06, FR-12 | P0 I+D | PARTIAL | Navigation-progress tests + S2–S3 Android debug replay; release soak không gọi provider/reroute online thật. |
| ARRIVE-01 | FR-07 | P0 U+D | PARTIAL | Navigation-progress + Android debug S2–S3; S6 release fixture kiểm arrival và double-tap next offline, chưa đủ tuyến thật release. |
| ARRIVE-02 | FR-07, FR-15 | P0 I+D | PARTIAL | Navigation-progress + Android debug S2–S3; S6 release fixture kiểm arrival và double-tap next offline, chưa đủ tuyến thật release. |
| ARRIVE-03 | FR-07 | P0 I+D | PARTIAL | Navigation-progress + Android debug S2–S3; S6 release fixture kiểm arrival và double-tap next offline, chưa đủ tuyến thật release. |
| ARRIVE-04 | FR-07 | P0 U+D | PARTIAL | Navigation-progress + Android debug S2–S3; S6 release fixture kiểm arrival và double-tap next offline, chưa đủ tuyến thật release. |
| SPEED-01 | FR-08, FR-09 | P0 U+D | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| SPEED-02 | FR-09 | P0 U+I+D | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| SPEED-03 | FR-09 | P0 U | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| SPEED-04 | FR-08, FR-09 | P0 U+D | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| SPEED-05 | FR-03, FR-08 | P0 U+I | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| SPEED-06 | FR-08 | P0 U+I+D | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| SPEED-07 | FR-08 | P0 U+I | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| SPEED-08 | FR-08, FR-16 | P0 U+I | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| SPEED-09 | FR-08, FR-13 | P0 U+I | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| SPEED-10 | FR-08 | P0 U+I | PARTIAL | Safety/session/UI tests và 12 ca native S4 fixture. Không có catalog production đã duyệt; không chứng nhận giới hạn pháp lý tại tọa độ. |
| EVENT-01 | FR-10, FR-16 | P0 U+I+D | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| EVENT-02 | FR-10 | P0 U | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| EVENT-03 | FR-03, FR-10 | P0 U+I | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| EVENT-04 | FR-10 | P1 U+D | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| EVENT-05 | FR-10 | P0 U+I | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| EVENT-06 | FR-10 | P1 U+I+D | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| EVENT-07 | FR-10, FR-16 | P0 U+I | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| EVENT-08 | FR-10 | P1 I+D | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| EVENT-09 | FR-10, FR-13 | P0 I+D | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| EVENT-10 | FR-10, FR-16 | P0 I+D+S | PARTIAL | Safety/session/UI tests và S4 native fixture; nguồn thật, âm thanh/Bluetooth và toàn bộ hướng/đường ngoài thực địa còn thiếu. |
| OFF-01 | FR-11 | P0 I+D | BLOCKED | Có local route/instructions, nhưng tải style/glyph/tile thật vẫn khóa; không nghiệm thu bản đồ offline đầy đủ. |
| OFF-02 | FR-11 | P0 I+D | PARTIAL | S5 cache/adapter tests, 9 ca native fixture; S6 release offline controller. Map ports vẫn fake/gated trong QA; không chứng minh tile đã tải. |
| OFF-03 | FR-11 | P0 I+D | PARTIAL | S5 cache/adapter tests, 9 ca native fixture; S6 release offline controller. Map ports vẫn fake/gated trong QA; không chứng minh tile đã tải. |
| OFF-04 | FR-11, FR-16 | P0 U+I+D | PARTIAL | S5 cache/adapter tests, 9 ca native fixture; S6 release offline controller. Map ports vẫn fake/gated trong QA; không chứng minh tile đã tải. |
| OFF-05 | FR-11, FR-17 | P1 I+D | PARTIAL | S5 cache/adapter tests, 9 ca native fixture; S6 release offline controller. Map ports vẫn fake/gated trong QA; không chứng minh tile đã tải. |
| OFF-06 | FR-11, FR-14 | P0 I+D | PARTIAL | S5 cache/adapter tests, 9 ca native fixture; S6 release offline controller. Map ports vẫn fake/gated trong QA; không chứng minh tile đã tải. |
| OFF-07 | FR-11 | P1 I+D | PARTIAL | Response cũ/cooldown/manual retry có test; không có nghiệm thu tự reconnect/reroute và cảnh báo trên release với mạng/provider thật. |
| OFF-08 | FR-11 | P1 I+D | PARTIAL | S5 cache/adapter tests, 9 ca native fixture; S6 release offline controller. Map ports vẫn fake/gated trong QA; không chứng minh tile đã tải. |
| COST-01 | FR-12 | P0 U+I | PARTIAL | PostgreSQL ledger/concurrency/failure tests PASS; native release không gọi routing/search. Chưa đủ account/SDK và toàn bộ quota UI release. |
| COST-02 | FR-12 | P0 I+D | PARTIAL | PostgreSQL ledger/concurrency/failure tests PASS; native release không gọi routing/search. Chưa đủ account/SDK và toàn bộ quota UI release. |
| COST-03 | FR-12 | P0 I | PARTIAL | PostgreSQL ledger/concurrency/failure tests PASS; native release không gọi routing/search. Chưa đủ account/SDK và toàn bộ quota UI release. |
| COST-04 | FR-12 | P0 I | PARTIAL | PostgreSQL ledger/concurrency/failure tests PASS; native release không gọi routing/search. Chưa đủ account/SDK và toàn bộ quota UI release. |
| COST-05 | FR-12 | P0 I+D | PARTIAL | PostgreSQL ledger/concurrency/failure tests PASS; native release không gọi routing/search. Chưa đủ account/SDK và toàn bộ quota UI release. |
| COST-06 | FR-12 | P0 S+D | BLOCKED | Không có bằng chứng hard cap/no overage cho toàn routing/search/maps/offline của tài khoản; không bật tải tile. |
| API-01 | FR-01, FR-02 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| API-02 | FR-03, FR-15 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| API-03 | FR-01 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| API-04 | FR-05 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| API-05 | FR-06 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| API-06 | FR-08, FR-16 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| API-07 | FR-12 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| API-08 | FR-14 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| API-09 | FR-06, FR-15 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| API-10 | FR-04, FR-15 | P0 I | PASS | NavigationRoutingIntegrationTest, NavigationBudgetIntegrationTest, SafetyCatalog và regression backend PASS; upstream giả lập/recorded, DB tạm. |
| SRC-01 | FR-03, FR-16 | P0 S | BLOCKED | 24 structure probes trước đây không thay 12 cặp tuyến có đối chiếu hạn chế giao thông độc lập. |
| SRC-02 | FR-08, FR-10, FR-16 | P0 S | BLOCKED | 367 ứng viên OSM chưa được duyệt; chưa chứng minh camera/biển/hazard đúng chiều/xe và còn hiệu lực. |
| SRC-03 | FR-11, FR-12, FR-16 | P0 S | BLOCKED | Đã sửa liên kết Geoapify và giữ OSM attribution; quyền Maps/offline, account cap và nghĩa vụ phân phối còn cần xác nhận. |
| SRC-04 | FR-16 | P0 U+I | PARTIAL | Importer giữ ID và catalog loại ID trùng; rút dữ liệu/push thu hồi offline và quản lý snapshot cũ chưa được nghiệm thu đầy đủ. |
| SRC-05 | FR-08, FR-10, FR-16 | P0 S+I | PASS | Fail closed/UNKNOWN và giới hạn dữ liệu được thể hiện, công bố BLOCKED đúng; PASS chính sách, không có nghĩa dữ liệu cảnh báo đã phủ. |
| DB-01 | FR-15 | P0 I | PASS | Flyway/app/seed tests trên PostgreSQL tạm và bằng chứng canonical/legacy S1; không thay validation/migration production. |
| DB-02 | FR-15 | P0 I | PASS | Flyway/app/seed tests trên PostgreSQL tạm và bằng chứng canonical/legacy S1; không thay validation/migration production. |
| DB-03 | FR-15 | P0 I | PASS | Flyway/app/seed tests trên PostgreSQL tạm và bằng chứng canonical/legacy S1; không thay validation/migration production. |
| DB-04 | FR-15 | P0 I | PASS | Flyway/app/seed tests trên PostgreSQL tạm và bằng chứng canonical/legacy S1; không thay validation/migration production. |
| PRIV-01 | FR-14 | P0 I+D | PARTIAL | Auth/cache/backend error tests và kiểm APK có giới hạn; QA identity không phải đổi tài khoản thật, chưa đánh giá toàn bộ telemetry SDK. |
| PRIV-02 | FR-14 | P0 I | PARTIAL | Auth/cache/backend error tests và kiểm APK có giới hạn; QA identity không phải đổi tài khoản thật, chưa đánh giá toàn bộ telemetry SDK. |
| PRIV-03 | FR-14 | P0 I+D | PARTIAL | Auth/cache/backend error tests và kiểm APK có giới hạn; QA identity không phải đổi tài khoản thật, chưa đánh giá toàn bộ telemetry SDK. |
| PRIV-04 | FR-14, FR-16 | P0 I | PARTIAL | Auth/cache/backend error tests và kiểm APK có giới hạn; QA identity không phải đổi tài khoản thật, chưa đánh giá toàn bộ telemetry SDK. |
| DEVICE-01 | FR-05, FR-17 | P0 D | PARTIAL | Release Hermes fixture kiểm flow/controller; native GPS chạy riêng trong soak. Chưa có tuyến thật/provider/map release được kiểm độc lập. |
| DEVICE-02 | FR-10, FR-17 | P1 D | PARTIAL | Release QA 25/11 có callback TTS native hoàn tất và yêu cầu rung 180 ms; chưa nghiệm thu nghe loa/tai nghe, Bluetooth, volume/mute và cảm nhận rung ngoài phần cứng. |
| DEVICE-03 | FR-11, FR-17 | P0 D | BLOCKED | Tile/style offline thật chưa bật do COST-06; QA không render Mapbox và không hứa bản đồ đầy đủ. |
| DEVICE-04 | FR-17 | P1 D | PARTIAL | UI mới 25/11 kiểm font 100%/150%, khoảng 366 dp và hierarchy thật; TalkBack đã bind/touch exploration và quan sát focus native. Chưa nghiệm thu reader/gesture mọi controls và trạng thái. |
| DEVICE-05 | FR-05, FR-13, FR-17 | P1 D | PARTIAL | APK 24/11: native GPS soak 30m03s/60 mẫu/1.509 callback PASS; watcher 43/43, peak 1, provider 0. UI/Mapbox 25/11 kiểm riêng, chưa có soak full-map mới hoặc pin phần cứng. |
| DEVICE-06 | FR-15, FR-17 | P0 I+D | PARTIAL | 549 mobile ngày 25/11, 583 backend Java 21 ngày 24/11; TypeScript/feature lint và release build PASS. Còn 65 lỗi/5 cảnh báo lint baseline và production release E2E đầy đủ. |

Tổng: PASS 24; PARTIAL 70; BLOCKED 7. Các số là ma trận lớp/điều kiện, không được quảng cáo là tỷ lệ hoàn thành tính năng.
