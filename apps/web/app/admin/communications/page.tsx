"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  MessageCircle,
  Phone,
  Search,
  ExternalLink,
  Copy,
  Check,
  Globe,
  UserPlus,
  CreditCard,
  Sparkles,
  RotateCcw,
  Eye,
  EyeOff,
  Link2,
  FileSpreadsheet,
  CheckCircle2,
  Circle,
  Filter,
} from "lucide-react";
import { Doctor } from "@/lib/types";
import { cityMatchesFilter, CITY_ALIASES } from "@/lib/city-match";
import { SITE_DOMAIN, SITE_NAME, SITE_SUPPORT_PHONE_DISPLAY, SITE_URL } from "@/lib/site-contact";

const STORAGE_KEY = "malamih.admin.waTemplate.v2";
const CITY_STORAGE_KEY = "malamih.admin.commsCity.v1";
const SENT_STORAGE_KEY = "malamih.admin.commsSent.v1";

const CITY_OPTIONS = ["الكل", ...Object.keys(CITY_ALIASES)];

const CSV_PATHS = [
  "docs/doctors/nablus-doctors-contacts.csv",
  "docs/doctors/palestine-doctors-contacts.csv",
];

const DEFAULT_TEMPLATE = `السلام عليكم د. {{name}}،

تحية طيبة من فريق منصة ${SITE_NAME} (${SITE_DOMAIN}).

ملامح منصة فلسطينية (موقع + تطبيق) لدليل الأطباء وعيادات صحة وجمال الوجه — تساعد المرضى على اكتشاف العيادات القريبة وحجز المواعيد أونلاين، وتساعد العيادة على الظهور أمام جمهور أوسع بطريقة احترافية.

ماذا نقدّم لعيادتكم؟
• ملف عيادة كامل في الدليل (تخصص، مدينة، صور، واتساب، موقع)
• ظهور أمام مرضى يبحثون عن خدمتكم في مدينتكم
• حجز مواعيد أونلاين وإدارة أسهل للتواصل
• باقات اشتراك مرنة — وموعد واحد جديد قد يغطي اشتراككم السنوي (تبدأ من حوالي 100$/سنة حسب الباقة)
• أولوية ظهور ومزايا إضافية للأطباء الأوائل المنضمين

روابط مهمة:
• المنصة: ${SITE_URL}
• انضم كطبيب/أخصائي: ${SITE_URL}/join
• تسجيل العيادة الإلكتروني: ${SITE_URL}/doctors/register
• باقات الاشتراك والأسعار: ${SITE_URL}/subscriptions
• عن ملامح: ${SITE_URL}/about

إذا ناسبكم الموضوع، نرحّب بردّكم هنا على واتساب وسنساعدكم بتجهيز الملف والتفعيل بعد مراجعة سريعة من الإدارة.

مع خالص التحية،
فريق ${SITE_NAME}
${SITE_DOMAIN} | واتساب الإدارة: ${SITE_SUPPORT_PHONE_DISPLAY}`;

type SentMap = Record<string, number>;
type SentFilter = "all" | "pending" | "sent";

function digitsOnly(value?: string | null) {
  return String(value || "").replace(/\D/g, "");
}

/** International digits for wa.me (no +). */
function toWhatsAppDigits(raw?: string | null): string | null {
  let digits = digitsOnly(raw);
  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("970") || digits.startsWith("972")) return digits;
  if (digits.startsWith("0")) return `970${digits.slice(1)}`;
  if (digits.length === 9 && (digits.startsWith("5") || digits.startsWith("9"))) {
    return `970${digits}`;
  }
  return digits;
}

/** Human-friendly local display (e.g. 0599… / 09…) while wa.me still uses intl digits. */
function formatPhoneForDisplay(raw?: string | null): string | null {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  const intl = toWhatsAppDigits(trimmed);
  if (!intl) return trimmed;
  if (intl.startsWith("970") || intl.startsWith("972")) {
    const national = intl.slice(3);
    if (national.length >= 8) return `0${national}`;
  }
  return trimmed.replace(/^\+/, "");
}

function stripDoctorTitle(name: string) {
  return String(name || "")
    .trim()
    .replace(/^(?:د\.?\s*|Dr\.?\s*)+/i, "")
    .trim();
}

/** Avoid «د. د.» when the stored name already includes the title. */
function doctorDisplayName(name?: string | null) {
  const raw = String(name || "").trim();
  if (!raw) return "الطبيب/ة";
  if (/^(?:د\.?\s*|Dr\.?\s*)/i.test(raw)) return raw;
  return `د. ${raw}`;
}

