# Kết quả S2 — Android foreground và repo gốc

Ngày: **23/11/2026**. [Kế hoạch](ANDROID-NAVIGATION-IMPLEMENTATION-PLAN.md).

**Code S2 và kiểm thử tự động đã triển khai; chưa nghiệm thu một chặng thật trên
Android.** Automatic approval review chặn lệnh mở AVD/Metro (`blocked by policy`),
không nêu lý do chi tiết. Không dùng build/bundle/unit test thay bằng chứng chạy
native. G0 về nguồn, hạn chế phương tiện, license và chi phí chưa đạt toàn bộ;
navigation vẫn mặc định tắt.

## 1. Vị trí code và bảo toàn thay đổi

- Backend: `D:/WWW_JAVA/travel-system`, branch `feature/directions`.
- Mobile: `D:/WWW_JAVA/travel-mobile-ui`, branch `refactor/memory`, nền `850ae19`.
  Đây là repo được người dùng chỉ từ đầu; máy không có thư mục `travel-system-mobile`.
- Đã chuyển S0/S1/S2 và kiểm SHA-256 từng file: 34 backend, 42 mobile tại thời điểm
  chuyển. Mọi chỉnh sửa tiếp theo thực hiện trực tiếp trong hai repo gốc.
- Mỗi repo chỉ còn main working directory trong `git worktree list`; không có
  worktree phụ hoạt động, không tạo thêm worktree.
- Giữ slug APK, EAS owner/project ID, profile `preview`/production tùy chỉnh và
  rule `/credentials.json`. Fast-forward nền mobile giữ các cập nhật version/assets
  cùng tùy chỉnh người dùng. Không ghi đè `.env`/`.env.local`.
- Backup/manifest: `travel-system/backend/target/navigation-transfer/`, được Git
  ignore. `retired-mobile-workspace` là bản lưu phục hồi, marker `.git` đã đổi tên,
  không còn là worktree. Chưa commit/push các thay đổi S0/S1/S2.

Thư mục `D:/WWW_JAVA/travel-system-directions` còn lại rỗng, không có `.git`/code
và không đăng ký worktree. Lệnh xóa thư mục rỗng bị automatic review chặn
(`blocked by policy`, không có lý do chi tiết); không tiếp tục tìm cách vượt chặn.

## 2. Chức năng đã nối

- Quick entry trong danh sách chuyến đi; trip entry ở ngày lịch đã lưu, chặn khi
  đang lưu/reorder. Quick không tạo trip; trip giữ thứ tự đã lưu và điểm lặp.
- Route Expo Router `/navigation` kiểm param, auth và rollout riêng; UI preview
  không cho khách bỏ qua login để lấy GPS/provider. Param trip sai không chuyển
  âm thầm thành quick.
- Ô tô/xe máy gọi đúng mode S1; đổi xe bỏ tuyến cũ. Search Việt Nam debounce 350 ms,
  key theo owner/phiên/query, truyền cancellation signal và ẩn data/error query cũ.
- Chọn đích từ search hoặc chạm bản đồ. Thiếu tọa độ bị chặn; không thay tuyến lỗi
  bằng đường nối thẳng. Preview có metrics, ordered waypoints, nguồn và geometry.
- Dẫn chặng đầu: GPS/current speed, mét/thời gian còn lại ước tính, hướng dẫn Việt,
  camera theo vị trí/hướng đủ tin cậy, nút bám lại và nút kết thúc.
- Arrival cần fix mới và dwell; thông báo rồi chờ thao tác. Không tự check-in,
  hoàn thành trip hay chuyển chặng. Đi tiếp nhiều chặng/auto reroute thuộc S3.
- `expo-speech ~57.0.3` theo SDK 57, đã được người dùng chấp thuận. Thiếu module hoặc
  giọng Việt hiện rõ và giữ hướng dẫn chữ; không dùng tiếng Anh thay thế.
- Background/blur/logout/đổi account/dừng phiên hủy GPS, HTTP và TTS; callback cũ
  không được áp dụng. Trở lại cần GPS mới. Account hoặc snapshot ngày lịch đổi sẽ
  remount phiên, bỏ cả search/đích đang chọn của phiên trước.
