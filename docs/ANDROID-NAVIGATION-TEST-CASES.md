# Test case trước triển khai — dẫn đường Android

Ngày: **23/11/2026**. Kế hoạch: [ANDROID-NAVIGATION-IMPLEMENTATION-PLAN.md](ANDROID-NAVIGATION-IMPLEMENTATION-PLAN.md).

**Đây là danh mục đặc tả; trạng thái tổng hợp mới nhất nằm trong
[ma trận 101 case S6](ANDROID-NAVIGATION-S6-CASE-MATRIX.md) và [báo cáo S6](ANDROID-NAVIGATION-S6-RESULTS.md).
UI cập nhật 25/11: [giao diện theo ảnh mẫu](ANDROID-NAVIGATION-UI-RESULTS.md), tốc độ góc dưới tự ẩn khi không có dữ liệu và ba loại bản đồ online. Giữ nguyên 101 ID đặc tả; test UI bổ sung được ghi riêng trong báo cáo này.
Bằng chứng lịch sử nằm trong
[ANDROID-NAVIGATION-S0-RESULTS.md](ANDROID-NAVIGATION-S0-RESULTS.md) và
[ANDROID-NAVIGATION-S1-RESULTS.md](ANDROID-NAVIGATION-S1-RESULTS.md) và
[ANDROID-NAVIGATION-S2-RESULTS.md](ANDROID-NAVIGATION-S2-RESULTS.md).** Các case chưa
có bằng chứng trong báo cáo vẫn là `NOT RUN`, không mặc định PASS. Khi
triển khai từng lát cắt, phải viết test tự động trước, chạy RED đúng hành vi rồi
mới viết implementation và chạy GREEN. Không đánh dấu PASS từ việc đọc bảng này.

## 1. Quy ước nghiệm thu

- **P0:** bắt buộc trước nghiệm thu chức năng liên quan; lỗi có thể làm sai tuyến,
  cảnh báo sai, lộ dữ liệu, mất chức năng cốt lõi hoặc phát sinh phí.
- **P1:** bắt buộc xử lý trước phát hành; có thể nghiệm thu lát cắt demo riêng khi
  giới hạn được ghi rõ, không tự coi toàn tính năng hoàn thành.
- **P2:** kiểm tra chất lượng bổ sung; không thay thế kiểm chứng P0/P1.
- **U:** unit test logic; **I:** integration/contract/DB; **D:** Android device hoặc
  emulator; **S:** kiểm chứng nguồn/provider/account/license. Một case có thể cần
  nhiều lớp; unit test không thay được bằng chứng nguồn và thiết bị.
- Mỗi dòng là Given (điều kiện/đầu vào) → When (thao tác) → Then (kết quả kiểm được).
- Dữ liệu mô phỏng dùng cho test được ghi rõ; không đưa camera/biển mô phỏng vào
  catalog production và không dùng chúng để tuyên bố độ phủ thực tế.

## 2. Bộ dữ liệu và harness cần chuẩn bị trước test thực thi

| Fixture | Nội dung |
| --- | --- |
| F-AUTH | Hai tài khoản A/B, access token hợp lệ/hết hạn; trip thuộc A; cache trên cùng thiết bị. Không dùng token thật trong fixture. |
| F-TRIP | Các visit identity A → B → C theo lịch đã lưu; thêm hành trình A → B → A để kiểm tra quay về cùng tọa độ nhưng khác lần ghé. |
| F-ROUTES | R1: 10 km/900 s; R2: 8 km/1.500 s; R3: 9 km/900 s. Có thêm candidate sai mode, đảo stop, metric âm/NaN và route không hợp lệ. |
| F-GPS | Chuỗi fix có timestamp, lat/lon, heading, accuracy và speed m/s; gồm đang đi, đứng yên, nhiễu, mất GPS, fix cũ, đường song song và cầu vượt. Dùng virtual clock. |
| F-ROAD | Một đường có hai chiều, đường song song gần đó, nút giao/cầu vượt, đoạn đi một chiều và hạn chế xe máy có bằng chứng độc lập. |
| F-SPEED | Đoạn thử giới hạn ô tô 60 km/h, xe máy 40 km/h; số này chỉ là fixture, không khẳng định giới hạn thật tại tọa độ. Có đoạn unknown, đổi giới hạn, kết thúc, điều kiện giờ và dữ liệu không rõ vehicle. |
| F-EVENT | Biển, camera tốc độ/đèn đỏ, vật cản, đường sửa: đúng tuyến, sai chiều, sau lưng, đường song song, trùng ID, hết hạn, thiếu nguồn. |
| F-PROVIDER | Response hợp lệ cho từng mode; maneuvers lỗi; 401/403/404/429/5xx/timeout; response đến ngược thứ tự; fixture đã bỏ credentials. |
| F-OFFLINE | Gói hoàn chỉnh/một phần/hỏng/hết hạn, thiếu style hoặc tile, bộ nhớ đầy, cache owner khác, mode/route version khác. |
| F-QUOTA | Ngân sách đủ/gần hết/hết/không đọc được; request nhiều user đồng thời; provider cost khác nhau theo legs/details. |
| F-DB | PostgreSQL tạm: mới; canonical đã migrate; legacy merge-test; clone lịch sử có V25/V26; snapshot checksum và số bản ghi trước/sau. |
| F-CHANNELS | Fake TTS và vibration ghi lại lời đọc/số lần gọi; clock điều khiển; GPS subscription có bộ đếm dispose để phát hiện rò rỉ. |

