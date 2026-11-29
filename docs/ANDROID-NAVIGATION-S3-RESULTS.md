# S3 — Tiến trình từng chặng, tính lại tuyến, đi tiếp

Cập nhật nghiệm thu Android và bug fix sau S3: `ANDROID-NAVIGATION-S2-S3-RECHECK.md`. Các số test phía dưới là lịch sử theo từng lần chạy; không thay thế kết quả mới ở báo cáo kiểm tra lại.

## Test trước khi code

Test mới: `tests/navigation-progress.test.ts`, bổ sung `navigation-api.test.ts` và `navigation-ui.test.ts`.
Lần RED đầu: 12 test progress, 11 FAIL và 1 PASS trên S2; log `.expo/navigation-s3/red-progress.log`.
Toàn bộ test S3 ban đầu: 24 ca, 15 FAIL / 9 PASS (`red-all.log`). Bổ sung các ca biên trước khi sửa từng lỗi: native watch lỗi khi next, corridor arrival ở đường song song, và xóa cảnh báo khi quay về tuyến (`red-edge-cases.log`, `red-arrival-corridor.log`, `red-rejoin.log`).

Ngưỡng demo cần hiệu chỉnh trên Android thật:
- Chỉ nhận GPS mới, accuracy ≤30m; không cộng các fix trùng thời gian.
- Off-route: khoảng cách đến geometry trừ sai số GPS >55m, ít nhất 3 fix liên tục trong ≥5 giây; khoảng cách giữa các fix ≤15 giây.
- Một fix nhiễu, mất GPS hoặc projection mơ hồ ở đường song song không đủ điều kiện reroute.
- Một request tại một thời điểm; cooldown 30 giây. Sau mất mạng/lỗi, chỉ retry bằng thao tác người dùng, không tự lặp.
- Trước tuyến mới, kiểm tra health backend (không tiêu lượt provider); không khẳng định đây là kiểm tra Internet/provider tuyệt đối.
- Tiến trình tăng theo geometry và chuyển động có thể xảy ra theo thời gian; không nhận bước nhảy lớn tức thời.
- Arrival: còn ≤25m theo geometry, GPS cách cuối geometry ≤25m và cách tim tuyến ≤12m liên tục ≥5 giây; chỉ chặng hiện tại được xét.
- Next: chỉ khi đã đến, lấy GPS mới; dùng chặng tiếp đã tải nếu đang gần đầu chặng, kể cả offline. Nếu đã rời đầu chặng thì cần mạng để lấy suffix mới. Bấm hai lần không bỏ điểm.
- Mọi reroute giữ nguyên vehicle, điểm chưa hoàn thành và toàn bộ expectedPlaceIds của snapshot lịch trình; cả chặng về điểm xuất phát nếu có.
- Điểm cuối chỉ kết thúc khi người dùng xác nhận. Không ghi check-in, itinerary hay complete trip.

## Điều kiện hoàn thành

- Test REROUTE-01…06, ARRIVE-01…04 chạy được và đạt ở cấp logic/API client/UI, gồm response cũ, logout/background, lỗi/quota, offline, bấm next trùng.
- Toàn bộ test mobile và TypeScript đạt; lint phần thay đổi đạt; ghi riêng lỗi lint nền.
- Android bundle kiểm tra được; kiểm thử GPS/TTS/mạng trên thiết bị ghi đúng PASS/NOT RUN.
- Không migration/schema mới; không thay đổi lịch sử Flyway, không gọi provider trả phí, không bật feature gate mặc định.

## Kết quả

Code S3 và test tự động đã triển khai trực tiếp trong `D:/WWW_JAVA/travel-mobile-ui`, không tạo worktree. Backend tiếp tục dùng hợp đồng S1 tại `D:/WWW_JAVA/travel-system`; S3 không sửa Java, SQL, dependency hoặc cấu hình native. Các thay đổi trước đó và tùy chỉnh của người dùng được giữ nguyên, chưa commit/push S3.

### Phạm vi code

- `services/foreground-navigation.ts`: tiến trình chặng hiện tại, snapshot target riêng, suffix theo số điểm đã hoàn thành, khóa next đồng thời, bỏ response cũ, hủy reroute khi quay về tuyến/background/logout/đổi phiên.
- `utils/navigation-location.ts`: phân biệt lệch tuyến với projection mơ hồ; corridor arrival hẹp hơn ngưỡng định vị hướng dẫn.
- `api/navigation-api.ts` và `services/native-navigation-ports.ts`: health preflight 5 giây có AbortSignal trước yêu cầu reroute; dùng Axios chung, không thêm thư viện mạng.
- `components/navigation-guidance.tsx`, `screens/navigation-screen.tsx`, `i18n/navigation-copy.ts`: tên điểm hiện tại, khoảng cách/ETA của đúng chặng, trạng thái dùng tuyến đã tải, retry sau cooldown, nút next và kết thúc ở điểm cuối.

