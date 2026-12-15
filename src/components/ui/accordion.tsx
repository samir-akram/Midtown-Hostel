import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils.ts';

export interface AccordionItemData {
  id: string;
  question: string;
  answer: string;
  meta?: string;
}

interface AccordionProps {
  items: AccordionItemData[];
  defaultOpenId?: string | null;
  allowMultiple?: boolean;
  className?: string;
}

export function Accordion({
  items,
  defaultOpenId = null,
  allowMultiple = false,
  className,
}: AccordionProps) {
  const baseId = useId();
  const [openIds, setOpenIds] = useState<string[]>(() =>
    defaultOpenId ? [defaultOpenId] : items[0] ? [items[0].id] : []
  );

  const toggle = (id: string) => {
    setOpenIds((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        return prev.filter((item) => item !== id);
      }
      return allowMultiple ? [...prev, id] : [id];
    });
  };

  return (
    <div
      className={cn(
        'divide-y divide-stone-200 dark:divide-[#223238] rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] overflow-hidden',
        className
      )}
    >
      {items.map((item) => {
        const isOpen = openIds.includes(item.id);
        const buttonId = `${baseId}-btn-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;

        return (
          <div key={item.id}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                className="w-full px-5 py-4 text-start flex items-center justify-between gap-4 hover:bg-stone-50 dark:hover:bg-[#18252A]/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F3D3E] dark:focus-visible:ring-[#D4A84F]"
              >
                <div className="space-y-0.5 min-w-0">
                  {item.meta && (
                    <span className="block text-xs text-stone-500 dark:text-stone-400">
                      {item.meta}
                    </span>
                  )}
                  <span className="block text-sm sm:text-base font-medium text-stone-900 dark:text-stone-100">
                    {item.question}
                  </span>
                </div>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400 transition-transform duration-200',
                    isOpen && 'rotate-180 text-[#0F3D3E] dark:text-[#D4A84F]'
                  )}
                />
              </button>
            </h3>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="px-5 pb-5 pt-1 text-sm text-stone-600 dark:text-stone-300 leading-relaxed"
                >
                  {item.answer}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
