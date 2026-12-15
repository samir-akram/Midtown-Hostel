import * as React from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils.ts';

export interface CustomSelectOption {
  value: string;
  label: string;
  description?: string;
}

interface CustomSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  dir?: 'ltr' | 'rtl';
  triggerClassName?: string;
  contentClassName?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

export function CustomSelect({
  value,
  onValueChange,
  options,
  placeholder = 'Select...',
  icon,
  dir,
  triggerClassName,
  contentClassName,
  disabled,
  ariaLabel,
}: CustomSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState<number>(() => {
    const idx = options.findIndex((opt) => opt.value === value);
    return idx >= 0 ? idx : 0;
  });

  const listboxId = React.useId();
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const optionRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const selectedOption = React.useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  React.useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((opt) => opt.value === value);
    const targetIdx = idx >= 0 ? idx : 0;
    setHighlightedIndex(targetIdx);
    const frame = requestAnimationFrame(() => {
      optionRefs.current[targetIdx]?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, options, value]);

  const moveHighlight = (nextIndex: number) => {
    if (options.length === 0) return;
    const bounded = (nextIndex + options.length) % options.length;
    setHighlightedIndex(bounded);
    optionRefs.current[bounded]?.scrollIntoView({ block: 'nearest' });
  };

  const commitSelection = (opt: CustomSelectOption) => {
    onValueChange(opt.value);
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || options.length === 0) return;

    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault();
        if (!open) {
          setOpen(true);
        } else {
          moveHighlight(highlightedIndex + 1);
        }
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        if (!open) {
          setOpen(true);
        } else {
          moveHighlight(highlightedIndex - 1);
        }
        break;
      }
      case 'Home': {
        if (open) {
          e.preventDefault();
          moveHighlight(0);
        }
        break;
      }
      case 'End': {
        if (open) {
          e.preventDefault();
          moveHighlight(options.length - 1);
        }
        break;
      }
      case 'Enter':
      case ' ': {
        if (open) {
          e.preventDefault();
          const chosen = options[highlightedIndex];
          if (chosen) commitSelection(chosen);
        }
        break;
      }
      case 'Escape': {
        if (open) {
          e.preventDefault();
          setOpen(false);
        }
        break;
      }
      default: {
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const lower = e.key.toLowerCase();
          const start = open ? highlightedIndex + 1 : 0;
          const ordered = [...options.slice(start), ...options.slice(0, start)];
          const match = ordered.find((opt) => opt.label.toLowerCase().startsWith(lower));
          if (match) {
            const matchIdx = options.indexOf(match);
            if (!open) {
              onValueChange(match.value);
            } else {
              moveHighlight(matchIdx);
            }
          }
        }
        break;
      }
    }
  };

  return (
    <PopoverPrimitive.Root modal={false} open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          dir={dir}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          onKeyDown={handleKeyDown}
          className={cn(
            'flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border border-stone-300 dark:border-[#223238] bg-white dark:bg-[#0B1215] px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 transition-colors hover:border-stone-400 dark:hover:border-[#344A52] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] dark:focus-visible:ring-[#D4A84F] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
            triggerClassName
          )}
        >
          <span className="flex items-center gap-2 min-w-0 truncate">
            {icon && <span className="text-stone-500 dark:text-stone-400 shrink-0">{icon}</span>}
            <span className={cn('truncate', !selectedOption && 'text-stone-400 dark:text-stone-500')}>
              {selectedOption ? selectedOption.label : placeholder}
            </span>
          </span>
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400 transition-transform duration-150',
              open && 'rotate-180'
            )}
          />
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          dir={dir}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className={cn(
            'z-[60] min-w-[max(8rem,var(--radix-popover-trigger-width))] max-w-[min(24rem,calc(100vw-2rem))] max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-1.5 text-stone-900 dark:text-stone-100 shadow-xl outline-none',
            contentClassName
          )}
        >
          <div id={listboxId} role="listbox" aria-label={ariaLabel}>
            {options.map((opt, index) => {
              const isSelected = opt.value === value;
              const isHighlighted = index === highlightedIndex;
              return (
                <button
                  key={opt.value}
                  ref={(el) => {
                    optionRefs.current[index] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  onClick={() => commitSelection(opt)}
                  className={cn(
                    'relative flex w-full cursor-pointer select-none items-center rounded-lg py-2 ps-8 pe-3 text-start text-sm outline-none transition-colors',
                    isHighlighted &&
                      'bg-[#0F3D3E]/10 dark:bg-[#D4A84F]/15 text-[#0F3D3E] dark:text-[#D4A84F]',
                    isSelected &&
                      'font-medium text-[#0F3D3E] dark:text-[#D4A84F]'
                  )}
                >
                  <span className="absolute start-2.5 flex h-3.5 w-3.5 items-center justify-center">
                    {isSelected && (
                      <Check className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
                    )}
                  </span>
                  <span className="block truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
