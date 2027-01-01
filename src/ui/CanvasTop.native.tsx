import { StatusBar } from "expo-status-bar";
import { useTheme } from "@/lib/appearance.native";

/** In a page that does not start with a night, so the clock of the phone can be read over it. */
export function CanvasTop() {
  return <StatusBar style={useTheme() === "dark" ? "light" : "dark"} />;
}
