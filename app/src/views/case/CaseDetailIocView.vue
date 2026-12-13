<script setup lang="ts">
import { computed, h, ref, resolveComponent, useTemplateRef } from 'vue';
import { useToast } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import { useCurrentCase } from '@/composables/useCurrentCase';
import { useDateTime } from '@/composables/useDateTime';
import { useTableFilters } from '@/composables/useTableFilters';
import type { Ioc } from '@/types/ioc.interface';
import type { TableColumn } from '@nuxt/ui';
import type { FacetItem } from '@/components/TableFacetFilter.vue';

const UButton = resolveComponent('UButton');
const UBadge = resolveComponent('UBadge');
const UDropdownMenu = resolveComponent('UDropdownMenu');
const TableSortHeader = resolveComponent('TableSortHeader');

const caseStore = useCaseStore();
const toast = useToast();
const { currentCase } = useCurrentCase();
const { formatRelative, formatFull } = useDateTime();

/**
 * Search, type filter and sorting, kept in the URL like the cases overview.
 */
const { globalFilter, columnFilters, sorting, facet, hasFilters, clearFilters } = useTableFilters({
    search: 'q',
    facets: { type: 'type' },
    defaultSorting: [{ id: 'addedAt', desc: true }]
});

/** Selected types in the type filter. */
const typeFilter = facet('type');

/** All IOCs of the case. */
const iocs = computed<Ioc[]>(() => currentCase.value?.iocs ?? []);

/** Which rows are expanded, e.g. { '0': true }. */
const expanded = ref({});

/** The UTable, for the number of rows left after filtering. */
const table = useTemplateRef<{ tableApi: { getFilteredRowModel(): { rows: unknown[] } } }>('table');

/** Number of IOCs that match the current search and filters. */
const filteredCount = computed(() => table.value?.tableApi.getFilteredRowModel().rows.length ?? iocs.value.length);

/**
 * Options for the type filter: the types used in this case, with counts, sorted by name.
 */
const typeItems = computed<FacetItem[]>(() => {
    const counts = new Map<string, number>();
    for (const ioc of iocs.value) counts.set(ioc.type, (counts.get(ioc.type) ?? 0) + 1);
    return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([value, count]) => ({ value, label: value, count }));
});

/**
 * Whether the IOC modal is open, and the IOC it edits (undefined: new IOC).
 */
const isIocOpen = ref(false);
const editingIoc = ref<Ioc>();

/**
 * Opens the IOC modal for a new IOC, or to edit one.
 */
function openIoc(ioc?: Ioc) {
    editingIoc.value = ioc;
    isIocOpen.value = true;
}

/**
 * Whether the delete confirmation is open, and the IOC it asks about.
 */
const isDeleteOpen = ref(false);
const deletingIoc = ref<Ioc>();

/**
 * Asks for confirmation before deleting an IOC.
 */
function askDelete(ioc: Ioc) {
    deletingIoc.value = ioc;
    isDeleteOpen.value = true;
}

/**
 * Deletes the IOC the analyst confirmed.
 */
function onDeleteConfirm() {
    if (currentCase.value && deletingIoc.value) caseStore.deleteIoc(currentCase.value.id, deletingIoc.value.id);
}

/**
 * Copies the IOC value as entered (refanged) to the clipboard, to paste it into a SIEM or EDR query.
 */
async function copyValue(ioc: Ioc) {
    try {
        await navigator.clipboard.writeText(ioc.value);
        toast.add({ title: 'Value copied', description: ioc.value, icon: 'i-lucide-copy-check' });
    } catch {
        toast.add({ title: 'Could not copy', description: 'The browser blocked clipboard access.', icon: 'i-lucide-copy-x', color: 'error' });
    }
}

/** Columns that should only be as wide as their content. */
const compact = { class: { th: 'w-px whitespace-nowrap', td: 'w-px whitespace-nowrap' } };

/** Content-wide columns that hide when the panel is narrow (split pane); shown in the expanded row instead. */
const compactWide = { class: { th: 'hidden @2xl:table-cell w-px whitespace-nowrap', td: 'hidden @2xl:table-cell w-px whitespace-nowrap' } };

