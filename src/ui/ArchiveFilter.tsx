import { View } from "./primitives";
import { useI18n } from "@/i18n";
import { FilterChips } from "./Choice";
import { SearchField } from "./SearchField";
import { space } from "./theme";

/** Search plus the active / archived switch, shared by clients and items. */
export function ArchiveFilter({
  searchLabel,
  search,
  onSearch,
  archived,
  onArchived,
}: {
  searchLabel: string;
  search: string;
  onSearch: (search: string) => void;
  archived: boolean;
  onArchived: (archived: boolean) => void;
}) {
  const { t } = useI18n();
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: space.md,
      }}
    >
      <FilterChips
        label={t.clients.show}
        value={archived ? "archived" : "active"}
        onChange={(value) => onArchived(value === "archived")}
        options={[
          { value: "active", label: t.common.active },
          { value: "archived", label: t.common.archived },
        ]}
      />
      <SearchField label={searchLabel} value={search} onChange={onSearch} />
    </View>
  );
}
