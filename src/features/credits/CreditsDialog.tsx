import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { Notice } from "@/ui/Feedback";
import { Text } from "@/ui/Text";
import { type Credits, useAskForCredits } from "./useCredits";

/** How many are left and what they are for. Without any, how to get more. */
export function CreditsDialog({ credits, onClose }: { credits: Credits; onClose: () => void }) {
  const { t } = useI18n();
  const c = t.credits;
  const [ask, asking] = useAskForCredits();
  // What a note on another device holds cannot be used for a new one.
  const { free: left, few, requested } = credits;
  return (
    <Dialog
      visible
      title={left === 0 ? c.noneTitle : c.left(left)}
      onClose={onClose}
      busy={asking}
      actions={
        <>
          <Button kind="secondary" label={t.common.close} onPress={onClose} disabled={asking} />
          {few && !requested ? (
            <Button kind="brand" label={c.ask} onPress={ask} loading={asking} />
          ) : null}
        </>
      }
    >
      <Text>{left === 0 ? c.noneText : `${c.text} ${c.free}`}</Text>
      {few && requested ? (
        <Notice>
          <Text live>{c.asked}</Text>
        </Notice>
      ) : null}
    </Dialog>
  );
}
