<script setup lang="ts">
import { computed, h, ref, resolveComponent, useTemplateRef, watch } from 'vue';
import { useToast } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import { useArtifactContent } from '@/composables/useArtifactContent';
import { useCurrentCase } from '@/composables/useCurrentCase';
import { useDateTime } from '@/composables/useDateTime';
import { useTableFilters } from '@/composables/useTableFilters';
import { ARTIFACT_FORMAT } from '@/constants/artifact.constant';
import { ENTITY_TYPES } from '@/constants/entity.constant';
import type { Artifact, ArtifactFormat } from '@/types/artifact.interface';
import type { TableColumn } from '@nuxt/ui';
import type { FacetItem } from '@/components/TableFacetFilter.vue';

const UButton = resolveComponent('UButton');
const UBadge = resolveComponent('UBadge');
const UDropdownMenu = resolveComponent('UDropdownMenu');
const TableSortHeader = resolveComponent('TableSortHeader');

const caseStore = useCaseStore();
const toast = useToast();
const { estimate } = useArtifactContent();
const { currentCase } = useCurrentCase();
const { formatDateTime, formatRelative, formatFull } = useDateTime();

/**
 * Search, format and status filters and sorting, kept in the URL like the other tabs.
 */
const { globalFilter, columnFilters, sorting, facet, hasFilters, clearFilters } = useTableFilters({
    search: 'q',
    facets: { format: 'format', status: 'status' },
    defaultSorting: [{ id: 'addedAt', desc: true }]
});

/** Selected formats in the format filter. */
const formatFilter = facet('format');

/** Selected statuses (available, removed) in the status filter. */
const statusFilter = facet('status');

/** All artifacts of the case. */
const artifacts = computed<Artifact[]>(() => currentCase.value?.artifacts ?? []);

/** Which rows are expanded, e.g. { '0': true }. */
const expanded = ref({});

/**
 * Columns that only exist for search and filters: the status (the removed badge sits in the name
 * cell) and the comment and removal reason (shown in the expanded row).
 */
const columnVisibility = ref({ status: false, comment: false });

/** The UTable, for the number of rows left after filtering. */
const table = useTemplateRef<{ tableApi: { getFilteredRowModel(): { rows: unknown[] } } }>('table');

/** Number of artifacts that match the current search and filters. */
const filteredCount = computed(() => table.value?.tableApi.getFilteredRowModel().rows.length ?? artifacts.value.length);

/**
 * Whether an artifact's file is still stored ('available') or was removed.
 */
const statusOf = (artifact: Artifact) => artifact.removedAt ? 'removed' : 'available';

/**
 * Options for the format filter: the formats used in this case, with counts, in ARTIFACT_FORMAT order.
 */
const formatItems = computed<FacetItem[]>(() => {
    const counts = new Map<ArtifactFormat, number>();
    for (const artifact of artifacts.value) counts.set(artifact.format, (counts.get(artifact.format) ?? 0) + 1);
    return (Object.keys(ARTIFACT_FORMAT) as ArtifactFormat[]).filter(format => counts.has(format)).map(format => ({
        value: format, label: ARTIFACT_FORMAT[format].label, icon: ARTIFACT_FORMAT[format].icon, count: counts.get(format)
    }));
});

/**
 * Options for the status filter, with counts.
 */
const statusItems = computed<FacetItem[]>(() => {
    const removed = artifacts.value.filter(artifact => artifact.removedAt).length;
    return [
        { value: 'available', label: 'Available', icon: 'i-lucide-file-check', count: artifacts.value.length - removed },
        { value: 'removed', label: 'Removed', icon: 'i-lucide-file-x', count: removed }
    ];
});

/**
 * File size in the user's locale, e.g. '1.2 MB'.
 */
function formatSize(bytes: number): string {
    const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;
    const index = Math.min(units.length - 1, Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)));
    return new Intl.NumberFormat(undefined, { style: 'unit', unit: units[index], unitDisplay: 'short', maximumFractionDigits: 1 })
        .format(bytes / 1024 ** index);
}

/**
 * How much browser storage the app uses and may use, refreshed when files are added or removed.
 */
const storage = ref<{ usage: number; quota: number }>();
watch(() => artifacts.value.filter(artifact => !artifact.removedAt).length, async () => {
    storage.value = await estimate();
}, { immediate: true });

/**
 * The linked entities of an artifact that still exist in the case.
 */
function linkedEntities(artifact: Artifact) {
    return (currentCase.value?.entities ?? []).filter(entity => artifact.entityIds?.includes(entity.id));
}

