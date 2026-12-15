import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils.ts';

export const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface EditorialPageTransitionProps {
  routeKey: string;
  children: ReactNode;
}

export function EditorialPageTransition({ routeKey, children }: EditorialPageTransitionProps) {
  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
    >
      {children}
    </motion.div>
  );
}

interface EditorialRevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  immediate?: boolean;
  className?: string;
}

export function EditorialReveal({
  children,
  delay = 0,
  y = 18,
  immediate = false,
  className,
}: EditorialRevealProps) {
  if (immediate) {
    return (
      <motion.div
        initial={{ opacity: 0, y }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay, ease: EDITORIAL_EASE }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.48, delay, ease: EDITORIAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface EditorialCardProps {
  children: ReactNode;
  index?: number;
  hoverLift?: boolean;
  className?: string;
}

export function EditorialCard({
  children,
  index = 0,
  hoverLift = true,
  className,
}: EditorialCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{
        duration: 0.44,
        delay: Math.min(index * 0.055, 0.26),
        ease: EDITORIAL_EASE,
      }}
      whileHover={
        hoverLift
          ? {
              y: -4,
              transition: { duration: 0.25, ease: EDITORIAL_EASE },
            }
          : undefined
      }
      className={cn(
        hoverLift &&
          'transition-shadow duration-300 hover:shadow-lg hover:shadow-stone-900/8 dark:hover:shadow-black/40',
        className
      )}
    >
      {children}
    </motion.div>
  );
}
