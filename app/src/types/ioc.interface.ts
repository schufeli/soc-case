export interface Ioc {
    id: string;
    type: string;               // MISP type: 'sha256', 'ip-dst', 'domain', 'email-src'…
    value: string;
    comment?: string;
    addedAt: string;            // when it was added (ISO, UTC; set by the store)
    editedAt?: string;          // last edit (set by the store)
}