### Test case và bằng chứng

| Case | Kết quả tự động | Bằng chứng / giới hạn |
| --- | --- | --- |
| REROUTE-01 | PASS | Lấy origin mới, giữ xe máy/ô tô và B→C; sau khi đã đến B chỉ lấy C; giữ toàn bộ snapshot expectedPlaceIds; giữ chặng về xuất phát sau khi đã hết placeIds. |
| REROUTE-02 | PASS | Fix lệch đơn lẻ, accuracy kém, đường song song mơ hồ, timestamp trùng, gap GPS lớn không đủ điều kiện tính lại. |
| REROUTE-03 | PASS | Nhiều fix trong khi request chờ và cooldown không tạo request thứ hai. |
| REROUTE-04 | PASS | Bỏ response cũ khi đổi target/vehicle, background, logout hoặc quay về tuyến; response thành công giữ raw GPS mới nhất. |
| REROUTE-05 | PASS | Health không truy cập được thì không gọi route, giữ route/GPS; không health/routing loop; retry tường minh sau cooldown; về tuyến thì bỏ cảnh báo. |
| REROUTE-06 | PASS | Timeout/network/quota/5xx giữ route; chỉ retry tường minh có cooldown. 401/403/NAV_003 dừng hướng dẫn và xóa route, không retry như lỗi mạng. |
| ARRIVE-01/02 | PASS | Đến B thì chờ, không tự đi C. Runtime chỉ có cổng GPS/route/TTS, không có lời gọi ghi check-in/itinerary/complete-trip. Chưa đối chiếu DB bằng phiên Android thực tế. |
| ARRIVE-03 | PASS | Double tap chỉ next một lần; GPS mới; offline dùng chặng đã tải khi ở đầu chặng; đã rời điểm thì lấy suffix từ origin mới; lỗi offline không bỏ điểm; native watch lỗi sau next không báo đã đến nhầm; stop trùng tọa độ vẫn cần next riêng. |
| ARRIVE-04 | PASS ở mô phỏng | Điểm cuối chờ nút kết thúc; từ chối GPS nhảy tức thời và đường song song cách tim tuyến khoảng 19m. Không khẳng định phân biệt được mọi đường song song sát nhau chỉ bằng GPS. |
| Toàn bộ test mobile | PASS | `npm test`: **489/489**, không skip/cancel/todo, gồm **60 test navigation**, tăng **24** so với S2. Log `.expo/navigation-s3/all-tests.log`. |
| TypeScript | PASS | `npx tsc --noEmit`, exit 0; `.expo/navigation-s3/typecheck.log`. |
| Lint phần chỉ đường | PASS | `npx eslint src/features/navigation 'src/app/(workspace)/navigation.tsx'`, exit 0, không warning; `.expo/navigation-s3/lint-changed.log`. |
| Lint toàn repo | FAIL nền | `npm run lint`: 65 lỗi / 5 cảnh báo, cùng số lượng báo cáo S2 (`.expo/navigation-s2/lint-original.log`); không lỗi nào trong feature navigation; `.expo/navigation-s3/lint-all.log`. |
| Bundle Android | PASS | `EXPO_NO_DOTENV=1 npx expo export --platform android --output-dir .expo/navigation-s3/android-export --max-workers 2`; Hermes 7.1MB, exit 0; `.expo/navigation-s3/android-export.log`. Đây là bundle S3, không phải APK S3 đã chạy. |

Các test trên chạy production session/projection/formatter/API client/UI với cổng GPS, TTS, health và routing được điều khiển. Đây không phải bằng chứng gọi Geoapify thật hay lái xe thực địa. Không chạy thêm probe provider và không thay đổi giới hạn ngân sách S1.

### Flyway và repo

- `git worktree list`: mỗi repo chỉ có thư mục gốc, backend `feature/directions`, mobile `refactor/memory`.
- Không có migration S3. V20 canonical / V27 legacy là thay đổi S1 đã kiểm chứng; không sửa checksum/history, không migrate DB gốc trong S3.
- Kết quả backend gần nhất vẫn là S1/S2: 570 test Java 21 PASS. Không chạy lại backend cho thay đổi chỉ ở TypeScript/UI.
- Navigation vẫn mặc định tắt: `EXPO_PUBLIC_NAVIGATION_ENABLED=false`. Các gate dữ liệu/chi phí/license S0 không tự được gỡ.

