# Kiểm tra S4 trên Android — 24/11/2026

## Kết luận và phạm vi

**12/12 kiểm tra telemetry đạt trên Android emulator, chưa nghiệm thu dữ liệu biển/camera thật hoặc chạy đường thật.**
Không phát hiện lỗi runtime S4 trong các ca đã quan sát. Không sửa logic production trong lượt này.

- Thiết bị đang mở của người dùng: `emulator-5554`, `com.travel.mobile`, Android **17 / API 37**, x86_64, màn hình 1080×2400.
- Native app có Expo SDK 57; dùng Metro sẵn có ở repo gốc `D:/WWW_JAVA/travel-mobile-ui`.
- Backend người dùng đã restart: health localhost và ngrok UP; OpenAPI `NavigationResponse.safety` đã có trên tiến trình đang chạy.
- Ledger navigation trước/sau: **753/768 credit/24 giờ**, không tăng. Không lấy tuyến Geoapify thật vì còn 15 credit, cần dự phòng 32 cho một lần lấy tuyến.
- Catalog OSM vẫn chưa bật: chưa có dữ liệu được duyệt. App thường hiển thị UNKNOWN đúng; không tự phê duyệt 367 ứng viên.

## Cách kiểm tra có kiểm soát

Dùng `tests/android-navigation-s4-harness.tsx` với nhãn lớn **KIỂM THỬ S4 · DỮ LIỆU GIẢ LẬP**.
Driver sử dụng `ForegroundNavigation`, `NavigationGuidance`, schema và native adapters thật của tính năng.
Chỉ thay port lấy tuyến bằng fixture, port identity bằng identity test, connectivity bằng offline; không gọi API lấy tuyến/Geoapify.
Auth/session thông thường của root app vẫn được giữ; các request auth/profile thông thường không phải đối tượng được mock.

GPS được phát qua emulator `geo fix` và NMEA, đi vào `expo-location`/Android fused provider thật.
TTS dùng `expo-speech` chọn giọng Việt thật; rung dùng `Vibration` thật. Không mock hai module này trên thiết bị.
Fixture biển/camera không phải dữ liệu OSM đã xác minh và không được đưa vào backend `.env` hoặc luồng navigation thường.
Đường thử là đường hình học dọc kinh tuyến ở tọa độ công cộng; không dùng nó làm bằng chứng router ô tô/xe máy hợp lệ ngoài thực địa.

Root layout được sao lưu byte-for-byte trước khi mount driver tạm. Đã khôi phục, kiểm SHA-256,
Reload app bằng dev menu và quan sát lại màn hình WeGo thông thường, vẫn đăng nhập.
Không còn import driver trong `src/`; không tạo route public/dev entry còn sót trong app production.

## Bằng chứng theo ca

| Ca | Kết quả quan sát trên Android | Mức kết luận |
|---|---|---|
| SPEED-01 | Native GPS khoảng 36 km/h, fixture giới hạn 40: số 36 bình thường, không đỏ | PASS trong fixture |
| SPEED-02/03 | Khoảng 45 km/h đổi riêng số tốc độ sang đỏ, giảm về khoảng 39 trở lại bình thường; speech giữ 2, rung giữ 0 qua lần vượt/giảm này | PASS vượt/giảm; bằng đúng 40 chỉ có unit test |
| SPEED-05 | Cùng khoảng 50 km/h: fixture ô tô 60 không đỏ; fixture xe máy 40 đỏ. Đổi vehicle không giữ giới hạn cũ | PASS logic theo vehicle, không xác nhận tuyến thật |
| SPEED-06/07 | Trước zone unknown; vào đoạn biết giới hạn; ra khỏi cuối zone trở lại unknown với GPS ready, không nói “không giới hạn” | PASS replay, chưa hiệu chỉnh sai số ngoài đường |
| SPEED-04 | Route không có safety: khoảng 50 km/h vẫn unknown và không đỏ | PASS fixture missing-data |
| SPEED-08 / EVENT-07 | Fixture có `validUntil` đã qua: giới hạn unknown, không có event hoạt động dù GPS khoảng 50 km/h | PASS client expiry guard |
| EVENT-01 | Có đủ biển tốc độ, camera tốc độ, camera đèn đỏ, vật cản và đường sửa; quan sát các biểu tượng, câu tiếng Việt, khoảng cách có “khoảng … m”, nguồn test rõ ràng | PASS rendering/evaluation bằng fixture |
| EVENT-05 | GPS lặp không phát cùng event liên tục; telemetry kiểm tra khoảng cách giữa các lần đọc cùng loại trong cùng phiên. Lặp sau cooldown 120 giây được phép | PASS trong khoảng ghi nhận |
| EVENT-06 | Trong phiên event đầu, lệnh camera được xếp sau lệnh rẽ gần đó; native onDone có hoạt động | PASS thứ tự lệnh; chưa nghe để kết luận chất lượng/đọc chồng âm thanh |
| EVENT channels | Tắt cả hai: event vẫn hiển thị, speech/rung không tăng. Chỉ bật rung: speech giữ 20, rung 9→10. Sau tắt rung/bật voice: có lệnh camera, rung giữ 10 | PASS công tắc độc lập |
| EVENT-09 / LIFE | Home: state paused, speed/limit null, đỏ false, events rỗng, watch 6/remove 6. Sau xử lý hủy, dumpsys không còn request GPS của app. Quay lại từ Recents: fresh GPS, watch 7/remove 6, không gọi lại port route (vẫn 6) | PASS AppState replay |
| PRIV-01 identity test | Đổi identity test xóa route/fix/limit/events và hủy watcher. Không logout hay đổi tài khoản thật của người dùng | PASS controller với identity giả lập, không thay nghiệm thu đổi tài khoản thật |

