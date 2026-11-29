# Kết quả S1 — backend contract dẫn đường

Ngày thực hiện: **23/11/2026**. Kế hoạch: [ANDROID-NAVIGATION-IMPLEMENTATION-PLAN.md](ANDROID-NAVIGATION-IMPLEMENTATION-PLAN.md).

**Đã triển khai và kiểm thử lát cắt backend S1. Chưa nghiệm thu toàn bộ giai đoạn
S1 hoặc tính năng Android:** G0 về nguồn dữ liệu, hạn chế phương tiện, license và
chi phí toàn hệ thống còn thiếu bằng chứng. Navigation mặc định tắt; bật riêng
trong môi trường test. Báo cáo S0 giữ nguyên giá trị lịch sử, không thay bằng
kết quả mô phỏng của S1.

## 1. Thay đổi đã làm

Backend nằm tại `D:/WWW_JAVA/travel-system`, branch `feature/directions`.
Repo mobile tài liệu nằm tại `D:/WWW_JAVA/travel-mobile-ui`, branch
`refactor/memory`. Thay đổi S0/S1 hiện chưa commit/push. Các lượt test S1 dưới đây là lịch sử trước khi chuyển; xem báo cáo S2 cho kết quả tại repo gốc. Không thay các file
cấu hình mobile người dùng đang sửa trong repo gốc.

- Thêm `POST /api/v1/navigation/routes` cho quick route và lịch trình đã lưu;
  `GET /api/v1/navigation/places` cho tìm địa điểm. Cả hai yêu cầu JWT.
- Xe máy dùng `motorcycle`, ô tô dùng `drive`. Không đổi mode âm thầm. Giữ thứ tự
  điểm; chọn ETA thấp hơn trong hai candidate `balanced`/`short`, bằng ETA chọn
  khoảng cách thấp hơn. Không cam kết tuyến nhanh nhất toàn mạng hoặc live traffic.
- Trip lấy điểm từ lịch phía server, kiểm tra owner và snapshot trước/sau provider
  I/O. Reroute có thể truyền GPS hiện tại và suffix điểm còn lại. Chưa có bộ phát
  hiện lệch đường trên mobile; không tự check-in hay sửa lịch.
- Response có route ID, thời điểm tạo, vehicle, ordered waypoints, legs, geometry,
  metrics và maneuver metadata. Index của step thuộc từng leg. Dùng `lang=en` để
  lấy metadata; formatter tiếng Việt thuộc S2. Segment không có instruction giữ
  maneuver null; không tự tạo hướng rẽ.
- Kiểm tra shape, mode, country, order, metrics, geometry/index và điểm đầu/cuối
  mỗi chặng (sai lệch snap tối đa 250 m). Lỗi provider được chuẩn hóa, không trả
  raw URL/key/body. Timeout không tự retry và không tự hoàn quota chưa chắc chắn.
- `speedLimits` và `roadAlerts` là `UNKNOWN`. Không dùng raw `speed_limit` làm giới
  hạn pháp lý cho xe máy/ô tô; chưa có catalog camera/vật cản/đường sửa.
- Bộ đếm PostgreSQL lưu reservation theo cửa sổ 24 giờ, khóa nguyên tử khi có
  request đồng thời. Giữ chỗ cho cả hai call và chi phí theo số leg/details; thiếu
  config, store lỗi hoặc hết ngân sách thì chặn trước provider. Không giữ DB
  connection/transaction trong lúc HTTP chờ upstream.
- Thêm schema ledger qua canonical V20 / legacy V27. Không sửa checksum migration
  đã phát hành. API cũ và enum settings lịch trình cũ giữ nguyên ở lát cắt này.

Hợp đồng chi tiết: `D:/WWW_JAVA/travel-system/backend/docs/NAVIGATION_API.md`.
S1 không gọi Geoapify thật và không tiêu thêm quota provider; fixture lấy từ S0.

## 2. Test trước code và bằng chứng chạy