Ngưỡng arrival, off-route, GPS freshness/accuracy, cooldown và khoảng cách báo trước
phải đặt thành giá trị tập trung và được chốt trong test của lát cắt trước khi code.
Test kiểm tra sát hai phía của ngưỡng và chuỗi thời gian, không phụ thuộc chờ thật.
Các ngưỡng đó là cấu hình kỹ thuật, không phải dung sai pháp lý cho quá tốc độ.

## 3. Auth và cách bắt đầu

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| AUTH-01 | FR-01 | P0 I+D | Chưa đăng nhập. | Mở chỉ đường nhanh hoặc deep link đến màn hình dẫn đường; gọi API trực tiếp không token. | App yêu cầu đăng nhập, chưa lấy GPS/provider; API trả 401, không gọi provider. |
| AUTH-02 | FR-01, FR-14 | P0 I+D | A đang dẫn đường, token hết hạn và không refresh được. | Nhận lỗi auth. | Phiên dừng, hàng đợi TTS/GPS/request được hủy; không tự tiếp tục bằng cache để bỏ qua login. |
| AUTH-03 | FR-01 | P0 I | B biết ID trip của A. | Đọc tuyến, preview hoặc tính lại tuyến trip A. | Bị từ chối theo conventions 403/404 của repo; không lộ stop hoặc gọi provider. |
| AUTH-04 | FR-01 | P0 I | Đăng nhập hợp lệ. | Gọi search/tuyến nhanh và tuyến trip hợp lệ. | Thành công theo contract; endpoint quick route không vô tình public do đổi URL. |
| FLOW-01 | FR-02, FR-04 | P0 I+D | F-TRIP đã lưu và người dùng chọn đúng ngày. | Bấm bắt đầu dẫn đường. | Preview đúng các visit theo thứ tự, origin và điểm đến; chưa tự ghi lại lịch trình. |
| FLOW-02 | FR-02 | P0 I+D | Đăng nhập, không có trip. | Tìm địa chỉ tại Việt Nam, chọn kết quả, bấm dẫn đường. | Có tuyến từ vị trí hiện tại đến đích; không buộc tạo trip và không tự tạo trip trong DB. |
| FLOW-03 | FR-02 | P1 D | Có bản đồ và kết nối. | Chọn điểm đích trên bản đồ thay vì tìm tên. | Preview hiển thị đúng tọa độ/nhãn khả dụng; không tự đổi sang kết quả tìm tên gần nhất. |
| FLOW-04 | FR-03 | P0 I+D | Đang preview tuyến ô tô. | Chọn xe máy. | Request/schema/cache dùng TWO_WHEELER; route/speed ô tô không hiển thị như kết quả xe máy. |
| FLOW-05 | FR-02, FR-17 | P0 I+D | Đích thiếu tọa độ hoặc provider trả no route. | Yêu cầu preview. | Hiển thị lỗi/thiếu dữ liệu có retry; không vẽ đường nối thẳng và gọi đó là đường đi hợp lệ. |
| FLOW-06 | FR-02 | P1 I+D | Search A đang chờ, người dùng nhập query B. | Response A về sau B. | Chỉ kết quả của query B đang hoạt động được hiển thị/chọn, không ghi đè bằng A. |

## 4. Chọn tuyến và giữ thứ tự

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| ROUTE-01 | FR-04 | P0 U+I | R1 10 km/900 s; R2 8 km/1.500 s đều hợp lệ. | Chọn tuyến ưu tiên. | Chọn R1 vì nhanh hơn dù dài hơn. |
| ROUTE-02 | FR-04 | P0 U | R1 10 km/900 s; R3 9 km/900 s. | Chọn tuyến. | Chọn R3; không làm tròn phút trước khi so sánh. |
| ROUTE-03 | FR-04 | P1 U | Hai candidate bằng cả thời gian và khoảng cách. | Chọn lại cùng input nhiều lần. | Lựa chọn ổn định, không đổi ngẫu nhiên. |
| ROUTE-04 | FR-03, FR-04 | P0 U+I | Candidate nhanh nhất sai vehicle hoặc có đường không được đi cho vehicle đó. | Chọn tuyến xe máy. | Loại candidate sai; không ưu tiên vì ETA nhỏ. Trường hợp thực tế cần đối chiếu độc lập ở S0. |
| ROUTE-05 | FR-04, FR-15 | P0 U+I | Stops A → B → C; provider gợi ý A → C → B. | Parse/chọn response. | Từ chối tuyến đảo stop; không sửa lịch trình, không gọi tối ưu lại thứ tự. |
| ROUTE-06 | FR-03 | P0 I+D | Provider chỉ trả được tuyến ô tô, người dùng chọn xe máy. | Lấy tuyến. | Báo thiếu tuyến/capability phù hợp; không đổi âm thầm sang ô tô/xe đạp. |
| ROUTE-07 | FR-04 | P0 U+I | Metrics âm/NaN/Infinity, polyline sai hoặc thiếu geometry cần thiết. | Parse response. | Reject có lỗi rõ; không cache hoặc bắt đầu dẫn theo dữ liệu không hợp lệ. |
| ROUTE-08 | FR-04, FR-07 | P0 U+I | Hành trình A → B → A có hai visit A khác nhau. | Chuẩn hóa stops và dẫn từng leg. | Giữ cả hai lần ghé; không deduplicate bằng placeId/tọa độ và không bỏ chặng quay về. |

