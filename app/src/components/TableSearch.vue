<script setup lang="ts">
withDefaults(defineProps<{ placeholder?: string }>(), { placeholder: 'Search…' });

/** The search text, e.g. bound to useTableFilters().globalFilter. */
const model = defineModel<string>({ default: '' });
</script>

<template>
    <UInput
        v-model="model"
        icon="i-lucide-search"
        :placeholder="placeholder"
        :aria-label="placeholder"
        class="w-full sm:w-72"
        :ui="{ trailing: 'pe-1' }"
    >
        <template v-if="model" #trailing>
            <UButton
                color="neutral"
                variant="link"
                size="sm"
                icon="i-lucide-x"
                aria-label="Clear search"
                @click="model = ''"
            />
        </template>
    </UInput>
</template>