/**
 * Downloads the stored file under its original name. The type is forced to octet-stream so the
 * browser saves it and never opens attacker-controlled content inline.
 */
async function download(artifact: Artifact) {
    const blob = await caseStore.getArtifactContent(artifact.id);
    if (!blob) {
        toast.add({ title: 'File not stored', description: `${artifact.name} is not stored in this browser.`, icon: 'i-lucide-file-x', color: 'error' });
        return;
    }
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = artifact.name;
    link.click();
    URL.revokeObjectURL(url);
}

/**
 * Re-hashes the stored file and reports whether it still matches the hash taken when it was added.
 */
async function verify(artifact: Artifact) {
    if (!currentCase.value) return;
    const result = await caseStore.verifyArtifact(currentCase.value.id, artifact.id);
    if (result === 'match') {
        toast.add({ title: 'Hash matches', description: `${artifact.name} is unchanged since it was added.`, icon: 'i-lucide-file-check-2', color: 'success' });
    } else if (result === 'mismatch') {
        toast.add({ title: 'Hash does not match', description: `The stored file of ${artifact.name} differs from the one that was added.`, icon: 'i-lucide-file-warning', color: 'error' });
    } else if (result === 'missing') {
        toast.add({ title: 'File not stored', description: `${artifact.name} is not stored in this browser.`, icon: 'i-lucide-file-x', color: 'error' });
    }
}

/**
 * Whether the artifact modal is open, and the artifact it edits (undefined: new artifact).
 */
const isArtifactOpen = ref(false);
const editingArtifact = ref<Artifact>();

/**
 * Opens the artifact modal for a new artifact, or to edit one.
 */
function openArtifact(artifact?: Artifact) {
    editingArtifact.value = artifact;
    isArtifactOpen.value = true;
}

/**
 * Whether the remove modal is open, and the artifact it asks about.
 */
const isRemoveOpen = ref(false);
const removingArtifact = ref<Artifact>();

/**
 * Asks for the reason before removing the file of an artifact.
 */
function askRemove(artifact: Artifact) {
    removingArtifact.value = artifact;
    isRemoveOpen.value = true;
}

/**
 * Copies the SHA-256 of an artifact to the clipboard, to look it up in another tool.
 */
async function copyHash(artifact: Artifact) {
    try {
        await navigator.clipboard.writeText(artifact.sha256);
        toast.add({ title: 'SHA-256 copied', description: artifact.sha256, icon: 'i-lucide-copy-check' });
    } catch {
        toast.add({ title: 'Could not copy', description: 'The browser blocked clipboard access.', icon: 'i-lucide-copy-x', color: 'error' });
    }
}

/** Columns that should only be as wide as their content. */
const compact = { class: { th: 'w-px whitespace-nowrap', td: 'w-px whitespace-nowrap' } };

/** Content-wide columns that hide when the panel is narrow (split pane); shown in the expanded row instead. */
const compactWide = { class: { th: 'hidden @2xl:table-cell w-px whitespace-nowrap', td: 'hidden @2xl:table-cell w-px whitespace-nowrap' } };

/** Facet filter: the row's value is one of the selected values. */
const facetFilterFn = (row: { getValue<T>(columnId: string): T }, columnId: string, value: string[]) =>
    value.includes(row.getValue<string>(columnId));

