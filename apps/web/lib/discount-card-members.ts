export type DiscountCardStatus = "pending" | "active" | "inactive" | "rejected" | "expired";

export type DiscountCardMember = {
  id: string;
  full_name: string;
  phone: string;
  city?: string | null;
  status: DiscountCardStatus;
  notes?: string | null;
  expires_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

/** Minimal fields needed to match active cards to appointments (avoids selecting PII like full_name). */
export type DiscountCardMemberLookup = {
  phone: string;
  status: DiscountCardStatus;
  expires_at?: string | null;
};

export function normalizePhone(value?: string | null) {
  return String(value || "").replace(/[^0-9]/g, "");
}

export function normalizeName(value?: string | null) {
  return String(value || "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function normalizeDiscountCardMember(body: any) {
  return {
    full_name: String(body.full_name || body.name || "").trim().replace(/\s+/g, " "),
    phone: normalizePhone(body.phone),
    city: String(body.city || "").trim(),
    status: (body.status || "pending") as DiscountCardStatus,
    notes: String(body.notes || "").trim(),
    expires_at: body.expires_at || null,
    updated_at: new Date().toISOString(),
  };
}

export function isActiveDiscountMember(member: DiscountCardMemberLookup) {
  if (member.status !== "active") return false;
  if (!member.expires_at) return true;
  return new Date(member.expires_at).getTime() >= Date.now();
}

export function attachDiscountCardStatus<T extends Record<string, any>>(appointments: T[], members: DiscountCardMemberLookup[]) {
  const activePhones = new Set(
    members.filter(isActiveDiscountMember).map((item) => normalizePhone(item.phone)).filter(Boolean),
  );

  return appointments.map((appointment) => {
    const appointmentPhone = normalizePhone(appointment.patient_phone);
    const hasActiveCard = Boolean(appointmentPhone) && activePhones.has(appointmentPhone);

    return {
      ...appointment,
      discount_card_status: hasActiveCard ? "active" : "none",
      // Never return full member PII to doctor/admin appointment clients
      discount_card_member: null,
    };
  });
}

export function isMissingDiscountMemberTable(error: any) {
  return error?.code === "42P01" || String(error?.message || "").includes("discount_card_members");
}
