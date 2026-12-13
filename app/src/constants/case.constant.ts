import type { Severity } from '@/types/case.interface';

/** Nuxt UI semantic colors, including the severity colors registered in vite.config.ts. */
export type UiColor = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'
    | 'severity-critical' | 'severity-high' | 'severity-medium' | 'severity-low';

export interface Meta { label: string; icon: string }
interface ColorMeta extends Meta { color: UiColor }
/** Severity meta; `variant` is the badge variant (DESIGN.md: only critical is solid). */
interface SeverityMeta extends ColorMeta { variant: 'solid' | 'subtle' }

// Icon names are written out in full so the Nuxt UI icon scan bundles them.

export const SEVERITY: Record<Severity, SeverityMeta> = {
    critical: { label: 'Critical', icon: 'i-lucide-octagon-alert', color: 'severity-critical', variant: 'solid' },
    high: { label: 'High', icon: 'i-lucide-shield-alert', color: 'severity-high', variant: 'subtle' },
    medium: { label: 'Medium', icon: 'i-lucide-shield', color: 'severity-medium', variant: 'subtle' },
    low: { label: 'Low', icon: 'i-lucide-shield-check', color: 'severity-low', variant: 'subtle' }
};

/** Sort order of severities, most severe first. */
export const SEVERITY_RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };
