<script setup lang="ts">
import { computed, h, ref, resolveComponent, useTemplateRef } from 'vue';
import { useCaseStore } from '@/stores/case.store';
import { SEVERITY, SEVERITY_RANK } from '@/constants/case.constant';
import type { Case, Severity } from '@/types/case.interface';
import type { TableColumn } from '@nuxt/ui';
import type { FacetItem } from '@/components/TableFacetFilter.vue';
import { useDateTime } from '@/composables/useDateTime';
import { useTableFilters } from '@/composables/useTableFilters';

const UButton = resolveComponent('UButton');
const UBadge = resolveComponent('UBadge');
const ULink = resolveComponent('ULink');
const TableSortHeader = resolveComponent('TableSortHeader');
const CaseActionsMenu = resolveComponent('CaseActionsMenu');

const caseStore = useCaseStore();

const { formatDateTime, formatFull, formatRelative } = useDateTime();

const { globalFilter, columnFilters, sorting, facet, hasFilters, clearFilters } = useTableFilters({
    search: 'q',
    facets: { severity: 'severity' },
    defaultSorting: [{ id: 'severity', desc: false }, { id: 'createdAt', desc: true }]
});

/** Selected severities in the severity filter. */
const severityFilter = facet('severity');

/** All severities, most severe first. */
const severities = Object.keys(SEVERITY) as Severity[];

/** Whether the New case modal is open. */
const isCreateOpen = ref(false);

/** The UTable, for the number of rows left after filtering. */
const table = useTemplateRef<{ tableApi: { getFilteredRowModel(): { rows: unknown[] } } }>('table');

/** Number of cases that match the current search and filters. */
const filteredCount = computed(() => table.value?.tableApi.getFilteredRowModel().rows.length ?? caseStore.cases.length);

/** Number of cases per severity, across all cases. */
const severityCounts = computed(() => {
    const counts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const item of caseStore.cases) counts[item.meta.severity]++;
    return counts;
});

/** Options for the severity filter, with counts. */
const severityItems = computed<FacetItem[]>(() => severities.map(severity => ({
    value: severity,
    label: SEVERITY[severity].label,
    icon: SEVERITY[severity].icon,
    count: severityCounts.value[severity]
})));

/** Columns that should only be as wide as their content. */
const compact = { class: { th: 'w-px whitespace-nowrap', td: 'w-px whitespace-nowrap' } };

/** Content-wide columns that hide when the panel is narrow (split pane). */
const compactWide = { class: { th: 'hidden @2xl:table-cell w-px whitespace-nowrap', td: 'hidden @2xl:table-cell w-px whitespace-nowrap' } };

const dateCell = (iso: string, text: string) => h('time', { datetime: iso, title: formatFull(iso) }, text);