## 5. GPS và lifecycle

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GPS-01 | FR-05 | P0 D | GPS và quyền vị trí đã bật. | Bắt đầu phiên, phát fix mới đủ tin cậy. | Marker/progress/camera cập nhật đúng tuyến; không gọi routing cho từng fix. |
| GPS-02 | FR-05, FR-17 | P0 D | Chưa cấp quyền vị trí. | Chọn từ chối quyền, gồm trường hợp không hỏi lại được. | Giải thích và cho thao tác mở cài đặt/retry thích hợp; không crash hoặc giả lập vị trí thật. |
| GPS-03 | FR-05 | P0 U+D | Mất GPS, heading không hợp lệ hoặc tốc độ âm/null/NaN. | Nhận mẫu lỗi. | Hiển thị trạng thái phù hợp; không hiện số tốc độ sai hoặc nhảy tiến trình tùy ý. |
| GPS-04 | FR-05, FR-09 | P0 U+D | Fix vượt ngưỡng tuổi/accuracy đã chốt. | Nhận fix và chạy clock qua ngưỡng stale. | Không dùng fix đó cho overspeed/arrival/reroute; trạng thái GPS kém được thể hiện. |
| GPS-05 | FR-05, FR-06 | P0 U+D | Đường song song/cầu vượt có tọa độ ngang gần route. | Phát chuỗi fix F-GPS. | Không snap tùy tiện sang đường khác; khi không xác định được thì giảm mức tin cậy, không phát cảnh báo chắc chắn sai. |
| GPS-06 | FR-05 | P1 U+D | Xe đứng yên, GPS dao động nhỏ quanh một chỗ. | Phát nhiều fix nhiễu. | Không báo đã đi qua nhiều maneuvers/đến điểm, không xoay camera liên tục theo heading không tin cậy. |
| LIFE-01 | FR-13 | P0 I+D | Đang dẫn, có TTS và request chờ. | App ra background/khóa màn hình. | Ngừng subscription của phiên, TTS/rung và reroute mới; không yêu cầu quyền background cho scope này. |
| LIFE-02 | FR-13 | P0 I+D | Phiên tạm dừng, fix trước khi ra nền đã cũ. | App quay lại foreground. | Kiểm auth và lấy fix mới; không dùng fix cũ để nhảy stop/cảnh báo; route cũ vẫn xem được theo trạng thái. |
| LIFE-03 | FR-13, FR-14 | P0 I+D | Đang chờ provider/TTS/GPS callback. | Logout hoặc đổi từ A sang B. | Callback cũ bị bỏ qua, session dừng, không rò subscription hoặc đọc hành trình A cho B. |
| LIFE-04 | FR-13 | P1 I+D | Người dùng mở/đóng navigation nhiều lần. | Bắt đầu, dừng rồi bắt đầu phiên mới. | Chỉ có một subscription/queue hoạt động; dừng phiên giải phóng tài nguyên và hủy request. |

