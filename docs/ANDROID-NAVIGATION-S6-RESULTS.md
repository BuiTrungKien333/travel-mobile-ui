# S6 — nghiệm thu Android release và quyết định phát hành

Ngày: **24/11/2026**. Phạm vi người dùng chọn: **emulator trước**, chưa kết nối điện thoại vật lý.

**Cập nhật 25/11/2026:** giao diện chỉ đường đã được chỉnh theo ảnh mẫu, thêm ba loại bản đồ và tốc độ góc dưới tự ẩn khi thiếu dữ liệu. Xem [kết quả UI mới](ANDROID-NAVIGATION-UI-RESULTS.md). Các APK, source-provenance, soak và auth smoke bên dưới là bằng chứng ngày **24/11**; không gán kết quả cũ cho APK UI mới.

**Chưa nghiệm thu toàn tính năng/chưa đủ điều kiện phát hành.** Các mục nguồn thật, bản đồ offline/account và thiết bị còn thiếu không được chuyển thành PASS từ test logic hoặc build.
Ma trận từng case: [101 test case](ANDROID-NAVIGATION-S6-CASE-MATRIX.md). Đây là phần tổng hợp thay cho việc suy trạng thái hiện tại từ báo cáo lịch sử S0–S5.

## 1. Thay đổi trong S6

