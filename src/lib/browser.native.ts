/** What browser.ts does, on a phone. */
import { setStringAsync } from "expo-clipboard";
import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { launchImageLibraryAsync } from "expo-image-picker";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import { Linking } from "react-native";
import { MAX_LOGO_BYTES } from "@shared/invoice/model";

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

/** The address of a copy of the image. The list of photos is of Android, so it needs no permission. */
export type PickedImage = string;

export async function pickImage(): Promise<PickedImage | null> {
  const { assets } = await launchImageLibraryAsync({ mediaTypes: "images" });
  return assets?.[0]?.uri ?? null;
}

/** The longest side. A photo can be too heavy as a PNG, so it gets smaller until it is not. */
const SIDES = [800, 560, 400];

/** Any image the phone can show, as a PNG small enough for a crisp logo. Null if unreadable. */
export async function toLogoPng(picked: PickedImage): Promise<LogoImage | null> {
  try {
    let logo: LogoImage | null = null;
    for (const side of SIDES) {
      const limits = { maxWidth: side, maxHeight: side };
      const image = await ImageManipulator.manipulate(picked, limits).renderAsync();
      const { uri, width, height } = await image.saveAsync({ format: SaveFormat.PNG });
      logo = { bytes: await new File(uri).arrayBuffer(), url: uri, width, height };
      if (logo.bytes.byteLength <= MAX_LOGO_BYTES) break;
    }
    return logo;
  } catch (error) {
    console.error("An image could not be read", error);
    return null;
  }
}

/** Android opens the app that knows the address, such as WhatsApp, or the browser. */
export function openLink(url: string): boolean {
  Linking.openURL(url).catch((error: unknown) => console.error("A link did not open", error));
  return true;
}

export async function copyText(text: Promise<string>): Promise<boolean> {
  return setStringAsync(await text);
}
