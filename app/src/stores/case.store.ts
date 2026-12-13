import { computed } from 'vue';
import { defineStore } from 'pinia';
import { useLocalStorage } from '@vueuse/core';
import { useArtifactContent } from '@/composables/useArtifactContent';
import { SEVERITY_RANK } from '@/constants/case.constant';
import type { Artifact } from '@/types/artifact.interface';
import type { Case } from '@/types/case.interface';
import type { Entity } from '@/types/entity.interface';
import type { Ioc } from '@/types/ioc.interface';
import type { TimelineEntry } from '@/types/timeline.interface';

/** When the incident occurred and how it was detected; becomes the first timeline entry. */
export type NewIncident = Pick<TimelineEntry, 'occurredAt' | 'text'>;
export type NewCase = Case['meta'] & Partial<Pick<Case, 'iocs'>> & { incident: NewIncident };
export type CasePatch = Partial<Omit<Case, 'id' | 'createdAt' | 'modifiedAt'>>;
export type NewNote = Pick<TimelineEntry, 'text'>;
export type TimelineEntryPatch = Partial<Pick<TimelineEntry, 'occurredAt' | 'text'>>;
export type NewIoc = Omit<Ioc, 'id' | 'addedAt' | 'editedAt'>;
export type IocPatch = Partial<NewIoc>;
export type NewEntity = Omit<Entity, 'id' | 'addedAt' | 'editedAt'>;
export type EntityPatch = Partial<NewEntity>;
/** What the analyst enters for a new artifact; name, size, type and hash come from the file. */
export type NewArtifact = Pick<Artifact, 'format' | 'source' | 'collectedAt' | 'entityIds' | 'comment'>;
/** The reason can only be changed on a removed artifact. */
export type ArtifactPatch = Partial<NewArtifact & Pick<Artifact, 'removedReason'>>;
/** Result of re-hashing a stored file: it matches, it differs, or its contents aren't stored. */
export type VerifyResult = 'match' | 'mismatch' | 'missing';