## 6. Reroute và arrival

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| REROUTE-01 | FR-06 | P0 U+I+D | Fix mới đủ tin cậy lệch route liên tục theo ngưỡng; đang đi đến B, còn C. | Đạt điều kiện off-route khi online. | Tự yêu cầu tuyến từ vị trí hiện tại đến B rồi C theo thứ tự; không đổi thành C trước. |
| REROUTE-02 | FR-06 | P0 U | Một fix lệch đơn lẻ rồi trở lại tuyến. | Chạy chuỗi fix bằng virtual clock. | Không gọi reroute quá sớm vì một mẫu nhiễu. |
| REROUTE-03 | FR-06, FR-12 | P0 U+I | Đang có request reroute hoặc đang cooldown. | Nhận thêm nhiều fix lệch. | Không tạo request trùng/vượt ngân sách; có nhiều nhất một request hợp lệ cho snapshot hiện tại. |
| REROUTE-04 | FR-06 | P0 I | Reroute A chờ; target/mode đổi tạo request B. | B hoàn tất trước, sau đó A về. | Chỉ B được áp dụng; A không đổi route hoặc speed/event của phiên mới. |
| REROUTE-05 | FR-06, FR-11 | P0 I+D | Lệch tuyến nhưng offline. | Đạt điều kiện off-route. | Không gọi provider; thông báo cần mạng để tính lại; giữ đường cũ và vị trí hiện tại. |
| REROUTE-06 | FR-06, FR-12 | P0 I+D | Reroute gặp timeout/429/5xx hoặc hết quota. | Nhận lỗi. | Giữ tuyến cũ có nhãn trạng thái; retry có giới hạn, không vòng lặp; 401/403 không retry như lỗi mạng. |
| ARRIVE-01 | FR-07 | P0 U+D | Fix đủ tin cậy đạt ngưỡng arrival tại B. | Chuyển sang trạng thái đã đến. | Hiển thị đã đến và nút đi tiếp; không lập tức dẫn đến C. |
| ARRIVE-02 | FR-07, FR-15 | P0 I+D | Đã đến B. | Kiểm tra request phát ra và dữ liệu server. | Không gọi API check-in/save itinerary/complete trip; trạng thái đã ghé không đổi. |
| ARRIVE-03 | FR-07 | P0 I+D | Đang chờ tại B, còn C. | Bấm đi tiếp, kể cả bấm hai lần nhanh. | Chỉ chuyển một lần đến C, không bỏ qua stop; dùng origin hiện tại hợp lệ khi cần tuyến mới. |
| ARRIVE-04 | FR-07 | P0 U+D | Điểm cuối đã đến hoặc xe chỉ chạy gần một stop nằm ở đường song song. | Đánh giá arrival. | Điểm cuối kết thúc phiên dẫn đường sau xác nhận phù hợp, không tự complete trip; trường hợp chỉ gần nhưng sai đường không tự báo đã đến. |

## 7. Tốc độ và hiệu lực

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SPEED-01 | FR-08, FR-09 | P0 U+D | GPS hợp lệ 10 m/s, giới hạn fixture 40 km/h đúng vehicle. | Tính tốc độ. | Hiển thị khoảng 36 km/h; không đỏ. |
| SPEED-02 | FR-09 | P0 U+I+D | Giới hạn 40, tốc độ lớn hơn 40; F-CHANNELS đang theo dõi. | Nhận fix vượt. | Số tốc độ hiện tại đỏ; số lần TTS/âm thanh/rung do overspeed bằng 0. |
| SPEED-03 | FR-09 | P0 U | Tốc độ bằng đúng giới hạn rồi giảm xuống dưới. | Cập nhật liên tiếp. | Không đánh dấu quá tốc độ ở giá trị bằng; trở lại trạng thái bình thường khi không còn vượt. Không dùng số hiển thị đã làm tròn để so sánh. |
| SPEED-04 | FR-08, FR-09 | P0 U+D | Có tốc độ GPS nhưng giới hạn null/không hợp lệ/không biết vehicle. | Cập nhật. | “Chưa có dữ liệu” cho giới hạn; không đỏ do so với 0 hoặc giới hạn suy đoán. |
| SPEED-05 | FR-03, FR-08 | P0 U+I | Cùng đoạn có fixture ô tô 60, xe máy 40, xe chạy 50. | Đánh giá mỗi vehicle. | Ô tô không quá tốc độ; xe máy quá tốc độ; chuyển mode không giữ state của xe cũ. |
| SPEED-06 | FR-08 | P0 U+I+D | Biển giới hạn phía trước có phạm vi xác định. | Tiến đến và qua điểm bắt đầu theo tuyến. | Cảnh báo sắp tới không áp dụng giới hạn mới quá sớm; bắt đầu áp dụng ở vùng đã xác định theo sai số GPS được kiểm chứng. |
| SPEED-07 | FR-08 | P0 U+I | Có bằng chứng kết thúc giới hạn và giới hạn tiếp theo, hoặc tiếp theo unknown. | Đi qua điểm kết thúc. | Kết thúc giới hạn cũ; áp dụng giá trị tiếp theo nếu biết, nếu không thì unknown; không hiển thị “không giới hạn”. |
| SPEED-08 | FR-08, FR-16 | P0 U+I | Thiếu điểm kết thúc hoặc dữ liệu điều kiện/giờ không giải quyết được. | Tiếp tục qua đoạn mơ hồ hoặc ranh giờ. | Không tự khẳng định hết hiệu lực/giữ hiệu lực vô hạn; phần không xác định trả unknown kèm nguồn/trạng thái. |
| SPEED-09 | FR-08, FR-13 | P0 U+I | Đã có giới hạn trên route cũ. | Reroute, đổi chiều, đổi vehicle hoặc resume với fix mới. | Xác định lại giới hạn theo snapshot mới; không giữ màu đỏ/giá trị của đoạn cũ. |
| SPEED-10 | FR-08 | P0 U+I | Response chỉ có tốc độ dùng tính ETA hoặc cấu hình router max_speed. | Chuẩn hóa dữ liệu. | Không biến các giá trị đó thành biển tốc độ/giới hạn pháp lý đang áp dụng. |

