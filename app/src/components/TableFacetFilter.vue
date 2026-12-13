<script setup lang="ts">
/** One selectable value, e.g. a severity or (later) a MISP type or category. */
export interface FacetItem {
    value: string;
    label: string;
    icon?: string;
    count?: number;
}

defineProps<{
    /** Shown on the trigger, e.g. 'Severity'. */
    label: string;
    icon?: string;
    items: FacetItem[];
}>();

/** Selected values, e.g. bound to useTableFilters().facet('severity'). */
const model = defineModel<string[]>({ default: () => [] });
</script>

<template>
    <USelectMenu
        v-model="model"
        :items="items"
        value-key="value"
        multiple
        :icon="icon"
        :search-input="items.length > 8"
        :placeholder="label"
        :aria-label="`Filter by ${label}`"
        class="w-full sm:w-44"
    >
        <template #default>
            <span class="truncate">{{ label }}</span>
            <UBadge v-if="model.length" :label="model.length" size="sm" variant="subtle" class="ms-auto" />
        </template>
        <template #item-trailing="{ item }">
            <span v-if="item.count !== undefined" class="ms-auto text-xs text-muted tabular-nums">{{ item.count }}</span>
        </template>
    </USelectMenu>
</template>
