import type { PaginationOptions, PaginationResult } from "convex/server";

/** The pages of a query, one at a time. For exports, which may not fit in memory at once. */
export async function* pagesOf<Row>(
  fetchPage: (paginationOpts: PaginationOptions) => Promise<PaginationResult<Row>>,
): AsyncGenerator<Row[]> {
  let cursor: string | null = null;
  for (;;) {
    const page: PaginationResult<Row> = await fetchPage({ numItems: 100, cursor });
    yield page.page;
    if (page.isDone) return;
    cursor = page.continueCursor;
  }
}
