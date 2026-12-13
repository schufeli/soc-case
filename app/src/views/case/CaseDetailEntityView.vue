<script setup lang="ts">
import { computed, h, ref, resolveComponent, useTemplateRef } from 'vue';
import { useToast } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import { useCurrentCase } from '@/composables/useCurrentCase';
import { useDateTime } from '@/composables/useDateTime';
import { useTableFilters } from '@/composables/useTableFilters';
import { ENTITY_ROLE, ENTITY_TYPES } from '@/constants/entity.constant';
import type { Entity, EntityRole, EntityType } from '@/types/entity.interface';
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
 * Search, type and role filters and sorting, kept in the URL like the cases overview.
 */
const { globalFilter, columnFilters, sorting, facet, hasFilters, clearFilters } = useTableFilters({
    search: 'q',
    facets: { type: 'type', role: 'role' },
    defaultSorting: [{ id: 'addedAt', desc: true }]
});

/** Selected types in the type filter. */
const typeFilter = facet('type');

/** Selected roles in the role filter. */
const roleFilter = facet('role');

/** All entities of the case. */
const entities = computed<Entity[]>(() => currentCase.value?.entities ?? []);

/** Which rows are expanded, e.g. { '0': true }. */
const expanded = ref({});

/** The UTable, for the number of rows left after filtering. */
const table = useTemplateRef<{ tableApi: { getFilteredRowModel(): { rows: unknown[] } } }>('table');

/** Number of entities that match the current search and filters. */
const filteredCount = computed(() => table.value?.tableApi.getFilteredRowModel().rows.length ?? entities.value.length);

/**
 * Counts how often each value occurs in the entities, for the facet filters.
 */
function countBy<K extends string>(key: (entity: Entity) => K): Map<K, number> {
    const counts = new Map<K, number>();
    for (const entity of entities.value) counts.set(key(entity), (counts.get(key(entity)) ?? 0) + 1);
    return counts;
}

/**
 * Options for the type filter: the types used in this case, with counts, in ENTITY_TYPES order.
 */
const typeItems = computed<FacetItem[]>(() => {
    const counts = countBy(entity => entity.type);
    return (Object.keys(ENTITY_TYPES) as EntityType[]).filter(type => counts.has(type)).map(type => ({
        value: type, label: ENTITY_TYPES[type].label, icon: ENTITY_TYPES[type].icon, count: counts.get(type)
    }));
});

/**
 * Options for the role filter: the roles used in this case, with counts, in ENTITY_ROLE order.
 */
const roleItems = computed<FacetItem[]>(() => {
    const counts = countBy(entity => entity.role);
    return (Object.keys(ENTITY_ROLE) as EntityRole[]).filter(role => counts.has(role)).map(role => ({
        value: role, label: ENTITY_ROLE[role].label, icon: ENTITY_ROLE[role].icon, count: counts.get(role)
    }));
});

/**
 * The filled type-specific fields of an entity, with their labels, in the order of its type.
 */
function detailRows(entity: Entity) {
    return ENTITY_TYPES[entity.type].fields
        .filter(field => entity.details[field.key])
        .map(field => ({ key: field.key, label: field.label, mono: field.mono, value: entity.details[field.key] }));
}

/**
 * Whether the entity modal is open, and the entity it edits (undefined: new entity).
 */
const isEntityOpen = ref(false);
const editingEntity = ref<Entity>();

/**
 * Opens the entity modal for a new entity, or to edit one.
 */
function openEntity(entity?: Entity) {
    editingEntity.value = entity;
    isEntityOpen.value = true;
}

/**
 * Whether the delete confirmation is open, and the entity it asks about.
 */
const isDeleteOpen = ref(false);
const deletingEntity = ref<Entity>();

/**
 * Asks for confirmation before deleting an entity.
 */
function askDelete(entity: Entity) {
    deletingEntity.value = entity;
    isDeleteOpen.value = true;
}

/**
 * Deletes the entity the analyst confirmed.
 */
function onDeleteConfirm() {
    if (currentCase.value && deletingEntity.value) caseStore.deleteEntity(currentCase.value.id, deletingEntity.value.id);
}

/**
 * Copies the entity name (UPN, hostname, file name…) to the clipboard, to paste it into a SIEM or EDR query.
 */
