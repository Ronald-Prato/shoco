import { useI18n } from "@/i18n";
import { Tabs } from "./Choice";

/** What is in use, or what was put away. */
export function ArchiveFilter({
  archived,
  onArchived,
}: {
  archived: boolean;
  onArchived: (archived: boolean) => void;
}) {
  const { t } = useI18n();
  return (
    <Tabs
      label={t.clients.show}
      value={archived ? "archived" : "active"}
      onChange={(value) => onArchived(value === "archived")}
      options={[
        { value: "active", label: t.common.active },
        { value: "archived", label: t.common.archived },
      ]}
    />
  );
}
