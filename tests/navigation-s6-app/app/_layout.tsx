import { Stack } from "expo-router";
import { ThemeProvider } from "expo-router/react-navigation";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useColorScheme } from "react-native";
import { darkTheme, lightTheme } from "../../../src/theme";
import { Roboto_400Regular } from "@expo-google-fonts/roboto/400Regular";
import { Roboto_500Medium } from "@expo-google-fonts/roboto/500Medium";
import { Roboto_600SemiBold } from "@expo-google-fonts/roboto/600SemiBold";
import { Roboto_700Bold } from "@expo-google-fonts/roboto/700Bold";
export default function Layout() {
  const scheme = useColorScheme();
  const [loaded] = useFonts({ Roboto_400Regular, Roboto_500Medium, Roboto_600SemiBold, Roboto_700Bold });
  if (!loaded) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><ThemeProvider value={scheme === "dark" ? darkTheme : lightTheme}>
    <Stack screenOptions={{ headerShown: false }} />
  </ThemeProvider></SafeAreaProvider></GestureHandlerRootView>;
}
