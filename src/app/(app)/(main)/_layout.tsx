import { Slot } from "expo-router";
import { Shell } from "@/features/shell/Shell";

export default function MainLayout() {
  return (
    <Shell>
      <Slot />
    </Shell>
  );
}