| Lượt | Kết quả đã quan sát | Log local, dưới `backend/target/` |
| --- | --- | --- |
| RED contract trước implementation | Hai test thất bại bằng assertion: endpoint trả 404 thay vì 200/400. Không dùng lỗi compile làm RED. | `navigation-s1-red.log` |
| RED kiểm tra biên sau khi thêm test trước sửa parser | Hai test thất bại: fixture thật bị từ chối; geometry thuộc đích khác lại được chấp nhận. | `navigation-s1-boundary-red.log` |
| GREEN lát cắt | 37 test thuộc navigation, budget, Flyway và application PASS. | `navigation-s1-green-final.log` |
| Bổ sung kiểm tra biên Java 21 | 31 test navigation/budget PASS, gồm tie tuyệt đối, non-finite, metric/index/maneuver lỗi và upstream 401/403/404. | `navigation-s1-boundary-final-java21.log` |
| HTTP backend → Postman simulation | Một smoke test PASS; collection 3 request, 6 assertion, 0 failure. Simulation ghi nhận 4 call upstream HTTP 200. | `navigation-s1-simulation.log`, `navigation-s1-postman.log` |
| Regression cuối bằng Java 21.0.10, sau bổ sung kiểm tra biên | **570 test, 0 failure, 0 error, 0 skipped; BUILD SUCCESS.** | `navigation-s1-regression-final-java21.log` |
| Clone legacy có dữ liệu | Chỉ migrate V27, validate 28 history entries; bảo toàn 23 bảng và 27 history rows cũ. | `navigation-s1-clone.log` |

Parser đã sửa theo bằng chứng: Geoapify route details có thể để khoảng trống index
nhỏ trước step đến đích, nên kiểm tra index tăng hợp lệ thay vì bắt liền tuyệt đối;
geometry phải kết thúc gần waypoint tương ứng, không chỉ tin metadata waypoint.

Regression cuối chạy rõ `JAVA_HOME` Java 21. Các lượt chọn lọc/simulation trước đó
dùng JAVA_HOME Java 25 của máy với target compile 21; không gọi các lượt đó là
runtime Java 21. Bộ regression cuối gồm smoke HTTP trực tiếp tới backend nhúng.

```powershell
Set-Location D:/WWW_JAVA/travel-system/backend
$env:JAVA_HOME='C:/Program Files/Java/jdk-21.0.10'
.\mvnw.cmd '-Dapi.version=1.44' test
```

Các integration test dùng PostgreSQL 17 Testcontainers, auth/filter thật và HTTP
upstream cục bộ. Fake key/JWT chỉ phục vụ test; environment Postman chứa JWT test
tạm được xóa sau run. Không publish lên Postman cloud, không nâng CLI/gói dịch vụ.

Simulation chạy từ root backend repo:

```powershell
postman simulation run postman/simulations/navigation-s1.sim.yaml --port 18765 --no-history --output ndjson
```

Ở terminal khác chạy từ thư mục `backend`:

```powershell
.\mvnw.cmd '-Dapi.version=1.44' '-Dnavigation.simulation-url=http://127.0.0.1:18765/geoapify' '-Dtest=NavigationRoutingIntegrationTest#API_01_contractRoundTripWithConfiguredUpstream' test
```

Mock chỉ chấp nhận mẫu ô tô Hà Nội công khai đã ghi nhận; không giả làm routing
engine toàn Việt Nam. Process simulation đã dừng sau kiểm thử.

## 3. Flyway và dữ liệu local

Nguồn local PostgreSQL 18.4 chỉ được đọc bằng `pg_dump` với session read-only.
Bản sao được restore vào PostgreSQL 17.11 container riêng, port loopback ngẫu
nhiên. Bỏ token/nội dung cá nhân trên bản sao trước khi chụp snapshot so sánh.
Không chạy migrate/repair/clean trên database gốc.

Flyway nhận đúng legacy V4, lexical RAG và source Java catalog V25/V26 đã khôi phục.
Sau V27, hash đầy đủ từng dòng và số dòng của cả 23 bảng có trước migration không
đổi; 27 dòng history cũ không đổi. Container và dump tạm đã xóa. Test cũng kiểm
tra fresh canonical lên V20, nâng canonical V11 lên V20 và từ chối checksum sai.

**Database gốc hiện còn V27 pending.** Khi khởi động backend bằng code mới với
Flyway bật, V27 sẽ được áp dụng bình thường. Database production chưa kiểm tra.

