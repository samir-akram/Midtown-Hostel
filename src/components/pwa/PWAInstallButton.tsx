import { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { usePWAInstall } from '../../hooks/usePWA.ts';
import { cn } from '../../lib/utils.ts';
import { Button } from '../ui/button.tsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog.tsx';

interface PWAInstallButtonProps {
  variant?: 'strip' | 'button' | 'footer';
  className?: string;
}

export function PWAInstallButton({ variant = 'strip', className }: PWAInstallButtonProps) {
  const { locale } = useAppStore();
  const isAr = locale === 'ar';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const label = isIOS
    ? isAr
      ? 'تثبيت على iPhone'
      : 'Install App'
    : isAr
      ? 'تثبيت التطبيق'
      : 'Install App';

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'button' ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleClick}
          className={className}
        >
          <Download className="h-3.5 w-3.5" />
          <span>{label}</span>
        </Button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={cn(
            variant === 'footer'
              ? 'inline-flex items-center gap-1.5 hover:underline cursor-pointer text-xs text-stone-600 dark:text-stone-300'
              : 'inline-flex items-center gap-1.5 text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F] hover:underline whitespace-nowrap shrink-0 cursor-pointer',
            className
          )}
        >
          <Download className="h-3.5 w-3.5" />
          <span>{label}</span>
        </button>
      )}

      <Dialog open={showIOSGuide} onOpenChange={setShowIOSGuide}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <span>{isAr ? 'تثبيت نيو ميدتاون على جهازك' : 'Install New Midtown Cairo'}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 text-sm text-stone-600 dark:text-stone-300 pt-1">
            <p>
              {isAr
                ? 'أضف تطبيق الفندق إلى شاشتك الرئيسية للوصول السريع لتفاصيل حجزك والخرائط حتى عند ضعف الاتصال:'
                : 'Add New Midtown to your home screen for instant access to your booking pass and Downtown Cairo guide offline:'}
            </p>

            <ol className="space-y-3 rounded-lg border border-stone-200 dark:border-[#223238] bg-stone-50 dark:bg-[#0B1215] p-4 text-xs sm:text-sm">
              <li className="flex items-start gap-2.5">
                <Share className="h-4 w-4 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                <span>
                  {isAr ? (
                    <>
                      ١. اضغط على زر <strong>مشاركة (Share)</strong> في شريط متصفح Safari.
                    </>
                  ) : (
                    <>
                      1. Tap the <strong>Share</strong> icon in Safari’s toolbar.
                    </>
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <PlusSquare className="h-4 w-4 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                <span>
                  {isAr ? (
                    <>
                      ٢. مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                    </>
                  ) : (
                    <>
                      2. Scroll down and select <strong>Add to Home Screen</strong>.
                    </>
                  )}
                </span>
              </li>
            </ol>

            <Button type="button" className="w-full" onClick={() => setShowIOSGuide(false)}>
              {isAr ? 'فهمت' : 'Got it'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
