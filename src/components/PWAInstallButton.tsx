import { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 font-semibold text-blue-900 hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-2 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5 text-blue-700" />
        <span>{compact ? 'Cài App' : 'Cài app về điện thoại'}</span>
      </button>
    );
  }

  // Fallback guide for iOS Safari & Android browsers when beforeinstallprompt hasn't fired yet
  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-2 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Smartphone className="h-3.5 w-3.5 text-blue-600" />
        <span>{compact ? 'Mở trên ĐT' : 'Hướng dẫn cài trên điện thoại'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Học bằng điện thoại (Không cần tài khoản Google)
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Thêm ứng dụng ra Màn hình chính để mở nhanh như app riêng, học mọi lúc mọi nơi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Đóng hướng dẫn"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs leading-relaxed text-slate-800 space-y-2">
                <p className="font-semibold text-blue-950">Trên iPhone / iPad (Safari):</p>
                <p className="flex items-center gap-1.5">
                  1. Mở link lớp học bằng trình duyệt <strong>Safari</strong> và bấm biểu tượng{' '}
                  <Share className="inline h-3.5 w-3.5 text-blue-700" /> <strong>Chia sẻ</strong> ở thanh dưới cùng.
                </p>
                <p>
                  2. Cuộn xuống chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong> → bấm <strong>Thêm</strong>.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs leading-relaxed text-slate-800 space-y-2">
                <p className="font-semibold text-blue-950">Trên điện thoại Android (Chrome / Cốc Cốc):</p>
                <p>
                  1. Bấm biểu tượng menu <strong>⋮</strong> (góc trên bên phải trình duyệt).
                </p>
                <p>
                  2. Chọn <strong>Cài đặt ứng dụng</strong> hoặc <strong>Thêm vào Màn hình chính</strong>.
                </p>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 leading-relaxed">
              <strong>Lưu ý:</strong> Học sinh chỉ cần nhập <strong>Họ tên</strong>, chọn <strong>Lớp</strong> và <strong>Mật khẩu lớp</strong> là vào học và thi được ngay, hoàn toàn không cần đăng nhập Google.
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-950 shadow-md md:bottom-4 md:left-4 md:right-auto">
      <WifiOff className="h-3.5 w-3.5 text-amber-700 shrink-0" />
      <span>Đang ngoại tuyến — Em vẫn xem được bài giảng và đề đã lưu.</span>
    </div>
  );
}