- Sửa attribution: thêm liên kết `Powered by Geoapify` cạnh tuyến, giữ liên kết OSM. Có test RED → GREEN; [Geoapify yêu cầu liên kết ghi nguồn cho Free plan](https://www.geoapify.com/pricing/).
- Thêm driver QA và entry point/package Android riêng cho release: `tests/android-navigation-s6-harness.tsx`, `tests/navigation-s6-app/`.
- Thêm `scripts/Run-Navigation-S6-Soak.ps1` và `scripts/verify-navigation-s6.mjs` cùng bốn test verifier. Verifier từ chối lượt thiếu/thời lượng ngắn, counter thiếu, watcher chưa dọn, provider traffic và log trộn nhiều run ID.
- Không sửa API, DB, Flyway, lịch trình, trạng thái đã ghé, dependency hoặc cấu hình production. Root layout, `app.config.js`, `app.json`, `eas.json` được đối chiếu SHA-256 với baseline S6 và giữ nguyên.
- Không bật các gate, không gửi dữ liệu/cài bản QA đè lên app `com.travel.mobile` đang dùng. Entry QA chỉ được chọn bằng Gradle init script; production APK không có marker `S6_RELEASE`.

## 2. APK đã build và kiểm tra

| Artifact | Vai trò | Kết quả |
|---|---|---|
| `.expo/navigation-s6/wego-s6-release-x86_64.apk` | App với entry production, build mới sau bản sửa attribution | Gradle `:app:assembleRelease` PASS; embedded Hermes; `debuggable=false`; không có QA marker hoặc file `.env` |
| `.expo/navigation-s6/wego-s6-qa-release-x86_64.apk` | App `com.travel.mobile.s6qa`, nhãn `WeGo S6 QA`, entry QA riêng | Gradle release PASS; `debuggable=false`; telemetry xác nhận `__DEV__=false`, Hermes; source map driver khớp source chạy |
| `.expo/navigation-s6/wego-s6-production-smoke-x86_64.apk` | Entry production với package `com.travel.mobile.s6smoke` riêng | Build PASS; embedded JS có cùng SHA-256 từng byte với APK production, chỉ đổi app ID/nhãn để kiểm auth mà không dùng dữ liệu app chính |

Build cuối: production **2m21s**, QA **1m19s**, production-entry smoke **1m52s**; lần build native đầu tiên **18m48s**. Gradle 9.3.1 có cảnh báo deprecation/cross-drive hard-link fallback, không làm build thất bại.
Android release package/version thực tế: **`com.travel.mobile`, versionCode 1, versionName 1.0.0**, min SDK **24**, target SDK **36**, ABI **x86_64**.
Toolchain đã đọc từ runtime/package: Node **24.22.1**, Expo **57.0.24**, React Native **0.86.3**, React **19.2.3**, RNMapbox **10.3.17**, Maven **3.9.16**.
Đây là APK cho emulator, chưa build/kiểm ARM64. Native version còn khác `app.json` (1.0.4), cần đồng bộ trước phát hành bằng quy trình native hiện có.

Các APK hiện ký bằng **Android Debug certificate** theo cấu hình Gradle sẵn có. Release variant không đồng nghĩa bản đã ký để phát hành.
[Android mô tả debug certificate không phù hợp để publish](https://developer.android.com/studio/publish/app-signing).
Không tự tạo hoặc thay khóa ký của người dùng trong S6.

Production build dùng process-scoped `NODE_ENV=production`, `EAS_BUILD_PROFILE=production`, `EXPO_PUBLIC_LAN_DEMO=false`,
`EXPO_PUBLIC_NAVIGATION_ENABLED=false`, `EXPO_PUBLIC_NAVIGATION_OFFLINE_MAPS_CONFIRMED=false`. Không ghi các giá trị này vào `.env.local`.
QA bật controller với identity/tuyến test trong entry riêng, không mở rollout production.

SHA-256:

- Production: `DC60221906359CAF9042941E8647892757809ACE46939D71B801EE61AFD48B20`.
- QA: `36486CABF0A541CA31BE00B34AC9CFF6755B34DA5FB00DB1360905C3D9E8A89E`.

## 3. Regression và kiểm tra artifact

| Kiểm tra đã chạy | Kết quả / giới hạn |
|---|---|
| `npm test` | **540 PASS**, 0 fail/skip; bốn test verifier và một test attribution bổ sung so với S5 |
| `mvnw.cmd -Dapi.version=1.44 test` | **583 PASS**, 0 fail/skip trên **Java 21.0.10**, 88 Surefire reports cùng xác nhận runtime 21.0.10; đặt `JAVA_HOME` tường minh và hoàn tất trong 3m16s. Lượt đầu chạy nhầm JVM 25.0.4.1 cũng pass nhưng không dùng làm baseline Java 21. PostgreSQL Testcontainers, không migrate/repair DB thật |
| `npx tsc --noEmit` và config QA | PASS |
| Runner continuity self-check | **6 PASS** cho biên delta thời gian; phát hiện khoảng gián đoạn lớn, không cộng nhầm thời gian suspend/clock jump |
| ESLint navigation + source/test/tool S6 | PASS, không có warning mới |
| Full-repo lint | **FAIL baseline: 65 lỗi, 5 cảnh báo**, không tăng so với S5; không dùng feature lint thay cho repo sạch |
| APK ZIP/Hermes | Cả hai có magic `C61FBC03C103191F`; production bundle 5.843.816 byte, QA 4.013.576 byte. Production không chứa QA marker/file `.env` |
| Source provenance (24/11) | **356 file source vật lý** của bundle production-entry smoke khớp mã tại thời điểm kiểm 24/11, không có file thay đổi/mất. Một require-context module là output ảo của Metro. Source mới ngày 25/11 có xác minh riêng trong báo cáo UI |
| Permissions manifest | Có coarse/fine location và vibration. Không có `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION`, `RECORD_AUDIO`; không khai báo cho phép cleartext trong manifest release |
| Backup | Manifest trỏ SecureStore backup/data-extraction rules; nguồn Expo loại preferences `SecureStore` khỏi cloud backup và device transfer |
| Boundary secret check có giới hạn | Hai giá trị local server `GEOAPIFY_API_KEY`, `CLOUDINARY_API_SECRET` đủ độ dài so sánh không xuất hiện nguyên chuỗi trong embedded JS. Không in giá trị ra log; không coi đây là audit secrets toàn bộ APK/native/remote environment |

Đây là rà soát hẹp theo hướng dẫn security-audit, không phải full codebase audit. Public Mapbox token/OAuth client ID là cấu hình public đã có; các phép kiểm trên không chứng minh mọi loại thông tin nhạy cảm đều vắng mặt trong mọi đường chạy.

## 4. Native release fixture và soak

AVD `Medium_Phone`, serial `emulator-5554`, **Android 17 / API 37**, x86_64, density **420**. Replay dùng tọa độ công khai giả lập; không phải tuyến được kiểm chứng ngoài đường.
Script đặt airplane mode, font scale **1,5** và viewport **960×1700** (khoảng **366 dp** ngang) trong lượt test; lưu trạng thái cũ để phục hồi.
Package QA mới có UID/storage riêng, không đọc refresh token/cache của app chính. GPS foreground dùng module `expo-location` native thật trong soak.

### Các self-check đã quan sát trên release

**10/10 PASS**: release flag, Hermes, vehicle/order, fallback TTS unavailable, arrival chờ người dùng, double-tap next offline chỉ chuyển một chặng,
owner/late callback, restore vào preview, preview offline giữ route và cleanup watcher.
Phần self-check dùng clock/GPS/provider ports có điều khiển để lặp lại; không được gọi là GPS/provider thật. Soak bên dưới dùng GPS native riêng.

### Kết quả lượt dài

**PASS subtest controller/GPS native trên QA release**: lượt `soak-20261124-184035`, run ID `s6-1795520452363`, verifier trả `passed: true`, không có lỗi. Thời lượng native **1.803.451 ms (30 phút 3,451 giây)**, **60 mẫu**, **52 mẫu GPS ready**, **1.509 callback GPS**, **39 lần start**. Tổng **43 watcher được tạo / 43 được dọn**, active cuối **0**, peak **1**, provider requests **0**; ghi nhận **6 lần pause / 7 lần resume**. Không cộng thời gian của các lượt thất bại trước đó.

Runner hoàn tất với exit code 0. `restored.json` xác nhận `verified: true`: airplane **0**, font scale **0,85**, không display override; kiểm tra độc lập sau dọn test cũng xác nhận màn hình vật lý **1080×2400**, chỉ còn package app chính `com.travel.mobile` trong nhóm package mobile. Hai package `s6qa`/`s6smoke` đã gỡ; không để GPS QA tiếp tục chạy. Request chống sleep tạm được gỡ trong `finally`.

`resources.csv` có **60 mẫu** từ giây 10 đến 1.847: PSS **124.981–156.760 KiB**, cuối **144.007 KiB**; RSS **233.360–263.084 KiB**, cuối **253.680 KiB**. `dumpsys cpuinfo` ghi khoảng **3,9–6,1%** theo cửa sổ đo của Android, không phải CPU tức thời. PSS cuối cao hơn mức thấp sau khởi động; số liệu này chưa chứng minh không rò bộ nhớ. Logcat cấp E lọc theo PID QA tại cuối lượt không có dòng lỗi; không thay kiểm tra trace/ANR toàn hệ thống.

Pilot đầu đã ngắt do wrapper PowerShell tiêu thụ cờ `adb logcat -d`; đã sửa wrapper và khôi phục emulator.
Lượt tiếp theo chỉ có 31 sample / 938.159 ms telemetry liên tục, sau đó host/emulator nhảy khoảng 5 giờ. Verifier từ chối vì thiếu complete/duration/sample/cleanup; lượt đó không tính PASS.
Runner đã bổ sung request tạm `ES_SYSTEM_REQUIRED` để ngăn sleep tự động trong test (không đổi screen-lock/display policy), tự gỡ khi kết thúc, và fail nếu khoảng loop host vượt 45 giây hoặc lùi quá 1 giây. Trạng thái Android vẫn được lưu và đọc lại để xác minh restore.
[Microsoft mô tả cơ chế này không chặn sleep do người dùng chủ động và không ngăn screensaver](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-setthreadexecutionstate).

Trong lượt chính, driver phát GPS replay, restart phiên khoảng mỗi **47 giây**, tick mỗi giây, lấy mẫu telemetry/memory/CPU khoảng mỗi **30 giây**;
ra Home/quay lại khoảng mỗi **5 phút**. Telemetry chỉ ghi counter, pha, chất lượng GPS, thời lượng và ID test; không ghi tọa độ, token hoặc lịch trình thật.
Đếm watcher là watcher điều hướng của controller; watcher ngắn dùng lấy fresh fix không được cộng vào counter này.

Không render Mapbox hoặc gọi routing/search trong QA. TTS và rung được tắt trong soak. Vì vậy số đo không đại diện hiệu năng bản đồ đầy đủ, pin thiết bị, Bluetooth hay chất lượng âm thanh.
Pin của emulator chỉ lưu làm metadata, không suy ra thời lượng pin ngoài thực địa.

### Accessibility/hiển thị

Native hierarchy ở font scale 1,5/viewport nhỏ có **29 node của package QA**, nhãn fixture rõ ràng và không có lỗi runtime được ghi trong snapshot đó.
Các controls dẫn đường nằm bên dưới phần self-check trong ScrollView của harness; snapshot ban đầu không nhìn thấy controls/tốc độ. Sau khi cuộn, hai snapshot `qa-controls-large-font.xml` và `qa-bottom-large-font.xml` xác nhận nhãn tốc độ `Tốc độ hiện tại: 0 km/h`, nội dung hướng dẫn, ba button có nhãn `Bật giọng nói`, `Bật rung cảnh báo`, `Kết thúc chỉ đường`. Ở snapshot đáy, cả ba button đều clickable/focusable, cao 136 px (khoảng 51,8 dp), nằm trong viewport. Hai attribution hiển thị đầy đủ; không suy khả năng mở liên kết hoặc TalkBack chỉ từ hierarchy. Không dùng phép kiểm hẹp này để tuyên bố mọi trạng thái đã đạt accessibility.

Sau soak, chạm link Geoapify trên chính QA release đã tạo intent `android.intent.action.VIEW https://www.geoapify.com/` và Chrome trở thành activity foreground. Không đánh giá nội dung trang: native XML ngay sau chuyển app trả `null root node`. Lệnh follow-up kiểm chạm OSM bị bộ duyệt tự động từ chối với lý do `blocked by policy`; ghi **NOT RUN**, không suy PASS từ test cấu trúc. Đã dừng/gỡ QA và kiểm tra lại cấu hình gốc sau phép thử bổ sung.
TalkBack chưa có trên image emulator; chưa thao tác reader hoặc xác nhận cảm nhận âm thanh. Source/test UI vẫn kiểm nhãn overspeed có mô tả và không gắn live announcement cho số tốc độ.
[Android khuyến nghị kiểm trực tiếp bằng dịch vụ accessibility](https://developer.android.com/guide/topics/ui/accessibility/testing).

### Entry production: anonymous auth smoke

APK smoke dùng bundle JS **byte-identical** với APK production (bundle SHA-256 `C84D6CB7DE15E3871694AA76021C1C51DEB0C21F19DB68948560B2A52B50FBBF`),
giữ entry/router/auth thật và UID/storage mới, không thay bằng QA auth ports. Mở cold-start qua private `/navigation`, rồi mở lại với trip parameters giả lập, đều quan sát được màn hình **“Chào mừng bạn trở lại / Đăng nhập”**;
không có controls bắt đầu/tốc độ/đi tiếp. Fine/coarse location vẫn **chưa được cấp**, không hiện yêu cầu GPS.
Native hierarchy và log process không ghi JS error trong lượt quan sát; không đo thời gian cold-start, lần dump đầu được lấy quá sớm trước khi form hiển thị và không tính PASS từ snapshot rỗng.
Không nhập credential, đăng nhập Google, mở trip thật hoặc gọi provider trong smoke này. Bằng chứng API 401 trước provider nằm ở backend integration tests.
Case AUTH-01 được đóng ở phạm vi emulator/anonymous guard; không suy thành nghiệm thu đăng nhập thành công, token expiry hoặc ownership UI trên release.

## 5. Gate nghiệm thu và quyết định

| Gate | Trạng thái | Cần có trước khi đóng |
|---|---|---|
| Release build/Hermes và regression tự động | Đạt phạm vi kỹ thuật đã mô tả | Không thay việc chạy user flow production đầy đủ |
| DEVICE-01 — tuyến thật trên release | PARTIAL | Backend/provider và render map thật, preview→rẽ→reroute→arrival→next với order/ownership đã xác minh |
| DEVICE-02 — audio/rung/Bluetooth | PARTIAL (cập nhật 25/11) | Release QA đã có callback TTS native và bằng chứng yêu cầu rung 180 ms; còn loa/tai nghe, mute/volume, chất lượng tiếng Việt và cảm nhận rung/Bluetooth thật |
| DEVICE-03/OFF-01 — bản đồ offline đầy đủ | BLOCKED | Style/glyph/tile thật trong vùng đã tải ở airplane mode, trong giới hạn account/storage đã xác minh |
| DEVICE-04 — accessibility | PARTIAL | TalkBack, controls/đủ trạng thái, font lớn, viewport nhỏ; không suy từ source/ảnh không có controls |
| DEVICE-05 — soak | PARTIAL; controller/native GPS PASS | Verifier xác nhận 30m03s/60 mẫu, watcher 43/43 và 0 provider request; full map và phần cứng chưa có |
| DEVICE-06 — hồi quy | PARTIAL | Suite/build/TypeScript/feature lint đã pass; baseline lint và production Android flow còn thiếu |
| G0/SRC-01…03/COST-06 | BLOCKED | Hạn chế xe đối chiếu độc lập, nguồn có duyệt, license/account no-overage toàn routing/search/maps/offline |
| Phát hành | **NO-GO** | Đóng P0/gap P1 phù hợp, ký release, version/ABI, privacy/permission/Data safety theo kênh phát hành |

Không bật gói trả phí, tải tile hoặc tự duyệt 367 ứng viên OSM để làm case thành PASS. Không dùng “không có dữ liệu” làm bằng chứng “không có biển/camera”.
`OFF-07` vẫn chỉ có bằng chứng cooldown/manual retry/loại callback cũ; chưa nghiệm thu tự reconnect/reroute với mạng/provider thật.
Các gate này được giữ mở dù số test tự động tăng. Ma trận 101 case phân biệt PASS theo lớp, PARTIAL, BLOCKED và NOT RUN.

## 6. Chạy lại và artifacts

Tại `D:/WWW_JAVA/travel-mobile-ui`, build entry production trước và lưu APK trước khi build QA:

```powershell
$env:NODE_ENV='production'
$env:EAS_BUILD_PROFILE='production'
$env:EXPO_PUBLIC_LAN_DEMO='false'
$env:EXPO_PUBLIC_NAVIGATION_ENABLED='false'
$env:EXPO_PUBLIC_NAVIGATION_OFFLINE_MAPS_CONFIRMED='false'
./android/gradlew.bat -p android :app:assembleRelease -PreactNativeArchitectures=x86_64 --max-workers=2
Copy-Item android/app/build/outputs/apk/release/app-release.apk .expo/navigation-s6/wego-s6-release-x86_64.apk
./android/gradlew.bat -p android --init-script "$PWD/tests/navigation-s6-app/release.init.gradle" :app:assembleRelease -PreactNativeArchitectures=x86_64 --max-workers=2
Copy-Item android/app/build/outputs/apk/release/app-release.apk .expo/navigation-s6/wego-s6-qa-release-x86_64.apk
./scripts/Run-Navigation-S6-Soak.ps1
# Chạy verifier với thư mục soak vừa tạo:
node scripts/verify-navigation-s6.mjs .expo/navigation-s6/soak-<timestamp>/telemetry.log .expo/navigation-s6/soak-<timestamp>/verification.json
```

Script chỉ cho phép serial dạng `emulator-*`, kiểm application ID trước install, không nhắm package app chính. Nếu terminal/process bị kill làm `finally` không chạy,
đọc `run.json.original` để khôi phục airplane mode, font scale, display override và dừng package QA; không mặc định là đã restore chỉ vì lệnh bị ngắt.

Artifacts Git-ignored tại `.expo/navigation-s6/`: APK, SHA/hash/audit JSON, production/QA build logs, mobile test logs; Java 21 ở `travel-system/backend/target/navigation-s6-java21-tests.log` và `navigation-s6-java21-version.log`,
TypeScript/lint logs, native XML layout và từng thư mục `soak-*` chứa `run.json`, `telemetry.log`, `resources.csv`, `verification.json`, `restored.json`.
Không cần đưa APK/token/dữ liệu cá nhân vào Git. Chưa commit, push hoặc publish.
