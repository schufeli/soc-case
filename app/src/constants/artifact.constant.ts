import type { Meta } from '@/constants/case.constant';
import type { ArtifactFormat } from '@/types/artifact.interface';

// Icon names are written out in full so the Nuxt UI icon scan bundles them.

/** Label and icon per artifact format. The format later picks the parser of the analysis tools. */
export const ARTIFACT_FORMAT: Record<ArtifactFormat, Meta> = {
    'entra-signin-csv': { label: 'Entra ID sign-ins (CSV)', icon: 'i-lucide-log-in' },
    'entra-signin-json': { label: 'Entra ID sign-ins (JSON)', icon: 'i-lucide-log-in' },
    'ps-events-json': { label: 'PowerShell events (JSON)', icon: 'i-lucide-square-terminal' },
    'eml': { label: 'Email (.eml)', icon: 'i-lucide-mail' },
    'text': { label: 'Text or log', icon: 'i-lucide-file-text' },
    'other': { label: 'Other', icon: 'i-lucide-file' }
};

/**
 * Files above this size get a warning before they are added: the SHA-256 is computed by the
 * browser in one piece, so the whole file is held in memory.
 */
export const ARTIFACT_SIZE_WARNING = 500 * 1024 * 1024;