## 8. Biển, camera, vật cản, đường sửa và kênh cảnh báo

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| EVENT-01 | FR-10, FR-16 | P0 U+I+D | Mỗi loại trong biển tốc độ/camera tốc độ/camera đèn đỏ/vật cản/đường sửa có fixture hợp lệ phía trước. | Tiến vào vùng báo trước. | Đúng loại, nội dung tiếng Việt và biểu tượng; TTS/rung hoạt động theo cài đặt; phân biệt camera tốc độ và đèn đỏ. Parameterize cho đủ năm loại. |
| EVENT-02 | FR-10 | P0 U | Sự kiện gần GPS nhưng ở đường song song, chiều đối diện hoặc sau lưng. | Đánh giá sự kiện sắp tới. | Không báo chỉ vì khoảng cách đường chim bay ngắn; không phát TTS/rung. |
| EVENT-03 | FR-03, FR-10 | P0 U+I | Biển/sự kiện chỉ áp dụng phương tiện khác. | Đi qua bằng vehicle hiện tại. | Không trình bày là cảnh báo áp dụng cho người đang lái; trường hợp vehicle unknown xử lý đúng trạng thái chưa biết. |
| EVENT-04 | FR-10 | P1 U+D | Sự kiện nằm phía trước theo một tuyến cong; khoảng cách hình học thẳng ngắn hơn nhiều. | Hiển thị và đọc khoảng cách. | Dùng tiến trình dọc tuyến; làm tròn thành mét tương đối, có “khoảng”; UI/TTS cùng cơ sở khoảng cách. |
| EVENT-05 | FR-10 | P0 U+I | Cùng event lặp qua nhiều fix/tải lại response; GPS dao động quanh ngưỡng. | Chạy nhiều lần. | Chỉ báo theo chính sách cooldown/identity đã chốt, không nói/rung liên tục. |
| EVENT-06 | FR-10 | P1 U+I+D | Cảnh báo camera và hướng dẫn rẽ cùng đến, có thêm event khác. | Xếp hàng âm thanh. | Hướng dẫn rẽ được ưu tiên; không đọc chồng, không dồn hàng đợi dài hoặc đọc event đã qua. |
| EVENT-07 | FR-10, FR-16 | P0 U+I | Đường sửa/vật cản đã hết hạn hoặc chưa xác định được thời điểm/nguồn đủ dùng. | Chuẩn hóa và hiển thị. | Không tuyên bố chắc chắn sự cố đang tồn tại; loại khỏi cảnh báo hoạt động theo policy; không suy diễn “không có sự cố”. |
| EVENT-08 | FR-10 | P1 I+D | Android thiếu giọng tiếng Việt hoặc TTS khởi tạo lỗi. | Phát cảnh báo. | Có hướng xử lý phù hợp, UI vẫn dùng được; không crash, không đổi thành giọng sai/ngôn ngữ khác mà không báo. |
| EVENT-09 | FR-10, FR-13 | P0 I+D | Queue chứa sự kiện route cũ hoặc app vừa ra nền/logout. | TTS callback chạy hoặc đổi route. | Hủy/bỏ qua lời đọc lỗi thời; không phát thông tin route cũ hoặc tài khoản cũ. |
| EVENT-10 | FR-10, FR-16 | P0 I+D+S | Provider không có dữ liệu một loại camera/sự cố trên tuyến. | Mở preview và dẫn đường. | Hiển thị khả năng/thiếu dữ liệu đúng; không nói “không có camera” hoặc chèn điểm giả. Nguồn chưa đạt khiến hạng mục đó BLOCKED, không PASS toàn FR-10. |

## 9. Offline và cache

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| OFF-01 | FR-11 | P0 I+D | Tải hoàn chỉnh route, instructions, tài nguyên style/tile cho khu vực và dữ liệu được phép cache. | Bật airplane mode rồi chạy GPS mô phỏng/thiết bị. | Tuyến và bản đồ khu vực đã tải vẫn hiển thị; tiến trình và hướng dẫn dựa trên dữ liệu local tiếp tục. |
| OFF-02 | FR-11 | P0 I+D | Chỉ lưu polyline, thiếu style/tile hoặc instructions. | Kiểm trạng thái download và mở offline. | Không báo “Đã tải đầy đủ”; thông báo phần thiếu thay vì hứa bản đồ offline hoạt động. |
| OFF-03 | FR-11 | P0 I+D | Offline, chưa có tuyến mới. | Tìm điểm đích mới hoặc reroute. | Không cố gọi provider liên tục; yêu cầu mạng; tuyến cũ còn dùng được nếu có. |
| OFF-04 | FR-11, FR-16 | P0 U+I+D | Có tuyến cache nhưng speed/event tạm thời hết hạn. | Offline vượt thời điểm hết hạn bằng virtual clock. | Giữ geometry; không tiếp tục coi dữ liệu cảnh báo hết hạn là hiện tại; hiện unknown phù hợp. |
| OFF-05 | FR-11, FR-17 | P1 I+D | Storage đầy hoặc download bị ngắt. | Tải gói. | Trạng thái failed/partial, không phá gói tốt trước đó; có retry/xóa; không dùng file dở như dữ liệu hợp lệ. |
| OFF-06 | FR-11, FR-14 | P0 I+D | Cache thuộc owner khác, mode khác hoặc route version cũ. | Đọc cache cho phiên mới. | Không dùng nhầm; không hiện hành trình owner khác; chỉ nhận snapshot đúng contract. |
| OFF-07 | FR-11 | P1 I+D | Đang offline theo tuyến, network trở lại. | Tự đồng bộ/reroute nếu còn cần. | Chỉ áp dụng response hợp lệ cho phiên mới nhất; giữ order; không phát một loạt cảnh báo cũ. |
| OFF-08 | FR-11 | P1 I+D | Gói lỗi JSON/hash/schema hoặc app khởi động lại sau lần tải. | Đọc lại gói. | Gói hợp lệ khôi phục preview sau kiểm auth; gói hỏng bị từ chối có thông báo; không tự bật GPS/TTS trước người dùng bắt đầu. |

