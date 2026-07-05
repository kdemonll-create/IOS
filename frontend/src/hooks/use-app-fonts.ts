// Loads the tactical typefaces (Rajdhani display + JetBrains Mono) via expo-font.
import { useFonts } from "expo-font";

export function useAppFonts() {
  return useFonts({
    "Rajdhani-Medium": require("../../assets/fonts/Rajdhani-Medium.ttf"),
    "Rajdhani-SemiBold": require("../../assets/fonts/Rajdhani-SemiBold.ttf"),
    "Rajdhani-Bold": require("../../assets/fonts/Rajdhani-Bold.ttf"),
    "JetBrainsMono-Regular": require("../../assets/fonts/JetBrainsMono-Regular.ttf"),
    "JetBrainsMono-Medium": require("../../assets/fonts/JetBrainsMono-Medium.ttf"),
    "JetBrainsMono-SemiBold": require("../../assets/fonts/JetBrainsMono-SemiBold.ttf"),
    "JetBrainsMono-Bold": require("../../assets/fonts/JetBrainsMono-Bold.ttf"),
  });
}
