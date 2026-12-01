import { useI18n } from "@/hooks/use-i18n";

const vi = {
  title: "Gợi ý lịch trình",
  close: "Quay lại",
  scope: (destination?: string, dayCount?: number) =>
    destination
      ? `${destination} · ${dayCount ? `${dayCount} ngày · ` : ""}Lịch trình mới`
      : "Lịch trình mới",
  intro: "Lịch trình chỉ được lưu khi bạn chọn Áp dụng.",
  origin: "Điểm xuất phát",
  originHint: "Chọn địa điểm trong danh sách hoặc tìm theo tên.",
  originPlaceholder: "Nhập địa điểm xuất phát",
  quickSearch: "Gợi ý tìm nhanh",
  quickSearchEmpty: "Chưa có gợi ý địa điểm. Thử tìm theo tên.",
  current: "Dùng vị trí hiện tại",
  locate: "Lấy vị trí hiện tại",
  originError: "Hãy chọn điểm xuất phát có tọa độ hợp lệ.",
  searching: "Đang tìm địa điểm…",
  searchEmpty:
    "Chưa tìm thấy địa điểm. Thử tên khác hoặc dùng vị trí hiện tại.",
  searchError: "Không tìm được địa điểm. Kiểm tra kết nối và thử lại.",
  locationError: "Chưa lấy được vị trí. Kiểm tra quyền vị trí và GPS.",
  start: "Giờ bắt đầu",
  end: "Giờ kết thúc",
  timeHint: "Chọn theo giờ 24 tiếng · ví dụ 08:00 hoặc 17:00.",
  timeError: "Giờ kết thúc phải sau giờ bắt đầu.",
  interests: "Bạn thích trải nghiệm gì?",
  excluded: "Không muốn trải nghiệm",
  pace: "Nhịp độ",
  relaxed: "Thong thả",
  balanced: "Vừa phải",
  active: "Năng động",
  additionalText: "Mô tả thêm (không bắt buộc)",
  additionalTextHint:
    "Nêu sở thích hoặc yêu cầu riêng. Thông tin mâu thuẫn với biểu mẫu sẽ cần bạn xác nhận.",
  review: "Tóm tắt yêu cầu",
  reviewInterests: "Ưu tiên",
  reviewExcluded: "Tránh",
  reviewExtra: "Yêu cầu thêm",
  reviewOneWay: "Không quay về điểm xuất phát",
  return: "Quay về điểm xuất phát mỗi ngày",
  generate: "Tạo bản nháp",
  generateLoading: "Đang tạo bản nháp…",
  loadingTitle: "Đang mở gợi ý lịch trình",
  loadingMessage: "Đang tải chuyến đi và bản nháp mới nhất.",
  pendingTitle: "Đang hoàn tất yêu cầu trước",
  pendingMessage: "Máy chủ vẫn đang xử lý. Trạng thái sẽ tự cập nhật.",
  generatingTitle: "AI đang chuẩn bị bản nháp",
  generatingMessage:
    "Đang đọc yêu cầu, tìm địa điểm phù hợp và tính lịch trình. Có thể mất khoảng một phút.",
  applyingTitle: "Đang thêm lịch trình vào chuyến đi",
  applyingMessage: "Vui lòng chờ trong khi hệ thống lưu các điểm dừng.",
  preview: "Bản nháp chưa lưu vào lịch trình",
  unapplied: "Chưa áp dụng",
  places: "địa điểm",
  ai: "Có đề xuất từ AI",
  fallback: "Lịch trình cơ bản",
  mixed: "AI kết hợp phương án cơ bản",
  estimate:
    "Khoảng cách và thời gian di chuyển là ước lượng đường chim bay theo 35 km/h, chưa phải tuyến đường thực tế. Chế độ di chuyển của bản này là ô tô.",
  routing:
    "Lịch trình dùng thời gian di chuyển theo đường ô tô từ Mapbox. Nếu dịch vụ không khả dụng, bản nháp sẽ ghi rõ khi dùng ước lượng.",
  road: "Khoảng cách và thời gian dự kiến theo đường ô tô từ Mapbox. Thứ tự ghé được tối ưu theo thời gian di chuyển; chưa tính giao thông trực tiếp của ngày đi.",
  unreachable:
    "Chưa tìm được tuyến đường bộ nối đủ các điểm. Hãy điều chỉnh điểm xuất phát hoặc địa điểm trước khi áp dụng.",
  notCalculated: "Chưa tính tuyến đường vì yêu cầu chưa đủ điều kiện lập lịch.",
  unassignedRoad: "Chưa tìm được đường ô tô phù hợp để ghé điểm này.",
  requiredRoad: "Điểm bắt buộc chưa nối được với tuyến đường.",
  unassignedConflict:
    "Chưa phù hợp với quỹ thời gian hoặc điều kiện của lịch trình.",
  unassignedOther: "Chưa được chọn vào phương án này.",
  weather:
    "Thời tiết chỉ tham khảo tại điểm xuất phát, chưa kiểm tra theo từng điểm và giờ ghé.",
  weatherUnknown: "Chưa có dự báo thời tiết phù hợp cho các ngày đi.",
  day: "Ngày",
  minutes: "phút",
  visit: "Tham quan",
  transit: "Di chuyển",
  rest: "Nghỉ/đệm",
  returnAt: "Dự kiến quay về",
  unassigned: "Chưa xếp lịch",
  issues: "Lưu ý trước khi áp dụng",
  blocked: "Cần điều chỉnh yêu cầu trước khi áp dụng.",
  apply: "Áp dụng lịch trình",
  replace: "Thay thế lịch trình",
  keepCurrent: "Giữ lịch hiện tại",
  confirmReplacement: "Xác nhận thay thế",
  replacementRequired: "Chuyến đi đã có lịch. Tải lại để xem lịch hiện tại và xác nhận thay thế.",
  replacementPreview: "Bản nháp được tạo riêng. Lịch hiện tại chỉ đổi khi bạn xác nhận thay thế.",
  replacementSummary: (oldDays: number, oldStops: number, newDays: number, newStops: number) =>
    `Lịch hiện tại có ${oldDays} ngày có điểm ghé và ${oldStops} lượt ghé. Bản nháp có ${newDays} ngày có điểm ghé và ${newStops} lượt ghé. Toàn bộ lịch hiện tại sẽ được thay bằng bản nháp.`,
  edit: "Chỉnh yêu cầu / tạo lại",
  retry: "Thử lại yêu cầu này",
  retryApply: "Thử áp dụng lại",
  newRequest: "Chỉnh yêu cầu / tạo bản nháp mới",
  reload: "Tải lại",
  loading: "Đang mở bản nháp…",
  errorTitle: "Chưa thể hoàn tất",
  generic: "Yêu cầu chưa hoàn tất. Kiểm tra kết nối rồi thử lại.",
  network: "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.",
  timeout:
    "Yêu cầu mất nhiều thời gian hơn dự kiến. Hãy tải lại để kiểm tra trạng thái mới nhất.",
  server: "Máy chủ đang gặp sự cố tạm thời. Hãy thử lại sau ít phút.",
  aiUnavailable:
    "Dịch vụ gợi ý AI chưa phản hồi. Hãy thử lại sau; nếu lỗi tiếp tục, liên hệ quản trị viên.",
  notFound:
    "Không tìm thấy chuyến đi hoặc bản nháp này. Tải lại dữ liệu để tiếp tục.",
  conflict:
    "Chuyến đi hoặc địa điểm đã thay đổi. Tải lại dữ liệu mới trước khi tạo hoặc áp dụng bản nháp.",
  expired: "Bản nháp đã hết hạn và không thể áp dụng. Hãy tạo bản nháp mới.",
  pending:
    "Yêu cầu trước đang xử lý hoặc đã bị gián đoạn. Trạng thái sẽ tự cập nhật; nếu vẫn chờ, hãy tải lại sau ít phút.",
  failed:
    "Yêu cầu trước chưa hoàn tất. Hãy chỉnh lại yêu cầu và tạo bản nháp mới; lịch trình hiện tại vẫn được giữ nguyên.",
  unsupported:
    "Gợi ý AI áp dụng cho chuyến đang lên kế hoạch từ 1–3 ngày, có tỉnh/thành hợp lệ và chưa khởi hành.",
  limited: "Bạn đã tạo nhiều yêu cầu. Chờ một phút rồi thử lại.",
  tooManyDays: (count: number) =>
    `Gợi ý AI hiện hỗ trợ chuyến từ 1 đến 3 ngày. Chuyến này có ${count} ngày; hãy chọn chuyến tối đa 3 ngày để tiếp tục.`,
  unavailable: "Chức năng gợi ý chưa được bật trên máy chủ này.",
  invalid: "Kiểm tra các thông tin đã nhập.",
  advanced: "Thêm tùy chọn",
  less: "Thu gọn tùy chọn",
  chooseInterest: "Chọn sở thích hoặc mô tả thêm nhu cầu.",
};

