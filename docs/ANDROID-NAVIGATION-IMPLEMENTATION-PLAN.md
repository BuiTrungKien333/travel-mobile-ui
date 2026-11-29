# Kế hoạch triển khai dẫn đường Android và cảnh báo giao thông

Ngày chốt: **23/11/2026**. Cập nhật 25/11/2026: **đã triển khai S1–S5, kiểm S6 trên emulator và bổ sung UI theo ảnh mẫu; G0/chi phí/bản đồ offline/thiết bị thật còn thiếu, chưa bật rollout**.

Kết quả thực thi: [ANDROID-NAVIGATION-S0-RESULTS.md](ANDROID-NAVIGATION-S0-RESULTS.md).

Kết quả backend và Flyway mới: [ANDROID-NAVIGATION-S1-RESULTS.md](ANDROID-NAVIGATION-S1-RESULTS.md).

Kết quả S2 và vị trí repo hiện tại: [ANDROID-NAVIGATION-S2-RESULTS.md](ANDROID-NAVIGATION-S2-RESULTS.md).

Kết quả mới: [S4](ANDROID-NAVIGATION-S4-RESULTS.md), [S5](ANDROID-NAVIGATION-S5-RESULTS.md),
[S6 release](ANDROID-NAVIGATION-S6-RESULTS.md) và [ma trận 101 case](ANDROID-NAVIGATION-S6-CASE-MATRIX.md).

Tài liệu nghiệm thu và test case: [ANDROID-NAVIGATION-TEST-CASES.md](ANDROID-NAVIGATION-TEST-CASES.md).

## 1. Mục tiêu và phạm vi đã được người dùng chốt

Ứng dụng Android dẫn đường trong app, dùng dữ liệu bản đồ và GPS. Người dùng phải
đăng nhập. Có hai cách bắt đầu: đi theo lịch trình đã tối ưu hoặc nhập/chọn điểm
đến bất kỳ. Phạm vi phục vụ là Việt Nam; độ phủ cảnh báo phải được báo cáo theo
dữ liệu thực tế, không suy ra đầy đủ toàn quốc từ một vài tuyến thử.

| ID | Yêu cầu bắt buộc |
| --- | --- |
| FR-01 | Bắt buộc đăng nhập cho tìm điểm đến, lấy tuyến và bắt đầu dẫn đường. Backend xác thực lại mọi API; luồng chuyến đi kiểm tra ownership. |
| FR-02 | Hai điểm vào dùng chung luồng dẫn đường: lịch trình đã lưu và chỉ đường nhanh đến một địa điểm bất kỳ tại Việt Nam. Chỉ đường nhanh không bắt buộc tạo trip. |
| FR-03 | Hỗ trợ xe máy phổ thông và ô tô con. Phân biệt quyền đi đường, cách tính tuyến và giới hạn tốc độ. Không dùng tuyến ô tô làm phương án thay thế âm thầm cho xe máy. |
| FR-04 | Ưu tiên thời gian dự kiến thấp nhất trong các phương án hợp lệ provider trả về; khi thời gian bằng nhau thì chọn khoảng cách ngắn hơn. Giữ nguyên thứ tự điểm đến đã chốt. |
| FR-05 | Hiển thị đường đi, vị trí hiện tại, hướng dẫn rẽ, khoảng cách và thời gian dự kiến còn lại; có giọng nói tiếng Việt khi app đang hoạt động ở foreground. |
| FR-06 | Phát hiện lệch đường bằng GPS đủ tin cậy rồi tự tính lại đường đến điểm tiếp theo; giữ thứ tự các điểm còn lại và không gọi lại liên tục vì nhiễu GPS. |
| FR-07 | Đến điểm dừng thì thông báo và chờ người dùng bấm “Đi đến điểm tiếp theo”. Không tự ghi “Đã ghé thăm”, không tự hoàn thành chuyến đi. |
| FR-08 | Giới hạn tốc độ phải khớp phương tiện, đoạn đường, chiều đi và điều kiện có dữ liệu. Chỉ báo bắt đầu/hết hiệu lực khi xác định được; thiếu thì “Chưa có dữ liệu”. |
| FR-09 | Khi tốc độ hợp lệ đo được lớn hơn giới hạn đang áp dụng, chỉ số tốc độ hiện tại đổi sang màu đỏ. Không phát giọng nói, rung hay âm thanh quá tốc độ. |
| FR-10 | Với dữ liệu đủ điều kiện: cảnh báo biển tốc độ, camera tốc độ, camera đèn đỏ, vật cản và đường sửa bằng hình ảnh, tiếng Việt và rung. Khoảng cách là mét ước lượng dọc tuyến. |
| FR-11 | Khi offline, tiếp tục theo tuyến đã tải và dữ liệu còn dùng được. Tìm tuyến mới hoặc tính lại tuyến yêu cầu có mạng. Không tự suy đoán tuyến mới khi offline. |
| FR-12 | Chỉ dùng gói/dịch vụ miễn phí được kiểm chứng. Hết quota hoặc không xác định được ngân sách gọi API thì ngừng yêu cầu mới, thông báo và giữ tuyến đã tải; không tự nâng gói/phát sinh phí. |
| FR-13 | Khi app ra nền/khóa màn hình thì tạm dừng phiên theo dõi và âm thanh. Quay lại phải lấy GPS mới; logout/hết phiên thì dừng dẫn đường. |
| FR-14 | Cache/phiên dẫn đường tách theo tài khoản; không ghi GPS thô, token hay hành trình cá nhân vào log. Logout chặn dữ liệu và callback của tài khoản cũ. |
| FR-15 | Không phá API đang dùng, lịch trình, tối ưu Held–Karp hoặc lịch sử Flyway hiện có. Không sửa checksum/repair để che lỗi lịch sử. |
| FR-16 | Mọi cảnh báo có nguồn, loại, vị trí/phạm vi, hướng/phương tiện khi biết và thời gian cập nhật. Dữ liệu thiếu, hết hạn hoặc không xác minh được không được trình bày như thông tin chắc chắn. |
| FR-17 | Luồng thật chạy được trên Android release build, hỗ trợ trạng thái tải/lỗi/thiếu dữ liệu, TalkBack và thao tác an toàn; chỉ màu đỏ phải kèm dấu hiệu trạng thái đọc được. |