## 10. Quota và chi phí

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| COST-01 | FR-12 | P0 U+I | Ngân sách còn đủ, chi phí request được tính theo legs/details thực tế. | Gọi tuyến/search. | Chỉ thực hiện trong hạn mức; không mặc định mọi request bằng một credit. |
| COST-02 | FR-12 | P0 I+D | Ngân sách đã hết. | Search/tuyến/reroute request mới. | Backend chặn trước provider; UI thông báo; tuyến local tiếp tục; không tự đổi provider/gói trả phí. |
| COST-03 | FR-12 | P0 I | Nhiều user gọi đồng thời khi còn ngân sách cho một request. | Thực hiện song song. | Chỉ số request được phép được cấp ngân sách một cách nguyên tử; tổng không vượt quota vì race. |
| COST-04 | FR-12 | P0 I | Backend restart hoặc không đọc được bộ đếm/quota store. | Có request mới. | Không reset về ngân sách đầy; trạng thái không xác định không cho gọi vượt kiểm soát. |
| COST-05 | FR-12 | P0 I+D | Provider trả 429/quota-exceeded, request trước đó timeout có thể đã bị tính phí. | Adapter xử lý và retry. | Không retry vô hạn hoặc hoàn ngân sách một cách thiếu căn cứ; provider key không lộ ra lỗi/log. |
| COST-06 | FR-12 | P0 S+D | Tài khoản thật và SDK bản đồ/offline đã cấu hình. | Đối chiếu plan/hard cap, tạo lượt map/offline thử trong giới hạn an toàn. | Có bằng chứng routing/search/maps/offline không tự phát sinh phí ngoài free plan; nếu không xác minh được thì gate chi phí chưa đạt, dù unit quota pass. |

## 11. Backend contract và tính toàn vẹn

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| API-01 | FR-01, FR-02 | P0 I | Request hợp lệ cho quick route hoặc trip. | Gọi endpoint theo contract chốt ở S1. | Có identity/version, ordered stops, mode, geometry, legs và maneuvers cần thiết; envelope theo repo. |
| API-02 | FR-03, FR-15 | P0 I | Client cũ dùng API/enum hiện tại, client mới dùng TWO_WHEELER. | Gọi cả hai. | Không làm hỏng client cũ; mode mới đi xuyên validation/service/provider và settings cần thiết. |
| API-03 | FR-01 | P0 I | Tọa độ ngoài miền, số không hữu hạn, thiếu origin/đích, quá nhiều waypoint hoặc mode lạ. | Gửi request. | 4xx rõ ràng, không gọi provider/ghi DB; giới hạn waypoint theo capability đã chốt. |
| API-04 | FR-05 | P0 I | Provider thiếu/sai maneuver, leg metrics hoặc geometry không khớp. | Parse. | Reject hoặc báo thiếu capability theo contract; không báo navigation READY khi chưa có dữ liệu cốt lõi. |
| API-05 | FR-06 | P0 I | Provider call chậm. | Theo dõi transaction/connection trong request. | Không giữ DB transaction/connection trong thời gian chờ provider I/O. |
| API-06 | FR-08, FR-16 | P0 I | Provider chỉ có một phần speed/event metadata. | Chuẩn hóa response. | Nullable/unknown có lý do phù hợp, không tự điền giá trị hoặc provenance giả. |
| API-07 | FR-12 | P0 I | Provider timeout/5xx/no route/not configured/quota. | Gọi adapter/API. | Mỗi lỗi map vào error conventions đã chốt; không trả 200 với tuyến giả hoặc lộ raw URL có key. |
| API-08 | FR-14 | P0 I | Request chứa routeId/eventId/targetId của owner khác hoặc cố thay owner. | Gửi request. | Không truy cập chéo; client-supplied owner không ghi đè identity của token. |
| API-09 | FR-06, FR-15 | P0 I | Lịch đã đổi revision trong lúc lấy tuyến trip. | Provider trả response cũ. | Không ghi đè lịch mới hoặc xem order cũ là order hiện tại; có xử lý revision/snapshot phù hợp. |
| API-10 | FR-04, FR-15 | P0 I | Chỉ preview/dẫn/reroute. | So sánh itinerary/check-in trước và sau request. | Dữ liệu lịch và trạng thái đã ghé không đổi; không có side effect save ngoài yêu cầu. |

