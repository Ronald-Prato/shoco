import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { ClientSnapshot } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { useSyncedForm } from "@/lib/useSyncedForm";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";
import { Column, Row } from "@/ui/Section";

type Props = {
  /** Absent for a new client. */
  id?: Id<"clients">;
  client?: ClientSnapshot;
  initialName?: string;
  onClose: () => void;
  /** Gets a new client. */
  onSaved?: (id: Id<"clients">, client: ClientSnapshot) => void;
};

/** Mounted while it is open. Used from the client pages and from the invoice editor. */
export function ClientDialog({ id, client, initialName = "", onClose, onSaved }: Props) {
  const { t } = useI18n();
  const create = useMutation(api.clients.create);
  const update = useMutation(api.clients.update);
  const {
    value: form,
    set,
    baseline,
  } = useSyncedForm({
    name: client?.name ?? initialName,
    address: client?.address ?? "",
    taxId: client?.taxId ?? "",
    email: client?.email ?? "",
    phone: client?.phone ?? "",
  });
  const [attempted, setAttempted] = useState(false);
  const field = (name: keyof typeof form) => ({
    label: t.clients[name],
    value: form[name],
    onChangeText: set(name),
  });
  const required = (name: keyof typeof form) =>
    attempted && !form[name].trim() ? t.common.required : undefined;
  const [submit, busy] = useTask(async () => {
    setAttempted(true);
    if (!form.name.trim() || !form.address.trim()) return;
    if (id) await update({ id, before: baseline, after: form });
    else onSaved?.(await create({ client: form }), form);
    onClose();
  });
  return (
    <Dialog
      visible
      title={client ? t.clients.edit : t.clients.new}
      onClose={onClose}
      actions={
        <>
          <Button kind="secondary" label={t.common.cancel} onPress={onClose} />
          <Button label={t.common.save} onPress={submit} loading={busy} />
        </>
      }
    >
      <TextField
        {...field("name")}
        hint={t.clients.nameHint}
        error={required("name")}
        autoFocus={!form.name}
        maxLength={LIMITS.name}
      />
      <TextField
        {...field("address")}
        hint={t.clients.addressHint}
        error={required("address")}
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
