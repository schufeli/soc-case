/** The MISP attribute categories used as defaults below. */
export type MispCategory = 'Payload delivery' | 'Artifacts dropped' | 'Persistence mechanism' | 'Network activity'
    | 'External analysis' | 'Financial fraud' | 'Other';

/**
 * A MISP attribute type: a short description and MISP's defaults for it. The analyst only picks the
 * type; `defaultCategory` and `toIds` are not shown in the UI and are for the planned MISP export,
 * which needs both for every attribute.
 */
export interface MispTypeMeta {
    label: string;
    defaultCategory: MispCategory;
    /** MISP's default for to_ids (usable in detection rules). */
    toIds: boolean;
}

/**
 * The MISP attribute types offered in the IOC form: a curated subset of MISP's describeTypes for
 * SOC work. Keys are the MISP type names, exactly as MISP spells them.
 */
export const MISP_TYPES: Record<string, MispTypeMeta> = {
    'md5': { label: 'MD5 hash', defaultCategory: 'Payload delivery', toIds: true },
    'sha1': { label: 'SHA-1 hash', defaultCategory: 'Payload delivery', toIds: true },
    'sha256': { label: 'SHA-256 hash', defaultCategory: 'Payload delivery', toIds: true },
    'sha512': { label: 'SHA-512 hash', defaultCategory: 'Payload delivery', toIds: true },
    'ssdeep': { label: 'ssdeep fuzzy hash', defaultCategory: 'Payload delivery', toIds: true },
    'imphash': { label: 'Import hash (PE)', defaultCategory: 'Payload delivery', toIds: true },
    'filename': { label: 'File name or path', defaultCategory: 'Payload delivery', toIds: true },
    'ip-src': { label: 'Source IP address', defaultCategory: 'Network activity', toIds: true },
    'ip-dst': { label: 'Destination IP address', defaultCategory: 'Network activity', toIds: true },
    'domain': { label: 'Domain name', defaultCategory: 'Network activity', toIds: true },
    'hostname': { label: 'Full host name', defaultCategory: 'Network activity', toIds: true },
    'url': { label: 'URL', defaultCategory: 'Network activity', toIds: true },
    'uri': { label: 'URI path (without host)', defaultCategory: 'Network activity', toIds: true },
    'user-agent': { label: 'HTTP user agent', defaultCategory: 'Network activity', toIds: false },
    'email-src': { label: 'Sender email address', defaultCategory: 'Payload delivery', toIds: true },
    'email-dst': { label: 'Recipient email address', defaultCategory: 'Network activity', toIds: true },
    'email-subject': { label: 'Email subject', defaultCategory: 'Payload delivery', toIds: false },
    'AS': { label: 'Autonomous system number', defaultCategory: 'Network activity', toIds: false },
    'mutex': { label: 'Mutex', defaultCategory: 'Artifacts dropped', toIds: true },
    'regkey': { label: 'Registry key', defaultCategory: 'Persistence mechanism', toIds: true },
    'windows-service-name': { label: 'Windows service name', defaultCategory: 'Artifacts dropped', toIds: false },
    'named pipe': { label: 'Named pipe', defaultCategory: 'Artifacts dropped', toIds: false },
    'vulnerability': { label: 'CVE id', defaultCategory: 'External analysis', toIds: false },
    'ja3-fingerprint-md5': { label: 'JA3 TLS client fingerprint', defaultCategory: 'Network activity', toIds: true },
    'btc': { label: 'Bitcoin address', defaultCategory: 'Financial fraud', toIds: true },
    'text': { label: 'Free text', defaultCategory: 'Other', toIds: false },
    'other': { label: 'Other', defaultCategory: 'Other', toIds: false }
};
