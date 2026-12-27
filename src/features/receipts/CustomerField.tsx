import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { LIMITS } from "@shared/limits";
import { ClientPicker } from "@/features/editor/Pickers";
import { useI18n } from "@/i18n";
import { useDebounced } from "@/lib/hooks";
import { Button, IconButton } from "@/ui/Button";
import { StyleSheet, View } from "@/ui/primitives";
import { Text } from "@/ui/Text";
import { font, space } from "@/ui/theme";
import type { ReceiptForm } from "./form";
import { Blank } from "./PaperLine";

type Customer = Pick<ReceiptForm, "customer" | "clientId">;

/** Who bought. A name that is not a client yet is saved as one with the receipt. */
export function CustomerField({
  customer,
  clientId,
  onChange,
  invalid,
  changing,
}: Customer & {
  onChange: (customer: Customer) => void;
  /** It cannot be printed. */
  invalid: boolean;
  /** A voice note is about to write here. */
  changing: boolean;
}) {
  const { t } = useI18n();
  const r = t.receipts;
  const [picking, setPicking] = useState(false);
  const choose = (id: Id<"clients">, name: string) => onChange({ customer: name, clientId: id });
  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.label}>{`${r.customer}:`}</Text>
        <Blank
          aria-label={r.customer}
          placeholder={r.customerPlaceholder}
          value={customer}
          onChangeText={(customer) => onChange({ customer, clientId: undefined })}
          invalid={invalid}
          changing={changing}
          maxLength={LIMITS.name}
          style={styles.name}
        />
        <IconButton icon="users" label={r.savedClients} onPress={() => setPicking(true)} />
      </View>
      {customer.trim() && !invalid ? (
        <Known name={customer} chosen={clientId !== undefined} onChoose={choose} />
      ) : null}
      {picking ? (
        <ClientPicker
          onPick={(id, { name }) => choose(id, name.trim())}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </View>
  );
}

/** Whether the name is a client already, and the ones it may be instead. */
function Known({
  name,
  chosen,
  onChoose,
}: {
  name: string;
  chosen: boolean;
  onChoose: (id: Id<"clients">, name: string) => void;
}) {
  const r = useI18n().t.receipts;
  const term = useDebounced(name);
  const answer = useQuery(api.clients.match, chosen ? "skip" : { name: term });
  // Between two letters it goes on saying the last thing it knew, so nothing jumps.
  const [last, setLast] = useState(answer);
  if (answer && answer !== last) setLast(answer);
  const match = chosen ? { known: true, similar: [] } : (answer ?? last);
  if (!match) return null;
  return (
    <View style={styles.known}>
      <Text variant="small" tone="muted" live>
        {match.known ? r.isClient : r.willBeClient}
      </Text>
      {match.similar.length > 0 ? (
        <View role="group" aria-label={r.similarClients} style={styles.similar}>
          <Text variant="small" tone="muted">
            {r.similarClients}
          </Text>
          {match.similar.map((client) => (
            <Button
              key={client._id}
              small
              kind="secondary"
              label={client.name}
              onPress={() => onChoose(client._id, client.name)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  label: { fontFamily: font.monoRegular, fontSize: 13, lineHeight: 19 },
  name: { flex: 1 },
  known: { gap: space.sm, paddingTop: space.xs },
  similar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
});
