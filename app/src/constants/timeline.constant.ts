import type { Meta } from '@/constants/case.constant';
import type { TimelineKind } from '@/types/timeline.interface';

// Icon names are written out in full so the Nuxt UI icon scan bundles them.

/** Label and icon per timeline entry kind. Neutral only: blue is for interaction, red/orange for severity. */
export const TIMELINE_KIND: Record<TimelineKind, Meta> = {
    incident: { label: 'Incident occurred', icon: 'i-lucide-siren' },
    created: { label: 'Case created', icon: 'i-lucide-folder-plus' },
    note: { label: 'Note', icon: 'i-lucide-notebook-pen' },
    ioc: { label: 'IOC', icon: 'i-lucide-fingerprint' },
    entity: { label: 'Entity', icon: 'i-lucide-users' },
    artifact: { label: 'Artifact', icon: 'i-lucide-paperclip' }
};
