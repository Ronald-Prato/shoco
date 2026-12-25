/** Everything that stops a document from being issued: what it says and where to correct it. */
import type { Finding, FindingField } from "@shared/invoice/compliance";
import type { creditProblem } from "@shared/invoice/totals";
import type { Dictionary } from "@/i18n";
import { type EditorForm, invalidNumbers, isTotalTooLarge } from "./form";

export type ProblemField = FindingField | "discount";
export type Problem = {
  field: ProblemField;
  /** From zero, for a field of a line. */
  line?: number;
  /** Next to its field. */
  text: string;
  /** With the name of its place, for the list of problems. */
  fullText: string;
  /** Something typed is wrong, so it shows at once. What is only missing waits. */
  wrong: boolean;
};

/** As they are on the screen. The ones after `footer` are not in the editor. */
const ORDER: readonly ProblemField[] = [
  "client",
  "issueDate",
  "supplyDate",
  "dueDate",
  "prepaidDate",
  "creditReason",
  "lines",
  "description",
  "quantity",
  "unitPrice",
  "discount",
  "reference",
  "paymentInstructions",
  "notes",
  "footer",
  "number",
  "issuer",
];
const LINE_FIELDS: readonly ProblemField[] = ["description", "quantity", "unitPrice"];
const WRONG: readonly Finding["code"][] = ["unprintable", "invalidDate", "prepaidAfterIssue"];
/** What these say does not name the field. */
const VAGUE: readonly Finding["code"][] = ["unprintable", "invalidDate"];

export function listProblems(
  form: EditorForm,
  blockers: readonly Finding[],
  badCredit: ReturnType<typeof creditProblem>,
  t: Dictionary,
): Problem[] {
  const { editor: e, settings: s } = t;
  const places: Record<ProblemField, string> = {
    ...t.fields,
    client: e.client,
    description: e.description,
    creditReason: e.reason,
    footer: s.footer,
    number: s.prefix,
    issuer: s.sections.business,
  };
  const problem = (
    { field, line }: Pick<Problem, "field" | "line">,
    text: string,
    wrong: boolean,
    /** The text alone does not say which field it is about. */
    vague = false,
  ): Problem => {
    const label = vague ? places[field] : null;
    const place = [line === undefined ? null : e.atLine(line + 1), label].filter(Boolean);
    return {
      field,
      line,
      // The message under a line is about any of its fields.
      text: line !== undefined && label ? `${label}: ${text}` : text,
      fullText: place.length > 0 ? `${place.join(", ")}: ${text}` : text,
      wrong,
    };
  };

  const numbers = invalidNumbers(form);
  const unreadable = (field: ProblemField, line?: number) =>
    numbers.some((number) => number.field === field && number.line === line);
  const problems = numbers.map(({ tooLarge, ...place }) =>
    problem(place, tooLarge ? t.errors.totalTooLarge : e.unreadable, true, true),
  );
  const found = blockers.filter(({ field, line }) => !unreadable(field, line));
  // With a line to complete, the total is zero only because of it.
  const unfinished = numbers.length > 0 || found.some(({ line }) => line !== undefined);
  for (const { code, detail, ...place } of found) {
    if (code === "zeroTotal" && unfinished) continue;
    const text = detail ? `${t.findings[code]}: ${detail}` : t.findings[code];
    problems.push(problem(place, text, WRONG.includes(code), VAGUE.includes(code)));
  }
  if (form.prepaid && !form.prepaidDate) {
    problems.push(problem({ field: "prepaidDate" }, e.prepaidMissing, false));
  }
  if (numbers.length === 0 && isTotalTooLarge(form)) {
    problems.push(problem({ field: "lines" }, t.errors.totalTooLarge, true));
  }
  if (badCredit) problems.push(problem({ field: "lines" }, t.errors[badCredit], false));

  const group = ({ field }: Problem) => (LINE_FIELDS.includes(field) ? "lines" : field);
  const compare = (a: Problem, b: Problem) =>
    ORDER.indexOf(group(a)) - ORDER.indexOf(group(b)) ||
    (a.line ?? -1) - (b.line ?? -1) ||
    ORDER.indexOf(a.field) - ORDER.indexOf(b.field);
  return problems.sort(compare);
}

/** The id of a control of the editor, to move the focus to it. */
export function controlId(field: ProblemField, line = 0): string {
  return LINE_FIELDS.includes(field) ? `editor-${field}-${line}` : `editor-${field}`;
}

export function focusProblem({ field, line }: Problem): void {
  const id = field === "lines" ? controlId("unitPrice") : controlId(field, line);
  const control = document.getElementById(id);
  control?.focus();
  control?.scrollIntoView({ block: "center" });
}
