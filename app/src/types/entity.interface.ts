export type EntityType = 'account' | 'host' | 'mailbox' | 'mail-message' | 'file' | 'process' | 'ip' | 'url' | 'cloud-app';
export type EntityRole = 'victim' | 'compromised' | 'attacker' | 'related';

export interface Entity {
    id: string;
    type: EntityType;           // Sentinel/Defender entity type: 'account', 'host', 'mailbox'…
    name: string;               // display value: UPN, hostname, file name, mail subject…
    role: EntityRole;
    details: Record<string, string>;    // type-specific fields; keys defined per type in ENTITY_TYPES
    comment?: string;
    addedAt: string;            // when it was added (ISO, UTC; set by the store)
    editedAt?: string;          // last edit (set by the store)
}
