// DuressEvaluator — ported 1:1 from FieldCompanionCore/DuressEvaluator.swift.
// THE CRITICAL SAFETY INVARIANT (§7): a duress check-in must be indistinguishable
// on-screen from an ordinary check-in.
import type { CheckInSelection, CheckInMode, Person } from "./types";

export function resolveDuress(
  raw: string,
  selection: CheckInSelection,
  person: Person,
): { mode: CheckInMode; isDuress: boolean } {
  const code = raw.trim().toLowerCase();
  let mode: CheckInMode =
    selection === "emergency" ? "emergency" : selection === "assist" ? "assist" : "ok";
  let duress = false;

  const dw = (person.duressWord ?? "").trim().toLowerCase();
  const sw = (person.safeWord ?? "").trim().toLowerCase();

  if (code && dw && code === dw) {
    mode = "duress";
    duress = true;
  } else if (code && sw && code === sw) {
    // explicit all-normal — leave mode as-is (ok/assist/emergency by selection)
  } else if (code) {
    mode = "code";
  }
  return { mode, isDuress: duress };
}
