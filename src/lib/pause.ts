/**
 * Lets the page paint and answer presses in the middle of long work. A timer would do too,
 * but browsers slow those down to one per second while the page is in another tab.
 */
export function pause(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
}
