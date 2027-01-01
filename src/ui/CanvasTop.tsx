import { useEffect } from "react";
import { startPageWith } from "@/lib/appearance";

/** In a page that does not start with a night, for the bar of the browser over it. */
export function CanvasTop() {
  useEffect(() => {
    startPageWith("canvas");
    return () => startPageWith("night");
  }, []);
  return null;
}
