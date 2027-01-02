import { serializeDateOfBirth } from "@/lib/dateOfBirth";

/**
 * Words for "what changed" in the activity log. Everything is kept in the log's
 * description, as `<sentence>. Changed: <change>; <change>`.
 */
export const CHANGED = ". Changed: ";
const NO_CHANGE = ". Saved without changes";

type Change = string | null;
type Value = string | number | boolean | null | undefined | { toString(): string };

const clean = (value: Value) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/;/g, ",")
    .trim();
const shorten = (text: string) => (text.length > 80 ? `${text.slice(0, 77)}...` : text);
const taka = (value: Value) =>
  `BDT ${Number(value ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export const moneyChange = (label: string, before: Value, after: Value): Change =>
  Math.round(Number(before ?? 0) * 100) === Math.round(Number(after ?? 0) * 100)
    ? null
    : `${label} ${taka(before)} to ${taka(after)}`;

export const textChange = (label: string, before: Value, after: Value): Change => {
  const [from, to] = [clean(before), clean(after)];
  if (from === to) return null;
  if (!from) return `${label} set to "${shorten(to)}"`;
  if (!to) return `${label} "${shorten(from)}" removed`;
  return `${label} "${shorten(from)}" to "${shorten(to)}"`;
};

/** For long or private notes: say that it changed without copying the text. */
export const editedChange = (label: string, before: Value, after: Value): Change =>
  clean(before) === clean(after) ? null : `${label} edited`;

/** Added and removed entries. Repeated entries count separately. */
export function listChange(label: string, before: string[], after: string[]): Change {
  const without = (from: string[], other: string[]) => {
    const left = [...other];
    return from.filter((item) => {
      const index = left.indexOf(item);
      if (index >= 0) left.splice(index, 1);
      return index < 0;
    });
  };
  const added = without(after, before).map(clean);
  const removed = without(before, after).map(clean);
  return (
    [
      added.length > 0 && `${label} added: ${added.join(", ")}`,
      removed.length > 0 && `${label} removed: ${removed.join(", ")}`,
    ]
      .filter(Boolean)
      .join("; ") || null
  );
}

export interface LoggedPatient {
  fullName?: string | null;
  gender?: string | null;
  dateOfBirth?: Date | null;
  phoneNumber?: string | null;
  address?: string | null;
  email?: string | null;
  bloodGroup?: string | null;
  occupation?: string | null;
  guardianName?: string | null;
  guardianGender?: string | null;
  guardianDOB?: Date | null;
  guardianPhone?: string | null;
  guardianAddress?: string | null;
  guardianEmail?: string | null;
  guardianOccupation?: string | null;
}

export function patientChanges(before: LoggedPatient, after: LoggedPatient): Change[] {
  const text = (label: string, key: keyof LoggedPatient) =>
    textChange(label, before[key], after[key]);
  const date = (label: string, key: "dateOfBirth" | "guardianDOB") =>
    textChange(label, serializeDateOfBirth(before[key]), serializeDateOfBirth(after[key]));
  return [
    text("Patient name", "fullName"),
    text("Gender", "gender"),
    date("Date of birth", "dateOfBirth"),
    text("Mobile", "phoneNumber"),
    text("Address", "address"),
    text("Email", "email"),
    text("Blood group", "bloodGroup"),
    text("Occupation", "occupation"),
    text("Guardian", "guardianName"),
    text("Guardian gender", "guardianGender"),
    date("Guardian date of birth", "guardianDOB"),
    text("Guardian mobile", "guardianPhone"),
    text("Guardian address", "guardianAddress"),
    text("Guardian email", "guardianEmail"),
    text("Guardian occupation", "guardianOccupation"),
  ];
}

interface LoggedStaff {
  fullName: string;
  role: string;
  specialization: string | null;
  phoneNumber: string | null;
  email: string | null;
  isActive: boolean;
}

export const staffChanges = (before: LoggedStaff, after: LoggedStaff): Change[] => [
  textChange("Name", before.fullName, after.fullName),
  textChange("Job", before.role, after.role),
  textChange("Specialization", before.specialization, after.specialization),
  textChange("Mobile", before.phoneNumber, after.phoneNumber),
  textChange("Email", before.email, after.email),
  textChange("Account", before.isActive ? "Active" : "Inactive", after.isActive ? "Active" : "Inactive"),
];

export function withChanges(sentence: string, changes: Change[]): string {
  const found = changes.filter(Boolean);
  return found.length > 0 ? `${sentence}${CHANGED}${found.join("; ")}` : `${sentence}${NO_CHANGE}`;
}

/** Split a saved description for display. Older entries have no changes. */
export function splitChanges(description: string | null): { sentence: string; changes: string[] } {
  const text = description ?? "";
  const at = text.indexOf(CHANGED);
  if (at < 0) return { sentence: text, changes: [] };
  return {
    sentence: text.slice(0, at),
    changes: text.slice(at + CHANGED.length).split("; "),
  };
}
