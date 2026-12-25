import { useAction, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Change } from "@shared/changes";
import { isHexColor } from "@shared/invoice/color";
import type { Branding } from "@shared/invoice/model";
import type { PreviewLogo } from "@/features/invoices/InvoicePreview";
import { useCompany } from "./CompanyContext";

/** With `bytes` while it is only chosen and not saved. */
export type DesignLogo = PreviewLogo & { bytes?: ArrayBuffer };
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
  const { branding, logo } = useCompany();
  const uploadLogo = useAction(api.companies.uploadLogo);
  const removeLogo = useMutation(api.companies.removeLogo);
  const updateBranding = useMutation(api.companies.updateBranding);
  const save = async ({ before, after }: Change<Design>) => {
    if (after.logo?.bytes) await uploadLogo({ bytes: after.logo.bytes });
    else if (!after.logo && before.logo) await removeLogo();
    await updateBranding({ before: before.branding, after: after.branding });
  };
  const saved: Design = { branding, logo, accentText: branding.accent };
  return { saved, save };
}
