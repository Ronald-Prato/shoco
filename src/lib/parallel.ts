const PARALLEL_DOWNLOADS = 6;

/** Downloads something for each item, a few at a time. After a failure it starts no more. */
export async function downloadEach<Item>(
  items: readonly Item[],
  download: (item: Item) => Promise<void>,
): Promise<void> {
  const pending = [...items];
  const worker = async () => {
    try {
      for (let next = pending.shift(); next; next = pending.shift()) await download(next);
    } catch (error) {
      pending.length = 0;
      throw error;
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));
}
