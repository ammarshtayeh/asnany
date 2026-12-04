/** Shared Palestinian insurance catalog, aliases, and matching helpers. */

export type InsuranceGroupId =
  | "palestinian"
  | "tpa"
  | "international"
  | "institutional";

export type InsuranceGroup = {
  id: InsuranceGroupId;
  label: string;
  companies: readonly string[];
};

/** Canonical company / program names shown in filters and registration. */
export const INSURANCE_GROUPS: readonly InsuranceGroup[] = [
  {
    id: "palestinian",
    label: "شركات التأمين الفلسطينية",
    companies: [
      "شركة ترست العالمية للتأمين",
      "شركة فلسطين للتأمين",
      "شركة التأمين الوطنية",
      "شركة المشرق للتأمين",
      "شركة المجموعة الأهلية للتأمين",
      "شركة تمكين الفلسطينية للتأمين",
      "شركة التكافل الفلسطينية للتأمين",
      "شركة العالمية المتحدة للتأمين",
      "شركة البركة للتأمين الإسلامي",
      "شركة الأراضي المقدسة للتأمين التكافلي",
    ],
  },
  {
    id: "tpa",
    label: "إدارة التأمين الصحي والخدمات الطبية",
    companies: [
      "NatHealth – نات هيلث",
      "Pal Med Service – بال ميد سيرفس",
      "Smart Health – سمارت هيلث",
      "GlobeMed – غلوب ميد",
      "We Care – وي كير",
    ],
  },
  {
    id: "international",
    label: "شركات وبرامج التأمين الدولية",
    companies: ["Cigna", "MetLife", "Solidarity", "Henner"],
  },
  {
    id: "institutional",
    label: "جهات وبرامج تأمين مؤسسية",
    companies: [
      "بنك الإسكان",
      "البنك العربي",
      "البنك الوطني",
      "البنك الأهلي الأردني",
      "بنك القاهرة عمّان",
      "البنك الإسلامي العربي",
      "مجموعة الاتصالات الفلسطينية (Paltel)",
      "جامعة بيرزيت",
      "سلطة مياه القدس",
      "اللجنة الدولية للصليب الأحمر (ICRC)",
    ],
  },
] as const;

/** Flat list of every canonical insurance name (filter / checkbox source). */
export const ALL_INSURANCE_COMPANIES: readonly string[] = INSURANCE_GROUPS.flatMap(
  (group) => group.companies
);

/**
 * Short / legacy / alternate spellings → canonical catalog name.
 * Lets filters match doctors saved with the old 5-name list without a DB migration.
 */
export const INSURANCE_ALIASES: Record<string, string> = {
  // Legacy homepage / register short names
  التكافل: "شركة التكافل الفلسطينية للتأمين",
  ترست: "شركة ترست العالمية للتأمين",
  المشرق: "شركة المشرق للتأمين",
  تمكين: "شركة تمكين الفلسطينية للتأمين",
  "المجموعة الأهلية": "شركة المجموعة الأهلية للتأمين",

  // Common short / bilingual variants
  "ترست العالمية": "شركة ترست العالمية للتأمين",
  "شركة ترست": "شركة ترست العالمية للتأمين",
  Trust: "شركة ترست العالمية للتأمين",
  "فلسطين للتأمين": "شركة فلسطين للتأمين",
  "التأمين الوطنية": "شركة التأمين الوطنية",
  "الوطنية للتأمين": "شركة التأمين الوطنية",
  "المشرق للتأمين": "شركة المشرق للتأمين",
  "المجموعة الأهلية للتأمين": "شركة المجموعة الأهلية للتأمين",
  "تمكين للتأمين": "شركة تمكين الفلسطينية للتأمين",
  "تمكين الفلسطينية": "شركة تمكين الفلسطينية للتأمين",
  "التكافل الفلسطينية": "شركة التكافل الفلسطينية للتأمين",
  "العالمية المتحدة": "شركة العالمية المتحدة للتأمين",
  البركة: "شركة البركة للتأمين الإسلامي",
  "الأراضي المقدسة": "شركة الأراضي المقدسة للتأمين التكافلي",

  NatHealth: "NatHealth – نات هيلث",
  "نات هيلث": "NatHealth – نات هيلث",
  "Pal Med Service": "Pal Med Service – بال ميد سيرفس",
  "بال ميد سيرفس": "Pal Med Service – بال ميد سيرفس",
  "Smart Health": "Smart Health – سمارت هيلث",
  "سمارت هيلث": "Smart Health – سمارت هيلث",
  GlobeMed: "GlobeMed – غلوب ميد",
  "غلوب ميد": "GlobeMed – غلوب ميد",
  "We Care": "We Care – وي كير",
  "وي كير": "We Care – وي كير",

  Paltel: "مجموعة الاتصالات الفلسطينية (Paltel)",
  "مجموعة الاتصالات الفلسطينية": "مجموعة الاتصالات الفلسطينية (Paltel)",
  بيرزيت: "جامعة بيرزيت",
  ICRC: "اللجنة الدولية للصليب الأحمر (ICRC)",
  "الصليب الأحمر": "اللجنة الدولية للصليب الأحمر (ICRC)",

  // Older demo / seed English labels
  "Palestine Insurance": "شركة فلسطين للتأمين",
};

