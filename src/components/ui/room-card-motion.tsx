import { useState } from 'react';
import { motion } from 'motion/react';
import { SafeImage } from '../layout/SafeImage.tsx';
import { cn } from '../../lib/utils.ts';

interface AnimatedRoomCardProps {
  index: number;
  imageSrc: string;
  imageAlt: string;
  mode?: 'scroll' | 'filter';
  onImageClick?: () => void;
  className?: string;
  children: React.ReactNode;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function AnimatedRoomCard({
  index,
  imageSrc,
  imageAlt,
  mode = 'scroll',
  onImageClick,
  className,
  children,
}: AnimatedRoomCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  const motionProps =
    mode === 'filter'
      ? {
          layout: true,
          initial: { opacity: 0, y: 20, scale: 0.97 },
          animate: { opacity: 1, y: 0, scale: 1 },
          exit: { opacity: 0, scale: 0.95 },
          transition: {
            duration: 0.38,
            delay: Math.min(index * 0.05, 0.25),
            ease: EASE_OUT_EXPO,
            layout: { duration: 0.32, ease: EASE_OUT_EXPO },
          },
        }
      : {
          initial: { opacity: 0, y: 26 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.15 },
          transition: {
            duration: 0.48,
            delay: Math.min(index * 0.08, 0.32),
            ease: EASE_OUT_EXPO,
          },
        };

  return (
    <motion.article
      {...motionProps}
      whileHover={{
        y: -6,
        transition: { type: 'spring', stiffness: 300, damping: 24 },
      }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className={cn(
        'group rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] overflow-hidden flex flex-col justify-between transition-[border-color,box-shadow] duration-300 hover:shadow-xl hover:shadow-stone-900/10 dark:hover:shadow-black/45 hover:border-[#0F3D3E]/35 dark:hover:border-[#D4A84F]/45',
        className
      )}
    >
      <div
        onClick={onImageClick}
        role={onImageClick ? 'button' : undefined}
        tabIndex={onImageClick ? 0 : undefined}
        onKeyDown={
          onImageClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onImageClick();
                }
              }
            : undefined
        }
        className={cn(
          'relative aspect-[4/3] overflow-hidden bg-stone-200 dark:bg-[#18252A]',
          onImageClick && 'cursor-pointer'
        )}
      >
        <motion.div
          animate={{ scale: isHovered ? 1.07 : 1 }}
          transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
          className="h-full w-full will-change-transform"
        >
          <SafeImage
            src={imageSrc}
            alt={imageAlt}
            fallbackTitle={imageAlt}
            className="h-full w-full object-cover"
          />
        </motion.div>
        <motion.div
          aria-hidden="true"
          animate={{ opacity: isHovered ? 0.35 : 0.12 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
        />
      </div>

      {children}
    </motion.article>
  );
}
