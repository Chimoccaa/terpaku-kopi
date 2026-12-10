import { Clock, ExternalLink, Instagram, MapPin, MessageCircle } from 'lucide-react';
import { isValidSafeHttpUrl } from '../../lib/pricing.ts';
import type { ShopProfile } from '../../lib/types.ts';

interface AboutFooterProps {
  profile: ShopProfile;
  onNavigate: (path: string) => void;
}

export function AboutFooter({ profile, onNavigate }: AboutFooterProps) {
  const waDigits = profile.whatsapp_number.replace(/[^\d]/g, '');
  const waHref = waDigits ? `https://wa.me/${waDigits}` : '#tentang';
  const igClean = profile.instagram_handle.replace(/^@/, '');
  const igHref = igClean ? `https://instagram.com/${igClean}` : '#tentang';
  const safeMapsUrl = isValidSafeHttpUrl(profile.maps_url)
    ? profile.maps_url
    : '#tentang';

  return (
    <>
      <section
        id="tentang"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14"
      >
        <div className="grid grid-cols-1 gap-8 rounded-2xl border border-[#E6DDD0] bg-white p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-[#9F6226]">
              Tentang Kedai Kami
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#221813] sm:text-3xl text-balance">
              {profile.name}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#5A4A40] max-w-2xl">
              {profile.description}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={safeMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#221813] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3A2920]"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>Petunjuk Arah Maps</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-4 py-2 text-sm font-medium text-[#221813] transition-colors hover:bg-[#F2ECE1]"
              >
                <MessageCircle className="h-4 w-4 text-[#9F6226]" aria-hidden="true" />
                <span>Hubungi WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="space-y-4 rounded-xl bg-[#FAF7F2] p-5 lg:col-span-5 border border-[#E6DDD0]">
            <div>
              <p className="text-xs font-medium text-[#66564B]">Alamat</p>
              <p className="mt-1 text-sm font-semibold text-[#221813]">
                {profile.address}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#66564B]">Jam Operasional</p>
              <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-[#221813]">
                <Clock className="h-4 w-4 text-[#9F6226]" aria-hidden="true" />
                <span>{profile.open_hours}</span>
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#66564B]">Media Sosial</p>
              <a
                href={igHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-[#221813] hover:text-[#9F6226]"
              >
                <Instagram className="h-4 w-4 text-[#9F6226]" aria-hidden="true" />
                <span>{profile.instagram_handle}</span>
              </a>
            </div>
            <div>
              <p className="text-xs font-medium text-[#66564B]">Metode Pembayaran</p>
              <p className="mt-1 text-sm font-medium text-[#221813]">
                {profile.payment_methods.join(' · ')}
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E6DDD0] bg-[#221813] text-[#F2ECE1]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-display text-lg font-bold text-white">{profile.name}</p>
            <p className="mt-0.5 text-xs text-[#CBBFB2]">{profile.address}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#DFD5C9]">
            <a
              href="/track"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/track');
              }}
              className="hover:text-white hover:underline"
            >
              Lacak Pesanan
            </a>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/admin');
              }}
              className="hover:text-white hover:underline"
            >
              Portal Admin
            </a>
            <span className="text-[#A89A8D]">
              © {new Date().getFullYear()} {profile.name}
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