### Ngoài phạm vi bản đầu

- iOS/web navigation; Android Auto; theo dõi hoặc cảnh báo nền/khóa màn hình.
- Camera điện thoại/AI nhận diện biển báo, vật cản.
- Báo cáo cộng đồng, màn hình quản trị báo cáo, tải ảnh làm bằng chứng.
- Xe tải, xe khách, phương tiện cần bộ quy tắc riêng ngoài xe máy và ô tô phổ thông.
- Tính tuyến mới offline, dữ liệu giao thông thời gian thực khi chưa có nguồn hợp lệ.
- Tự đổi thứ tự điểm đến, tự check-in, tự ghi lịch sử GPS lên server.
- Bật gói trả phí, tự chuyển provider có tính phí hoặc triển khai CH Play trong task lập kế hoạch này.

## 2. Hiện trạng đã kiểm tra trong repository

| Thành phần | Bằng chứng hiện có | Phần cần bổ sung |
| --- | --- | --- |
| Mobile | `travel-mobile-ui`: Expo 57, React Native 0.86, Expo Router, React Query, Axios, Zod, RNMapbox; đã có `expo-location`, `expo-file-system`. | Luồng navigation foreground, theo dõi tiến trình, giọng nói, cảnh báo và tải dữ liệu offline. |
| Bản đồ | `src/features/trip/components/trip-mapbox-view.native.tsx` vẽ `LineString`, ghim điểm và vị trí. | Camera bám hướng di chuyển và lớp hướng dẫn/cảnh báo. Không xem map hiện tại như Navigation SDK hoàn chỉnh. |
| Tuyến lịch trình | `src/features/trip/api/trip-day-route.ts` và `connected-trip-details-screen.tsx` lấy tuyến theo ngày, kiểm tra thứ tự điểm. | Mode hiện có `DRIVE/WALK/BICYCLE`; xe máy phải được nối xuyên suốt backend, settings, schema, query key và UI. |
| API tuyến chung | `src/features/trip/api/maps-api.ts` đã có `/api/v1/routes`, kể cả `TWO_WHEELER`. | Schema response mới có tổng khoảng cách/thời gian/polyline; chưa có maneuvers, progress hoặc dữ liệu tốc độ có hiệu lực. |
| Backend | `travel-system`, nhánh `feature/directions`; có `GeoapifyMapsService`, `MapboxDirectionsService`, `TripDayRoutingService`. | Chuẩn hóa khả năng từng provider, hướng dẫn rẽ, lỗi quota và dữ liệu cảnh báo. |
| Offline | Bản đồ/tuyến hiện có chưa chứng minh gói offline đầy đủ. | Kiểm tra API của RNMapbox phiên bản đang cài và quyền tải style/tile; cache route đơn thuần không đủ. |
| Flyway | Canonical history và legacy `merge-test` khác nhau. Database local có V25/V26 Java migration nhưng thiếu source trên nhánh. | Giải quyết nguồn lịch sử trước khi thêm migration mới. |