- Raw speed limit không trở thành giới hạn pháp lý. Giới hạn tốc độ/camera/sự cố
  vẫn UNKNOWN. Tô đỏ quá tốc độ và cảnh báo thuộc S4; gói offline thuộc S5.

Chỉ thêm expo-speech, giữ phiên bản dependency khác. Thêm declaration cho CSS asset
Mapbox có thật trong package exports để sửa TypeScript baseline. Generator SDK 57
tái tạo route declarations cũ; không tắt Router/TypeScript checks. Test EAS không
còn giả định tên `preview-lan`; app config khóa cleartext ở profile production.

## 3. Ngưỡng trong test

| Mục | Chính sách kỹ thuật |
| --- | --- |
| GPS đầu phiên | Subscription có thể hủy; chờ tối đa 15 giây, bỏ fix cũ/kém. |
| Freshness / accuracy | Tuổi tối đa 15 giây, future tolerance 2 giây; accuracy tối đa 30 m. |
| Speed / heading | m/s → km/h; speed âm/null/NaN/Infinity hoặc trên 100 m/s thành unknown. Heading chỉ dùng khi speed ≥2 m/s và trong [0,360). |
| Đứng yên | Không tăng progress dưới max(15 m, 2×accuracy); khi đang chạy dùng ngưỡng 5 m. |
| Projection | Cách geometry trên 35 m hoặc nhiều ứng viên mơ hồ thì ngừng chỉ dẫn/TTS chắc chắn. Marker không bị snap. |
| Hướng dẫn | Mét tương đối dọc geometry, đọc một lần mỗi maneuver trong 150 m. Không tạo turn cho segment thiếu metadata. |
| Arrival | Còn ≤25 m theo geometry, cách đích ≤25 m; fix mới xác nhận ít nhất 5 giây. |

Chưa có map matching theo tầng đường; không khẳng định phân biệt mọi đường song
song/cầu vượt. Đây không phải dung sai pháp lý hoặc bằng chứng độ phủ toàn quốc.

## 4. Test trước code và kết quả

Contract/formatter/GPS/client/session/entry/UI có scaffold để chạy RED bằng assertion
trước implementation. Test biên đã bắt và sửa: stationary jitter, pause lặp mất
resume, báo đã đến sớm, GPS đầu phiên không hủy native request, TTS khi GPS không
chắc chắn và retry vô hạn khi thiếu native map capability. Không tính lỗi thiếu
module/compile làm RED chứng minh hành vi.

| Kiểm tra tại repo mobile gốc | Kết quả | Log dưới `.expo/navigation-s2/` |
| --- | --- | --- |
| Test S2 | **36 PASS** | `tests-original.log` |
| Regression mobile | **465 PASS, 0 fail, 0 skipped** | `regression-final-original.log` |
| TypeScript | **PASS** | `typecheck-original.log` |
| Lint file S2/config liên quan | **PASS**, không lỗi/warning mới | `lint-navigation-original.log` |
| Lint toàn repo | FAIL baseline: **65 error, 5 warning**, cùng số lượng S0 | `lint-original.log` |
| Android bundle mới tại repo gốc | **PASS**, Hermes 7.1 MB | `android-export-original.log` |
| APK native tại repo gốc | **PASS**, 549 tasks, debug x86_64 | `gradle-original-debug.log` |
| Expo Doctor | **20/21**; 13 patch mismatch có trước | `expo-doctor.log` |
| Fixture với schema client | **PASS**, không gọi mạng | Lượt xác minh cuối |
| Chạy UI một chặng bằng native GPS/TTS/map | **BLOCKED** | Automatic approval review chặn AVD/Metro |

APK tại `android/app/build/outputs/apk/debug/app-debug.apk`, package
`com.travel.mobile.s2test`, min SDK 24/target SDK 36, ABI x86_64. Suffix chỉ qua init
script test local, không đổi application ID production/cài đè app đang có. Build
dùng Android project local sẵn có, không ghi đè native project bằng prebuild mới.

Log RED/GREEN trước chuyển thư mục được giữ: `core-red`, `api-red`, `session-red`,
`entry-red`, `ui-red`, `safety-red`, `initial-gps-red`, `capability-red` và các lượt
GREEN. RED first-fix từng để timeout test phát sinh rejection sau assertion; harness
đã thêm finally cleanup, GREEN không còn pending timer/subscription.