const columns: TableColumn<Ioc>[] = [
    {
        id: 'expand',
        meta: compact,
        cell: ({ row }) => h(UButton, {
            color: 'neutral',
            variant: 'ghost',
            size: 'sm',
            icon: 'i-lucide-chevron-down',
            square: true,
            'aria-label': `Details of ${row.original.value}`,
            'aria-expanded': row.getIsExpanded(),
            ui: { leadingIcon: ['transition-transform duration-150 motion-reduce:transition-none', row.getIsExpanded() ? 'rotate-180' : ''] },
            onClick: () => row.toggleExpanded()
        })
    },
    {
        accessorKey: 'type',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Type' }),
        meta: compact,
        filterFn: (row, columnId, value: string[]) => value.includes(row.getValue<string>(columnId)),
        cell: ({ row }) => h(UBadge, { color: 'neutral', variant: 'subtle', label: row.original.type, class: 'font-mono' })
    },
    {
        accessorKey: 'value',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Value' }),
        meta: { class: { th: 'whitespace-nowrap', td: 'w-full min-w-64 whitespace-normal' } },
        cell: ({ row }) => h('span', { class: 'font-mono break-all text-highlighted' }, row.original.value)
    },
    {
        id: 'comment',
        accessorFn: item => item.comment ?? '',
        header: 'Comment',
        enableSorting: false,
        meta: { class: { th: 'hidden @3xl:table-cell', td: 'hidden @3xl:table-cell min-w-48 max-w-sm whitespace-normal' } },
        cell: ({ row }) => h('p', { class: 'line-clamp-2 text-muted' }, row.original.comment)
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
        id: 'actions',
        meta: compact,
        cell: ({ row }) => h(UDropdownMenu, {
            items: [
                [
                    { label: 'Copy value', icon: 'i-lucide-copy', onSelect: () => copyValue(row.original) },
                    { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openIoc(row.original) }
                ],
                [{ label: 'Delete', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => askDelete(row.original) }]
            ],
            content: { align: 'end' }
        }, () => h(UButton, {
            color: 'neutral',
            variant: 'ghost',
            size: 'sm',
            icon: 'i-lucide-ellipsis-vertical',
            square: true,
            'aria-label': `Actions for ${row.original.value}`
        }))
    }
];
</script>

<template>
    <section
        v-if="currentCase"
        aria-label="IOCs"
        class="flex flex-col rounded-md border border-default bg-default shadow-xs dark:shadow-none lg:flex-1 lg:min-h-0"
    >
        <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-default p-2">
            <UButton label="Add IOC" icon="i-lucide-plus" color="neutral" variant="ghost" aria-keyshortcuts="Alt+2" @click="openIoc()" />
            <p class="px-1 text-xs text-dimmed" aria-live="polite">
                <template v-if="hasFilters">{{ filteredCount }} of {{ iocs.length }} IOCs</template>
                <template v-else>{{ iocs.length }} IOCs</template>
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
                <TableSearch v-model="globalFilter" placeholder="Search IOCs…" />
                <TableFacetFilter v-model="typeFilter" label="Type" icon="i-lucide-tag" :items="typeItems" />
            </div>
        </div>

        <UTable
            ref="table"
            class="lg:min-h-0"
            v-model:expanded="expanded"
            v-model:global-filter="globalFilter"
            v-model:column-filters="columnFilters"
            v-model:sorting="sorting"
            sticky
            :data="iocs"
            :columns="columns"
            :ui="{ tr: 'data-[expanded=true]:bg-primary/8 data-[expanded=true]:shadow-[inset_2px_0_0_var(--ui-primary)]' }"
        >
            <template #expanded="{ row }">
                <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 whitespace-normal py-1">
                    <dt class="text-muted">Value</dt>
                    <dd class="break-all font-mono">{{ row.original.value }}</dd>
                    <dt class="text-muted">Type</dt>
                    <dd class="font-mono">{{ row.original.type }}</dd>
                    <dt class="text-muted">Added</dt>
                    <dd><time :datetime="row.original.addedAt">{{ formatFull(row.original.addedAt) }}</time></dd>
                    <template v-if="row.original.editedAt">
                        <dt class="text-muted">Edited</dt>
                        <dd><time :datetime="row.original.editedAt">{{ formatFull(row.original.editedAt) }}</time></dd>
                    </template>
                    <template v-if="row.original.comment">
                        <dt class="text-muted">Comment</dt>
                        <dd class="whitespace-pre-line">{{ row.original.comment }}</dd>
                    </template>
                </dl>
            </template>

            <template #empty>
                <UEmpty
                    v-if="iocs.length && hasFilters"
                    icon="i-lucide-search-x"
                    title="No matching IOCs"
                    description="Try another search term or type."
                    :actions="[{ label: 'Clear filters', icon: 'i-lucide-x', color: 'neutral', variant: 'subtle', onClick: () => clearFilters() }]"
                    variant="naked"
                />
                <UEmpty
                    v-else
                    icon="i-lucide-fingerprint"
                    title="No IOCs yet"
                    description="Add indicators typed with MISP attribute types. Press Alt+2 on any case tab."
                    :actions="[{ label: 'Add IOC', icon: 'i-lucide-plus', variant: 'subtle', onClick: () => openIoc() }]"
                    variant="naked"
                />
            </template>
        </UTable>

        <IocModal v-model:open="isIocOpen" :current-case="currentCase" :ioc="editingIoc" />
        <ConfirmModal
            v-model:open="isDeleteOpen"
            title="Delete IOC?"
            :description="`${deletingIoc?.value ?? ''} will be removed from this case. This can't be undone.`"
            confirm-label="Delete"
            confirm-icon="i-lucide-trash-2"
            @confirm="onDeleteConfirm"
        />
    </section>
</template>
