import { useAction } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Change } from "@shared/changes";
import { isHexColor } from "@shared/invoice/color";
import type { Branding } from "@shared/invoice/model";
import type { PreviewLogo } from "@/features/invoices/InvoicePreview";
import { useMutation, useRequireConnection } from "@/lib/online";
import { useCompany } from "./CompanyContext";

/** With an `id` once it is saved, and with `bytes` while it is only chosen. */
export type DesignLogo = PreviewLogo & { id?: string; bytes?: ArrayBuffer };
export type Design = {
  branding: Branding;
  logo: DesignLogo | null;
  /** The accent as typed. The branding keeps the last one that was a colour. */
  accentText: string;
};

export function designComplete({ accentText }: Design): boolean {
  return isHexColor(accentText);
}

/** The look of the documents: what is saved, and how to save a new one. */
export function useDesign() {
  const { branding, logo, logoId } = useCompany();
  const update = useMutation(api.companies.updateDesign);
  const updateWithLogo = useAction(api.companies.updateDesignWithLogo);
  const requireConnection = useRequireConnection();
  const save = async ({ before, after }: Change<Design>) => {
    const change = { before: before.branding, after: after.branding };
    const bytes = after.logo?.bytes;
    if (bytes) {
      await requireConnection();
      await updateWithLogo({ ...change, bytes, replacedLogo: before.logo?.id ?? null });
    } else await update({ ...change, removedLogo: after.logo ? undefined : before.logo?.id });
  };
  const saved: Design = {
    branding,
    logo: logo && { ...logo, id: logoId ?? undefined },
    accentText: branding.accent,
  };
  return { saved, save };
}