Các đường dẫn backend trong tài liệu nằm trong repo `travel-system`, không phải
thư mục con của repo mobile. Thư mục làm việc backend đã kiểm tra là
`D:/WWW_JAVA/travel-system`. Mobile: `D:/WWW_JAVA/travel-mobile-ui`. Theo yêu cầu hiện tại, mọi bước tiếp theo chỉ sửa trong hai repo gốc, không tạo worktree.

Mobile hiện có thay đổi chưa commit tại `.gitignore`, `app.json`, `eas.json`; không
đưa các thay đổi đó vào task một cách tự động. Trước triển khai phải fetch, đối
chiếu nhánh remote và chọn baseline mà vẫn giữ nguyên công việc người dùng.

## 3. Các quyết định triển khai ban đầu

### 3.1. Tái sử dụng và ranh giới trách nhiệm

- Tái sử dụng bản đồ, UI primitives, semantic tokens, Axios client, auth, query key
  và schema đang có; không đổi Expo/React Native hoặc hệ thống Router.
- Đặt feature mới trong `src/features/navigation/`; route Expo chỉ validate params
  và render màn hình. Dùng lại feature trip/search qua các phần đã có khi phù hợp.
- Mobile xử lý GPS, tiến trình, hiển thị, âm thanh/rung và cache theo tài khoản.
- Backend xử lý xác thực, gọi provider, kiểm quota, chuẩn hóa response và cấp dữ
  liệu cảnh báo. Không gọi API để cập nhật mọi mẫu GPS.
- Giữ Held–Karp cho chức năng tối ưu thứ tự hiện tại. Navigation chỉ dẫn theo thứ
  tự đã lưu; provider không được bật tối ưu lại thứ tự stop.
- Không thêm abstraction nhiều provider tổng quát khi chưa có nhu cầu thật. Chọn
  provider chính qua S0, dùng trạng thái lỗi rõ khi thiếu capability.

### 3.2. Chọn tuyến và số liệu

- So sánh số giây provider trả về; nhỏ nhất thắng. Khi bằng nhau dùng mét để phân
  xử. Đây là thời gian dự kiến, không quảng cáo là dự báo giao thông live.
- Chỉ so sánh các tuyến đúng vehicle, đi qua đúng thứ tự stop và có metrics hợp lệ.
- Hai tuyến có thời gian/khoảng cách giống nhau giữ lựa chọn ổn định, tránh đổi UI.
- Khi provider không trả tuyến xe máy phù hợp: báo không có tuyến phù hợp, không
  đổi sang `DRIVE` hay `BICYCLE`.
- Giữ chính xác tọa độ/metrics gốc cho logic. Chỉ làm tròn khi hiển thị/đọc khoảng
  cách; không dùng số đã làm tròn để phát hiện đến điểm hoặc hết hiệu lực biển.

### 3.3. Trạng thái phiên cần kiểm thử

Chuỗi hành vi chính:

`CHỌN ĐÍCH → XEM TRƯỚC → ĐANG DẪN → ĐÃ ĐẾN/CHỜ → ĐI TIẾP hoặc KẾT THÚC`.

Các nhánh đồng bộ bắt buộc: `ĐANG TÍNH LẠI`, `OFFLINE`, `GPS KÉM`, `TẠM DỪNG`,
`HẾT QUOTA`, `HẾT PHIÊN ĐĂNG NHẬP`. Đây là trạng thái sản phẩm để viết test, chưa
bắt buộc tạo một state-machine library hay các lớp riêng cho từng trạng thái.

Mỗi response phải gắn được với phiên, vehicle, target và phiên bản tuyến hiện tại.
Response cũ về muộn sau đổi điểm/xe/logout không được ghi đè phiên mới.

### 3.4. Tốc độ, biển và sự cố

- Chuẩn hóa tốc độ GPS từ m/s sang km/h; fix cũ/kém tin cậy không được giữ số đỏ
  như thể đang có số đo hiện tại. Không hiển thị giá trị âm, NaN hay Infinity.
- Khi không có giới hạn đang áp dụng: hiển thị “Chưa có dữ liệu”; không đoán theo
  tốc độ tính ETA của router, số cấu hình `max_speed` hoặc loại đường chung chung.