const columns: TableColumn<Case>[] = [
    {
        id: 'severity',
        accessorFn: item => item.meta.severity,
        header: ({ column }) => h(TableSortHeader, { column, label: 'Severity' }),
        meta: compact,
        enableGlobalFilter: false,
        filterFn: (row, columnId, value: string[]) => value.includes(row.getValue<Severity>(columnId)),
        sortingFn: (a, b, columnId) => SEVERITY_RANK[a.getValue<Severity>(columnId)] - SEVERITY_RANK[b.getValue<Severity>(columnId)],
        cell: ({ row }) => {
            const severity = SEVERITY[row.original.meta.severity];
            return h(UBadge, { color: severity.color, variant: severity.variant, icon: severity.icon, label: severity.label });
        }
    },
    {
        id: 'title',
        accessorKey: 'meta.title',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Title' }),
        meta: { class: { th: 'whitespace-nowrap', td: 'min-w-48 max-w-md whitespace-normal' } },
        cell: ({ row }) => h(ULink, {
            to: { name: 'case-timeline', params: { id: row.original.id } },
            raw: true,
            class: 'font-medium text-default hover:underline underline-offset-2'
        }, () => row.original.meta.title)
    },
    {
        id: 'summary',
        accessorKey: 'meta.summary',
        header: 'Summary',
        enableSorting: false,
        meta: { class: { th: 'hidden @xl:table-cell', td: 'hidden @xl:table-cell w-full whitespace-normal' } },
        cell: ({ row }) => h('p', { class: 'line-clamp-2' }, row.original.meta.summary)
    },
    {
        id: 'iocs',
        accessorFn: item => item.iocs.length,
        header: ({ column }) => h(TableSortHeader, { column, label: 'IOCs' }),
        meta: compactWide,
        enableGlobalFilter: false,
        cell: ({ row }) => h('span', { class: 'tabular-nums' }, row.original.iocs.length)
    },
    {
        accessorKey: 'createdAt',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Created' }),
        meta: compactWide,
        enableGlobalFilter: false,
        sortingFn: 'basic',
        cell: ({ row }) => dateCell(row.original.createdAt, formatDateTime(row.original.createdAt))
    },
    {
        accessorKey: 'modifiedAt',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Modified' }),
        meta: compactWide,
        enableGlobalFilter: false,
        sortingFn: 'basic',
        cell: ({ row }) => dateCell(row.original.modifiedAt, formatRelative(row.original.modifiedAt))
    },
    {
        id: 'actions',
        meta: compact,
        cell: ({ row }) => h(CaseActionsMenu, { currentCase: row.original }, () => h(UButton, {
            color: 'neutral',
            variant: 'ghost',
            size: 'sm',
            icon: 'i-lucide-ellipsis-vertical',
            square: true,
            'aria-label': `Actions for ${row.original.meta.title}`
        }))
    }
];
</script>

<template>
    <div class="flex flex-col gap-4 lg:flex-1 lg:min-h-0">
        <header>
            <h1 class="text-xl font-semibold">Cases</h1>
            <p class="text-sm text-muted">
                <template v-if="hasFilters">{{ filteredCount }} of {{ caseStore.cases.length }} cases</template>
                <template v-else>{{ caseStore.cases.length }} cases</template>
            </p>
        </header>

        <section aria-label="Case list" class="@container flex flex-col rounded-md border border-default bg-default shadow-xs dark:shadow-none lg:min-h-0">
            <div class="flex flex-wrap items-center gap-2 border-b border-default p-2">
                <div class="flex items-center gap-1">
                    <CaseFormModal v-model:open="isCreateOpen">
                        <UButton label="New case" icon="i-lucide-plus" color="neutral" variant="ghost" />
                    </CaseFormModal>
                </div>
                <div class="flex w-full flex-wrap items-center gap-2 sm:ms-auto sm:w-auto">
                    <UButton
                        v-if="hasFilters"
                        label="Clear filters"
                        icon="i-lucide-x"
                        color="neutral"
                        variant="ghost"
                        @click="clearFilters()"
                    />
                    <TableSearch v-model="globalFilter" placeholder="Search title or summary…" />
                    <TableFacetFilter v-model="severityFilter" label="Severity" icon="i-lucide-filter" :items="severityItems" />
                </div>
            </div>

            <UTable
                ref="table"
                class="lg:min-h-0"
                v-model:global-filter="globalFilter"
                v-model:column-filters="columnFilters"
                v-model:sorting="sorting"
                sticky
                :data="caseStore.cases"
                :columns="columns"
            >

                <template #empty>
                    <UEmpty
                        v-if="caseStore.cases.length && hasFilters"
                        icon="i-lucide-search-x"
                        title="No cases match your filters"
                        description="Try another search term or severity."
                        :actions="[{ label: 'Clear filters', icon: 'i-lucide-x', color: 'neutral', variant: 'subtle', onClick: clearFilters }]"
                        variant="naked"
                    />
                    <UEmpty
                        v-else
                        icon="i-lucide-inbox"
                        title="No cases yet"
                        description="Cases you create are stored in this browser only."
                        :actions="[{ label: 'New case', icon: 'i-lucide-plus', onClick: () => { isCreateOpen = true } }]"
                        variant="naked"
                    />
                </template>
            </UTable>
        </section>
    </div>
</template>