## 12. Nguồn, Flyway và dữ liệu riêng tư

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SRC-01 | FR-03, FR-16 | P0 S | Ít nhất 12 cặp tuyến Việt Nam theo G0, có hạn chế xe độc lập xác minh. | Chạy cùng origin/destination cho cả hai vehicle. | Báo cáo đúng/sai/no-data rõ ràng; provider không bị coi là đúng chỉ vì trả HTTP 200. |
| SRC-02 | FR-08, FR-10, FR-16 | P0 S | Từng nguồn speed/camera/hazard dự kiến. | Đo capability, mẫu đúng chiều/xe và độ mới. | Có provenance và bằng chứng cho loại được bật; không suy độ phủ toàn quốc từ mẫu nhỏ. |
| SRC-03 | FR-11, FR-12, FR-16 | P0 S | License/terms/gói tài khoản thực tế. | Kiểm quyền dùng thương mại, attribution, lưu/phân phối và kết hợp renderer. | Mọi cách dùng được phép, có ghi nguồn cần thiết; chưa rõ quyền thì chưa bật production. |
| SRC-04 | FR-16 | P0 U+I | Import lặp cùng snapshot hoặc snapshot cũ về sau snapshot mới. | Import/cập nhật catalog. | Không nhân đôi event hoặc đưa dữ liệu cũ đè mới; dữ liệu bị rút/đóng có xử lý lifecycle rõ. |
| SRC-05 | FR-08, FR-10, FR-16 | P0 S+I | Loại cảnh báo không có nguồn miễn phí đủ điều kiện. | Đánh giá nghiệm thu hạng mục đó. | Ghi BLOCKED/NO DATA và giới hạn sản phẩm; không dùng fixture làm bằng chứng hoàn thành. |
| DB-01 | FR-15 | P0 I | Database PostgreSQL mới. | Migrate toàn bộ history hợp lệ và validate. | Schema mới tạo được; migrations không tự sinh trip/check-in/cảnh báo giả. |
| DB-02 | FR-15 | P0 I | Canonical database đã chạy migrations cũ, có dữ liệu giữ lại. | Nâng cấp trên bản sao, validate và đối chiếu snapshot. | Checksums migration cũ giữ nguyên; không mất trip/visit/media; schema mới đúng. |
| DB-03 | FR-15 | P0 I | Legacy merge-test có V25/V26 trong lịch sử. | Khôi phục source gốc, thêm migration theo kế hoạch rồi thử nâng cấp trên clone. | Không có checksum/missing migration error; dữ liệu giữ nguyên. Nếu thiếu source thì case BLOCKED, không sửa history cho pass. |
| DB-04 | FR-15 | P0 I | Migration thực sự sai checksum hoặc thiếu source nằm trước version mới. | Chạy validate. | Phải fail; không disable validation/repair/đổi checksum để che lỗi. Validate local thật chỉ đọc. |
| PRIV-01 | FR-14 | P0 I+D | A tải route, logout, B đăng nhập cùng thiết bị. | B mở navigation/cache/restore phiên. | Không hiển thị stops, địa chỉ, route hay audio của A. |
| PRIV-02 | FR-14 | P0 I | Lỗi provider và request có key/token/GPS/hành trình. | Thu log client/server và error envelope. | Không có secrets, raw auth URL hay vị trí/hành trình cá nhân ngoài dữ liệu cho phép rõ ràng. |
| PRIV-03 | FR-14 | P0 I+D | Tính năng đang dùng GPS. | Kiểm network, storage và server writes. | Không upload từng fix hoặc lưu lịch sử hành trình người dùng khi không có chức năng/yêu cầu đã chốt. |
| PRIV-04 | FR-14, FR-16 | P0 I | Tên đường/nhãn provider chứa markup, chuỗi dài hoặc dữ liệu không tin cậy. | Parse/render/TTS. | Validate và giới hạn dữ liệu theo contract; không thực thi markup, làm crash hoặc đưa nội dung thô vào log. |

## 13. Android release và hồi quy

