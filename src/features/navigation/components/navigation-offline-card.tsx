import { View } from "react-native";
import { AppText } from "@/components/ui/app-text";
import { AppButton } from "@/components/ui/app-button";
import { useAppTheme } from "@/hooks/use-app-theme";
import type { OfflineView } from "../services/navigation-offline";
export function offlineMessage(state: OfflineView) {
  if (state.error) return ({ OFFLINE_MAPS_BLOCKED: "Tải bản đồ đang khóa: chưa xác minh gói miễn phí và giới hạn tài khoản.",
    OFFLINE_AREA: "Tuyến quá rộng để tải bản đồ trong giới hạn hiện tại. Có thể lưu tuyến và hướng dẫn riêng.",
    OFFLINE_SIZE: "Gói vượt giới hạn bộ nhớ. Gói đã lưu trước đó được giữ lại.",
    OFFLINE_EXPIRED: "Tuyến đã lưu quá 24 giờ. Kết nối mạng để lấy tuyến mới.",
    OFFLINE_CORRUPT: "Không đọc được gói đã lưu. Hãy xóa gói rồi lưu lại.",
    OFFLINE_CLEANUP: "Chưa xóa hết dữ liệu tải. Hãy thử xóa lại.",
    OFFLINE_NATIVE: "Bản ứng dụng chưa hỗ trợ tải bản đồ ngoại tuyến.",
    OFFLINE_STORAGE: "Không lưu được dữ liệu, có thể bộ nhớ đã đầy. Gói tốt trước đó được giữ lại.",
    OFFLINE_PARTIAL: "Chưa tải đủ bản đồ. Kiểm tra mạng và bộ nhớ rồi thử lại.",
  } as Record<string, string>)[state.error] ?? "Chưa lưu được gói. Hãy thử lại.";
  if (state.phase === "saving") return `Đang lưu gói: ${Math.round(state.percent)}%`;
  if (state.phase === "ready") return "Đã tải tuyến, hướng dẫn và bản đồ khu vực (mức thu phóng 12–16).";
  if (state.phase === "partial") return "Đã lưu tuyến và hướng dẫn. Chưa tải đầy đủ bản đồ khu vực.";
  return "Chưa có gói cho tuyến này. Tuyến đang mở chỉ được giữ trong phiên hiện tại.";
}
export function NavigationOfflineCard({ state, canSave, canRestore, canDelete, disabled, onSave, onMaps, onRestore, onDelete, onCancel }: {
  state: OfflineView; canSave: boolean; canRestore: boolean; canDelete: boolean; disabled: boolean;
  onSave: () => void; onMaps: () => void; onRestore: () => void; onDelete: () => void; onCancel: () => void;
}) {
  const theme = useAppTheme(), saving = state.phase === "saving";
  return <View style={{ gap: theme.spacing.sm }}>
    <AppText variant="sectionTitle" accessibilityRole="header">{"Dùng khi mất mạng"}</AppText>
    <AppText accessibilityLiveRegion="polite">{offlineMessage(state)}</AppText>
    <AppText variant="caption" tone="muted">{"Một gói trên thiết bị · tuyến tối đa 128 KB · bản đồ 25 MB · tuyến dùng trong 24 giờ. Cảnh báo giữ thời hạn riêng. Tìm tuyến mới cần mạng."}</AppText>
    {saving ? <AppButton variant="outline" onPress={onCancel}>{"Hủy tải"}</AppButton> : <>
      {canSave ? <>
        <AppButton variant="outline" disabled={disabled} onPress={onSave}>{"Lưu tuyến và hướng dẫn"}</AppButton>
        <AppButton variant="outline" disabled={disabled} onPress={onMaps}>{"Tải thêm bản đồ khu vực"}</AppButton>
      </> : null}
      {canRestore ? <AppButton variant="outline" disabled={disabled} onPress={onRestore}>{"Mở tuyến đã lưu"}</AppButton> : null}
      {canDelete ? <AppButton variant="outline" disabled={disabled} onPress={onDelete}>{"Xóa gói đã lưu"}</AppButton> : null}
    </>}
  </View>;
}
