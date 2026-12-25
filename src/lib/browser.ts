/** Everything that talks to the browser directly: files, links and the clipboard. */

export function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // The download reads the address after this function returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function canShareFiles(): boolean {
  const probe = new File([""], "probe.pdf", { type: "application/pdf" });
  return navigator.canShare?.({ files: [probe] }) ?? false;
}

/** Opens the share sheet of the device. Returns false when the person closes it. */
export async function shareFile(blob: Blob, name: string): Promise<boolean> {
  try {
    await navigator.share({ files: [new File([blob], name, { type: blob.type })] });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return false;
    throw error;
  }
}

export function pickImage(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

const MAX_SIDE = 800;

export type LogoImage = { bytes: ArrayBuffer; url: string; width: number; height: number };

/** Any image the browser can show, as a PNG small enough for a crisp logo. Null if unreadable. */
export async function toLogoPng(file: File): Promise<LogoImage | null> {
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
    if (!blob) return null;
    const { width, height } = canvas;
    return { bytes: await blob.arrayBuffer(), url: URL.createObjectURL(blob), width, height };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(source);
  }
}

/** Returns false if the browser blocked the new tab, as it does a while after a press. */
export function openLink(url: string): boolean {
  // A mail link hands over to the mail app. A new tab would stay behind, empty.
  if (url.startsWith("mailto:")) {
    window.location.href = url;
    return true;
  }
  const tab = window.open(url, "_blank");
  if (tab) tab.opener = null;
  return tab !== null;
}

/**
 * Copies a text that may not be ready yet. It has to be called right after a press,
 * and not once the text is ready, or some browsers refuse.
 */
export async function copyText(text: Promise<string>): Promise<boolean> {
  try {
    const blob = text.then((ready) => new Blob([ready], { type: "text/plain" }));
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
    return true;
  } catch {
    // Blocked by the browser: show the text so it can be copied by hand.
    window.prompt("", await text);
    return false;
  }
}

function show(field: HTMLElement | undefined): void {
  field?.focus();
  field?.scrollIntoView({ block: "center" });
}

/**
 * Goes to the first field with an error, which may be out of sight, once it is on the
 * page. With a dialog open, only the fields in it count.
 */
export function focusFirstError(): void {
  setTimeout(() => {
    const dialog = [...document.querySelectorAll('[aria-modal="true"]')].at(-1);
    show((dialog ?? document).querySelector<HTMLElement>('[aria-invalid="true"]') ?? undefined);
  });
}

/** Goes to a date that was left half typed, which is empty for the app. False if there is none. */
export function focusUnfinishedDate(): boolean {
  const dates = document.querySelectorAll<HTMLInputElement>('input[type="date"]');
  const unfinished = [...dates].find((date) => date.validity.badInput);
  show(unfinished);
  return unfinished !== undefined;
}