const en: typeof vi = {
  title: "Suggest an itinerary",
  close: "Back",
  scope: (destination?: string, dayCount?: number) =>
    destination
      ? `${destination} · ${dayCount ? `${dayCount} day${dayCount === 1 ? "" : "s"} · ` : ""}New itinerary`
      : "New itinerary",
  intro: "Your itinerary changes only when you apply the proposal.",
  origin: "Starting point",
  originHint: "Choose a place from the list or search by name.",
  originPlaceholder: "Enter a starting place",
  quickSearch: "Quick suggestions",
  quickSearchEmpty: "No suggested places yet. Try searching by name.",
  current: "Use current location",
  locate: "Use current location",
  originError: "Choose a starting point with valid coordinates.",
  searching: "Searching places…",
  searchEmpty:
    "No places found. Try another name or use your current location.",
  searchError: "Could not search places. Check your connection and retry.",
  locationError: "Location unavailable. Check GPS and location permissions.",
  start: "Start time",
  end: "End time",
  timeHint: "Choose 24-hour time · for example 08:00 or 17:00.",
  timeError: "End time must be after start time.",
  interests: "What do you enjoy?",
  excluded: "Experiences to avoid",
  pace: "Pace",
  relaxed: "Relaxed",
  balanced: "Balanced",
  active: "Active",
  additionalText: "Additional details (optional)",
  additionalTextHint:
    "Describe interests or special requests. If they conflict with the form, you’ll be asked to review them.",
  review: "Request summary",
  reviewInterests: "Prefer",
  reviewExcluded: "Avoid",
  reviewExtra: "Extra request",
  reviewOneWay: "Do not return to the origin",
  return: "Return to the starting point each day",
  generate: "Generate draft",
  generateLoading: "Creating draft…",
  loadingTitle: "Opening itinerary suggestions",
  loadingMessage: "Loading the trip and its latest draft.",
  pendingTitle: "Finishing the previous request",
  pendingMessage:
    "The server is still processing it. Status will update automatically.",
  generatingTitle: "AI is preparing your draft",
  generatingMessage:
    "Reading your request, finding suitable places and arranging the itinerary. This may take about a minute.",
  applyingTitle: "Adding the itinerary to your trip",
  applyingMessage: "Please wait while the stops are saved.",
  preview: "Draft — not saved to your itinerary",
  unapplied: "Not applied",
  places: "places",
  ai: "Includes AI suggestions",
  fallback: "Basic itinerary",
  mixed: "AI with basic alternatives",
  estimate:
    "Distances and travel times use straight-line estimates at 35 km/h, not real road routes. This version uses driving mode.",
  routing:
    "The itinerary uses Mapbox driving times. If the service is unavailable, the draft clearly labels estimated travel.",
  road: "Distances and estimated driving times are from Mapbox. Stop order minimizes travel time; live traffic on your travel dates is not included.",
  unreachable:
    "No road route could connect all selected places. Adjust the origin or places before applying.",
  notCalculated:
    "Travel has not been calculated because the request is not ready for scheduling.",
  unassignedRoad: "No suitable driving route could reach this place.",
  requiredRoad: "This must-visit place could not be connected to the route.",
  unassignedConflict:
    "Does not fit the available time or schedule constraints.",
  unassignedOther: "Not selected for this proposal.",
  weather:
    "Weather is advisory at the origin only, not checked for every stop and visit time.",
  weatherUnknown: "No suitable forecast is available for these dates.",
  day: "Day",
  minutes: "min",
  visit: "Visit",
  transit: "Travel",
  rest: "Rest/buffer",
  returnAt: "Estimated return",
  unassigned: "Not scheduled",
  issues: "Review before applying",
  blocked: "Adjust your request before applying.",
  apply: "Apply itinerary",
  replace: "Replace itinerary",
  keepCurrent: "Keep current itinerary",
  confirmReplacement: "Confirm replacement",
  replacementRequired: "This trip already has an itinerary. Reload to review it and confirm replacement.",
  replacementPreview: "Drafts are created separately. Your itinerary changes when you confirm replacement.",
  replacementSummary: (oldDays: number, oldStops: number, newDays: number, newStops: number) =>
    `The current itinerary has ${oldDays} days with stops and ${oldStops} visits. The draft has ${newDays} days with stops and ${newStops} visits. The draft will replace the entire current itinerary.`,
  edit: "Edit request / generate again",
  retry: "Retry this request",
  retryApply: "Try applying again",
  newRequest: "Edit request / create a new draft",
  reload: "Reload",
  loading: "Opening draft…",
  errorTitle: "Could not complete this request",
  generic:
    "The request could not be completed. Check your connection and try again.",
  network: "Could not connect to the server. Check your network and try again.",
  timeout:
    "The request took longer than expected. Reload to check the latest status.",
  server:
    "The server is temporarily unavailable. Please try again in a few minutes.",
  aiUnavailable:
    "The AI suggestion service did not respond. Try again later; contact an administrator if the issue continues.",
  notFound:
    "This trip or draft could not be found. Reload the data to continue.",
  conflict:
    "The trip or places have changed. Reload the latest data before creating or applying a draft.",
  expired:
    "This draft has expired and can no longer be applied. Generate a new draft.",
  pending:
    "The previous request is still processing or was interrupted. Status updates automatically; if it remains pending, reload in a few minutes.",
  failed:
    "The previous request did not complete. Edit the request and create a new draft; your current itinerary is unchanged.",
  unsupported:
    "AI suggestions are available for planning trips of 1–3 days with a valid province and no departure yet.",
  limited: "Too many requests. Wait a minute and retry.",
  tooManyDays: (count: number) =>
    `AI itinerary suggestions currently support trips of 1–3 days. This trip has ${count} days; choose a trip of up to 3 days to continue.`,
  unavailable: "AI planning is not enabled on this server.",
  invalid: "Check your input and try again.",
  advanced: "More options",
  less: "Fewer options",
  chooseInterest: "Choose an interest or describe your request.",
};

export const tagLabels = {
  MUSEUM: ["Bảo tàng", "Museums"],
  HISTORY: ["Lịch sử", "History"],
  CULTURE: ["Văn hóa", "Culture"],
  ART: ["Nghệ thuật", "Art"],
  LOCAL: ["Địa phương", "Local"],
  MARKET: ["Chợ", "Markets"],
  SHOPPING: ["Mua sắm", "Shopping"],
  BEACH: ["Biển", "Beaches"],
  SCENERY: ["Ngắm cảnh", "Scenery"],
  RELAX: ["Thư giãn", "Relaxing"],
  OUTDOOR: ["Ngoài trời", "Outdoors"],
  PARK: ["Công viên", "Parks"],
  ARCHITECTURE: ["Kiến trúc", "Architecture"],
  TEMPLE: ["Chùa", "Temples"],
} as const;

export function usePlanningCopy() {
  const { locale } = useI18n();
  return { copy: locale === "en" ? en : vi, locale };
}
