export type TimelineKind = 'incident' | 'created' | 'note' | 'ioc' | 'entity' | 'artifact';

export interface TimelineEntry {
    id: string;
    kind: TimelineKind;
    occurredAt: string;         // when it happened (ISO, UTC); the analyst can backdate it
    loggedAt: string;           // when it was written (set by the store)
    editedAt?: string;          // last edit of time or text (set by the store)
    text: string;               // Markdown (incident, note); fixed plain text for 'created', 'ioc', 'entity', 'artifact'
}