## 4. Ánh xạ test case — không suy rộng phần chưa chạy

| Case | Kết quả của lát cắt này | Phần còn thiếu để nghiệm thu toàn case |
| --- | --- | --- |
| AUTH-01, API-01 | PASS backend | Hai entry point, session và UI Android chưa triển khai. |
| API-02 | PASS regression cũ và mode mới trên API mới | Settings/luồng chọn xe máy trên mobile thuộc bước sau. |
| API-03 | PASS thiếu mode/origin/đích, mode lạ, ngoài miền, quá số điểm, NaN/Infinity | Device/client schema thuộc bước sau. |
| API-04 | PASS fixture thật, geometry hỏng/sai đích, index ngoài miền/phân số, metric và maneuver lỗi | Test không phải chứng minh mọi tổ hợp payload provider đều đã được sinh thử. |
| API-05 | PASS | Test xác nhận không giữ connection khi provider chờ. |
| API-06 | PASS backend | UNKNOWN không trở thành dữ liệu pháp lý; UI thiếu dữ liệu thuộc S2/S4. |
| API-07 | PASS timeout, 5xx, provider 401/403/404/429 và config/quota store lỗi | HTTP 404 kiểm mapping không có tài nguyên; không khẳng định đã thử mọi body/status của vendor. |
| API-08…10 | PASS cho trip owner/snapshot và không sửa visit | Không có API event/routeId lưu server để kiểm quyền ở S1. |
| ROUTE-01…02 | PASS | Không thay bằng kiểm chứng hạn chế giao thông thực tế. |
| ROUTE-03 | PASS | Tie tuyệt đối giữ candidate đầu, kiểm qua hai request liên tiếp. |
| ROUTE-04, ROUTE-06 | PASS kiểm tra mode/no fallback phía backend | Hạn chế xe máy trên đường thật và Android còn BLOCKED/NOT RUN. |
| ROUTE-05 | PASS | Provider đảo waypoint bị từ chối. |
| ROUTE-07 | PASS backend | Có test metric âm/NaN/Infinity, tổng leg lệch và index/geometry sai. |
| ROUTE-08 | PASS bảo toàn quick A → B → A và trip suffix | Dẫn từng leg/arrival trên Android chưa chạy. |
| COST-01…05 | PASS phần ledger/backend | UI giữ tuyến cũ và thông báo chưa triển khai; restart kiểm bằng instance mới dùng cùng DB. |
| COST-06 | BLOCKED | Ledger chưa bao gồm API legacy/Mapbox SDK/offline; chưa xác minh hard cap account. |
| DB-01…04 | PASS phạm vi dev/canonical/legacy đã mô tả | Không suy ra production đã migrate hoặc được kiểm chứng. |
| Các case GPS, reroute, arrival, speed, alerts, offline, lifecycle, thiết bị | NOT RUN | Thuộc S2–S6; chưa có phần thực thi Android. |

Source test chính: `backend/src/test/java/com/travel/maps/NavigationRoutingIntegrationTest.java`
(25 test), `NavigationBudgetIntegrationTest.java` (6 test), cùng các test Flyway/
application hiện có. Tổng 570 không đồng nghĩa 101 test case đặc tả đã PASS.

## 5. Điều kiện còn lại và bước tiếp theo

1. G0 vẫn chưa đạt đủ: độc lập xác minh tuyến/hạn chế phương tiện, dữ liệu cảnh báo,
   license/cache/offline, ngân sách toàn account/SDK. Baseline mobile còn lỗi lint/
   TypeScript từ S0; chưa có thiết bị Android kết nối để nghiệm thu.
2. Chưa bật `NAVIGATION_ENABLED` ở môi trường dùng thật. Config mặc định tắt,
   free-plan-confirmed=false và credit-limit=0. Giới hạn ledger app không phải bảo
   đảm không tính phí cho toàn vendor account.
3. Lát cắt kế tiếp là S2: viết test schema/client và formatter tiếng Việt trước,
   rồi giao diện chọn phương tiện/đích và preview route. Dùng contract hiện có,
   giữ UNKNOWN rõ ràng và tiếp tục khóa rollout khi các gate chưa đạt.
