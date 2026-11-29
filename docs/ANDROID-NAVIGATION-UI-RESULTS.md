# Giao diện chỉ đường theo ảnh mẫu — 25/11/2026

Cập nhật sau báo cáo này: [hiển thị ngay tuyến lịch trình đã vẽ và bỏ thông tin phụ](ANDROID-NAVIGATION-TRIP-PREVIEW-RESULTS.md), **553 test PASS**. Các số build, hash APK và kiểm tra native bên dưới thuộc snapshot UI trước cập nhật đó.

Đã triển khai giao diện mới cho Android: bản đồ toàn màn hình, theme tối riêng của màn hình chỉ đường, giữ Ocean Teal; chỉ dẫn rẽ ở trên, thời gian/quãng đường và nút **Thoát** ở dưới. Form tìm điểm/chọn xe vẫn dùng luồng hiện có trước khi có tuyến.

## Hành vi đã thay đổi

- Tốc độ nằm ở góc dưới trái của vùng bản đồ, phía trên bảng tóm tắt. Chỉ hiện khi đang dẫn đường, GPS ready và tốc độ là số hữu hạn không âm. **0 km/h vẫn hiện**; thiếu tốc độ, GPS cũ/yếu/không chắc, tạm dừng hoặc đến điểm thì ẩn cả widget. Giới hạn tốc độ chỉ hiện khi controller có dữ liệu áp dụng được; không thêm giá trị giả.
- Banner lấy chỉ dẫn và loại rẽ từ controller, không đoán mũi tên từ chuỗi tiếng Việt. Chỉ dẫn kế tiếp chỉ hiện khi có maneuver tiếp theo phù hợp. Preview hiển thị điểm xuất phát/đích và số điểm trung gian; giữ thứ tự lịch trình.
- Bảng dưới tính tổng quãng đường/thời gian còn lại qua các chặng. Giờ đến chỉ ước tính khi có fix GPS ready; không lấy giờ hiện tại để bịa ETA cho preview offline hoặc GPS cũ. Nút đi tiếp vẫn cần thao tác, không tự check-in/đổi lịch trình.
- Cụm nút nổi có loại bản đồ, giọng nói, bám vị trí và thông tin tuyến. Sheet thông tin giữ nguồn dữ liệu, giới hạn cảnh báo, điều khiển rung và thao tác offline hiện có.
- Bộ chọn có **Mặc định / Vệ tinh / Địa hình** với trạng thái lựa chọn, nhãn accessibility và sheet đóng được. Đổi style tại chỗ, không remount bản đồ hay bắt đầu lại phiên chỉ đường. Style lỗi có nút thử lại và không khóa việc chọn style khác.
- Bản đồ offline hiện có chỉ tải Streets: khi đang dùng gói đó, giữ đúng style đã tải và khóa lựa chọn chưa có trong gói. Không đổi schema cache, tải thêm pack hoặc bật gate offline/account.
- Giữ logo/attribution Mapbox, đặt phía trên bảng dưới; link Geoapify nằm ngay cạnh tuyến, nguồn OSM và chi tiết vẫn có trong thông tin tuyến. Không sao chép tile, ảnh hoặc logo Google từ ảnh tham khảo.