Các hàng là phần đã chạy của case kế hoạch, không đồng nghĩa mọi điều kiện U/I/D/S của case đã được nghiệm thu.
Khoảng cách trong lượt native là trên đường thử thẳng; kiểm tra tuyến cong, đường song song, cầu vượt và dữ liệu gắn đường thật vẫn còn thiếu.

## Native TTS và rung

`voice=ready` từ adapter chọn ngôn ngữ Việt; đã nhận callback `onDone` trên Android.
Một số lệnh bị hủy/preempt khi đổi hướng, đổi fixture, ra nền hoặc dừng — không yêu cầu mọi lệnh đều có onDone.
Chưa xác nhận bằng việc nghe âm thanh hoặc cảm nhận rung trên điện thoại vật lý.

`dumpsys vibrator_manager` ghi nhận `com.travel.mobile`, `played: Step=180ms`, trạng thái `finished`.
Thời gian thực tế emulator xử lý có thể dài hơn thời lượng yêu cầu; đây là bằng chứng API native được hệ thống xử lý, không phải hiệu chỉnh độ rung phần cứng.

## Kiểm tra đã chạy và artifacts

Driver: `tests/android-navigation-s4-harness.tsx`.
Verifier: `tests/android-navigation-s4-verify.mjs`, đọc telemetry quan sát được, không gọi lại engine để tự sinh kết quả mong đợi.

```powershell
node tests/android-navigation-s4-verify.mjs
npx tsc --noEmit -p .expo/navigation-s4/android-recheck/tsconfig.json
```

Verifier: **1.776 bản ghi, 12 PASS, 0 FAIL**. TypeScript source + driver: PASS.
`git diff --check`: không có lỗi whitespace; cảnh báo CRLF của các thay đổi cũ được giữ nguyên.
Không chạy lại full backend/mobile suite vì không đổi business code; kết quả 514 mobile và backend 581 + 50 targeted cuối của lượt S4 trước vẫn được ghi riêng.

Artifacts Git-ignored: `.expo/navigation-s4/android-recheck/`:

- `checks.json`, `checks-run.log`, `telemetry.log`: dữ liệu và kết quả 12 kiểm tra.
- `speed-36-known.png`, `speed-45-known.png`, `speed-39-known.png`: màu số tốc độ.
- `car-50-limit60.png`, `bike-50-limit40.png`, `zone-end-unknown.png`.
- `events-first.png`, `events-obstacle-roadworks.png`: đủ năm nhóm biểu tượng/nội dung.
- `channels-both-off.png`, `channels-vibration-only.png`, `channels-voice-only.png`.
- `unknown-50.png`, `expired-50.png`, `resumed.png`.
- `native-vibrator-final.txt`, `location-background-settled.txt`, `location-final.txt`, `runtime-errors.log`.
- `db-baseline.txt`, `db-final.txt`: chỉ count/hash, không dump dữ liệu người dùng.
- `root-layout.original.txt`, `root-layout.mount.json`, `restore-layout.ps1`: bản sao/guard phục hồi.
- `final-normal-app.png`: app thường sau khi khôi phục và Reload.

Log lỗi ReactNativeJS/AndroidRuntime được kiểm tra ở cuối: 0 dòng lỗi trong phần log thu được.
Không coi điều đó là chứng minh mọi chức năng app không có lỗi.

## Trạng thái đã khôi phục

- Root layout SHA-256 trước/sau: `92D1117C983366F688C7EDEE9D0AF9E3D3738B63B9DEB8FBB6A1F189ADD9C394`.
- App thường đã Reload, không còn màn hình/route/giới hạn fixture; phiên đăng nhập thật được giữ.
- GPS emulator trả về cấu hình vị trí ban đầu 37.421997, -122.084000, tốc độ 0. Cache last-known của Android có thể giữ fix cũ đến lần GPS tiếp theo; không tiếp tục tracking test.
- Wi-Fi/mobile data vẫn 1/1; không đổi cấu hình TTS hoặc quyền vị trí của người dùng.
- Kết thúc driver: watch 9/remove 9, state idle, limit null, đỏ false, events rỗng.
- Cả 5 fingerprint `trips/trip_places/itineraries/itinerary_items/itinerary_day_settings` khớp baseline.
- Credit vẫn 753; 0 migration thất bại. Không sửa ledger, hạn mức, key, `.env` hay schema.

## Việc còn lại

Nguồn OSM thật có đủ bằng chứng vẫn **BLOCKED/NO DATA**, do đó app thường tiếp tục hiển thị UNKNOWN.
Chưa kiểm tra E2E tuyến thật nối backend mới với catalog thật, vì chưa có catalog được duyệt và chưa đủ quota tuyến.
Chưa nghe/đo TTS và rung trên máy vật lý, chạy đường thật, kiểm tra biển theo làn/giờ, road ID/giao cắt/cầu vượt,
GPS bằng đúng giới hạn, đổi tài khoản thật, và pending response từ server ngay lúc ra nền.
Các việc này không được chuyển sang PASS chỉ vì 12 assertion emulator đã đạt.
