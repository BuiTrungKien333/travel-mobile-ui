import type { NavigationManeuver } from "../types/navigation-contract";
const instructions: Record<NavigationManeuver["type"], string> = {
  None: "Tiếp tục đi", StartAt: "Bắt đầu đi", StartAtRight: "Bắt đầu đi về bên phải", StartAtLeft: "Bắt đầu đi về bên trái",
  DestinationReached: "Bạn đã đến điểm dừng", DestinationReachedRight: "Bạn đã đến điểm dừng ở bên phải", DestinationReachedLeft: "Bạn đã đến điểm dừng ở bên trái",
  Straight: "Đi thẳng", SlightRight: "Chếch phải", Right: "Rẽ phải", SharpRight: "Rẽ ngoặt phải", TurnAroundRight: "Quay đầu về bên phải", TurnAroundLeft: "Quay đầu về bên trái",
  SharpLeft: "Rẽ ngoặt trái", Left: "Rẽ trái", SlightLeft: "Chếch trái", ExitRight: "Ra lối bên phải", ExitLeft: "Ra lối bên trái", StayRight: "Đi sát nhánh bên phải", StayLeft: "Đi sát nhánh bên trái",
  Merge: "Nhập làn", MergeRight: "Nhập làn bên phải", MergeLeft: "Nhập làn bên trái", Roundabout: "Đi vào vòng xuyến", FerryEnter: "Đi vào bến phà", FerryExit: "Rời bến phà",
};
function roundedMeters(meters: number) { const unit = meters < 1000 ? 10 : 100; return Math.max(0, Math.round(meters / unit) * unit); }
export function formatMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "—";
  const rounded = roundedMeters(meters);
  return rounded >= 1000 ? `${(rounded / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} km`
    : `${rounded.toLocaleString("vi-VN")} m`;
}
export function formatManeuver(maneuver: { type: string; streets: string[]; roundaboutExit: number | null }, meters?: number): string {
  const type = maneuver.type;
  if (!(type in instructions)) return "Hướng dẫn chưa có dữ liệu.";
  if (type.startsWith("DestinationReached") && meters !== undefined && Number.isFinite(meters))
    return `Điểm dừng ở phía trước, cách khoảng ${roundedMeters(meters)} mét.`;
  let text = instructions[type as NavigationManeuver["type"]];
  if (type === "Roundabout" && maneuver.roundaboutExit != null) text += `, đi theo lối ra thứ ${maneuver.roundaboutExit}`;
  if (!type.startsWith("DestinationReached") && maneuver.streets.length)
    text += `${["None", "Straight", "StartAt", "StartAtRight", "StartAtLeft"].includes(type) ? " theo " : " vào "}${maneuver.streets.join(" / ")}`;
  if (meters !== undefined && Number.isFinite(meters) && meters > 15)
    text = `Sau khoảng ${roundedMeters(meters)} mét, ${text.charAt(0).toLocaleLowerCase("vi-VN")}${text.slice(1)}`;
  return `${text}.`;
}