- Chỉ giữ giới hạn qua các đoạn mà dữ liệu/rule đã xác minh cho phép. Đổi tuyến,
  đổi xe, đổi chiều hoặc thiếu căn cứ kết thúc không được làm lộ giới hạn cũ.
- Xử lý điều kiện thời gian/loại xe/hướng đường khi nguồn cung cấp đủ thông tin;
  trường hợp không giải quyết được phải trả unknown.
- Sự cố tạm thời cần thời hạn dùng được. Nguồn không có thời gian/cơ chế cập nhật
  phù hợp không được gắn nhãn “đang sửa” hoặc “vật cản hiện tại” một cách chắc chắn.
- Khoảng cách cảnh báo tính dọc tuyến theo hướng tiến lên. Camera/biển phía sau,
  chiều đối diện, đường song song hoặc không áp dụng cho xe đang chọn không báo.
- Quá tốc độ chỉ cập nhật trạng thái số km/h màu đỏ. Nhãn trợ năng mô tả trạng thái
  nhưng không dùng live announcement tạo thêm cảnh báo âm thanh quá tốc độ.
- TTS tiếng Việt và rung dành cho hướng dẫn/sự kiện được hỗ trợ, có chống lặp và
  ưu tiên hướng dẫn rẽ. Cần kiểm tra `expo-speech` tương thích SDK 57 trước khi đề
  xuất cài; React Native đã có khả năng rung, không thêm thư viện chỉ để rung.

### 3.5. Offline, quyền riêng tư và ngân sách

- Người dùng được biết tuyến đã sẵn sàng offline hay mới tải một phần; chỉ báo
  “Đã tải” khi route + instructions + tài nguyên bản đồ cần thiết đã hoàn tất.
- Phạm vi offline chỉ quanh tuyến/chặng cần dùng, có giới hạn dung lượng, xóa và
  lỗi bộ nhớ đầy. Không tải toàn bộ bản đồ Việt Nam cho bản đầu.
- Cache tốc độ/cảnh báo giữ metadata thời gian; offline không làm dữ liệu hết hạn
  trở thành mới. Tiếp tục hình tuyến không đồng nghĩa tiếp tục tin mọi cảnh báo cũ.
- Phiên/local data chứa lịch trình tách theo owner. Logout/hết phiên chặn truy cập
  cache cũ, hủy request, GPS subscription và hàng đợi giọng nói.
- Khi ra nền: ngừng GPS subscription của phiên này, TTS/rung và yêu cầu tính lại.
  Khi quay lại: kiểm auth và GPS mới trước khi tiếp tục progress/cảnh báo.
- Chặn chi phí phải xét routing, search, matrix, map rendering, offline download
  và các API khác dùng chung tài khoản. Bộ đếm backend không kiểm soát tự động
  mọi request do SDK bản đồ tạo.
- Chọn gói không tự tính phí/nâng gói; dùng hard limit phía provider nếu có. Nếu
  chưa chứng minh được điều đó thì chưa đạt gate “không phát sinh phí tự động”.
- Giữ ngân sách và rate limit ở backend; kiểm tra đồng thời nhiều user và restart
  để không chỉ có bộ đếm UI/in-memory. Chỉ cache dữ liệu trong phạm vi license cho phép.

## 4. Nguồn dữ liệu và gate quyết định

### Số liệu tham khảo ngày 23/11/2026

| Nguồn | Vai trò dự kiến | Điều phải kiểm chứng trước khi dùng |
| --- | --- | --- |
| Geoapify | Ưu tiên thử cho tuyến/search vì đã có tích hợp, có mode motorcycle/drive; free 3.000 credits/ngày. | Credits theo số chặng/details; maneuvers tiếng Việt; quyền lưu route và kết hợp renderer; mức đúng đường xe máy ở Việt Nam. |
| Mapbox | Tái sử dụng renderer đang cài; Directions là lựa chọn đối chiếu cho ô tô. | Chi phí Maps SDK/tiles/offline riêng với routing; API offline thực tế của RNMapbox 10.3.17; không suy ra motorcycle từ car. |
| OpenStreetMap hoặc nguồn mở khác có license phù hợp | Khảo sát giới hạn tốc độ, biển, camera và đoạn đường. | Độ phủ, chiều/vehicle, điều kiện, license/attribution, độ mới và quyền tạo cache/phân phối. Không dùng public Overpass làm backend phục vụ mỗi GPS fix của toàn bộ user. |
| VIETMAP / Goong | Phương án tham khảo nếu sau này có ngân sách. | Quota thử không coi là miễn phí lâu dài; dữ liệu có trong sản phẩm chưa đồng nghĩa API của gói đang có được quyền truy cập. Không tự kích hoạt. |

