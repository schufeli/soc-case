<script setup lang="ts">
import { computed, ref } from 'vue';
import { useCurrentCase } from '@/composables/useCurrentCase';
import { useDateTime } from '@/composables/useDateTime';
import { useTableFilters } from '@/composables/useTableFilters';
import { TIMELINE_KIND } from '@/constants/timeline.constant';
import type { TimelineEntry, TimelineKind } from '@/types/timeline.interface';
import type { FacetItem } from '@/components/TableFacetFilter.vue';
import type { TimelineItem } from '@nuxt/ui';

const { currentCase } = useCurrentCase();
const { formatDateTimeSeconds, formatFull } = useDateTime();

/**
 * Search and kind filter, kept in the URL (?q=…&kind=note,ioc) like the other tabs.
 */
const { globalFilter, facet, hasFilters, clearFilters } = useTableFilters({ search: 'q', facets: { kind: 'kind' } });

/** Selected kinds in the kind filter. */
const kindFilter = facet('kind');

/**
 * All entries, newest first. Notes are timestamped when saved; only the incident time is entered.
 * Entries with the same time are ordered by when they were added (later added = higher).
 */
const sortedEntries = computed<TimelineEntry[]>(() =>
    (currentCase.value?.timeline ?? [])
        .map((entry, index) => ({ entry, index }))
        .sort((a, b) => b.entry.occurredAt.localeCompare(a.entry.occurredAt) || b.index - a.index)
        .map(({ entry }) => entry)
);

/**
 * Options for the kind filter: the kinds used in this case, with counts, in TIMELINE_KIND order.
 */
const kindItems = computed<FacetItem[]>(() => {
    const counts = new Map<TimelineKind, number>();
    for (const entry of sortedEntries.value) counts.set(entry.kind, (counts.get(entry.kind) ?? 0) + 1);
    return (Object.keys(TIMELINE_KIND) as TimelineKind[]).filter(kind => counts.has(kind)).map(kind => ({
        value: kind, label: TIMELINE_KIND[kind].label, icon: TIMELINE_KIND[kind].icon, count: counts.get(kind)
    }));
});

/**
 * Entries matching the search (text and kind label, case-insensitive) and the kind filter.
 */
const filteredEntries = computed(() => {
    const query = globalFilter.value.trim().toLowerCase();
    const kinds = kindFilter.value;
    return sortedEntries.value.filter(entry =>
        (!kinds.length || kinds.includes(entry.kind))
        && (!query || `${TIMELINE_KIND[entry.kind].label}\n${entry.text}`.toLowerCase().includes(query))
    );
});

/**
 * Timeline items for UTimeline; the entry itself is rendered in the wrapper slot.
 */
const items = computed<(TimelineItem & { entry: TimelineEntry })[]>(() => filteredEntries.value.map(entry => ({
    value: entry.id,
    icon: TIMELINE_KIND[entry.kind].icon,
    entry,
    ui: entry.kind === 'incident' ? { indicator: 'bg-inverted text-inverted' } : undefined
})));

/**
 * Whether an entry can be edited: only notes and the incident. 'created' and activity entries
 * (IOC, entity) are a fixed log.
 */
function isEditable(entry: TimelineEntry): boolean {
    return entry.kind === 'incident' || entry.kind === 'note';
}

/**
 * Whether the note modal is open, and the entry it edits (undefined: new note).
 */
const isNoteOpen = ref(false);
const editingEntry = ref<TimelineEntry>();

/**
 * Opens the note modal for a new note, or to edit a note or the incident entry.
 */
function openNote(entry?: TimelineEntry) {
    editingEntry.value = entry;
    isNoteOpen.value = true;
}

</script>