async function copyName(entity: Entity) {
    try {
        await navigator.clipboard.writeText(entity.name);
        toast.add({ title: 'Name copied', description: entity.name, icon: 'i-lucide-copy-check' });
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

const columns: TableColumn<Entity>[] = [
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
        accessorKey: 'type',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Type' }),
        meta: compact,
        enableGlobalFilter: false,
        filterFn: facetFilterFn,
        cell: ({ row }) => h(UBadge, {
            color: 'neutral',
            variant: 'subtle',
            icon: ENTITY_TYPES[row.original.type].icon,
            label: ENTITY_TYPES[row.original.type].label
        })
    },
    {
        accessorKey: 'name',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Name' }),
        meta: { class: { th: 'whitespace-nowrap', td: 'w-full min-w-64 whitespace-normal' } },
        cell: ({ row }) => h('span', {
            class: ['break-all text-highlighted', ENTITY_TYPES[row.original.type].nameMono ? 'font-mono' : '']
        }, row.original.name)
    },
    {
        accessorKey: 'role',
        header: ({ column }) => h(TableSortHeader, { column, label: 'Role' }),
        meta: { class: { th: 'hidden @xl:table-cell w-px whitespace-nowrap', td: 'hidden @xl:table-cell w-px whitespace-nowrap' } },
        enableGlobalFilter: false,
        filterFn: facetFilterFn,
        cell: ({ row }) => h(UBadge, {
            color: 'neutral',
            variant: 'outline',
            icon: ENTITY_ROLE[row.original.role].icon,
            label: ENTITY_ROLE[row.original.role].label
        })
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
                    { label: 'Copy name', icon: 'i-lucide-copy', onSelect: () => copyName(row.original) },
                    { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openEntity(row.original) }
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
            'aria-label': `Actions for ${row.original.name}`
        }))
    }
];
</script>

<template>
    <section
        v-if="currentCase"
        aria-label="Entities"
        class="flex flex-col rounded-md border border-default bg-default shadow-xs dark:shadow-none lg:flex-1 lg:min-h-0"
    >
        <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-default p-2">
            <UButton label="Add entity" icon="i-lucide-plus" color="neutral" variant="ghost" aria-keyshortcuts="Alt+3" @click="openEntity()" />
            <p class="px-1 text-xs text-dimmed" aria-live="polite">
                <template v-if="hasFilters">{{ filteredCount }} of {{ entities.length }} entities</template>
                <template v-else>{{ entities.length }} entities</template>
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
                <TableSearch v-model="globalFilter" placeholder="Search entities…" />
                <TableFacetFilter v-model="typeFilter" label="Type" icon="i-lucide-tag" :items="typeItems" />
                <TableFacetFilter v-model="roleFilter" label="Role" icon="i-lucide-users" :items="roleItems" />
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
            :data="entities"
            :columns="columns"
            :ui="{ tr: 'data-[expanded=true]:bg-primary/8 data-[expanded=true]:shadow-[inset_2px_0_0_var(--ui-primary)]' }"
        >
            <template #expanded="{ row }">
                <div class="grid gap-4 whitespace-normal py-1">
                    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                        <dt class="text-muted">Role</dt>
                        <dd>{{ ENTITY_ROLE[row.original.role].label }}</dd>
                        <dt class="text-muted">Added</dt>
                        <dd><time :datetime="row.original.addedAt">{{ formatFull(row.original.addedAt) }}</time></dd>
                    </dl>
                    <div class="space-y-1">
                        <p class="text-xs font-medium text-muted">Details</p>
                        <dl v-if="detailRows(row.original).length" class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                            <template v-for="detail in detailRows(row.original)" :key="detail.key">
                                <dt class="text-muted">{{ detail.label }}</dt>
                                <dd :class="['break-all', detail.mono ? 'font-mono' : '']">{{ detail.value }}</dd>
                            </template>
                        </dl>
                        <p v-else class="text-dimmed">No details recorded.</p>
                    </div>
                    <div v-if="row.original.comment" class="space-y-1">
                        <p class="text-xs font-medium text-muted">Comment</p>
                        <p class="whitespace-pre-line">{{ row.original.comment }}</p>
                    </div>
                </div>
            </template>

            <template #empty>
                <UEmpty
                    v-if="entities.length && hasFilters"
                    icon="i-lucide-search-x"
                    title="No matching entities"
                    description="Try another search term, type or role."
                    :actions="[{ label: 'Clear filters', icon: 'i-lucide-x', color: 'neutral', variant: 'subtle', onClick: () => clearFilters() }]"
                    variant="naked"
                />
                <UEmpty
                    v-else
                    icon="i-lucide-users"
                    title="No entities yet"
                    description="Add the accounts, hosts, mailboxes, files and other entities involved, each with its role. Press Alt+3 on any case tab."
                    :actions="[{ label: 'Add entity', icon: 'i-lucide-plus', variant: 'subtle', onClick: () => openEntity() }]"
                    variant="naked"
                />
            </template>
        </UTable>

        <EntityModal v-model:open="isEntityOpen" :current-case="currentCase" :entity="editingEntity" />
        <ConfirmModal
            v-model:open="isDeleteOpen"
            title="Delete entity?"
            :description="`${deletingEntity?.name ?? ''} will be removed from this case. This can't be undone.`"
            confirm-label="Delete"
            confirm-icon="i-lucide-trash-2"
            @confirm="onDeleteConfirm"
        />
    </section>
</template>
