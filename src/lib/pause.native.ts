/** What pause.ts does, on a phone. */
export const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
