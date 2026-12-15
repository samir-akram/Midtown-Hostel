import { useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils.ts';
import { Popover, PopoverContent, PopoverTrigger } from './popover.tsx';

interface DatePickerProps {
  value: string;
  onChange: (nextIsoDate: string) => void;
  minDate?: string;
  locale?: 'en' | 'ar';
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

export function DatePicker({
  value,
  onChange,
  minDate,
  locale = 'en',
  placeholder = 'Select date',
  className,
  ariaLabel,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);

  const parsedValue = useMemo(() => {
    if (!value) return undefined;
    const d = parseISO(value);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }, [value]);

  const parsedMin = useMemo(() => {
    if (!minDate) return startOfDay(new Date());
    const d = parseISO(minDate);
    return Number.isNaN(d.getTime()) ? startOfDay(new Date()) : startOfDay(d);
  }, [minDate]);

  const [viewMonth, setViewMonth] = useState<Date>(() => parsedValue ?? new Date());
  const dateLocale = locale === 'ar' ? ar : enUS;

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [viewMonth]);

  const weekdayLabels = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 0 });
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return format(d, 'EEEEEE', { locale: dateLocale });
    });
  }, [dateLocale]);

  const formattedDisplay = parsedValue
    ? format(parsedValue, 'dd MMM yyyy', { locale: dateLocale })
    : placeholder;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && parsedValue) {
          setViewMonth(parsedValue);
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className={cn(
            'flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border border-stone-300 dark:border-[#223238] bg-white dark:bg-[#0B1215] px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 transition-colors hover:border-stone-400 dark:hover:border-[#344A52] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] dark:focus-visible:ring-[#D4A84F] cursor-pointer',
            className
          )}
        >
          <span className="font-mono-tabular truncate">{formattedDisplay}</span>
          <CalendarIcon className="h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-3.5" align="start">
        <div className="space-y-3" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewMonth((m) => subMonths(m, 1))}
              aria-label="Previous month"
              className="h-8 w-8 rounded-lg border border-stone-200 dark:border-[#223238] flex items-center justify-center hover:bg-stone-100 dark:hover:bg-[#18252A] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {format(viewMonth, 'MMMM yyyy', { locale: dateLocale })}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
              aria-label="Next month"
              className="h-8 w-8 rounded-lg border border-stone-200 dark:border-[#223238] flex items-center justify-center hover:bg-stone-100 dark:hover:bg-[#18252A] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {weekdayLabels.map((lbl, idx) => (
              <div
                key={idx}
                className="text-[11px] font-medium text-stone-500 dark:text-stone-400 py-1"
              >
                {lbl}
              </div>
            ))}
            {days.map((day) => {
              const inMonth = isSameMonth(day, viewMonth);
              const selected = parsedValue ? isSameDay(day, parsedValue) : false;
              const disabled = isBefore(startOfDay(day), parsedMin);

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(format(day, 'yyyy-MM-dd'));
                    setOpen(false);
                  }}
                  className={cn(
                    'h-9 w-9 mx-auto rounded-lg text-xs font-mono-tabular transition-colors flex items-center justify-center',
                    disabled
                      ? 'text-stone-300 dark:text-stone-700 cursor-not-allowed'
                      : 'cursor-pointer hover:bg-stone-100 dark:hover:bg-[#18252A]',
                    !inMonth && !selected && 'opacity-45',
                    selected &&
                      'bg-[#0F3D3E] text-white dark:bg-[#D4A84F] dark:text-[#0B1215] font-semibold hover:bg-[#0F3D3E] dark:hover:bg-[#D4A84F]'
                  )}
                >
                  {format(day, 'd')}
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
