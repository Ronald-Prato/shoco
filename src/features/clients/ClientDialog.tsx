import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Doc, Id } from "@convex/_generated/dataModel";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";
import { Column, Row } from "@/ui/Section";

type Props = {
  /** Absent for a new client. */
  client?: Doc<"clients">;
  initialName?: string;
  onClose: () => void;
  onSaved?: (id: Id<"clients">) => void;
};

/** Mounted while it is open. Used from the client pages and from the invoice editor. */
export function ClientDialog({ client, initialName = "", onClose, onSaved }: Props) {
  const { t } = useI18n();
  const save = useMutation(api.clients.save);
  const [form, setForm] = useState({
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
    onChangeText: (text: string) => setForm((before) => ({ ...before, [name]: text })),
  });
  const required = (name: keyof typeof form) =>
    attempted && !form[name].trim() ? t.common.required : undefined;
  const [submit, busy] = useTask(async () => {
    setAttempted(true);
    if (!form.name.trim() || !form.address.trim()) return;
    const id = await save({ id: client?._id, client: form });
    onClose();
    onSaved?.(id);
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
        maxLength={200}
      />
      <TextField
        {...field("address")}
        hint={t.clients.addressHint}
        error={required("address")}
        placeholder={t.issuer.addressPlaceholder}
        multiline
        maxLength={400}
      />
      <Row>
        <Column basis={160}>
          <TextField
            {...field("email")}
            optional={t.common.optional}
            inputMode="email"
            autoCapitalize="none"
            maxLength={200}
          />
        </Column>
        <Column basis={160}>
          <TextField
            {...field("phone")}
            optional={t.common.optional}
            inputMode="tel"
            placeholder="+297"
            maxLength={40}
          />
        </Column>
      </Row>
      <TextField {...field("taxId")} optional={t.common.optional} maxLength={40} />
    </Dialog>
  );
}
