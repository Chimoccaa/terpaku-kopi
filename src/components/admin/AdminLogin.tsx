import { useState } from 'react';
import { ArrowLeft, Coffee, ShieldCheck } from 'lucide-react';
import {
  signInAdminWithGoogle,
  type AdminLoginResponse,
} from '../../lib/api.ts';

interface AdminLoginProps {
  shopName: string;
  onSuccess: (session: AdminLoginResponse) => void;
  onBackToShop: () => void;
}

const ADMIN_EMAIL_HINT =
  import.meta.env.VITE_ADMIN_EMAIL || 'dimsur0818@gmail.com';

export function AdminLogin({
  shopName,
  onSuccess,
  onBackToShop,
}: AdminLoginProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const session = await signInAdminWithGoogle();
      onSuccess(session);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google ke Portal Admin.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF7F2] px-4 py-12">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBackToShop}
          className="mb-6 inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[#5A4A40] hover:text-[#221813]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Halaman Pembeli</span>
        </button>

        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#221813] text-white">
              <Coffee className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#221813]">
                Portal Admin
              </h1>
              <p className="text-xs text-[#66564B]">{shopName}</p>
            </div>
          </div>

          <p className="mt-4 text-sm text-[#66564B]">
            Masuk menggunakan akun Google yang terotorisasi untuk mengelola menu, stok, kategori, pesanan pelanggan, dan profil kedai.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <div className="mt-6">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGoogleSignIn()}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#221813] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#3A2920] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {loading
                  ? 'Memverifikasi Akun Google...'
                  : 'Masuk dengan Google (Admin)'}
              </span>
            </button>
          </div>

          <div className="mt-6 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-3.5 text-xs text-[#5A4A40]">
            <p className="font-semibold text-[#221813]">
              Akses Terproteksi Firebase Auth
            </p>
            <p className="mt-1 leading-relaxed text-[#66564B]">
              Gunakan akun Google pengelola utama (
              <span className="font-mono text-[#221813]">{ADMIN_EMAIL_HINT}</span>
              ) atau akun dengan UID terdaftar di koleksi Firestore{' '}
              <span className="font-mono text-[#221813]">admins</span>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
