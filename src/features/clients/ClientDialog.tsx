import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { isEmail } from "@shared/identity";
import type { ClientSnapshot } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { useTextError } from "@/features/company/useTextError";
import { useI18n } from "@/i18n";
import { focusFirstError } from "@/lib/fields";
import { useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { useSyncedForm } from "@/lib/useSyncedForm";
import { Button } from "@/ui/Button";
import { ConflictNotice } from "@/ui/ConflictNotice";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";
import { Column, Row } from "@/ui/Section";

type Props = {
  /** Absent for a new client. */
  id?: Id<"clients">;
  client?: ClientSnapshot;
  initialName?: string;
  /** The law wants the address on an invoice. A receipt goes without it. */
  forInvoice?: boolean;
  onClose: () => void;
  /** Gets a new client. */
  onSaved?: (id: Id<"clients">, client: ClientSnapshot) => void;
};

/** Mounted while it is open. Used from the client pages, the new receipt and the invoice editor. */
export function ClientDialog({
  id,
  client,
  initialName = "",
  forInvoice = false,
  onClose,
  onSaved,
}: Props) {
  const { t } = useI18n();
  const required: readonly (keyof ClientSnapshot)[] = forInvoice ? ["name", "address"] : ["name"];
  const create = useMutation(api.clients.create);
  const update = useMutation(api.clients.update);
  const synced = useSyncedForm({
    name: client?.name ?? initialName,
    address: client?.address ?? "",
    taxId: client?.taxId ?? "",
    email: client?.email ?? "",
    phone: client?.phone ?? "",
  });
  const { value: form, set } = synced;
  const textError = useTextError();
  const badEmail = form.email.trim() !== "" && !isEmail(form.email);
  const [attempted, setAttempted] = useState(false);
  const field = (name: keyof typeof form) => ({
    label: t.clients[name],
    value: form[name],
    onChangeText: set(name),
    error:
      attempted && required.includes(name) && !form[name].trim()
        ? t.common.required
        : name === "email" && attempted && badEmail
          ? t.common.invalidEmail
          : textError(form[name]),
  });
  const [submit, busy] = useTask(async () => {
    setAttempted(true);
    const missing = required.some((name) => !form[name].trim());
    if (missing || badEmail || Object.values(form).some(textError)) {
      focusFirstError();
      return;
    }
    if (id) await synced.send((change) => update({ id, ...change }));
    else onSaved?.(await create({ client: form }), form);
    onClose();
  });
  const conflict = synced.conflicts.length > 0;
  return (
    <Dialog
      visible
      title={client ? t.clients.edit : t.clients.new}
      onClose={onClose}
      busy={busy}
      actions={
        <>
          <Button kind="secondary" label={t.common.cancel} onPress={onClose} disabled={busy} />
          <Button label={t.common.save} onPress={submit} loading={busy} disabled={conflict} />
        </>
      }
    >
      {conflict ? <ConflictNotice form={synced} names={t.clients} /> : null}
      <TextField
        {...field("name")}
        hint={t.clients.nameHint}
        autoFocus={!form.name}
        maxLength={LIMITS.name}
      />
      <TextField
        {...field("address")}
        optional={forInvoice ? undefined : t.common.optional}
        hint={forInvoice ? t.clients.addressHint : t.clients.addressForInvoices}
        placeholder={t.issuer.addressPlaceholder}
        multiline
        maxLength={LIMITS.address}
      />
      <Row>
        <Column basis={160}>
          <TextField
            {...field("email")}
            optional={t.common.optional}
            inputMode="email"
            autoCapitalize="none"
            maxLength={LIMITS.email}
          />
        </Column>
        <Column basis={160}>
          <TextField
            {...field("phone")}
            optional={t.common.optional}
            inputMode="tel"
            placeholder="+297"
            maxLength={LIMITS.phone}
          />
        </Column>
      </Row>
      <TextField {...field("taxId")} optional={t.common.optional} maxLength={LIMITS.registration} />
    </Dialog>
  );
}
