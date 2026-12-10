import { Clock, ExternalLink, Instagram, MapPin, MessageCircle } from 'lucide-react';
import { isShopOpenNow, isValidSafeHttpUrl } from '../../lib/pricing.ts';
import type { ShopProfile } from '../../lib/types.ts';

interface HeroSectionProps {
  profile: ShopProfile;
  onExploreMenu: () => void;
}

export function HeroSection({ profile, onExploreMenu }: HeroSectionProps) {
  const isOpen = isShopOpenNow(profile.open_hours);
  const waDigits = profile.whatsapp_number.replace(/[^\d]/g, '');
  const waHref = waDigits ? `https://wa.me/${waDigits}` : '#tentang';
  const igClean = profile.instagram_handle.replace(/^@/, '');
  const igHref = igClean ? `https://instagram.com/${igClean}` : '#tentang';
  const safeMapsUrl = isValidSafeHttpUrl(profile.maps_url)
    ? profile.maps_url
    : '#tentang';

  return (
    <section className="mx-auto max-w-6xl px-4 pt-6 pb-8 sm:px-6 lg:pt-8">
      <div className="relative overflow-hidden rounded-2xl bg-[#221813]">
        <div className="relative flex min-h-[380px] w-full flex-col justify-end sm:min-h-[420px] lg:min-h-[460px]">
          {profile.hero_banner_url ? (
            <img
              src={profile.hero_banner_url}
              alt={`Suasana kedai ${profile.name}`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 h-full w-full bg-gradient-to-br from-[#3B261C] via-[#221813] to-[#160F0C]" />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#160F0C]/95 via-[#160F0C]/60 to-[#160F0C]/25"
            aria-hidden="true"
          />

          <div className="relative z-10 p-5 sm:p-8 lg:p-12">
            <div className="max-w-2xl">
              <div className="mb-3 flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-medium text-[#F2ECE1]">
                <span
                  className={`inline-flex items-center rounded-md px-2.5 py-1 font-semibold ${
                    isOpen
                      ? 'bg-[#DCFCE7] text-[#14532D]'
                      : 'bg-[#FEE2E2] text-[#7F1D1D]'
                  }`}
                >
                  {isOpen ? 'Buka Sekarang' : 'Tutup'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#F2ECE1]/90">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {profile.open_hours}
                </span>
              </div>

              <h1 className="font-display text-3xl font-bold leading-tight text-white text-balance sm:text-4xl lg:text-5xl">
                {profile.name}
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-[#F2ECE1]/90 sm:text-base max-w-xl">
                {profile.tagline}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onExploreMenu}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#B87333] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9F6226] whitespace-nowrap shrink-0"
                >
                  Jelajahi Menu
                </button>
                <a
                  href={safeMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/30 bg-black/35 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/55 whitespace-nowrap shrink-0"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  <span>Buka Google Maps</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Store Info Strip below Hero */}
      <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[#E6DDD0] bg-white p-4 sm:grid-cols-3 sm:divide-x sm:divide-[#E6DDD0]">
        <div className="flex items-start gap-3 sm:pr-4">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9F6226]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#66564B]">Alamat Kedai</p>
            <p className="mt-0.5 text-sm font-medium text-[#221813] leading-snug">
              {profile.address}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 sm:px-4">
          <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9F6226]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#66564B]">WhatsApp</p>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-block font-mono text-sm font-medium text-[#221813] hover:text-[#9F6226] hover:underline tabular-nums"
            >
              +{waDigits || profile.whatsapp_number}
            </a>
          </div>
        </div>

        <div className="flex items-start gap-3 sm:pl-4">
          <Instagram className="mt-0.5 h-4 w-4 shrink-0 text-[#9F6226]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#66564B]">Instagram</p>
            <a
              href={igHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-block text-sm font-medium text-[#221813] hover:text-[#9F6226] hover:underline"
            >
              {profile.instagram_handle}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
