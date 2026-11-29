import { Image } from "expo-image";
import { View } from "react-native";
import { AppText } from "../../../src/components/ui/app-text";
import { getSampleImage } from "../../../src/features/trip/utils/trip-images";
import { useAppTheme } from "../../../src/hooks/use-app-theme";

// This bundled photo previously decoded to the exact 192 MB bitmap in the crash.
export default function Bitmap() {
  const theme = useAppTheme();
  return <View style={{ flex: 1, padding: theme.spacing.xl, backgroundColor: theme.colors.background }}>
    <AppText>{"QA · Ảnh lịch trình sau khi giảm kích thước"}</AppText>
    <Image source={getSampleImage("bitmap-0")} contentFit="cover" allowDownscaling
      style={{ width: theme.layout.sampleStopImageSize, height: theme.layout.sampleStopImageSize }}
      onLoad={() => console.info("BITMAP_QA_LOADED", "fixed")} />
  </View>;
}