Nguồn chính thức đã đọc:

- [Geoapify pricing](https://www.geoapify.com/pricing/) và [routing API](https://apidocs.geoapify.com/docs/routing/).
- [Mapbox pricing](https://www.mapbox.com/pricing) và [offline concepts](https://docs.mapbox.com/android/maps/guides/offline/concepts/).
- [OSM speed limits](https://wiki.openstreetmap.org/wiki/Speed_limits) và [enforcement](https://wiki.openstreetmap.org/wiki/Relation:enforcement).
- [VIETMAP API](https://maps.vietmap.vn/docs/vi/map-api/overview/) và [Goong pricing](https://goong.io/bang-gia/).
- [Expo Location SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/location/).

### Gate G0 — phải có bằng chứng, không chỉ đọc quảng cáo

- [ ] Lập ma trận capability: ô tô/xe máy, maneuvers, tốc độ theo vehicle/direction,
  camera tốc độ/đèn đỏ, đường sửa/vật cản, freshness, license và cache/offline.
- [ ] Kiểm tra tối thiểu 12 cặp tuyến đại diện: nội đô phía Bắc/Trung/Nam, quốc lộ,
  đường liên tỉnh, đường song song/cầu vượt và đoạn có hạn chế phương tiện; mỗi
  cặp gọi đúng cả hai vehicle và lưu bằng chứng đã bỏ key/vị trí cá nhân.
- [ ] Tuyến có hạn chế phương tiện phải được đối chiếu với nguồn/bằng chứng hiện
  hành. Không dùng kết quả provider tự xác nhận chính provider đó.
- [ ] Ghi số mẫu có/không có dữ liệu cảnh báo trên các tuyến đã khảo sát. Kết quả
  khảo sát này không được gọi là tỷ lệ phủ toàn Việt Nam.
- [ ] Xác nhận quyền sử dụng, attribution, cache/offline và cơ chế chống tính phí.
- [ ] Loại cảnh báo không có nguồn đủ điều kiện phải được ghi BLOCKED và thể hiện
  “Chưa có dữ liệu”. Không tạo dữ liệu giả để đạt gate.

Nếu không có nguồn miễn phí cho một loại cảnh báo, có thể nghiệm thu phần navigation
và trạng thái unknown riêng; **không đánh dấu hoàn thành toàn bộ FR-10** hoặc công
bố hỗ trợ đầy đủ loại cảnh báo đó. Thay đổi phạm vi nghiệm thu toàn tính năng phải
được người dùng chốt, không tự bỏ hạng mục.

## 5. Kế hoạch theo giai đoạn và điều kiện hoàn thành

| Giai đoạn | Đầu ra cụ thể | Test phải có trước implementation | Điều kiện hoàn thành |
| --- | --- | --- | --- |
| S0 — baseline và nguồn | Baseline hai repo, capability/coverage/license/quota report, quyết định provider; kết luận Flyway và dependency cần thiết. | Test/fixture contract nguồn và các case SRC-01…05; kiểm tra snapshot lịch sử migration. | G0 đạt cho tính tuyến; mỗi loại cảnh báo có trạng thái rõ; không có lựa chọn âm thầm dùng car cho xe máy hoặc trả phí. |
| S1 — backend contract | Response có legs, maneuvers, ordered stops, mode, nguồn và thời gian dữ liệu; lỗi auth/provider/quota có cấu trúc; bảo vệ quota trước gọi provider. | API-01…10, ROUTE-01…08, COST-01…06, DB-01…04. | API cũ còn dùng được; auth/ownership/validation pass; route order và vehicle đúng; không giữ DB transaction trong provider I/O; database mới/cũ kiểm chứng được. |
| S2 — bắt đầu và dẫn đường foreground | Hai điểm vào; màn hình xem trước và dẫn đường; GPS/current speed, camera theo xe, hướng dẫn rẽ tiếng Việt, thiếu quyền/GPS/TTS có xử lý. | AUTH-01…04, FLOW-01…06, GPS-01…06, LIFE-01…04. | Một chặng thật trên Android đi được từ preview đến arrival; không crash hoặc giả thành công khi thiếu dữ liệu. |
| S3 — progress và tính lại tuyến | Progress theo chặng, reroute chống nhiễu/lặp, hủy response cũ, arrival và nút đi tiếp. | ROUTE-01…08, REROUTE-01…06, ARRIVE-01…04. | Mô phỏng và thiết bị chứng minh đi sai đường tự tính lại đúng target, giữ order; arrival không tự check-in/đi tiếp. |
| S4 — cảnh báo | Đã triển khai import OSM có kiểm duyệt, speed state, biển/camera/hazard, mét tương đối, ưu tiên TTS/rung chống lặp. Xem `ANDROID-NAVIGATION-S4-RESULTS.md` và `ANDROID-NAVIGATION-S4-ANDROID-RECHECK.md`. | SPEED-01…10, EVENT-01…10, SRC-01…05, PRIV-01…04. | Logic tự động đã kiểm thử; 12/12 kiểm tra telemetry Android emulator PASS với fixture và native ports. Nguồn thật/thực địa còn BLOCKED/NOT RUN; chưa nghiệm thu S4 hoàn toàn. |
| S5 — offline và giới hạn | Đã có snapshot SecureStore theo owner, trạng thái partial/ready, cap và adapter tải map có gate chi phí. Xem `ANDROID-NAVIGATION-S5-RESULTS.md`. | OFF-01…08, COST-01…06, PRIV-01…04, LIFE-01…04. | 535 test mobile, 33 test backend và 9/9 kiểm tra native với fixture PASS. OFF-01 bản đồ đầy đủ, COST-06 tài khoản và thiết bị thật còn BLOCKED/NOT RUN; chưa nghiệm thu S5 toàn bộ. |
| S6 — nghiệm thu | APK release/QA, ma trận 101 case; 549 mobile PASS ngày 25/11, 583 backend Java 21 PASS ngày 24/11. UI mới theo ảnh mẫu có ba style và tốc độ góc dưới tự ẩn; xem báo cáo UI. Soak controller/GPS 30m03s và auth smoke thuộc APK 24/11, không suy thành soak full-map của APK mới. | DEVICE-01…06 và toàn bộ regression liên quan. | Chưa đạt toàn bộ P0/P1: nguồn/cost/offline map, audio/TalkBack/thiết bị, baseline lint và ký/version phát hành còn mở. Quyết định NO-GO cho phát hành, không đổi unit/bundle/fixture thành nghiệm thu toàn tính năng. |

S1–S5 làm theo các lát cắt nhỏ có thể review; bảo vệ auth/quota được đưa vào trước
khi mở chức năng gọi API, không chờ giai đoạn offline mới bổ sung.

## 6. Hợp đồng dữ liệu cần thiết kế trước khi code

Đây là yêu cầu thiết kế, **chưa phải schema/endpoint đã tồn tại**. Chốt bằng contract
và fixture rồi mới viết client/server; ưu tiên mở rộng tương thích API hiện tại.

1. Request route: tọa độ xuất phát, các điểm theo thứ tự, `DRIVE/TWO_WHEELER`, chế
   độ dùng trip hoặc quick navigation. Trường dành riêng cho trip cần ownership.
2. Response route: route identity/version, ordered point/visit identity, geometry,
   từng leg, maneuvers có vị trí trên tuyến, tổng metrics, vehicle và provider.
3. Dữ liệu tốc độ: giá trị hoặc unknown; đoạn áp dụng; chiều, vehicle và điều kiện
   nếu biết; nguồn, thời điểm và lý do unknown. Không mặc định `0` là giới hạn.
4. Sự kiện: identity bền, type, vị trí/phạm vi gắn được lên tuyến, hướng/vehicle,
   thời điểm cập nhật/hết hạn, provenance và mức đủ điều kiện hiển thị.
5. Lỗi: thiếu cấu hình, hết quota, rate limit, thiếu capability, không có tuyến,
   auth hết hạn, response không hợp lệ. Chọn mã theo conventions hiện có.
6. Gói offline: owner, route/version, vehicle, ordered stops, tải đầy đủ hay một
   phần, nguồn/license, thời gian hết hạn dữ liệu và dung lượng.

Không gắn dữ liệu cảnh báo ở phía client bằng khoảng cách GPS gần nhất đơn thuần;
phải đối chiếu hình tuyến, hướng đi, đường và điều kiện áp dụng.

## 7. Flyway và điều kiện dữ liệu không được bỏ qua

- Đọc `travel-system/backend/docs/DEV_DATABASE_HISTORY.md` trước sửa DB.
- Khôi phục/đối chiếu implementation và checksum gốc V25/V26. Không tự tạo file
  trống cùng version để làm hết lỗi, không sửa `flyway_schema_history`.
- V25/V26 đang là future khi bộ source kết thúc ở V24. Thêm version mới cao hơn
  có thể khiến các migration thiếu source trở thành missing và làm validation
  thất bại; phải chứng minh bằng test trên bản sao database trước khi đánh số mới.
- Không chốt trước một số V20/V25/V27 cho tính năng này. Sau khi xác định lịch sử,
  thêm migration mới hợp lệ cho cả đường canonical và legacy còn hỗ trợ.
- Test bằng PostgreSQL thật trên database/container tạm và clone đã loại dữ liệu
  nhạy cảm; validate local thật chỉ đọc. Không migrate/clean/repair production để test.
- Nếu source V25/V26 chưa tìm được: phần thêm schema ở trạng thái BLOCKED, vẫn có
  thể làm contract/navigation không cần schema mới; không tuyên bố DB gate hoàn thành.

## 8. Quy trình test trước code — bắt buộc cho từng lát cắt

1. Chọn một nhóm case nhỏ trong [test catalog](ANDROID-NAVIGATION-TEST-CASES.md),
   xác nhận contract và fixture đầu vào/kết quả mong đợi.
2. Viết test thực thi tương ứng **trước code chức năng**; giữ ID case trong tên
   hoặc mô tả test. Không tạo stub production chỉ để test import thành công.
3. Chạy test và lưu bằng chứng **RED**: thất bại đúng hành vi còn thiếu. Lỗi Docker,
   sai đường dẫn, dependency hoặc môi trường không tính là RED chứng minh bug.
4. Viết lượng code tối thiểu để đạt hành vi, chạy lại đạt **GREEN**.
5. Refactor trong phạm vi nếu cần; chạy test liên quan và regression bị ảnh hưởng.
6. Ghi kết quả, commit/head, lệnh, môi trường và giới hạn. Case chỉ mô tả chưa được
   tính pass; test skip hoặc fake data không được tính là đã nghiệm thu provider.

### Vị trí và công cụ dự kiến

- Mobile pure logic: `tests/navigation-*.test.ts`, theo `node:test` +
  `node:assert/strict` hiện có. Không cài test framework mới chỉ cho policy logic.
- Adapter/network/lifecycle: fake clock, nguồn GPS có thể điều khiển, provider
  fixture, TTS/rung spy; kiểm hành vi, không test bằng grep source thay nghiệp vụ.
- Backend: JUnit/Mockito cho policy/adapter; PostgreSQL Testcontainers cho schema,
  provenance/query/quota cần persistence; MockMvc cho auth/contract. HTTP test kiểm
  endpoint thật dùng Postman CLI hiện có sau khi server được triển khai.
- Android: mô phỏng GPS cho tình huống lặp lại; thiết bị thật/release build cho
  giọng nói, rung, permissions, offline map, AppState, performance và accessibility.

Lệnh nền hiện có (chỉ chạy sau khi có thay đổi tương ứng; không coi đây là log đã chạy):

```powershell
# Trong travel-mobile-ui
npm test
npm run lint
npx tsc --noEmit
# Chỉ sau thay dependency/native module/Expo config:
npx expo-doctor

# Trong D:/WWW_JAVA/travel-system/backend
.\mvnw.cmd '-Dapi.version=1.44' test
```

Khi có file navigation test, chạy riêng bằng `node --experimental-strip-types
--test tests/navigation-*.test.ts` trước khi chạy regression. Tham số Docker API
ở backend là cấu hình đã dùng cho máy hiện tại; máy khác xác minh lại môi trường.

## 9. Điều kiện hoàn thành toàn tính năng

- [ ] FR-01…FR-17 được map đến test case và bằng chứng triển khai.
- [ ] Có test RED trước implementation cho mỗi hành vi mới có logic.
- [ ] Tất cả P0 áp dụng pass; các P1/P2 chưa đạt không bị giấu hoặc ghi pass.
- [ ] Không có loại cảnh báo đã hứa nhưng chỉ dùng mock ở luồng production.
- [ ] Thiếu dữ liệu hiển thị unknown; phạm vi phủ thực tế được ghi rõ.
- [ ] Flyway database mới, canonical cũ và legacy được kiểm chứng; không sửa lịch sử.
- [ ] Free quota và nguồn chi phí SDK/offline được xác minh bằng tài khoản thực tế.
- [ ] Lint, TypeScript, test backend/mobile và build Android liên quan đạt.
- [ ] Nghiệm thu Android thật: GPS, reroute, arrival, TTS/rung, màu quá tốc độ,
  airplane mode, foreground/background, logout và quota.
- [ ] Không thay đổi thứ tự lịch trình/check-in ngoài thao tác người dùng.
- [ ] Có báo cáo nguồn/license, dữ liệu thiếu, rủi ro và cách tắt tính năng khi cần.

“Demo navigation hoạt động”, “toàn bộ cảnh báo hoàn thành” và “đủ điều kiện phát
hành CH Play” là ba kết luận khác nhau. Phát hành cần thêm kiểm tra chính sách vị
trí, thông báo quyền riêng tư/Data safety, attribution/license, cấu hình release
và giới hạn chi phí theo chính sách hiện hành lúc nộp; không suy từ APK demo pass.

## 10. Trạng thái thực thi

- S6 cập nhật hiện tại: build release Hermes không debuggable; canonical APK không chứa QA marker, entry QA và smoke tách package/storage. Anonymous deep link đã kiểm bằng bundle production byte-identical trong app smoke; không dùng tài khoản thật.
  549 mobile PASS ngày 25/11; 583 backend Java 21 PASS ngày 24/11. TypeScript/feature lint và hai release build UI mới PASS. Native soak 30m03s ngày 24/11: 43/43 watcher được dọn, peak 1, 0 provider request; không gán kết quả đó cho soak full-map của APK UI mới. Xem [UI theo ảnh mẫu](ANDROID-NAVIGATION-UI-RESULTS.md) và ma trận S6; nguồn thật, offline tiles/account và điện thoại vật lý chưa được nghiệm thu.
  Các mục S0–S3 bên dưới là lịch sử, không thay cho ma trận 101 case và quyết định release hiện tại.

- Đã bắt đầu S0: tạo mobile worktree từ remote mới nhất; chạy baseline, probe
  Geoapify, kiểm chứng khả năng và khôi phục source catalog phục vụ Flyway.
- S1 đã có API navigation/search xác thực, vehicle/order/snapshot, metadata cho
  formatter và ledger quota PostgreSQL. Test viết trước implementation/parser fix;
  regression Java 21 PASS 570 test, HTTP Postman PASS 3 request/6 assertion.
- Canonical V20 / legacy V27 thêm ledger. Clone legacy nâng V27 PASS, bảo toàn 23
  bảng và 27 dòng history; database gốc chỉ đọc và vẫn còn V27 pending.
- S2 đã nối quick/trip entry, preview, GPS foreground, tốc độ, hướng dẫn Việt,
  TTS và lifecycle cleanup; chỉ thêm expo-speech theo chấp thuận. Mobile 465 test
  PASS, TypeScript/lint S2/bundle Android/APK debug x86_64 PASS.
- Toàn bộ thay đổi nằm ở travel-system và travel-mobile-ui gốc. Không còn worktree
  phụ; giữ các tùy chỉnh riêng của người dùng.
- Navigation mặc định tắt. S2 chưa nghiệm thu một chặng native vì smoke bị kiểm
  duyệt chặn; G0 và baseline lint còn tồn tại. Chưa đánh dấu 101 case PASS.
- S3 đã triển khai progress từng chặng, reroute chống nhiễu/cooldown và nút đi tiếp.
  Mobile 489/489 test PASS (60 navigation), TypeScript/lint feature/bundle Android PASS.
  Kết quả và gate Android thực tế được ghi riêng ở `ANDROID-NAVIGATION-S3-RESULTS.md`.
  Trạng thái tại báo cáo S3: S4/S5 chưa triển khai, chưa đánh dấu S3 nghiệm thu thiết bị. Cập nhật S4 xem `ANDROID-NAVIGATION-S4-RESULTS.md`.
- Sau kiểm tra lại Android: sửa arrival đứng yên và 502 tuyến nhiều chặng; API thật/preview ô tô-xe máy/GPS/text guidance/reroute/offline/arrival/next đã có bằng chứng trong `ANDROID-NAVIGATION-S2-S3-RECHECK.md`.
  Regression mobile 494/494, backend 572/572 PASS; vẫn chưa nghiệm thu TTS âm thanh và đầy đủ thực địa. Demo cục bộ 768 credit đã dự phòng 753, không đủ route mới cho tới khi cửa sổ quota hồi phục hoặc có quyết định mới.