### Kiểm thử Android còn phải làm

**NOT RUN/BLOCKED ở thiết bị**: lần chạy smoke native trước bị hệ thống tự động từ chối thao tác khởi động AVD + Metro (`blocked by policy`, không cung cấp lý do chi tiết). S3 không thử cách vòng qua chặn đó. Không ghi PASS cho GPS/TTS/reroute thực tế, HTTP đi từ app tới backend, hoặc offline map đầy đủ.

Khi có môi trường Android chạy được, cần kiểm chứng: lệch đường liên tục và quay về tuyến; airplane mode; quota/timeout; arrival ở đường song song; hai điểm trùng; chặng về xuất phát; next double tap; logout/background trong lúc reroute; giọng tiếng Việt không đọc lệnh cũ. Dùng GPS replay/fixture cho tình huống lỗi, không cần cố chạy sai đường ngoài thực tế.

Ngưỡng 55m/3 fix/5 giây, corridor 12m và cooldown 30 giây là cấu hình demo cần hiệu chỉnh trên thiết bị. Backend health có thể không phản ánh kết nối tới provider; route failure vẫn giữ tuyến đã tải. Offline hiện chỉ chứng minh logic tiếp tục với tuyến trong phiên, tải map/cache bền vững thuộc S5.

**Trạng thái S3: code và test tự động hoàn tất; chưa đóng gate nghiệm thu Android của kế hoạch.** S4/S5 chưa triển khai.

## Sửa lỗi mở app Android sau S3 — ExpoLocation

Người dùng báo `Cannot find native module 'ExpoLocation'` và Router cảnh báo thiếu default export của `/navigation`. Route thực tế đã có `export default`; import `expo-location` ở đầu `native-navigation-ports.ts` ném lỗi trước khi Router nạp xong module. Bản `com.travel.mobile` trên emulator đang mở được cài từ 04/11, trước binary hiện tại.

Đã viết hai test RED mô phỏng binary thiếu module trước khi sửa. Chuyển `expo-location` sang import khi thực hiện GPS; việc import route, kiểm tra tài khoản hoặc tạo ports không đòi hỏi native module. Thiếu module trả lỗi `GPS_NATIVE_UNAVAILABLE` có thông báo cập nhật app; không giả lập GPS. Hủy lấy fix trước khi import không tải module. Thêm test session chứng minh lỗi được hiển thị và không gọi routing.

Kết quả:
- Regression **492/492 PASS**, 20 test native-ports/session PASS; TypeScript và lint phần navigation PASS. Full lint vẫn 65 lỗi / 5 cảnh báo nền.
- Build trực tiếp native project hiện có: `android/gradlew.bat :app:assembleDebug --no-daemon --max-workers=2 -PreactNativeArchitectures=x86_64`, Java 21, không prebuild/clean hoặc sửa cấu hình người dùng. **BUILD SUCCESSFUL**, 549 task, 2m09s.
- Generated `ExpoModulesPackageList.kt` đăng ký cả `expo.modules.location.LocationModule` và `expo.modules.speech.SpeechModule`.
- APK `android/app/build/outputs/apk/debug/app-debug.apk`: `com.travel.mobile`, x86_64. Đã `adb install -r -t` vào **emulator-5554** thành công, giữ dữ liệu app.
- Dùng emulator và Metro người dùng đang mở sẵn; không tạo emulator hay khởi động Metro mới. Mở app bằng deep link dev-client đã khai báo trong manifest.
- **PASS startup smoke**: UI ở màn hình Đăng nhập, có Email/Mật khẩu/Kết nối máy chủ, 65 node của app và 0 nhãn lỗi khởi động. Tiến trình mới có `Running "main"`, 0 lỗi thiếu ExpoLocation và 0 cảnh báo default export navigation.
- Log/bằng chứng trong `.expo/navigation-location-fix/`: `red.log`, `green.log`, `all-tests.log`, `typecheck.log`, `lint-changed.log`, `lint-all.log`, `gradle-debug.log`, `startup-check.json`, `ui-check.json`.

Chỉ nghiệm thu khởi động app, chưa đăng nhập hoặc xin quyền/lấy GPS/routing thật. Đọc runtime bằng Hermes inspector chưa hoàn tất (timeout), không dùng làm bằng chứng module GPS hoạt động. Gate dẫn đường/GPS/TTS ngoài thực tế vẫn chưa đóng; các kết quả NOT RUN ở phần trên không tự chuyển thành PASS.
