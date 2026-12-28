import type { ReactNode } from "react";
import { useI18n } from "@/i18n";
import { SectionLinks } from "@/ui/Choice";
import { Page } from "@/ui/Page";

const SECTIONS = ["receipts", "invoices"] as const;

type SalesPageProps = {
  section: (typeof SECTIONS)[number];
  actions?: ReactNode;
  /** Under the switch, on the night. */
  head?: ReactNode;
  children: ReactNode;
};

/** The frame that receipts and invoices share, with the switch from one to the other. */
export function SalesPage({ section, actions, head, children }: SalesPageProps) {
  const { t } = useI18n();
  return (
    <Page
      title={t.nav.sales}
      actions={actions}
      head={
        <>
          <SectionLinks
            label={t.nav.sales}
            sections={SECTIONS.map((name) => ({
              label: t.nav[name],
              href: `/${name}`,
              current: name === section,
            }))}
          />
          {head}
        </>
      }
    >
      {children}
    </Page>
  );
}