function fillTemplate(template: string, doctorName: string) {
  const raw = String(doctorName || "").trim() || "الطبيب/ة";
  // Template often has «د. {{name}}» while DB names already start with د.
  const titleBeforeToken = /(?:د\.?\s*|Dr\.?\s*)\{\{\s*name\s*\}\}/i.test(template);
  const name = titleBeforeToken ? stripDoctorTitle(raw) || raw : raw;
  return template.replace(/\{\{\s*name\s*\}\}/gi, name);
}

function buildWaMeHref(phone: string, message: string) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function doctorKey(doctor: Doctor) {
  return String(doctor.id || doctor.phone || doctor.whatsapp || doctor.name);
}

export default function AdminCommunicationsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("نابلس");
  const [sentFilter, setSentFilter] = useState<SentFilter>("all");
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);
  const [copied, setCopied] = useState<"template" | "link" | "path" | null>(null);
  const [copiedDoctorId, setCopiedDoctorId] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [sentMap, setSentMap] = useState<SentMap>({});
  const [showCsvNote, setShowCsvNote] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && saved.trim()) setTemplate(saved);
      const savedCity = window.localStorage.getItem(CITY_STORAGE_KEY);
      if (savedCity && CITY_OPTIONS.includes(savedCity)) setCityFilter(savedCity);
      const savedSent = window.localStorage.getItem(SENT_STORAGE_KEY);
      if (savedSent) {
        const parsed = JSON.parse(savedSent) as SentMap;
        if (parsed && typeof parsed === "object") setSentMap(parsed);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, template);
    } catch {
      /* ignore */
    }
  }, [template]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CITY_STORAGE_KEY, cityFilter);
    } catch {
      /* ignore */
    }
  }, [cityFilter]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SENT_STORAGE_KEY, JSON.stringify(sentMap));
    } catch {
      /* ignore */
    }
  }, [sentMap]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/admin/doctors/list", { cache: "no-store", credentials: "include" });
        if (response.ok) {
          const data = await response.json();
          if (!cancelled) setDoctors(Array.isArray(data?.doctors) ? data.doctors : []);
          return;
        }
        const publicRes = await fetch("/api/doctors", { cache: "no-store" });
        const publicData = await publicRes.json().catch(() => ({}));
        if (!cancelled) {
          setDoctors(
            Array.isArray(publicData)
              ? publicData
              : Array.isArray(publicData?.doctors)
                ? publicData.doctors
                : [],
          );
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctors
      .filter((d) => (cityFilter === "الكل" ? true : cityMatchesFilter(d.city, cityFilter)))
      .filter((d) => {
        if (!q) return true;
        const hay = [d.name, d.city, d.category, ...(d.specialty || []), d.phone, d.whatsapp, d.area, d.address]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .filter((d) => {
        const sent = Boolean(sentMap[doctorKey(d)]);
        if (sentFilter === "sent") return sent;
        if (sentFilter === "pending") return !sent;
        return true;
      })
      .sort((a, b) => {
        const aSent = Boolean(sentMap[doctorKey(a)]);
        const bSent = Boolean(sentMap[doctorKey(b)]);
        if (aSent !== bSent) return aSent ? 1 : -1;
        return String(a.name || "").localeCompare(String(b.name || ""), "ar");
      });
  }, [doctors, searchQuery, cityFilter, sentFilter, sentMap]);

  const cityScoped = useMemo(() => {
    return doctors.filter((d) => (cityFilter === "الكل" ? true : cityMatchesFilter(d.city, cityFilter)));
  }, [doctors, cityFilter]);

  const withWhatsApp = cityScoped.filter((d) => toWhatsAppDigits(d.whatsapp || d.phone));
  const sentInCity = cityScoped.filter((d) => sentMap[doctorKey(d)]).length;
  const pendingInCity = withWhatsApp.length - cityScoped.filter((d) => toWhatsAppDigits(d.whatsapp || d.phone) && sentMap[doctorKey(d)]).length;
  const withoutWhatsApp = cityScoped.length - withWhatsApp.length;
  const previewName = filteredDoctors[0]?.name || cityScoped[0]?.name || "أحمد";
  const previewMessage = fillTemplate(template, previewName);
  const hasNameToken = /\{\{\s*name\s*\}\}/i.test(template);

  const flashCopied = (kind: "template" | "link" | "path", doctorId?: string) => {
    setCopied(kind);
    setCopiedDoctorId(doctorId || null);
    window.setTimeout(() => {
      setCopied(null);
      setCopiedDoctorId(null);
    }, 1600);
  };

  const copyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(template);
      flashCopied("template");
    } catch {
      /* ignore */
    }
  };

  const copyPath = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      flashCopied("path");
    } catch {
      /* ignore */
    }
  };

  const copyWaLink = async (href: string, id: string) => {
    try {
      await navigator.clipboard.writeText(href);
      flashCopied("link", id);
    } catch {
      /* ignore */
    }
  };

  const markSent = (id: string) => {
    setSentMap((prev) => ({ ...prev, [id]: Date.now() }));
  };

  const unmarkSent = (id: string) => {
    setSentMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const insertNameToken = () => {
    setTemplate((t) => (t.includes("{{name}}") ? t : `${t.trim()}\n\n{{name}}`.trim()));
  };

  return (
    <div className="space-y-5 p-4 md:p-8" dir="rtl">
      {/* Header */}
      <div className="relative overflow-hidden rounded-[1.5rem] bg-[#0a1628] px-5 py-6 text-white shadow-soft sm:px-7 sm:py-7">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #295f59 0%, transparent 45%), radial-gradient(circle at 80% 0%, #295f59 0%, transparent 40%)",
          }}
        />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-extrabold tracking-wide text-[#9ec5bf]">لوحة التواصل · مؤسس واحد</p>
            <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">تواصل الأطباء</h1>
            <p className="mt-2 max-w-xl text-sm font-semibold leading-6 text-white/70">
              عدّل قالب الدعوة مرة، فلتر حسب المدينة، ثم أرسل عبر واتساب — مع تتبّع من تواصلت معهم محليًا.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold text-white/60">في الفلتر</p>
              <p className="text-lg font-extrabold tabular-nums">
                {loading ? "…" : cityScoped.length}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#295f59]/40 px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold text-white/60">جاهز واتساب</p>
              <p className="text-lg font-extrabold tabular-nums">
                {loading ? "…" : withWhatsApp.length}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold text-white/60">أُرسل</p>
              <p className="text-lg font-extrabold tabular-nums text-[#d4af37]">
                {loading ? "…" : sentInCity}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold text-white/60">متبقّي</p>
              <p className="text-lg font-extrabold tabular-nums">
                {loading ? "…" : Math.max(0, pendingInCity)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick links */}
      <section className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: SITE_URL, label: "الموقع", icon: Globe, external: true },
          { href: "/join", label: "انضم كطبيب", icon: Sparkles, external: false },
          { href: "/doctors/register", label: "تسجيل عيادة", icon: UserPlus, external: false },
          { href: "/subscriptions", label: "الباقات والأسعار", icon: CreditCard, external: false },
        ].map((item) => {
          const Icon = item.icon;
          const className =
            "inline-flex items-center justify-center gap-2 rounded-2xl border border-[#e8e4dc] bg-white px-4 py-3 text-sm font-extrabold text-slate-800 shadow-soft transition hover:border-primary/30 hover:bg-[#eef5f3] hover:text-primary";
          if (item.external) {
            return (
              <a key={item.href} href={item.href} target="_blank" rel="noreferrer" className={className}>
                <Icon className="h-4 w-4 text-primary" />
                {item.label}
              </a>
            );
          }
          return (
            <Link key={item.href} href={item.href} className={className}>
              <Icon className="h-4 w-4 text-primary" />
              {item.label}
            </Link>
          );
        })}
      </section>

      {/* Template */}
      <section className="rounded-[1.5rem] border border-[#e8e4dc] bg-white p-4 shadow-soft sm:p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-950 sm:text-lg">قالب رسالة واتساب</h2>
            <p className="mt-1 text-xs font-bold text-slate-500">
              يُحفظ تلقائيًا في المتصفح. استخدم{" "}
              <code className="rounded-md bg-[#f7f5f0] px-1.5 py-0.5 text-[11px] text-primary">{"{{name}}"}</code>{" "}
              لاسم الطبيب.
              {!hasNameToken ? (
                <span className="mr-1 text-amber-700"> — القالب لا يحتوي {"{{name}}"} حاليًا.</span>
              ) : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e8e4dc] bg-[#f7f5f0] px-3 py-2 text-xs font-extrabold text-slate-700 transition hover:border-primary/25 hover:bg-[#eef5f3] hover:text-primary"
            >
              {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPreview ? "إخفاء المعاينة" : "معاينة"}
            </button>
            <button
              type="button"
              onClick={insertNameToken}
              className="rounded-xl border border-[#e8e4dc] bg-[#f7f5f0] px-3 py-2 text-xs font-extrabold text-slate-700 transition hover:border-primary/25 hover:bg-[#eef5f3] hover:text-primary"
            >
              إدراج {"{{name}}"}
            </button>
            <button
              type="button"
              onClick={() => setTemplate(DEFAULT_TEMPLATE)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e8e4dc] bg-[#f7f5f0] px-3 py-2 text-xs font-extrabold text-slate-700 transition hover:border-primary/25 hover:bg-[#eef5f3] hover:text-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              الافتراضي
            </button>
            <button
              type="button"
              onClick={() => void copyTemplate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-extrabold text-white transition hover:bg-primary-dark"
            >
              {copied === "template" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied === "template" ? "تم النسخ" : "نسخ القالب"}
            </button>
          </div>
        </div>

        <textarea
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          rows={12}
          className="w-full rounded-2xl border border-[#e8e4dc] bg-[#f7f5f0]/80 px-4 py-3 text-sm font-semibold leading-7 text-slate-900 outline-none transition focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10"
          placeholder="اكتب رسالة الدعوة هنا…"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-400">
          <span>{template.length.toLocaleString("ar")} حرف · يُفتح عبر wa.me</span>
          {withoutWhatsApp > 0 ? (
            <span className="text-amber-700">{withoutWhatsApp} سجل بدون رقم صالح في هذه المدينة</span>
          ) : (
            <span className="text-primary">كل السجلات الحالية لديها رقم</span>
          )}
        </div>

        {showPreview ? (
          <div className="mt-4 rounded-2xl border border-primary/15 bg-[#eef5f3]/60 p-4">
            <p className="mb-2 text-xs font-extrabold text-primary">معاينة كما ستصل للدكتور ({previewName}):</p>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap text-xs font-semibold leading-6 text-slate-800">
              {previewMessage}
            </pre>
          </div>
        ) : null}
      </section>

      {/* Solo helpers: CSV note */}
      <section className="rounded-2xl border border-dashed border-primary/25 bg-[#f7f5f0] px-4 py-3">
        <button
          type="button"
          onClick={() => setShowCsvNote((v) => !v)}
          className="flex w-full items-center justify-between gap-3 text-right"
        >
          <span className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-800">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            ملفات CSV للتواصل اليدوي (محليًا في المستودع)
          </span>
          <span className="text-xs font-bold text-primary">{showCsvNote ? "إخفاء" : "عرض المسارات"}</span>
        </button>
        {showCsvNote ? (
          <ul className="mt-3 space-y-2">
            {CSV_PATHS.map((path) => (
              <li
                key={path}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e8e4dc] bg-white px-3 py-2"
              >
                <code className="text-[11px] font-bold text-slate-600 dir-ltr" dir="ltr">
                  {path}
                </code>
                <button
                  type="button"
                  onClick={() => void copyPath(path)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e8e4dc] px-2.5 py-1.5 text-[11px] font-extrabold text-slate-700 hover:border-primary/30 hover:text-primary"
                >
                  {copied === "path" ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
                  نسخ المسار
                </button>
              </li>
            ))}
            <p className="text-[11px] font-bold leading-5 text-slate-500">
              افتح الملف من جذر المشروع على جهازك — الصفحة لا ترفع الملفات ولا تشاركها.
            </p>
            <p className="text-[11px] font-bold leading-5 text-amber-800">
              أرقام واتساب الحية تأتي من جدول doctors في Supabase (ليست من CSV). حدّث الهاتف/واتساب من{" "}
              <Link href="/admin/doctors" className="underline underline-offset-2">
                /admin/doctors
              </Link>
              ، أو راجع الملاحظة الآمنة في{" "}
              <code className="rounded bg-white px-1 py-0.5" dir="ltr">
                scripts/clear-fake-doctor-phones.sql
              </code>{" "}
              لمسح أرقام تجريبية معروفة فقط — ثم أدخل أرقامًا موثّقة من ملفات التواصل أعلاه.
            </p>
          </ul>
        ) : null}
      </section>

      {/* Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="rounded-2xl border border-[#e8e4dc] bg-white px-4 py-2.5 text-sm font-bold text-slate-900 outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10 sm:w-44"
        >
          {CITY_OPTIONS.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>

        <div className="inline-flex rounded-2xl border border-[#e8e4dc] bg-white p-1">
          {(
            [
              { id: "all", label: "الكل" },
              { id: "pending", label: "لم يُرسل" },
              { id: "sent", label: "أُرسل" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSentFilter(opt.id)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                sentFilter === opt.id ? "bg-primary text-white" : "text-slate-600 hover:bg-[#f7f5f0]"
              }`}
            >
              {opt.id === "pending" ? <Filter className="h-3 w-3" /> : null}
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم، المدينة، التخصص، أو الرقم…"
            className="w-full rounded-2xl border border-[#e8e4dc] bg-white py-2.5 pr-10 pl-4 text-sm font-bold text-slate-900 outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </div>
      </div>

      {/* Dense doctor list */}
      <div className="overflow-hidden rounded-[1.5rem] border border-[#e8e4dc] bg-white shadow-soft">
        <div className="flex items-center justify-between gap-3 border-b border-[#e8e4dc] bg-[#f7f5f0]/80 px-4 py-2.5">
          <p className="text-xs font-extrabold text-slate-700">
            {loading ? "جاري التحميل…" : `${filteredDoctors.length} نتيجة`}
          </p>
          <p className="text-[11px] font-bold text-slate-400">قائمة مضغوطة · إرسال / نسخ رابط / تعليم كمرسل</p>
        </div>

        {loading ? (
          <p className="p-6 text-sm font-bold text-slate-500">جاري تحميل الأطباء…</p>
        ) : filteredDoctors.length === 0 ? (
          <p className="p-8 text-center text-sm font-bold text-slate-500">لا يوجد أطباء مطابقون للفلتر الحالي.</p>
        ) : (
          <ul className="divide-y divide-[#eeebe4]">
            {filteredDoctors.map((doctor) => {
              const id = doctorKey(doctor);
              const contact = toWhatsAppDigits(doctor.whatsapp || doctor.phone);
              const message = fillTemplate(template, doctor.name);
              const href = contact ? buildWaMeHref(contact, message) : null;
              const specialty =
                doctor.category ||
                (Array.isArray(doctor.specialty) && doctor.specialty[0]) ||
                "—";
              const isSent = Boolean(sentMap[id]);
              const linkCopied = copied === "link" && copiedDoctorId === id;

              return (
                <li
                  key={id}
                  className={`flex flex-col gap-2.5 px-3 py-2.5 transition sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 ${
                    isSent ? "bg-[#f7f5f0]/50" : "hover:bg-[#eef5f3]/40"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-extrabold text-slate-950">
                        {doctorDisplayName(doctor.name)}
                      </h3>
                      {isSent ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-extrabold text-primary">
                          <CheckCircle2 className="h-3 w-3" />
                          أُرسل
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-500">
                          <Circle className="h-2.5 w-2.5" />
                          معلّق
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-bold text-slate-500">
                      {specialty}
                      {doctor.city ? ` · ${doctor.city}` : ""}
                      {doctor.area || doctor.address ? ` · ${doctor.area || doctor.address}` : ""}
                    </p>
                    {formatPhoneForDisplay(doctor.whatsapp || doctor.phone) ? (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-slate-600" dir="ltr">
                        <Phone className="h-3 w-3 text-slate-400" />
                        {formatPhoneForDisplay(doctor.whatsapp || doctor.phone)}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                    {href ? (
                      <>
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => markSent(id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-extrabold text-white transition hover:bg-primary-dark"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          واتساب
                          <ExternalLink className="h-3 w-3 opacity-80" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void copyWaLink(href, id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#e8e4dc] bg-white px-2.5 py-2 text-xs font-extrabold text-slate-700 transition hover:border-primary/30 hover:bg-[#eef5f3] hover:text-primary"
                          title="نسخ رابط wa.me"
                        >
                          {linkCopied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Link2 className="h-3.5 w-3.5" />}
                          {linkCopied ? "نُسخ" : "رابط"}
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center rounded-xl border border-[#e8e4dc] bg-[#f7f5f0] px-3 py-2 text-[11px] font-extrabold text-slate-400">
                        لا رقم صالح
                      </span>
                    )}
                    {isSent ? (
                      <button
                        type="button"
                        onClick={() => unmarkSent(id)}
                        className="rounded-xl border border-[#e8e4dc] px-2.5 py-2 text-[11px] font-extrabold text-slate-500 hover:bg-white"
                        title="إلغاء تعليم الإرسال"
                      >
                        تراجع
                      </button>
                    ) : href ? (
                      <button
                        type="button"
                        onClick={() => markSent(id)}
                        className="rounded-xl border border-[#e8e4dc] px-2.5 py-2 text-[11px] font-extrabold text-slate-600 transition hover:border-primary/30 hover:text-primary"
                      >
                        علّم كمرسل
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="text-center text-[11px] font-bold text-slate-400">
        حالة «أُرسل» تُحفظ في localStorage على هذا المتصفح فقط — لا تزامن بين الأجهزة.
      </p>
    </div>
  );
}
