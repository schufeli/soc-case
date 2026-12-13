<script setup lang="ts">
import { computed } from 'vue';

/** The parts of a TanStack column this header needs. */
interface SortableColumn {
    getIsSorted(): false | 'asc' | 'desc';
    toggleSorting(desc?: boolean): void;
}

const props = defineProps<{
    /** The column from the UTable header context: header: ({ column }) => h(TableSortHeader, { column, label }). */
    column: SortableColumn;
    label: string;
}>();

/** Current sort direction of this column, or false. */
const sorted = computed(() => props.column.getIsSorted());
</script>

<template>
    <UButton
        color="neutral"
        variant="ghost"
        :label="label"
        :trailing-icon="sorted === 'asc'
            ? 'i-lucide-arrow-up-narrow-wide'
            : sorted === 'desc' ? 'i-lucide-arrow-down-wide-narrow' : 'i-lucide-arrow-up-down'"
        size="xs"
        class="-mx-2 font-normal text-muted"
        :ui="{ trailingIcon: sorted ? '' : 'text-dimmed' }"
        :aria-label="`Sort by ${label}, ${sorted === 'asc' ? 'sorted ascending' : sorted === 'desc' ? 'sorted descending' : 'not sorted'}`"
        @click="column.toggleSorting(sorted === 'asc')"
    />
</template>