| ID | FR | Ưu tiên / lớp | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DEVICE-01 | FR-05, FR-17 | P0 D | Android release build, GPS replay và một tuyến thực tế có thể kiểm tra an toàn. | Dẫn đủ preview → rẽ → lệch đường → arrival → đi tiếp. | Hành vi đúng, không crash; không thao tác test nguy hiểm khi người thử đang lái xe. Dùng người quan sát/thiết bị replay phù hợp. |
| DEVICE-02 | FR-10, FR-17 | P1 D | TTS tiếng Việt, rung, volume mute, loa và tai nghe Bluetooth có sẵn. | Phát hướng dẫn/cảnh báo, chuyển đầu ra âm thanh. | UI vẫn có thông tin khi mute/TTS lỗi; không chồng lời; overspeed không phát audio/rung ở mọi đầu ra. |
| DEVICE-03 | FR-11, FR-17 | P0 D | Tuyến đã tải trên release build. | Airplane mode, zoom/pan trong vùng đã tải và qua các maneuvers. | Bản đồ khu vực đã tải hiện được, hướng dẫn tiếp tục; vùng chưa tải được phân biệt; tìm tuyến mới yêu cầu mạng. |
| DEVICE-04 | FR-17 | P1 D | TalkBack, cỡ chữ lớn, theme hỗ trợ và màn hình nhỏ. | Dùng chọn xe, start/stop, đã đến, đi tiếp và đọc tốc độ. | Không cắt nội dung cốt lõi; target đủ lớn; trạng thái quá tốc độ đọc được mà không tạo live alert âm thanh. |
| DEVICE-05 | FR-05, FR-13, FR-17 | P1 D | Chạy tối thiểu 30 phút với GPS replay, nhiều phiên start/stop và đổi AppState. | Theo dõi release profiling/memory/request/subscriptions. | Không tăng subscription/request/memory vô hạn; ghi số đo pin/CPU/memory và thiết bị; không kết luận hiệu năng từ debug build. |
| DEVICE-06 | FR-15, FR-17 | P0 I+D | Regression trip/itinerary/optimization, visit, auth, map hiện có. | Chạy suite liên quan và thao tác Android trước/sau tích hợp. | Không đổi order/visit, không phá các mode/luồng cũ; lint/TypeScript/tests/build liên quan pass. Bundle thành công không thay test native. |

## 14. Trình tự viết test thực thi

1. **S0:** SRC và contract fixture; xác minh quota/license và lịch sử DB trước gọi
   provider thật hoặc chọn số migration. Test môi trường fail không tính là RED hành vi.
2. **S1:** ROUTE, API, COST và DB. Test auth/validation/quota viết trước khi mở API.
3. **S2:** AUTH, FLOW, GPS, LIFE. Fake GPS/clock/TTS trước khi nối thiết bị thật.
4. **S3:** REROUTE và ARRIVE, gồm request đảo thứ tự và stop trùng tọa độ.
5. **S4:** SPEED và EVENT. Spy audio/rung phải chứng minh overspeed có **0** side effect.
6. **S5:** OFF, PRIV và quota concurrency/restart; test cache không chỉ serialize/deserialize.
7. **S6:** DEVICE, provider thật và regression. Tình huống nguy hiểm tái hiện bằng
   fixture/GPS replay; thử thực địa phải có cách đối chiếu an toàn, không cố chạy quá tốc độ.

Không tạo một file test chứa `todo`, `skip` hoặc assert vô nghĩa rồi gọi đó là đã
viết/đạt test. Không thay đổi production source trong task chỉ lập tài liệu này.

## 15. Mẫu ghi kết quả khi bắt đầu triển khai

| Case ID | Test thực thi / evidence | Commit | RED đúng hành vi | GREEN | Thiết bị/môi trường | Kết luận / giới hạn |
| --- | --- | --- | --- | --- | --- | --- |
| Ví dụ: ROUTE-01 | Đường dẫn file và tên test sẽ bổ sung khi viết test thật | Chưa có | NOT RUN | NOT RUN | Chưa có | PLANNED |

Chỉ dùng `PASS`, `FAIL`, `BLOCKED`, `NOT RUN` khi có ngữ cảnh và bằng chứng. Case
cần provider/license/thiết bị chưa kiểm được vẫn BLOCKED/NOT RUN, dù unit test pass.
Không dùng “N/A” để loại khỏi scope một yêu cầu người dùng đã chốt.

## 16. Bằng chứng S3

Cập nhật sau kiểm tra Android: `ANDROID-NAVIGATION-S2-S3-RECHECK.md` ghi các ca API/GPS replay/arrival/next/reroute đã quan sát và các ca còn NOT RUN. Regression sau fix: mobile 494/494 (65 navigation), backend 572/572. Không hiểu các con số này là toàn bộ 101 case đặc tả đã PASS.

- `tests/navigation-progress.test.ts`: 20 test cho REROUTE-01…06, ARRIVE-01…04 và các ca biên của progress/lifecycle.
- `tests/navigation-api.test.ts`: thêm 2 test health reachability/cancellation qua Axios chung.
- `tests/navigation-ui.test.ts`: thêm 2 test nút next/kết thúc và trạng thái offline/cooldown.
- Test mới viết và chạy RED trước implementation/fix tương ứng; regression mobile S3: 489/489 PASS, gồm 60 test navigation.
- Xem `ANDROID-NAVIGATION-S3-RESULTS.md` để đối chiếu log, cấp kiểm thử và giới hạn. Thiết bị/HTTP từ Android/provider thực tế vẫn NOT RUN/BLOCKED; chưa đánh dấu các case có yêu cầu thiết bị là PASS toàn bộ.

## Kết quả thực thi S4

Xem [ANDROID-NAVIGATION-S4-RESULTS.md](ANDROID-NAVIGATION-S4-RESULTS.md) cho mapping SPEED/EVENT/SRC/PRIV,
test tự động, nguồn OSM thực và các mục BLOCKED/NOT RUN. Test fixture PASS không thay thế nghiệm thu dữ liệu/thiết bị.
