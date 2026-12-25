import type { PaginationOptions, PaginationResult } from "convex/server";

/** Every row of a paginated query, one page after another. For exports. */
export async function fetchAll<Row>(
  fetchPage: (paginationOpts: PaginationOptions) => Promise<PaginationResult<Row>>,
  onPage?: (rows: Row[]) => Promise<void>,
): Promise<Row[]> {
  const rows: Row[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page: PaginationResult<Row> = await fetchPage({ numItems: 100, cursor });
    rows.push(...page.page);
    await onPage?.(page.page);
    if (page.isDone) return rows;
    cursor = page.continueCursor;
  }
}