Style đã đối chiếu với [Mapbox Classic Styles](https://docs.mapbox.com/map-styles/guides/classic-styles/): `dark-v11` cho Mặc định trong theme tối, `satellite-streets-v12`, `outdoors-v12`; gói offline giữ `streets-v12`.

## Kiểm tra tự động và build

| Kiểm tra | Kết quả |
|---|---|
| Full mobile suite | **549 PASS**, 0 fail/skip; 9 test bổ sung so với baseline S6 ngày 24/11 |
| TypeScript app và entry QA | PASS |
| ESLint navigation, icon/token thay đổi và các test/entry QA liên quan | PASS, 0 lỗi/cảnh báo mới |
| Full-repo lint | Baseline vẫn **65 lỗi / 5 cảnh báo**; không disable rule hoặc sửa lan tính năng khác |
| Android QA release cuối | PASS, **2m17s** |
| Android production-entry release cuối | PASS, **2m20s** |
| Source map → source | **52 file QA / 359 file production** khớp nguyên văn, không thay đổi/mất file; require-context ảo được tách riêng |
| APK | Cả hai `debuggable=false`, Hermes; production không chứa marker `S6_FEEDBACK` |

Không sửa dependency, Expo config, API, DB, khóa ký hoặc rollout. `AppTheme` được bổ sung semantic token cho banner, tuyến, nút thoát và kích thước layout. `NavigationView` chỉ bổ sung metadata maneuver tùy chọn để vẽ mũi tên.

## Kiểm tra trên emulator release

AVD `emulator-5554`, viewport **960×1700**, density **420** (ngang khoảng **366 dp**); kiểm font **100% / 150%**.
QA dùng package riêng `com.travel.mobile.s6qa`: tuyến, vị trí và catalog giả lập, controller/Guidance và SDK Mapbox thật; speech/haptics đi qua adapter native. Không dùng tài khoản, trip hoặc dữ liệu GPS của app chính.

- Native hierarchy xác nhận tốc độ **72 km/h**, mô tả vượt tốc độ và vị trí góc dưới trái; trường hợp GPS cũ có **0 node tốc độ**, vẫn có thông báo GPS. Preview font 150% có nút bắt đầu enabled sau khi map ready, không có widget tốc độ.
- Đã chạm lựa chọn cả ba style, quan sát map ready và hình ảnh Mapbox thật. Trong lượt đổi style, controller giữ **1 watcher**, **0 request routing/search**. Đây không phải chứng minh chi phí SDK bằng 0.
- Sau thao tác kéo bản đồ khi GPS cũ rồi đổi sang Vệ tinh, tuyến giả lập giữ vị trí raster trong ROI: trung vị x **519 → 519 px**, lệch **0 px**, 58 hàng mẫu mỗi ảnh. Phép đo hẹp này xác nhận trường hợp giữ viewport đã chạy, không thay benchmark toàn Mapbox.
- Callback native TTS tiếng Việt hoàn tất và log VibratorManager có yêu cầu **180 ms** từ package QA. Không coi callback hoặc emulator là bằng chứng chất lượng nghe/rung, volume hay Bluetooth ngoài thiết bị thật.
- TalkBack **17.0.0.889642762** đã bind, `touchExplorationEnabled=true`, không có service crash trong snapshot; đã quan sát focus native tại attribution Mapbox. Chưa nghiệm thu đầy đủ thứ tự focus/gesture của toàn bộ controls bằng reader. Các thao tác ADB và hierarchy không được quy thành PASS toàn TalkBack. Phương pháp tham khảo: [Google TalkBack navigation](https://support.google.com/accessibility/android/answer/6006598?hl=en).

Ảnh/log và JSON xác minh nằm ở `.expo/navigation-s6/20261125-followup/`: `final-overspeed.png`, `final-map-types.png`, `final-satellite.png`, `final-preview-large.png`, `final-stale.png`, `final-pan-before.png`, `final-pan-after.png`, `ui-hierarchy-verification.json`, `pan-verification.json`, `final-map-switch.log`, `final-vibrator-history.txt`.
Ảnh có nhãn **TUYẾN GIẢ LẬP · S6 QA**, không phải tuyến đã đối chiếu ngoài đường.

Đã gỡ QA và đọc lại cài đặt sau test: `final-cleanup.json` trả **verified=true**, chỉ còn app chính `com.travel.mobile`; font **0,85**, kích thước vật lý **1080×2400**, night mode **no**, rotation **free**, airplane **0**, accessibility/touch exploration tắt và danh sách service/synth trở về `null`. Quyền thông báo TalkBack dùng tạm để xử lý dialog trong test đã khôi phục đúng **granted=false** cùng flags ban đầu. Không để QA tiếp tục phát tiếng/rung hoặc chạy watcher.

## Artifact và phạm vi nghiệm thu

| APK nội bộ x86_64 | SHA-256 |
|---|---|
| `wego-navigation-ui-release.apk` — `com.travel.mobile` | `D1DD78A0EFB2DB3CCB6C4569CE89AAE49BEC293ACC7275D07076B9BC54C941EF` |
| `wego-navigation-ui-qa-final.apk` — `com.travel.mobile.s6qa` | `3932E87E23C228673BE95729A07F56C87DBE6ABFBF41DA7366B1431684CA5035` |

APK ở cùng thư mục artifacts trên, ký bằng cấu hình debug certificate hiện có; chưa phải bản để đưa lên cửa hàng. Main app không bị cài đè. Chưa commit, push hoặc publish.

**S6 toàn phần vẫn NO-GO.** Bằng chứng soak GPS 30m03s và auth smoke ngày 24/11 thuộc APK được ghi trong [báo cáo S6](ANDROID-NAVIGATION-S6-RESULTS.md), không tự chuyển thành soak full-map hoặc auth smoke của APK UI mới. Các gate nguồn giao thông, license/account/cost, offline tiles thật, thiết bị vật lý, Bluetooth và nghiệm thu accessibility toàn luồng vẫn mở. Backend không đổi; 583 test Java 21 ngày 24/11 là bằng chứng hồi quy gần nhất, không ghi là chạy lại ngày 25/11.
