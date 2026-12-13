import { computed } from 'vue';
import { useAppStore } from '@/stores/app.store';

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000], ['month', 2_592_000], ['day', 86_400], ['hour', 3_600], ['minute', 60]
];

/**
 * Central date formatting. Times are stored as ISO strings in UTC and shown in the
 * user's locale, in their local time zone or in UTC (app setting).
 */
export function useDateTime() {
    const appStore = useAppStore();

    const isUtc = computed(() => appStore.timeZoneMode === 'utc');
    const timeZone = computed(() => isUtc.value ? 'UTC' : undefined);
    const suffix = computed(() => isUtc.value ? ' UTC' : '');

    /** Recreated only when the time zone setting changes. */
    const formats = computed(() => ({
        dateTime: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: timeZone.value }),
        dateTimeSeconds: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium', timeZone: timeZone.value }),
        date: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: timeZone.value }),
        time: new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: timeZone.value }),
        full: new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'long', timeZone: timeZone.value })
    }));

    /** Dec 10, 2026, 9:14 AM (or 10.12.2026, 09:14 depending on locale): four-digit year, no day/month mix-up. */
    const formatDateTime = (iso: string) => formats.value.dateTime.format(new Date(iso)) + suffix.value;
    /** With seconds, for timeline entries. */
    const formatDateTimeSeconds = (iso: string) => formats.value.dateTimeSeconds.format(new Date(iso)) + suffix.value;
    const formatDate = (iso: string) => formats.value.date.format(new Date(iso));
    const formatTime = (iso: string) => formats.value.time.format(new Date(iso)) + suffix.value;
    /** Unambiguous, for tooltips: includes the time zone name. */
    const formatFull = (iso: string) => formats.value.full.format(new Date(iso));

    /** "3 hours ago", "yesterday", "in 2 days" */
    function formatRelative(iso: string): string {
        const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
        for (const [unit, size] of UNITS) {
            if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
        }
        return relative.format(Math.round(seconds), 'second');
    }

    /** ISO -> value for <input type="datetime-local">, in the selected time zone. */
    function toInput(iso: string): string {
        if (isUtc.value) return iso.slice(0, 16);
        const d = new Date(iso);
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    /** <input type="datetime-local"> value -> ISO, read in the selected time zone. */
    function fromInput(value: string): string {
        if (!value) return new Date().toISOString();
        return new Date(isUtc.value ? `${value}:00Z` : value).toISOString();
    }

    return { isUtc, formatDateTime, formatDateTimeSeconds, formatDate, formatTime, formatFull, formatRelative, toInput, fromInput };
}