const columns: TableColumn<Artifact>[] = [
    {
        id: 'expand',
        meta: compact,
        cell: ({ row }) => h(UButton, {
            color: 'neutral',
            variant: 'ghost',
            size: 'sm',
            icon: 'i-lucide-chevron-down',
            square: true,
            'aria-label': `Details of ${row.original.name}`,
            'aria-expanded': row.getIsExpanded(),
            ui: { leadingIcon: ['transition-transform duration-150 motion-reduce:transition-none', row.getIsExpanded() ? 'rotate-180' : ''] },
            onClick: () => row.toggleExpanded()
        })
    },
    {
        accessorKey: 'name',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Name' }),
        meta: { class: { th: 'whitespace-nowrap', td: 'w-full min-w-64 whitespace-normal' } },
        cell: ({ row }) => h('span', { class: 'flex flex-wrap items-center gap-2' }, [
            h('span', { class: ['break-all font-mono', row.original.removedAt ? 'text-muted' : 'text-highlighted'] }, row.original.name),
            row.original.removedAt
                ? h(UBadge, { color: 'neutral', variant: 'outline', icon: 'i-lucide-file-x', label: 'Removed', title: row.original.removedReason })
                : null
        ])
    },
    {
        accessorKey: 'format',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Format' }),
        meta: { class: { th: 'hidden @xl:table-cell w-px whitespace-nowrap', td: 'hidden @xl:table-cell w-px whitespace-nowrap' } },
        enableGlobalFilter: false,
        filterFn: facetFilterFn,
        cell: ({ row }) => h(UBadge, {
            color: 'neutral',
            variant: 'subtle',
            icon: ARTIFACT_FORMAT[row.original.format].icon,
            label: ARTIFACT_FORMAT[row.original.format].label
        })
    },
    {
        id: 'status',
        accessorFn: statusOf,
        enableGlobalFilter: false,
        filterFn: facetFilterFn
    },
    {
        accessorKey: 'size',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Size' }),
        meta: { class: { th: 'w-px whitespace-nowrap', td: 'w-px whitespace-nowrap text-end tabular-nums text-muted' } },
        enableGlobalFilter: false,
        cell: ({ row }) => h('span', { title: `${row.original.size} bytes` }, formatSize(row.original.size))
    },
    {
        accessorKey: 'source',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Source' }),
        meta: { class: { th: 'hidden @3xl:table-cell', td: 'hidden @3xl:table-cell min-w-48 max-w-sm whitespace-normal' } },
        cell: ({ row }) => h('p', { class: 'line-clamp-2 text-muted' }, row.original.source)
    },
    {
        accessorKey: 'collectedAt',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Collected' }),
        meta: compactWide,
        enableGlobalFilter: false,
        sortingFn: 'basic',
        cell: ({ row }) => h('time', {
            class: 'text-muted tabular-nums',
            datetime: row.original.collectedAt,
            title: formatFull(row.original.collectedAt)
        }, formatDateTime(row.original.collectedAt))
    },
    {
        accessorKey: 'addedAt',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Added' }),
        meta: compactWide,
        enableGlobalFilter: false,
        sortingFn: 'basic',
        cell: ({ row }) => h('span', { class: 'text-muted' }, [
            h('time', { datetime: row.original.addedAt, title: formatFull(row.original.addedAt) }, formatRelative(row.original.addedAt)),
            row.original.editedAt
                ? h('span', { class: 'text-xs text-dimmed', title: `Edited ${formatFull(row.original.editedAt)}` }, ' · edited')
                : null
        ])
    },
    {
        // Searchable (paste a hash to find its file), shown in full in the expanded row.
        accessorKey: 'sha256',
        header: 'SHA-256',
        enableSorting: false,
        meta: { class: { th: 'hidden @5xl:table-cell w-px whitespace-nowrap', td: 'hidden @5xl:table-cell w-px whitespace-nowrap' } },
        cell: ({ row }) => h('span', { class: 'font-mono text-muted', title: row.original.sha256 }, `${row.original.sha256.slice(0, 12)}…`)
    },
    {
        id: 'comment',
        accessorFn: item => `${item.comment ?? ''}\n${item.removedReason ?? ''}`,
        enableSorting: false
    },
    {
        id: 'actions',
        meta: compact,
        cell: ({ row }) => h(UDropdownMenu, {
            items: row.original.removedAt
                ? [[
                    { label: 'Copy SHA-256', icon: 'i-lucide-copy', onSelect: () => copyHash(row.original) },
                    { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openArtifact(row.original) }
                ]]
                : [
                    [
                        { label: 'Download', icon: 'i-lucide-download', onSelect: () => download(row.original) },
                        { label: 'Verify hash', icon: 'i-lucide-file-check-2', onSelect: () => verify(row.original) },
                        { label: 'Copy SHA-256', icon: 'i-lucide-copy', onSelect: () => copyHash(row.original) },
                        { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openArtifact(row.original) }
                    ],
                    [{ label: 'Remove file', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => askRemove(row.original) }]
                ],
            content: { align: 'end' }
        }, () => h(UButton, {
            color: 'neutral',
            variant: 'ghost',
            size: 'sm',
            icon: 'i-lucide-ellipsis-vertical',
            square: true,
            'aria-label': `Actions for ${row.original.name}`
        }))
    }
];
</script>