/** Special filter values kept alongside company names. */
export const INSURANCE_FILTER_ANY = "any";
export const INSURANCE_FILTER_YES = "yes";
export const INSURANCE_FILTER_NO = "no";

export type InsuranceFilterValue =
  | typeof INSURANCE_FILTER_ANY
  | typeof INSURANCE_FILTER_YES
  | typeof INSURANCE_FILTER_NO
  | string;

function normalizeInsuranceKey(value?: string | null) {
  return String(value || "")
    .trim()
    .replace(/[ـ]+/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/[–—−]/g, "-")
    .replace(/\s*-\s*/g, " - ");
}

const CANONICAL_BY_NORMALIZED = new Map<string, string>();
for (const name of ALL_INSURANCE_COMPANIES) {
  CANONICAL_BY_NORMALIZED.set(normalizeInsuranceKey(name), name);
}
for (const [alias, canonical] of Object.entries(INSURANCE_ALIASES)) {
  CANONICAL_BY_NORMALIZED.set(normalizeInsuranceKey(alias), canonical);
  CANONICAL_BY_NORMALIZED.set(normalizeInsuranceKey(canonical), canonical);
}

/** Resolve any alias / spelling to the catalog canonical name, or null if unknown. */
export function resolveInsuranceName(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    trimmed === INSURANCE_FILTER_ANY ||
    trimmed === INSURANCE_FILTER_YES ||
    trimmed === INSURANCE_FILTER_NO
  ) {
    return null;
  }
  return CANONICAL_BY_NORMALIZED.get(normalizeInsuranceKey(trimmed)) || null;
}

/** True when `stored` and `selected` refer to the same insurance (via aliases). */
export function insuranceNamesMatch(stored?: string | null, selected?: string | null) {
  if (!stored || !selected) return false;
  const a = resolveInsuranceName(stored) || normalizeInsuranceKey(stored);
  const b = resolveInsuranceName(selected) || normalizeInsuranceKey(selected);
  if (a === b) return true;
  // Fallback: loose contains for partial legacy strings
  const na = normalizeInsuranceKey(stored);
  const nb = normalizeInsuranceKey(selected);
  return na.length >= 3 && nb.length >= 3 && (na.includes(nb) || nb.includes(na));
}

type DoctorInsuranceFields = {
  accepts_insurance?: boolean | null;
  acceptsInsurance?: boolean | null;
  insurance_list?: string[] | null;
  insuranceList?: string[] | null;
};

export function doctorInsuranceList(doctor: DoctorInsuranceFields): string[] {
  const list = doctor.insurance_list || doctor.insuranceList || [];
  return Array.isArray(list) ? list.filter((item): item is string => Boolean(item)) : [];
}

export function doctorAcceptsAnyInsurance(doctor: DoctorInsuranceFields) {
  return Boolean(doctor.accepts_insurance || doctor.acceptsInsurance);
}

/**
 * Match a doctor against an insurance filter value.
 * - empty / "any" → always true
 * - "yes" → accepts insurance
 * - "no" → personal pay only
 * - company name / alias → accepts that company (list match via aliases)
 */
export function doctorAcceptsInsurance(
  doctor: DoctorInsuranceFields,
  selectedName?: string | null
) {
  const selected = String(selectedName || "").trim();
  if (!selected || selected === INSURANCE_FILTER_ANY) return true;

  const accepts = doctorAcceptsAnyInsurance(doctor);

  if (selected === INSURANCE_FILTER_YES) return accepts;
  if (selected === INSURANCE_FILTER_NO) return !accepts;

  if (!accepts) return false;

  const list = doctorInsuranceList(doctor);
  if (list.length === 0) return false;

  return list.some((item) => insuranceNamesMatch(item, selected));
}

/** Validate URL / select values: special filters or known company / alias. */
export function isValidInsuranceFilter(value?: string | null): boolean {
  const selected = String(value || "").trim();
  if (!selected || selected === INSURANCE_FILTER_ANY) return true;
  if (selected === INSURANCE_FILTER_YES || selected === INSURANCE_FILTER_NO) return true;
  return resolveInsuranceName(selected) !== null || ALL_INSURANCE_COMPANIES.includes(selected);
}

/** Short badge label for search / home cards. */
export function insuranceBadgeLabel(doctor: DoctorInsuranceFields): string {
  if (!doctorAcceptsAnyInsurance(doctor)) return "دفع شخصي";
  const count = doctorInsuranceList(doctor).length;
  if (count <= 0) return "يقبل التأمين";
  if (count === 1) return doctorInsuranceList(doctor)[0];
  return `تأمين · ${count}`;
}
