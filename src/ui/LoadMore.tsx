import type { UsePaginatedQueryResult } from "convex/react";
import { View } from "react-native";
import { useI18n } from "@/i18n";
import { Button } from "./Button";

export const PAGE_SIZE = 30;

export function LoadMore({
  status,
  loadMore,
}: {
  status: UsePaginatedQueryResult<unknown>["status"];
  loadMore: (count: number) => void;
}) {
  const { t } = useI18n();
  if (status !== "CanLoadMore" && status !== "LoadingMore") return null;
  return (
    <View style={{ alignItems: "center" }}>
      <Button
        small
        kind="secondary"
        label={t.common.loadMore}
        loading={status === "LoadingMore"}
        onPress={() => loadMore(PAGE_SIZE)}
      />
    </View>
  );
}
