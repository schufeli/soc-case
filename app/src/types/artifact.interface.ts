export type ArtifactFormat = 'entra-signin-csv' | 'entra-signin-json' | 'ps-events-json' | 'eml' | 'text' | 'other';

export interface Artifact {
    id: string;
    name: string;               // original file name
    size: number;               // bytes
    mimeType: string;           // as reported by the browser; may be empty
    sha256: string;             // hex, computed by the store on add, never edited
    format: ArtifactFormat;     // detected on add, the analyst can correct it; picks the parser later
    source: string;             // where it came from: 'Entra admin center export', 'Get-WinEvent on SRV-DC01'
    collectedAt: string;        // when it was collected from the source (ISO, UTC; entered)
    entityIds?: string[];       // case entities it belongs to
    comment?: string;
    addedAt: string;            // when it was added (ISO, UTC; set by the store)
    editedAt?: string;          // last edit (set by the store)
    removedAt?: string;         // when the file was removed; its contents are deleted (set by the store)
    removedReason?: string;     // the analyst's reason, required on removal, editable later
}