<template>
    <section
        v-if="currentCase"
        aria-label="Artifacts"
        class="flex flex-col rounded-md border border-default bg-default shadow-xs dark:shadow-none lg:flex-1 lg:min-h-0"
    >
        <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-default p-2">
            <UButton label="Add artifact" icon="i-lucide-plus" color="neutral" variant="ghost" aria-keyshortcuts="Alt+4" @click="openArtifact()" />
            <p class="px-1 text-xs text-dimmed" aria-live="polite">
                <template v-if="hasFilters">{{ filteredCount }} of {{ artifacts.length }} artifacts</template>
                <template v-else>{{ artifacts.length }} artifacts</template>
                <span v-if="storage" class="hidden @3xl:inline">
                    · {{ formatSize(storage.usage) }} of {{ formatSize(storage.quota) }} browser storage used
                </span>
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
                <TableSearch v-model="globalFilter" placeholder="Search artifacts…" />
                <TableFacetFilter v-model="formatFilter" label="Format" icon="i-lucide-tag" :items="formatItems" />
                <TableFacetFilter v-model="statusFilter" label="Status" icon="i-lucide-file-check" :items="statusItems" />
            </div>
        </div>

        <UTable
            ref="table"
            class="lg:min-h-0"
            v-model:expanded="expanded"
            v-model:global-filter="globalFilter"
            v-model:column-filters="columnFilters"
            v-model:column-visibility="columnVisibility"
            v-model:sorting="sorting"
            sticky
            :data="artifacts"
            :columns="columns"
            :ui="{ tr: 'data-[expanded=true]:bg-primary/8 data-[expanded=true]:shadow-[inset_2px_0_0_var(--ui-primary)]' }"
        >
            <template #expanded="{ row }">
                <div class="grid gap-4 whitespace-normal py-1">
                    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                        <dt class="text-muted">SHA-256</dt>
                        <dd class="break-all font-mono">{{ row.original.sha256 }}</dd>
                        <dt class="text-muted">Size</dt>
                        <dd class="tabular-nums">{{ formatSize(row.original.size) }} ({{ row.original.size }} bytes)</dd>
                        <dt class="text-muted">Format</dt>
                        <dd>{{ ARTIFACT_FORMAT[row.original.format].label }}</dd>
                        <dt class="text-muted">File type</dt>
                        <dd class="font-mono">{{ row.original.mimeType || '—' }}</dd>
                        <dt class="text-muted">Source</dt>
                        <dd>{{ row.original.source }}</dd>
                        <dt class="text-muted">Collected</dt>
                        <dd><time :datetime="row.original.collectedAt">{{ formatFull(row.original.collectedAt) }}</time></dd>
                        <dt class="text-muted">Added</dt>
                        <dd><time :datetime="row.original.addedAt">{{ formatFull(row.original.addedAt) }}</time></dd>
                    </dl>
                    <div v-if="row.original.removedAt" class="space-y-1">
                        <p class="text-xs font-medium text-muted">
                            Removed <time :datetime="row.original.removedAt" :title="formatFull(row.original.removedAt)">{{ formatRelative(row.original.removedAt) }}</time>
                        </p>
                        <p class="whitespace-pre-line">{{ row.original.removedReason }}</p>
                    </div>
                    <div v-if="linkedEntities(row.original).length" class="space-y-1">
                        <p class="text-xs font-medium text-muted">Entities</p>
                        <div class="flex flex-wrap gap-1">
                            <UBadge
                                v-for="entity in linkedEntities(row.original)"
                                :key="entity.id"
                                color="neutral"
                                variant="subtle"
                                :icon="ENTITY_TYPES[entity.type].icon"
                                :label="entity.name"
                            />
                        </div>
                    </div>
                    <div v-if="row.original.comment" class="space-y-1">
                        <p class="text-xs font-medium text-muted">Comment</p>
                        <p class="whitespace-pre-line">{{ row.original.comment }}</p>
                    </div>
                </div>
            </template>

            <template #empty>
                <UEmpty
                    v-if="artifacts.length && hasFilters"
                    icon="i-lucide-search-x"
                    title="No matching artifacts"
                    description="Try another search term, format or status."
                    :actions="[{ label: 'Clear filters', icon: 'i-lucide-x', color: 'neutral', variant: 'subtle', onClick: () => clearFilters() }]"
                    variant="naked"
                />
                <UEmpty
                    v-else
                    icon="i-lucide-file-archive"
                    title="No artifacts yet"
                    description="Add collected evidence such as log exports or emails. Each file is stored in this browser with its SHA-256. Press Alt+4 on any case tab."
                    :actions="[{ label: 'Add artifact', icon: 'i-lucide-plus', variant: 'subtle', onClick: () => openArtifact() }]"
                    variant="naked"
                />
            </template>
        </UTable>

        <ArtifactModal v-model:open="isArtifactOpen" :current-case="currentCase" :artifact="editingArtifact" />
        <ArtifactRemoveModal v-model:open="isRemoveOpen" :current-case="currentCase" :artifact="removingArtifact" />
    </section>
</template>
