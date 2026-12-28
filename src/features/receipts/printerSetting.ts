import { readPreference, writePreference } from "@/lib/storage";

const PREFERENCE = "shoco.printerSound";

/** Whether the printer is heard on this device. It is, until somebody says otherwise. */
export const printerIsHeard = () => readPreference(PREFERENCE) !== "off";
export const hearPrinter = (heard: boolean) =>
  void writePreference(PREFERENCE, heard ? "on" : "off");
