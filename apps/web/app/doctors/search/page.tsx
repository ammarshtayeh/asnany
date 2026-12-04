'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Doctor } from '@pal-dental/shared';
import { ArrowRight, Calendar, MapPin, PhoneCall, Search, Star } from 'lucide-react';
import EmptyStateCTA from '@/components/EmptyStateCTA';
import { CITIES, SPECIALTIES } from '@/lib/constants';
import {
  INSURANCE_FILTER_ANY,
  INSURANCE_FILTER_NO,
  INSURANCE_FILTER_YES,
  INSURANCE_GROUPS,
  doctorAcceptsInsurance,
  insuranceBadgeLabel,
  isValidInsuranceFilter,
  resolveInsuranceName,
} from '@/lib/insurances';

type FilterKey = 'city' | 'specialty' | 'insurance';

function SearchPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname() || '/doctors/search';

  // The URL is the source of truth for filters, so any filtered view can be shared as a link
  // (e.g. /doctors/search?city=نابلس&specialty=أسنان).
  const city = searchParams?.get('city') || '';
  const specialty = searchParams?.get('specialty') || '';
  const insuranceParam = searchParams?.get('insurance') || '';
  const insurance = (() => {
    if (!insuranceParam || insuranceParam === INSURANCE_FILTER_ANY) return INSURANCE_FILTER_ANY;
    if (insuranceParam === INSURANCE_FILTER_YES || insuranceParam === INSURANCE_FILTER_NO) {
      return insuranceParam;
    }
    if (!isValidInsuranceFilter(insuranceParam)) return INSURANCE_FILTER_ANY;
    return resolveInsuranceName(insuranceParam) || insuranceParam;
  })();

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState(() => searchParams?.get('q') || '');
  const latestRequest = useRef(0);

  const fetchDoctors = useCallback(async () => {
    // Only the newest request may update the list, so quick filter changes cannot show stale results.
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (city) params.append('city', city);
      if (specialty) params.append('specialty', specialty);

      const response = await fetch(`/api/doctors?${params}`);
      if (!response.ok) throw new Error('Failed to fetch');

      const data = await response.json();
      if (requestId !== latestRequest.current) return;
      setDoctors(Array.isArray(data) ? data : []);
    } catch {
      if (requestId !== latestRequest.current) return;
      setError('تعذر تحميل نتائج البحث. تحقق من الاتصال وحاول مجدداً.');
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [city, specialty]);

  useEffect(() => {
    void fetchDoctors();
  }, [fetchDoctors]);

  const handleFilterChange = (key: FilterKey, value: string) => {
    const params = new URLSearchParams(searchParams?.toString() || '');
    if (!value || value === 'any') params.delete(key);
    else params.set(key, value);
    const nextQuery = params.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
  };

  const applyTip = (tip: string) => {
    setQuery('');
    const params = new URLSearchParams();
    params.set(CITIES.includes(tip) ? 'city' : 'specialty', tip);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const needle = query.trim().toLowerCase();
  const visibleDoctors = doctors.filter((doctor) => {
    if (!doctorAcceptsInsurance(doctor, insurance)) return false;
    if (!needle) return true;
    return [doctor.name, doctor.city, doctor.area, ...(Array.isArray(doctor.specialty) ? doctor.specialty : [doctor.specialty, doctor.category])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(needle);
  });

  return (
    <main className="min-h-screen animate-fade-in bg-transparent pb-24 pt-2 text-right" dir="rtl">
      <section className="section-shell pt-4">
        <div className="page-hero-light px-6 py-10 sm:px-10">
          <Link href="/" className="btn-malama-outline mb-6 inline-flex text-xs">
            <ArrowRight className="h-3.5 w-3.5" />
            الرئيسية
          </Link>
          <p className="section-kicker">ملامح</p>
          <h1 className="mt-2 max-w-3xl font-display text-3xl font-extrabold tracking-tight text-[#0a1628] md:text-5xl">
            ابحث عن الطبيب المناسب حسب مدينتك وتخصصك
          </h1>
          <p className="mt-4 max-w-2xl text-sm font-semibold leading-7 text-slate-600 md:text-base">
            قارن الأطباء، تواصل مباشرة، واحجز موعدك بخطوات واضحة.
          </p>

          <div className="mt-8 rounded-[1.5rem] border border-[#e8e4dc] bg-[#faf8f5] p-4 sm:p-5">
            <label className="mb-3 flex min-h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4">
              <Search className="h-5 w-5 text-primary" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-transparent py-3 text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400"
                placeholder="ابحث بالاسم أو المنطقة..."
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={city}
                onChange={(e) => handleFilterChange('city', e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-extrabold text-slate-800 outline-none focus:border-primary/40"
              >
                <option value="">كل المدن</option>
                {CITIES.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
              <select
                value={specialty}
                onChange={(e) => handleFilterChange('specialty', e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-extrabold text-slate-800 outline-none focus:border-primary/40"
              >
                <option value="">كل التخصصات</option>
                {/* A linked specialty that is not in the list still shows as the active choice. */}
                {specialty && !SPECIALTIES.some((spec) => spec.id === specialty) ? (
                  <option value={specialty}>{specialty}</option>
                ) : null}
                {SPECIALTIES.map((spec) => (
                  <option key={spec.id} value={spec.id}>{spec.label}</option>
                ))}
              </select>
              <select
                value={insurance}
                onChange={(e) => handleFilterChange('insurance', e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-extrabold text-slate-800 outline-none focus:border-primary/40"
              >
                <option value={INSURANCE_FILTER_ANY}>كل خيارات التأمين</option>
                <option value={INSURANCE_FILTER_YES}>يقبل التأمين</option>
                <option value={INSURANCE_FILTER_NO}>دفع شخصي فقط</option>
                {INSURANCE_GROUPS.map((group) => (
                  <optgroup key={group.id} label={group.label}>
                    {group.companies.map((company) => (
                      <option key={company} value={company}>{company}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="section-shell relative z-20 mt-6 pb-16">
        {loading && (
          <div className="flex flex-col items-center justify-center rounded-[1.5rem] border border-[#e8e4dc] bg-white p-16 text-center shadow-soft">
            <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <span className="text-sm font-bold text-slate-500">جاري البحث عن الأطباء المناسبين...</span>
          </div>
        )}

        {error && !loading && (
          <div className="rounded-[1.5rem] border border-rose-100 bg-white p-12 text-center shadow-soft">
            <p className="mb-4 font-extrabold text-rose-600">{error}</p>
            <button type="button" onClick={() => void fetchDoctors()} className="btn-malama">
              إعادة المحاولة
            </button>
          </div>
        )}

        {!loading && !error && visibleDoctors.length === 0 && (
          <EmptyStateCTA
            title="لا توجد نتائج مطابقة — لكن الدليل ينمو"
            description="جرّب مدينة أو تخصصاً آخر. هل أنت طبيب؟ كن من أوائل المنضمين واحصل على أولوية ظهور في الدليل."
            primaryHref="/join"
            primaryLabel="انضم كطبيب شريك"
            secondaryHref="/doctors/search"
            secondaryLabel="عرض كل الأطباء"
            whatsappMessage="مرحباً، أريد تسجيل عيادتي على ملامح.ps"
            tips={['رام الله', 'نابلس', 'الخليل', 'أسنان', 'عيون', 'جلدية']}
            onTipClick={applyTip}
          />
        )}

        {!loading && !error && visibleDoctors.length > 0 && (
          <>
            <div className="mb-5 flex items-center justify-between">
              <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-500">
                {visibleDoctors.length} نتيجة
              </span>
              <Link href="/trust" className="text-xs font-black text-primary hover:underline">
                كيف نختار الأطباء؟
              </Link>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visibleDoctors.map((doctor: Doctor) => (
                <article
                  className="group flex flex-col justify-between overflow-hidden rounded-[1.5rem] border border-[#e8e4dc] bg-white shadow-soft transition duration-200 hover:shadow-bento-hover"
                  key={doctor.id}
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#e8f0ef]">
                      <img
                        alt={doctor.name}
                        src={doctor.imageUrl || doctor.image_url || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?q=70&w=640&auto=format&fit=crop'}
                        className="h-full w-full object-cover object-[center_18%] transition duration-500 group-hover:scale-[1.03]"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <div className="p-4 pb-0">
                    <div className="mb-1 flex items-center gap-1.5">
                      <h3 className="text-lg font-extrabold tracking-tight text-slate-900">{doctor.name}</h3>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(Array.isArray(doctor.specialty) ? doctor.specialty : [doctor.specialty || doctor.category]).filter(Boolean).map((s) => (
                        <span key={String(s)} className="rounded-full bg-[#f3f0ea] px-2.5 py-1 text-[10px] font-extrabold text-slate-600">
                          {s}
                        </span>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center gap-1.5 text-xs font-bold text-slate-500">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      <span>{doctor.city}{doctor.area ? ` • ${doctor.area}` : ''}</span>
                    </div>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-slate-100 p-4 pt-4">
                    <div className="mb-3 flex items-center justify-between text-xs font-black">
                      <span className="inline-flex items-center gap-1 text-slate-800">
                        <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                        {(doctor.rating && Number(doctor.rating) > 0) ? doctor.rating : '—'}
                      </span>
                      <span
                        className={`max-w-[11rem] truncate rounded-lg border px-2.5 py-1 ${(doctor.acceptsInsurance || doctor.accepts_insurance) ? 'border-emerald-100 bg-emerald-50 text-emerald-700' : 'border-slate-100 bg-slate-50 text-slate-500'}`}
                        title={insuranceBadgeLabel(doctor)}
                      >
                        {insuranceBadgeLabel(doctor)}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        className="btn-malama flex flex-1 py-3 text-xs"
                        href={`/doctors/${doctor.id}#booking`}
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        احجز
                      </Link>
                      <Link
                        className="btn-malama-outline flex flex-1 py-3 text-xs"
                        href={`/doctors/${doctor.id}`}
                      >
                        الملف
                      </Link>
                      {doctor.whatsapp ? (
                        <a
                          className="inline-flex items-center justify-center rounded-full border border-primary/15 bg-[#eef5f3] px-3.5 py-3 text-primary transition hover:bg-[#e0ece9]"
                          href={`https://wa.me/${String(doctor.whatsapp).replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="واتساب"
                        >
                          <PhoneCall className="h-4 w-4" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm font-bold text-slate-500">جاري التحميل...</div>}>
      <SearchPageContent />
    </Suspense>
  );
}