export const useCaseStore = defineStore('case', () => {
    /**
     * All cases, stored as one JSON array under the 'cases' key.
     * Deep changes are written back automatically and synced across tabs.
     */
    const cases = useLocalStorage<Case[]>('cases', []);

    /**
     * The original artifact files, stored in IndexedDB.
     */
    const artifactContent = useArtifactContent();

    /**
     * Cases sorted by severity, newest first within the same severity.
     */
    const sortedCases = computed(() =>
        [...cases.value].sort((a, b) =>
            SEVERITY_RANK[a.meta.severity] - SEVERITY_RANK[b.meta.severity] || b.createdAt.localeCompare(a.createdAt)
        )
    );

    /**
     * Returns the case with the given id, or undefined.
     */
    function getCase(id: string): Case | undefined {
        return cases.value.find(item => item.id === id);
    }

    /**
     * Writes an activity entry to the timeline of a case. Its text is fixed plain text and can't be edited.
     */
    function logActivity(item: Case, kind: 'ioc' | 'entity' | 'artifact', text: string, now: string): void {
        item.timeline.push({ id: crypto.randomUUID(), kind, occurredAt: now, loggedAt: now, text });
    }

    /**
     * Names of the fields a patch would change, compared with the current values.
     */
    function changedFields<T extends object>(current: T, patch: Partial<T>): string[] {
        return (Object.keys(patch) as (keyof T)[])
            .filter(key => JSON.stringify(patch[key]) !== JSON.stringify(current[key]))
            .map(String);
    }

    /**
     * Text for an edit activity entry, e.g. 'Edited ip-dst 203.0.113.4 → 203.0.113.5 (changed: value)'.
     */
    function editedText(before: string, after: string, fields: string[]): string {
        return `Edited ${before}${after === before ? '' : ` → ${after}`} (changed: ${fields.join(', ')})`;
    }

    /**
     * Describes an IOC for the timeline, e.g. 'ip-dst 203.0.113.5'.
     */
    function describeIoc(ioc: Ioc): string {
        return `${ioc.type} ${ioc.value}`;
    }

    /**
     * Describes an entity for the timeline, e.g. 'account j.doe@contoso.com (compromised)'.
     */
    function describeEntity(entity: Entity): string {
        return `${entity.type} ${entity.name} (${entity.role})`;
    }

    /**
     * Creates a new case and returns it. IOCs it is created with are logged on the timeline.
     */
    function createCase(input: NewCase): Case {
        const now = new Date().toISOString();
        const item: Case = {
            id: crypto.randomUUID(),
            createdAt: now,
            modifiedAt: now,
            meta: {
                title: input.title.trim(),
                summary: input.summary,
                severity: input.severity
            },
            timeline: [
                { id: crypto.randomUUID(), kind: 'incident', occurredAt: input.incident.occurredAt, loggedAt: now, text: input.incident.text },
                { id: crypto.randomUUID(), kind: 'created', occurredAt: now, loggedAt: now, text: 'Case created' }
            ],
            iocs: input.iocs ?? [],
            entities: [],
            artifacts: []
        };
        item.iocs.forEach(ioc => logActivity(item, 'ioc', `Added ${describeIoc(ioc)}`, now));
        cases.value.push(item);
        return item;
    }

    /**
     * Updates fields of an existing case. Returns false if it doesn't exist.
     */
    function updateCase(id: string, patch: CasePatch): boolean {
        const item = getCase(id);
        if (!item) return false;
        Object.assign(item, patch, { modifiedAt: new Date().toISOString() });
        return true;
    }

    /**
     * Returns a timeline entry of a case, or undefined.
     */
    function getTimelineEntry(caseId: string, entryId: string): { item: Case; entry: TimelineEntry } | undefined {
        const item = getCase(caseId);
        const entry = item?.timeline.find(timelineEntry => timelineEntry.id === entryId);
        return item && entry ? { item, entry } : undefined;
    }

    /**
     * Adds a note to the timeline of a case, timestamped with the moment of saving.
     * Returns it, or undefined if the case doesn't exist.
     */
    function addNote(caseId: string, input: NewNote): TimelineEntry | undefined {
        const item = getCase(caseId);
        if (!item) return undefined;
        const now = new Date().toISOString();
        const entry: TimelineEntry = { id: crypto.randomUUID(), kind: 'note', occurredAt: now, loggedAt: now, text: input.text };
        item.timeline.push(entry);
        item.modifiedAt = now;
        return entry;
    }

    /**
     * Updates the text of a note or the incident entry and marks it as edited. The time can only be
     * changed on the incident entry; a note keeps the time it was saved.
     * Returns false if it doesn't exist or is not a note or the incident: the 'created' entry and
     * activity entries (IOC, entity) can't be edited.
     */
    function updateTimelineEntry(caseId: string, entryId: string, patch: TimelineEntryPatch): boolean {
        const found = getTimelineEntry(caseId, entryId);
        if (!found || (found.entry.kind !== 'incident' && found.entry.kind !== 'note')) return false;
        const now = new Date().toISOString();
        const { occurredAt, ...rest } = patch;
        Object.assign(found.entry, rest, { editedAt: now });
        if (occurredAt && found.entry.kind === 'incident') found.entry.occurredAt = occurredAt;
        found.item.modifiedAt = now;
        return true;
    }

    /**
     * Returns an IOC of a case, or undefined.
     */
    function getIoc(caseId: string, iocId: string): { item: Case; ioc: Ioc } | undefined {
        const item = getCase(caseId);
        const ioc = item?.iocs.find(entry => entry.id === iocId);
        return item && ioc ? { item, ioc } : undefined;
    }

    /**
     * Adds an IOC to a case, timestamped with the moment of saving, and logs it on the timeline.
     * Returns it, or undefined if the case doesn't exist.
     */
    function addIoc(caseId: string, input: NewIoc): Ioc | undefined {
        const item = getCase(caseId);
        if (!item) return undefined;
        const now = new Date().toISOString();
        const ioc: Ioc = { ...input, id: crypto.randomUUID(), addedAt: now };
        item.iocs.push(ioc);
        logActivity(item, 'ioc', `Added ${describeIoc(ioc)}`, now);
        item.modifiedAt = now;
        return ioc;
    }

    /**
     * Updates an IOC, marks it as edited and logs the change on the timeline. A patch that changes
     * nothing is ignored. Returns false if it doesn't exist.
     */
    function updateIoc(caseId: string, iocId: string, patch: IocPatch): boolean {
        const found = getIoc(caseId, iocId);
        if (!found) return false;
        const fields = changedFields(found.ioc, patch);
        if (!fields.length) return true;
        const now = new Date().toISOString();
        const before = describeIoc(found.ioc);
        Object.assign(found.ioc, patch, { editedAt: now });
        logActivity(found.item, 'ioc', editedText(before, describeIoc(found.ioc), fields), now);
        found.item.modifiedAt = now;
        return true;
    }

    /**
     * Deletes an IOC from a case and logs it on the timeline. Returns false if it doesn't exist.
     */
    function deleteIoc(caseId: string, iocId: string): boolean {
        const item = getCase(caseId);
        const index = item?.iocs.findIndex(entry => entry.id === iocId) ?? -1;
        if (!item || index === -1) return false;
        const now = new Date().toISOString();
        const [ioc] = item.iocs.splice(index, 1);
        logActivity(item, 'ioc', `Deleted ${describeIoc(ioc)}`, now);
        item.modifiedAt = now;
        return true;
    }

    /**
     * Returns an entity of a case, or undefined.
     */
    function getEntity(caseId: string, entityId: string): { item: Case; entity: Entity } | undefined {
        const item = getCase(caseId);
        const entity = item?.entities.find(entry => entry.id === entityId);
        return item && entity ? { item, entity } : undefined;
    }

    /**
     * Adds an entity to a case, timestamped with the moment of saving, and logs it on the timeline.
     * Returns it, or undefined if the case doesn't exist.
     */
    function addEntity(caseId: string, input: NewEntity): Entity | undefined {
        const item = getCase(caseId);
        if (!item) return undefined;
        const now = new Date().toISOString();
        const entity: Entity = { ...input, id: crypto.randomUUID(), addedAt: now };
        item.entities.push(entity);
        logActivity(item, 'entity', `Added ${describeEntity(entity)}`, now);
        item.modifiedAt = now;
        return entity;
    }

    /**
     * Updates an entity, marks it as edited and logs the change on the timeline. A patch that
     * changes nothing is ignored. Returns false if it doesn't exist.
     */
    function updateEntity(caseId: string, entityId: string, patch: EntityPatch): boolean {
        const found = getEntity(caseId, entityId);
        if (!found) return false;
        const fields = changedFields(found.entity, patch);
        if (!fields.length) return true;
        const now = new Date().toISOString();
        const before = describeEntity(found.entity);
        Object.assign(found.entity, patch, { editedAt: now });
        logActivity(found.item, 'entity', editedText(before, describeEntity(found.entity), fields), now);
        found.item.modifiedAt = now;
        return true;
    }

    /**
     * Deletes an entity from a case and logs it on the timeline. Returns false if it doesn't exist.
     */
    function deleteEntity(caseId: string, entityId: string): boolean {
        const item = getCase(caseId);
        const index = item?.entities.findIndex(entry => entry.id === entityId) ?? -1;
        if (!item || index === -1) return false;
        const now = new Date().toISOString();
        const [entity] = item.entities.splice(index, 1);
        for (const artifact of item.artifacts) {
            if (artifact.entityIds?.includes(entityId)) artifact.entityIds = artifact.entityIds.filter(id => id !== entityId);
        }
        logActivity(item, 'entity', `Deleted ${describeEntity(entity)}`, now);
        item.modifiedAt = now;
        return true;
    }

    /**
     * Returns an artifact of a case, or undefined.
     */
    function getArtifact(caseId: string, artifactId: string): { item: Case; artifact: Artifact } | undefined {
        const item = getCase(caseId);
        const artifact = item?.artifacts.find(entry => entry.id === artifactId);
        return item && artifact ? { item, artifact } : undefined;
    }

    /**
     * Adds a file as an artifact: hashes it, stores the original in IndexedDB, then adds its details
     * to the case and logs it on the timeline. Asks the browser to keep the stored files.
     * Returns it, or undefined if the case doesn't exist (anymore). Rejects if storing fails, e.g.
     * when the storage quota is exceeded; nothing is added then.
     */
    async function addArtifact(caseId: string, file: File, input: NewArtifact): Promise<Artifact | undefined> {
        if (!getCase(caseId)) return undefined;
        const id = crypto.randomUUID();
        const sha256 = await artifactContent.hashContent(file);
        await artifactContent.putContent(id, caseId, file);
        await artifactContent.requestPersist();

        const item = getCase(caseId);
        if (!item) {
            await artifactContent.removeContent(id);
            return undefined;
        }
        const now = new Date().toISOString();
        const artifact: Artifact = { ...input, id, name: file.name, size: file.size, mimeType: file.type, sha256, addedAt: now };
        item.artifacts.push(artifact);
        logActivity(item, 'artifact', `Added ${artifact.name} (${artifact.size} bytes, SHA-256 ${artifact.sha256})`, now);
        item.modifiedAt = now;
        return artifact;
    }

    /**
     * Updates the details of an artifact, marks it as edited and logs the change on the timeline.
     * The removal reason is only kept on a removed artifact. A patch that changes nothing is ignored.
     * Returns false if it doesn't exist.
     */
    function updateArtifact(caseId: string, artifactId: string, patch: ArtifactPatch): boolean {
        const found = getArtifact(caseId, artifactId);
        if (!found) return false;
        const { removedReason, ...rest } = patch;
        const allowed: ArtifactPatch = found.artifact.removedAt && removedReason !== undefined ? { ...rest, removedReason } : rest;
        const fields = changedFields(found.artifact, allowed);
        if (!fields.length) return true;
        const now = new Date().toISOString();
        Object.assign(found.artifact, allowed, { editedAt: now });
        logActivity(found.item, 'artifact', editedText(found.artifact.name, found.artifact.name, fields), now);
        found.item.modifiedAt = now;
        return true;
    }

    /**
     * Removes the file of an artifact, e.g. a wrong upload: deletes its stored contents, marks it as
     * removed with the analyst's reason and logs it. Name, size and hash stay as a record.
     * Returns false if it doesn't exist or is already removed.
     */
    async function removeArtifact(caseId: string, artifactId: string, reason: string): Promise<boolean> {
        const existing = getArtifact(caseId, artifactId);
        if (!existing || existing.artifact.removedAt) return false;
        await artifactContent.removeContent(artifactId);

        const found = getArtifact(caseId, artifactId);
        if (!found || found.artifact.removedAt) return false;
        const now = new Date().toISOString();
        Object.assign(found.artifact, { removedAt: now, removedReason: reason });
        logActivity(found.item, 'artifact', `Removed ${found.artifact.name}: ${reason}`, now);
        found.item.modifiedAt = now;
        return true;
    }

    /**
     * Returns the stored original file of an artifact, or undefined if it isn't stored.
     */
    async function getArtifactContent(artifactId: string): Promise<Blob | undefined> {
        return artifactContent.getContent(artifactId);
    }

    /**
     * Re-hashes the stored file of an artifact and compares it with the hash taken when it was added.
     * Changes nothing. Returns undefined if the artifact doesn't exist.
     */
    async function verifyArtifact(caseId: string, artifactId: string): Promise<VerifyResult | undefined> {
        const found = getArtifact(caseId, artifactId);
        if (!found) return undefined;
        const blob = await artifactContent.getContent(artifactId);
        if (!blob) return 'missing';
        return (await artifactContent.hashContent(blob)) === found.artifact.sha256 ? 'match' : 'mismatch';
    }

    /**
     * Deletes a case and, in the background, the stored files of its artifacts.
     * Returns false if it doesn't exist.
     */
    function deleteCase(id: string): boolean {
        const index = cases.value.findIndex(item => item.id === id);
        if (index === -1) return false;
        cases.value.splice(index, 1);
        artifactContent.removeCaseContent(id).catch(error => console.error(error));
        return true;
    }

    /**
     * Returns one case as a formatted JSON string (e.g. for export/download).
     */
    function exportCase(id: string): string | undefined {
        const item = getCase(id);
        return item ? JSON.stringify(item, null, 2) : undefined;
    }

    return {
        cases,
        sortedCases,
        getCase,
        createCase,
        updateCase,
        deleteCase,
        exportCase,
        addNote,
        updateTimelineEntry,
        addIoc,
        updateIoc,
        deleteIoc,
        addEntity,
        updateEntity,
        deleteEntity,
        addArtifact,
        updateArtifact,
        removeArtifact,
        getArtifactContent,
        verifyArtifact
    };
});
