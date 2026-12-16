import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { cn } from '../../lib/utils.ts';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  /** Set on the first image above the fold so it is not deferred behind lazy loading. */
  priority?: boolean;
}

export function SafeImage({ src, alt, className, fallbackTitle, priority = false }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-stone-200 via-stone-100 to-stone-200 dark:from-[#121C20] dark:via-[#18252A] dark:to-[#0F3D3E]/40 text-stone-600 dark:text-stone-300 p-6 text-center',
          className
        )}
      >
        <Building2 className="h-7 w-7 opacity-70" />
        <span className="text-xs font-medium tracking-wide max-w-[20ch]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
    />
  );
}
