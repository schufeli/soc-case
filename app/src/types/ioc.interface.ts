export interface Ioc {
    id: string;
    type: string;               // MISP type: 'sha256', 'ip-dst', 'domain', 'email-src'…
    category: string;           // MISP category: 'Payload delivery', 'Network activity'…
    value: string;
    toIds: boolean;             // MISP "to_ids" = usable for detection
    comment?: string;
}