Backend tại repo gốc: **570 test PASS, 0 failure, 0 error, 0 skipped**, Java 21.0.10,
gồm 6 Flyway và 4 application test. Lượt đầu thiếu Docker; lượt tiếp theo có 25
context lỗi do PostgreSQL container startup timeout. Lượt serial sau build Android
đã PASS toàn bộ trong 3:53 phút; giữ cả log lỗi để đối chiếu. Bằng chứng cuối:
`travel-system/backend/target/navigation-transfer/backend-original-serial-java21.log`.
Các test dùng PostgreSQL 17 container, không migrate database local gốc.

## 5. Ánh xạ case và phần chưa nghiệm thu

| Case | Đã kiểm tự động | Còn thiếu |
| --- | --- | --- |
| AUTH-01…04 | Guard/client/identity callbacks; backend quyền được S1 kiểm | Deep link/expiry UI Android. |
| FLOW-01,04,05 | Saved order, mode/correlation, tọa độ thiếu, start gate | Trip/native map thật. |
| FLOW-02,03 | Search/client/UI và chọn tọa độ đã nối | Thao tác end-to-end Android. |
| FLOW-06 | Key/signal và chặn data/error query cũ | Native test response đảo thứ tự. |
| GPS-01…04 | Clock/fix, speed/heading, stale/accuracy, native-port cleanup | GPS phần cứng/quyền Android. |
| GPS-05 | Geometry mơ hồ/off-route ngừng chỉ dẫn/TTS | Đường song song/cầu vượt ngoài thực địa. |
| GPS-06 | Đứng yên không nhảy progress/hướng dẫn | Chuỗi GPS thật. |
| LIFE-01…04 | Pause/resume lặp, đổi owner, late callback, pending watch/TTS cleanup | Lock/unlock/audio trên thiết bị. |

Tổng 465 không đồng nghĩa 101 case đặc tả PASS. **S2 chưa đánh dấu hoàn thành
nghiệm thu native.** S3/S4/S5 chưa được gộp vào kết luận hoàn thành S2.

## 6. Postman và các chặn của môi trường

Đã chuẩn bị collection S2 và `postman/mocks/navigation-mobile/` theo DTO S1/mẫu công
khai S0. Đây là demo auth và một mẫu ô tô Hà Nội, xe máy trả unavailable, không
ghi DB/gọi provider. Production không import mock.

CLI generate thành công; runtime bị lỗi **Postman Private Cloud manifest (registry
policy) không đọc được**. Collection localhost bị connection refused: lượt này
FAIL do môi trường, không phải 7 request PASS. Không sửa registry, bỏ policy, đăng
nhập hoặc publish cloud. Syntax/schema fixture PASS; runtime mock chưa được xác
minh thành công.

Lệnh mở AVD/Metro smoke bị kiểm duyệt tự động chặn, chỉ trả `blocked by policy`,
không có lý do chi tiết. Không tìm cách vượt chặn hoặc ghi kết quả chưa quan sát
thành công. Các kiểm tra native cần D vẫn giữ trạng thái thiếu bằng chứng.

## 7. Để nghiệm thu tiếp

Cập nhật sau S3 và các bản sửa: xem `ANDROID-NAVIGATION-S2-S3-RECHECK.md` cho bằng chứng Android/API thật, các lỗi đã sửa và kết quả regression mới. Những giới hạn native trong báo cáo cũ chỉ được gỡ theo từng ca đã quan sát ở báo cáo kiểm tra lại.

1. Chạy một chặng Android trong môi trường cho phép; kiểm GPS/quyền/giọng Việt/map,
   arrival, background và logout.
2. Dùng backend S1 với source/quota đã xác minh hoặc khôi phục Postman theo chính
   sách quản trị để dùng local mock; không bật dùng thật chỉ để vượt gate.
3. Xử lý baseline lint và G0 trước phát hành; UNKNOWN riêng không hoàn thành FR-10.

```powershell
npm test
npx tsc --noEmit
npx eslint src/features/navigation 'src/app/(workspace)/navigation.tsx' app.config.js src/types/mapbox-css.d.ts
npm run lint
```
