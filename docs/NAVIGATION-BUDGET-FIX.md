# Sửa hạn mức dẫn đường — 29/11/2026

## Nguyên nhân

Hạn mức backend là 768 credits trong 24 giờ. Mỗi lần xem tuyến giữ chỗ cố định 128 credits cho hai yêu cầu `balanced`/`short`; cả lỗi provider cũng giữ số này. Sáu lượt thử đã dùng hết bộ đếm. Đổi `GEOAPIFY_API_KEY` không đổi ledger trong PostgreSQL.

## Thay đổi

- Giữ trần 24 giờ và khóa PostgreSQL chống các yêu cầu đồng thời tiêu quá hạn mức.
- Giữ chỗ theo số chặng: `2 × (2 × số_chặng + 10)`. Một chặng giữ 24 credits, thay vì 128.
- Khi nhận đủ hai tuyến hợp lệ, chỉ cập nhật dòng giữ chỗ của yêu cầu đó về chi phí theo công thức [Geoapify](https://apidocs.geoapify.com/docs/routing/): `4 × số_chặng + floor(khoảng_cách_balanced / 500000) + floor(khoảng_cách_short / 500000)`. Một chặng có hai phương án đều dưới 500 km giữ lại 4 credits.
- Timeout/lỗi vẫn giữ dự phòng vì không xác định được upstream đã tính lượt chưa. Không tự retry, không tự nâng trần 768, không xóa dữ liệu hành trình.
- `NAV_002` chỉ hạn mức nội bộ; Geoapify HTTP 429 thành `NAV_006`. Mobile hiển thị thông báo riêng, hỗ trợ mã backend cũ.
- Tham số `NAVIGATION_CREDITS_PER_CALL` vẫn mặc định 64, dùng làm mức giữ chỗ tối đa cho một cuộc gọi; không còn tự trừ 64 cho mọi tuyến ngắn.

## Bộ đếm phát triển

Sau khi kiểm tra đúng sáu dòng cũ, mỗi dòng 128 credits, đã ghi backup `.expo/route-provider-debug/budget-reset-backup.json` rồi đổi nhãn provider của sáu dòng sang `geoapify-navigation-dev-reset` trong một transaction có khóa. Dữ liệu kiểm toán được giữ nguyên; không sửa các lượt khác. Kiểm tra sau thao tác: 0 lượt hoạt động, 0 credits đang tính vào hạn mức.

## Kiểm tra

- `GeoapifyNavigationClientTest`: 5/5 đạt.
- `NavigationIntegrationTest`: 13/13 đạt, dùng PostgreSQL container riêng qua cấu hình `test.database.external=true` có sẵn. Không dùng DB ứng dụng để chạy integration test.
- Đã kiểm tra số tiền sau thành công, giữ dự phòng khi timeout, cập nhật lặp không hoàn hai lần, chỉ sửa dòng của đúng yêu cầu, hết hạn 24 giờ, input không hợp lệ và đồng thời không vượt trần.
- Test UI thông báo: 10/10 đạt; TypeScript đạt. Lint toàn mobile còn baseline 59 lỗi, 10 cảnh báo.
- Đã khởi động kiểm tra backend mới trên cổng riêng 18086, health HTTP 200/UP, sau đó dừng bản kiểm tra và khởi động lại backend chính trên cổng 8080 (PID ghi tại `.expo/route-provider-debug/backend-process-id.txt`). Không chạy hai backend song song sau khi áp dụng. Backend hiện chạy ẩn; log khởi động tại `%TEMP%/tripzy-budget-backend.log` và `.err`.
- Health sau áp dụng: localhost:8080 và `https://drench-clatter-cold.ngrok-free.dev/actuator/health` đều HTTP 200, `UP`.
- Dùng key hiện tại gọi Geoapify thật với tọa độ mẫu công khai Hà Nội: cả DRIVE và TWO_WHEELER, mỗi loại balanced/short, đều thành công. Bài này chạy đúng client và lớp budget đã sửa, có transaction khi giữ chỗ/quyết toán, không gọi endpoint xác thực bằng tài khoản người dùng. Mỗi loại xe giữ 24 rồi quyết toán 4; tổng ledger sau kiểm tra là **8/768 credits**, còn 760. Không gửi GPS cá nhân hoặc lưu tọa độ vào usage ledger.

## File

Backend: `NavigationBudget.java`, `NavigationService.java`, `GeoapifyNavigationClient.java`, `ErrorCode.java`, i18n, hai test navigation và `docs/NAVIGATION_API.md`. Mobile: `navigation-copy.ts`, `navigation-ui.test.ts`. Không thêm dependency, migration hoặc thay request lấy tuyến.

Sửa này xử lý chặn hạn mức nội bộ. Không coi việc mở bộ đếm là bằng chứng mọi điểm đến đều có tuyến hợp lệ; vẫn hiển thị lỗi Geoapify nếu provider từ chối điểm/tuyến.

## Kiểm tra yêu cầu thực tế sau sửa

Hai yêu cầu 13:56:34 và 13:58:37 là HTTP 429 trước khi backend mới chạy lúc 14:05:47. Yêu cầu mới 14:08:31 đi qua ngrok tới backend nhưng trả HTTP 503/NAV_004; log upstream xác định Geoapify HTTP 400. Khi kiểm tra lúc 14:08, ledger còn 40/768 credits, không bị hết hạn mức.

Đã lấy đúng payload của lần lỗi từ ngrok inspector trong bộ nhớ, kiểm tra snapshot thuộc tài khoản tương ứng rồi gọi Geoapify để chẩn đoán. Không lưu JWT, tọa độ hoặc itinerary vào file/log. Cả toàn ngày và riêng GPS → điểm tiếp theo đều trả `No path could be found for input` ở drive; motorcycle cũng không có đường. Hai đầu chặng cách khoảng 565 km theo đường chim bay. Probe walk chỉ để chẩn đoán cũng bị từ chối do quá giới hạn khoảng cách; ứng dụng không tự chuyển phương tiện.

Đã phân biệt trường hợp upstream 400 có message chính xác này thành HTTP 422/NAV_007. Mobile hướng dẫn kiểm tra GPS và điểm trên đường có thể lưu thông; các HTTP 400 khác/response rỗng hoặc lỗi định dạng vẫn giữ lỗi provider. Test client thêm ca no-path và response không hợp lệ; 6/6 đạt. Test UI thông báo 10/10 đạt; TypeScript và lint hai file thay đổi đạt. Lint toàn dự án giữ baseline 59 lỗi, 10 cảnh báo.

Để thử hành vi dẫn đường ngắn trên emulator, đặt GPS giả lập trên đường có thể lưu thông gần điểm đến bằng Extended Controls → Location của Android Emulator rồi bấm Set location; quay lại app bấm Thử lại để lấy GPS mới. Trên điện thoại thật dùng GPS của thiết bị. Không coi marker điểm đến trên bản đồ là bằng chứng GPS đang ở cạnh điểm đó.

Sau khi chạy 6 test client và 10 test UI, đã khởi động lại backend chính với mã NAV_007 mới; ngrok health HTTP 200/UP. Gửi lại đúng yêu cầu lỗi của app qua ngrok lúc 14:14 trả **HTTP 422, NAV_007**, không còn 429 hoặc thông báo provider tạm hỏng. Bài thử có xác thực dùng token của request đã bắt trong bộ nhớ, không ghi token vào file/log. Ledger sau xác minh là **72/768 credits**, còn 696; các lượt chẩn đoán lỗi không được hoàn dự phòng. Không thay đổi GPS giả lập hoặc điểm đến thay người dùng.
