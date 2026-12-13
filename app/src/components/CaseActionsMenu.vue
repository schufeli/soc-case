<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useToast } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import type { Case } from '@/types/case.interface';
import type { DropdownMenuItem } from '@nuxt/ui';

const props = defineProps<{ currentCase: Case }>();

const route = useRoute();
const router = useRouter();
const toast = useToast();
const caseStore = useCaseStore();

/**
 * Whether the Edit case modal is open.
 */
const isEditOpen = ref(false);

/**
 * Whether the delete confirmation is open.
 */
const isDeleteOpen = ref(false);

/**
 * Downloads the case as formatted JSON, named after its title. Artifact files are not included,
 * only their metadata (name, size, SHA-256).
 */
function exportJson() {
    const json = caseStore.exportCase(props.currentCase.id);
    if (!json) return;
    const name = props.currentCase.meta.title.trim().replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 80) || 'case';
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name}.json`;
    link.click();
    URL.revokeObjectURL(url);
}

/**
 * Deletes the case the analyst confirmed. On its own pages, goes back to the case list first, so
 * "Case not found" never flashes.
 */
async function onDeleteConfirm() {
    const { id, meta } = props.currentCase;
    if (route.params.id === id) await router.push({ name: 'cases' });
    caseStore.deleteCase(id);
    toast.add({ title: 'Case deleted', description: meta.title, icon: 'i-lucide-trash-2' });
}

/**
 * The menu items; Delete sits in its own group at the end.
 */
const items = computed<DropdownMenuItem[][]>(() => [
    [
        { label: 'Edit case', icon: 'i-lucide-pencil', onSelect: () => { isEditOpen.value = true; } },
        { label: 'Export JSON', icon: 'i-lucide-download', onSelect: exportJson }
    ],
    [
        { label: 'Delete case…', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => { isDeleteOpen.value = true; } }
    ]
]);
</script>

<template>
    <UDropdownMenu :items="items" :content="{ align: 'start' }" :ui="{ content: 'min-w-48' }">
        <slot />
    </UDropdownMenu>

    <CaseFormModal v-model:open="isEditOpen" :current-case="currentCase" />
    <ConfirmModal
        v-model:open="isDeleteOpen"
        title="Delete case?"
        :description="`${currentCase.meta.title} and everything in it (timeline, IOCs, entities, artifacts and their stored files) will be removed from this browser. This can't be undone.`"
        confirm-label="Delete case"
        confirm-icon="i-lucide-trash-2"
        @confirm="onDeleteConfirm"
    />
</template>
