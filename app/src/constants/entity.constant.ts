import type { Meta } from '@/constants/case.constant';
import type { EntityRole, EntityType } from '@/types/entity.interface';

/** One type-specific field of an entity, stored under `key` in `Entity.details`. */
export interface EntityField {
    key: string;
    label: string;
    placeholder?: string;
    /** Shown in the monospace font: hashes, IPs, paths and other copyable values. */
    mono?: boolean;
    /** Fixed choices; the field becomes a select. */
    options?: string[];
}

/** An entity type: label, icon, what its name holds and its type-specific fields. */
export interface EntityTypeMeta extends Meta {
    /** Label of the name field, e.g. 'UPN or account name'. */
    nameLabel: string;
    namePlaceholder: string;
    /** Whether the name is a copyable value shown in the monospace font. */
    nameMono: boolean;
    fields: EntityField[];
}

// Icon names are written out in full so the Nuxt UI icon scan bundles them.

/**
 * The entity types, following the Microsoft Sentinel/Defender entity types analysts know.
 * Servers and computers are both 'host'; the 'kind' detail tells them apart.
 */
export const ENTITY_TYPES: Record<EntityType, EntityTypeMeta> = {
    'account': {
        label: 'Account',
        icon: 'i-lucide-user-round',
        nameLabel: 'UPN or account name',
        namePlaceholder: 'e.g. j.doe@contoso.com',
        nameMono: true,
        fields: [
            { key: 'displayName', label: 'Display name', placeholder: 'e.g. Jane Doe' },
            { key: 'sid', label: 'SID or object ID', placeholder: 'e.g. S-1-5-21-…', mono: true },
            { key: 'domain', label: 'Domain or tenant', placeholder: 'e.g. CONTOSO', mono: true }
        ]
    },
    'host': {
        label: 'Host',
        icon: 'i-lucide-monitor',
        nameLabel: 'Hostname',
        namePlaceholder: 'e.g. WS-0142',
        nameMono: true,
        fields: [
            { key: 'kind', label: 'Kind', options: ['Workstation', 'Server', 'Domain controller', 'Mobile device', 'Network device', 'Virtual machine', 'Other'] },
            { key: 'fqdn', label: 'FQDN', placeholder: 'e.g. ws-0142.corp.contoso.com', mono: true },
            { key: 'os', label: 'Operating system', placeholder: 'e.g. Windows 11 23H2' },
            { key: 'ip', label: 'IP address', placeholder: 'e.g. 10.0.4.17', mono: true }
        ]
    },
    'mailbox': {
        label: 'Mailbox',
        icon: 'i-lucide-mailbox',
        nameLabel: 'Email address',
        namePlaceholder: 'e.g. finance@contoso.com',
        nameMono: true,
        fields: [
            { key: 'displayName', label: 'Display name', placeholder: 'e.g. Finance team' },
            { key: 'kind', label: 'Kind', options: ['User mailbox', 'Shared mailbox', 'Distribution list', 'External'] }
        ]
    },
    'mail-message': {
        label: 'Mail message',
        icon: 'i-lucide-mail',
        nameLabel: 'Subject',
        namePlaceholder: 'e.g. Invoice overdue',
        nameMono: false,
        fields: [
            { key: 'sender', label: 'Sender', placeholder: 'e.g. billing@evil.example', mono: true },
            { key: 'recipients', label: 'Recipients', placeholder: 'e.g. j.doe@contoso.com, finance@contoso.com', mono: true },
            { key: 'messageId', label: 'Internet Message-ID', placeholder: 'e.g. <abc123@mail.evil.example>', mono: true },
            { key: 'networkMessageId', label: 'Network message ID', mono: true }
        ]
    },
    'file': {
        label: 'File',
        icon: 'i-lucide-file',
        nameLabel: 'File name',
        namePlaceholder: 'e.g. invoice.pdf.exe',
        nameMono: true,
        fields: [
            { key: 'path', label: 'Path', placeholder: 'e.g. C:\\Users\\j.doe\\Downloads\\', mono: true },
            { key: 'sha256', label: 'SHA-256', mono: true },
            { key: 'host', label: 'Found on host', placeholder: 'e.g. WS-0142', mono: true }
        ]
    },
    'process': {
        label: 'Process',
        icon: 'i-lucide-cpu',
        nameLabel: 'Image name',
        namePlaceholder: 'e.g. powershell.exe',
        nameMono: true,
        fields: [
            { key: 'commandLine', label: 'Command line', mono: true },
            { key: 'pid', label: 'Process ID', mono: true },
            { key: 'parent', label: 'Parent process', placeholder: 'e.g. winword.exe', mono: true },
            { key: 'host', label: 'Host', placeholder: 'e.g. WS-0142', mono: true },
            { key: 'account', label: 'Run as account', mono: true }
        ]
    },
    'ip': {
        label: 'IP address',
        icon: 'i-lucide-network',
        nameLabel: 'IP address',
        namePlaceholder: 'e.g. 203.0.113.7',
        nameMono: true,
        fields: [
            { key: 'asn', label: 'ASN or provider', placeholder: 'e.g. AS64500' },
            { key: 'location', label: 'Location', placeholder: 'e.g. country or city' }
        ]
    },
    'url': {
        label: 'URL',
        icon: 'i-lucide-link',
        nameLabel: 'URL',
        namePlaceholder: 'e.g. https://login.evil.example/',
        nameMono: true,
        fields: []
    },
    'cloud-app': {
        label: 'Cloud application',
        icon: 'i-lucide-cloud',
        nameLabel: 'Application name',
        namePlaceholder: 'e.g. Microsoft Exchange Online',
        nameMono: false,
        fields: [
            { key: 'appId', label: 'Application ID', mono: true },
            { key: 'tenant', label: 'Tenant', mono: true }
        ]
    }
};

/** Label and icon per entity role. Neutral only: blue is for interaction, red/orange for severity. */
export const ENTITY_ROLE: Record<EntityRole, Meta> = {
    attacker: { label: 'Attacker', icon: 'i-lucide-skull' },
    compromised: { label: 'Compromised', icon: 'i-lucide-user-x' },
    victim: { label: 'Victim', icon: 'i-lucide-target' },
    related: { label: 'Related', icon: 'i-lucide-share-2' }
};
