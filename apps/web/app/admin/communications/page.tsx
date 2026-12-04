"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  MessageCircle,
  Phone,
  MapPin,
  Search,
  ExternalLink,
  Copy,
  Check,
  Globe,
  UserPlus,
  CreditCard,
  Sparkles,
} from "lucide-react";
import { Doctor } from "@/lib/types";
import { cityMatchesFilter, CITY_ALIASES } from "@/lib/city-match";
import { SITE_DOMAIN, SITE_NAME, SITE_SUPPORT_PHONE_DISPLAY, SITE_URL } from "@/lib/site-contact";

const STORAGE_KEY = "malamih.admin.waTemplate.v2";
const CITY_STORAGE_KEY = "malamih.admin.commsCity.v1";

const CITY_OPTIONS = ["الكل", ...Object.keys(CITY_ALIASES)];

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

function digitsOnly(value?: string | null) {
  return String(value || "").replace(/\D/g, "");
}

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

function fillTemplate(template: string, doctorName: string) {
  const name = String(doctorName || "").trim() || "الطبيب/ة";
  return template.replace(/\{\{\s*name\s*\}\}/gi, name);
}

function buildWaMeHref(phone: string, message: string) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export default function AdminCommunicationsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("نابلس");
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && saved.trim()) setTemplate(saved);
      const savedCity = window.localStorage.getItem(CITY_STORAGE_KEY);
      if (savedCity && CITY_OPTIONS.includes(savedCity)) setCityFilter(savedCity);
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
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ar"));
  }, [doctors, searchQuery, cityFilter]);

  const withWhatsApp = filteredDoctors.filter((d) => toWhatsAppDigits(d.whatsapp || d.phone));
  const withoutWhatsApp = filteredDoctors.length - withWhatsApp.length;
  const previewName = filteredDoctors[0]?.name || "أحمد";
  const previewMessage = fillTemplate(template, previewName);

  const copyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(template);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-8" dir="rtl">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-black text-slate-950">تواصل الأطباء</h1>
          <p className="mt-2 max-w-2xl text-sm font-bold text-slate-500">
            قالب دعوة جاهز عن منصة {SITE_NAME} — عدّله مرة، ثم أرسله لأي طبيب بزر واتساب واحد عبر wa.me.
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-800">
          {loading
            ? "جاري التحميل…"
            : `${filteredDoctors.length} طبيب · ${withWhatsApp.length} جاهز للواتساب`}
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: SITE_URL, label: "الموقع", icon: Globe, external: true },
          { href: "/join", label: "انضم كطبيب", icon: Sparkles, external: false },
          { href: "/doctors/register", label: "تسجيل عيادة", icon: UserPlus, external: false },
          { href: "/subscriptions", label: "الباقات والأسعار", icon: CreditCard, external: false },
        ].map((item) => {
          const Icon = item.icon;
          const className =
            "inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-800 shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50";
          if (item.external) {
            return (
              <a key={item.href} href={item.href} target="_blank" rel="noreferrer" className={className}>
                <Icon className="h-4 w-4 text-emerald-600" />
                {item.label}
              </a>
            );
          }
          return (
            <Link key={item.href} href={item.href} className={className}>
              <Icon className="h-4 w-4 text-emerald-600" />
              {item.label}
            </Link>
          );
        })}
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm md:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-950">قالب رسالة واتساب</h2>
            <p className="mt-1 text-xs font-bold text-slate-500">
              القالب الافتراضي يشرح ملامح، المزايا، الباقات، وروابط التسجيل. استخدم{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">{"{{name}}"}</code> لاسم الطبيب.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-50"
            >
              {showPreview ? "إخفاء المعاينة" : "معاينة الرسالة"}
            </button>
            <button
              type="button"
              onClick={() => setTemplate(DEFAULT_TEMPLATE)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-50"
            >
              استعادة الافتراضي
            </button>
            <button
              type="button"
              onClick={() => void copyTemplate()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "تم النسخ" : "نسخ القالب"}
            </button>
          </div>
        </div>
        <textarea
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          rows={16}
          className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm font-semibold leading-7 text-slate-900 outline-none ring-emerald-500/30 focus:bg-white focus:ring-2"
          placeholder="اكتب رسالة الدعوة هنا…"
        />
        {showPreview ? (
          <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4">
            <p className="mb-2 text-xs font-black text-emerald-800">معاينة كما ستصل للدكتور ({previewName}):</p>
            <pre className="whitespace-pre-wrap text-xs font-semibold leading-6 text-slate-800">{previewMessage}</pre>
          </div>
        ) : null}
        {withoutWhatsApp > 0 ? (
          <p className="mt-3 text-xs font-bold text-amber-700">
            {withoutWhatsApp} سجل بدون رقم واتساب/هاتف صالح — لن يظهر لهم زر الإرسال.
          </p>
        ) : null}
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 outline-none ring-emerald-500/30 focus:ring-2 sm:w-48"
        >
          {CITY_OPTIONS.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم، المدينة، التخصص، أو الرقم…"
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pr-10 pl-4 text-sm font-bold text-slate-900 outline-none ring-emerald-500/30 focus:ring-2"
          />
        </div>
      </div>

      <div className="grid gap-3">
        {loading ? (
          <p className="text-sm font-bold text-slate-500">جاري تحميل الأطباء…</p>
        ) : filteredDoctors.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm font-bold text-slate-500">
            لا يوجد أطباء مطابقون للفلتر الحالي.
          </p>
        ) : (
          filteredDoctors.map((doctor) => {
            const contact = toWhatsAppDigits(doctor.whatsapp || doctor.phone);
            const message = fillTemplate(template, doctor.name);
            const href = contact ? buildWaMeHref(contact, message) : null;
            const specialty =
              doctor.category ||
              (Array.isArray(doctor.specialty) && doctor.specialty[0]) ||
              "—";

            return (
              <article
                key={doctor.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <h3 className="truncate text-base font-black text-slate-950">د. {doctor.name}</h3>
                  <p className="text-xs font-bold text-slate-500">
                    {specialty}
                    {doctor.city ? ` · ${doctor.city}` : ""}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-slate-600">
                    {doctor.phone || doctor.whatsapp ? (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {doctor.whatsapp || doctor.phone}
                      </span>
                    ) : null}
                    {doctor.area || doctor.address ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {doctor.area || doctor.address}
                      </span>
                    ) : null}
                  </div>
                </div>

                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-black text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    إرسال عبر واتساب
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                  </a>
                ) : (
                  <span className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-black text-slate-400">
                    لا يوجد رقم صالح
                  </span>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
