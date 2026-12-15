import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, WifiOff } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { useOnlineStatus } from '../../hooks/usePWA.ts';

export function OfflineIndicator() {
  const { locale } = useAppStore();
  const { isOnline, recentlyReconnected } = useOnlineStatus();
  const isAr = locale === 'ar';

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          key="offline-banner"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-4 start-4 z-50 flex items-center gap-2.5 rounded-xl border border-amber-400/40 bg-amber-600/95 dark:bg-amber-700/95 backdrop-blur-md px-3.5 py-2 text-xs font-medium text-white shadow-lg"
        >
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
          </span>
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>
            {isAr
              ? 'وضع عدم الاتصال — يتم عرض البيانات المحفوظة'
              : 'Offline Mode — Cached hotel info & stays are available'}
          </span>
        </motion.div>
      )}

      {isOnline && recentlyReconnected && (
        <motion.div
          key="online-restored"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-4 start-4 z-50 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-[#0F3D3E]/95 backdrop-blur-md px-3.5 py-2 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
          <span>
            {isAr
              ? 'عاد الاتصال بالإنترنت — تم تحديث التوافر'
              : 'Back online — Live availability synced'}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
