/** What browser.ts does, on a phone. */
import { setStringAsync } from "expo-clipboard";
import { Directory, File, Paths } from "expo-file-system";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import { Linking } from "react-native";

/** Only for what is on its way to another app. The last one can go when the next is made. */
const outbox = () => new Directory(Paths.cache, "outbox");

/** An app has no downloads: the person chooses where the file goes, or who gets it. */
export async function saveFile(blob: Blob, name: string): Promise<void> {
  const folder = outbox();
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  const file = new File(folder, name);
  await file.write(new Uint8Array(await blob.arrayBuffer()));
  if (!(await isAvailableAsync())) throw new Error("This phone cannot share files.");
  await shareAsync(file.uri, { mimeType: blob.type.split(";")[0], dialogTitle: name });
}

export const canShareFiles = () => true;

/** Android does not tell whether the person sent it or closed the list. */
export async function shareFile(blob: Blob, name: string): Promise<boolean> {
  await saveFile(blob, name);
  return true;
}

export type LogoImage = { bytes: ArrayBuffer; url: string; width: number; height: number };

/** The settings say where the logo is chosen instead. */
export const canPickImages = () => false;

export async function pickImage(): Promise<globalThis.File | null> {
  throw new Error("Choosing a logo is not made for phones yet.");
}
export async function toLogoPng(_file: globalThis.File): Promise<LogoImage | null> {
  return null;
}

/** Android opens the app that knows the address, such as WhatsApp, or the browser. */
export function openLink(url: string): boolean {
  Linking.openURL(url).catch((error: unknown) => console.error("A link did not open", error));
  return true;
}

export async function copyText(text: Promise<string>): Promise<boolean> {
  return setStringAsync(await text);
}