<template>
    <section
        v-if="currentCase"
        aria-label="Timeline"
        class="flex flex-col rounded-md border border-default bg-default shadow-xs dark:shadow-none lg:flex-1 lg:min-h-0"
    >
        <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-default p-2">
            <UButton label="New note" icon="i-lucide-plus" color="neutral" variant="ghost" aria-keyshortcuts="Alt+1" @click="openNote()" />
            <p class="px-1 text-xs text-dimmed" aria-live="polite">
                <template v-if="hasFilters">{{ filteredEntries.length }} of {{ sortedEntries.length }} entries</template>
                <template v-else>{{ sortedEntries.length }} entries</template>
            </p>
            <div class="flex w-full flex-wrap items-center gap-2 sm:ms-auto sm:w-auto">
                <UButton
                    v-if="hasFilters"
                    label="Clear filters"
                    icon="i-lucide-x"
                    color="neutral"
                    variant="ghost"
                    @click="clearFilters()"
                />
                <TableSearch v-model="globalFilter" placeholder="Search timeline…" />
                <TableFacetFilter v-model="kindFilter" label="Kind" icon="i-lucide-tag" :items="kindItems" />
            </div>
        </div>

        <!-- From lg up only the entries scroll; focusable so the keyboard can scroll them. -->
        <div class="p-4 lg:flex-1 lg:min-h-0 lg:overflow-y-auto" tabindex="0" role="region" aria-label="Timeline entries">
            <UTimeline v-if="items.length" :items="items" color="neutral" size="sm" :ui="{ wrapper: 'min-w-0 pb-6' }">
                <template #wrapper="{ item }">
                    <article :aria-label="TIMELINE_KIND[item.entry.kind].label" class="flex flex-col gap-1">
                        <div class="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span :class="['text-sm', item.entry.kind === 'created' ? 'text-muted' : 'font-medium text-highlighted']">
                                {{ TIMELINE_KIND[item.entry.kind].label }}
                            </span>
                            <time
                                :datetime="item.entry.occurredAt"
                                :title="formatFull(item.entry.occurredAt)"
                                class="text-xs text-dimmed tabular-nums"
                            >
                                {{ formatDateTimeSeconds(item.entry.occurredAt) }}
                            </time>
                            <span v-if="item.entry.editedAt" class="text-xs text-dimmed" :title="`Edited ${formatFull(item.entry.editedAt)}`">
                                · edited
                            </span>

                            <div v-if="isEditable(item.entry)" class="ms-auto flex items-center">
                                <UButton
                                    icon="i-lucide-pencil"
                                    :aria-label="item.entry.kind === 'incident' ? 'Edit incident' : `Edit note from ${formatDateTimeSeconds(item.entry.occurredAt)}`"
                                    color="neutral"
                                    variant="ghost"
                                    size="sm"
                                    @click="openNote(item.entry)"
                                />
                            </div>
                        </div>

                        <MarkdownEditor v-if="isEditable(item.entry) && item.entry.text" :model-value="item.entry.text" readonly />
                        <!-- Activity text holds attacker-controlled values (IOC values, entity names): plain text only. -->
                        <p v-else-if="item.entry.kind !== 'created'" class="text-sm text-muted break-all">{{ item.entry.text }}</p>
                    </article>
                </template>
            </UTimeline>

            <UEmpty
                v-else-if="hasFilters"
                icon="i-lucide-search-x"
                title="No matching entries"
                description="No timeline entry matches the search or filter."
                :actions="[{ label: 'Clear filters', icon: 'i-lucide-x', variant: 'subtle', onClick: () => clearFilters() }]"
                variant="naked"
            />

            <UEmpty
                v-else
                icon="i-lucide-list-checks"
                title="No timeline entries yet"
                description="Log investigation steps, findings and actions as notes. Press Alt+1 on any case tab."
                :actions="[{ label: 'New note', icon: 'i-lucide-notebook-pen', variant: 'subtle', onClick: () => openNote() }]"
                variant="naked"
            />
        </div>

        <TimelineNoteModal v-model:open="isNoteOpen" :current-case="currentCase" :entry="editingEntry" />
    </section>
</template>
