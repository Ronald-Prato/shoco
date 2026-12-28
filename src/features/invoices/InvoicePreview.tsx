import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "@/ui/primitives";
import Svg, { Image, Line, Path, Text as SvgText } from "@/ui/svg";
import { type Layout, layoutInvoice, type Operation, type Page } from "@shared/invoice/layout";
import type { InvoiceDocument } from "@shared/invoice/model";
import type { FontFamily, FontWeight } from "@shared/invoice/text";
import { useI18n } from "@/i18n";
import { useWide } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { DocumentViewer } from "@/ui/DocumentViewer";
import { alwaysLight, color, font, radius, space } from "@/ui/theme";
import { InvoiceText } from "./InvoiceText";

export type PreviewLogo = { url: string; width: number; height: number };

const FACES: Record<FontFamily, Record<FontWeight, string>> = {
  sans: { regular: font.regular, medium: font.medium, bold: font.bold },
  serif: { regular: font.serifRegular, medium: font.serifMedium, bold: font.serifBold },
  mono: { regular: font.monoRegular, medium: font.monoMedium, bold: font.monoBold },
};

type Props = {
  document: InvoiceDocument;
  logo: PreviewLogo | null;
  /** What screen readers announce. */
  label: string;
};

/**
 * The pages of a document, drawn from the same operations as the PDF. What the
 * preview shows is what the customer receives.
 */
export function InvoicePreview({ document, logo, label }: Props) {
  const layout = useMemo(() => layoutInvoice(document, logo ?? undefined), [document, logo]);
  return (
    <View role="img" aria-label={label} style={styles.pages}>
      {layout.pages.map((page, index) => (
        <View
          key={index}
          {...alwaysLight}
          style={[styles.paper, { aspectRatio: layout.width / layout.height }]}
        >
          <LayoutPage layout={layout} page={page} logoUrl={logo?.url} hidden />
        </View>
      ))}
    </View>
  );
}

type Filled = { type: "filled"; color: string; path: string };
type Drawn = Exclude<Operation, { type: "rect" }> | Filled;

/**
 * Rectangles of one colour that follow each other become one shape. A QR code has hundreds, and
 * a phone takes seconds to draw them one by one.
 */
function joined(operations: readonly Operation[]): Drawn[] {
  const drawn: Drawn[] = [];
  for (const operation of operations) {
    if (operation.type !== "rect") {
      drawn.push(operation);
      continue;
    }
    const { x, y, width, height, color: fill } = operation;
    const path = `M${x} ${y}h${width}v${height}h${-width}z`;
    const last = drawn.at(-1);
    if (last?.type === "filled" && last.color === fill) last.path += path;
    else drawn.push({ type: "filled", color: fill, path });
  }
  return drawn;
}

/** From one height of a page to another. */
export type Slice = { from: number; to: number };

const isIn = ({ from, to }: Slice, operation: Operation) => {
  if (operation.type === "text") {
    return operation.y - operation.size < to && operation.y + operation.size / 2 > from;
  }
  const height = operation.type === "line" ? operation.thickness : operation.height;
  return operation.y < to && operation.y + height > from;
};

/** One page of a layout, or a slice of it, as wide and tall as what is around it. */
export function LayoutPage({
  layout,
  page,
  logoUrl,
  hidden,
  slice,
}: {
  slice?: Slice;
  layout: Layout;
  page: Page;
  logoUrl?: string;
  /** From screen readers, when they get the same text somewhere else. */
  hidden?: boolean;
}) {
  const { from, to } = slice ?? { from: 0, to: layout.height };
  const operations = slice
    ? page.operations.filter((operation) => isIn(slice, operation))
    : page.operations;
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 ${from} ${layout.width} ${to - from}`}
      aria-hidden={hidden}
    >
      {joined(operations).map((operation, order) => (
        <Shape key={order} operation={operation} faces={FACES[layout.font]} logoUrl={logoUrl} />
      ))}
    </Svg>
  );
}

/**
 * A preview to read. A whole page does not fit legibly on a phone, so there the text
 * comes first. Elsewhere only screen readers get it. The page opens on the whole screen.
 */
export function ReadablePreview(preview: Props) {
  const wide = useWide();
  return (
    <View style={styles.readable}>
      <View style={wide ? styles.spoken : styles.card}>
        <InvoiceText document={preview.document} />
      </View>
      <EnlargeablePreview {...preview} />
    </View>
  );
}

/** A page that opens on the whole screen. */
export function EnlargeablePreview(preview: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.readable}>
      <Pressable onPress={() => setOpen(true)} aria-hidden tabIndex={-1} style={styles.enlarge}>
        <InvoicePreview {...preview} />
      </Pressable>
      <Button
        small
        kind="ghost"
        icon="zoom-in"
        label={t.viewer.open}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <DocumentViewer title={preview.label} onClose={() => setOpen(false)}>
          <InvoicePreview {...preview} />
        </DocumentViewer>
      ) : null}
    </View>
  );
}

function Shape({
  operation,
  faces,
  logoUrl,
}: {
  operation: Drawn;
  faces: Record<FontWeight, string>;
  logoUrl: string | undefined;
}) {
  switch (operation.type) {
    case "text":
      return (
        <SvgText
          x={operation.x}
          y={operation.y}
          fontFamily={faces[operation.weight]}
          fontSize={operation.size}
          fill={operation.color}
        >
          {operation.text}
        </SvgText>
      );
    case "filled":
      return <Path d={operation.path} fill={operation.color} />;
    case "line":
      return (
        <Line
          x1={operation.x1}
          x2={operation.x2}
          y1={operation.y}
          y2={operation.y}
          stroke={operation.color}
          strokeWidth={operation.thickness}
        />
      );
    case "logo":
      return logoUrl ? (
        <Image
          href={logoUrl}
          x={operation.x}
          y={operation.y}
          width={operation.width}
          height={operation.height}
        />
      ) : null;
  }
}

const styles = StyleSheet.create({
  readable: { width: "100%", alignItems: "center", gap: space.sm },
  enlarge: { width: "100%", cursor: "zoom-in" as never },
  /** Out of sight, but read by screen readers. */
  spoken: { position: "absolute", width: 1, height: 1, overflow: "hidden" },
  card: {
    width: "100%",
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  pages: { gap: space.lg },
  paper: {
    width: "100%",
    overflow: "hidden",
    borderRadius: 3,
    backgroundColor: color.surface,
    boxShadow: "0 1px 2px rgba(11, 27, 47, 0.10), 0 10px 32px rgba(11, 27, 47, 0.10)",
  },
});
