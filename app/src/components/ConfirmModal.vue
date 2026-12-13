<script setup lang="ts">
import { computed } from 'vue';
import { defineShortcuts } from '@nuxt/ui/composables';

withDefaults(defineProps<{
    title: string;
    description: string;
    /** Label of the confirm button, e.g. 'Delete'. */
    confirmLabel?: string;
    confirmIcon?: string;
    /** 'error' for destructive actions (default), 'primary' otherwise. */
    color?: 'error' | 'primary';
}>(), { confirmLabel: 'Confirm', color: 'error' });

/**
 * Whether the modal is open; bind with v-model:open.
 */
const open = defineModel<boolean>('open', { default: false });

const emit = defineEmits<{
    /** The analyst confirmed; the modal closes itself. */
    confirm: [];
}>();

/**
 * Closes the modal and reports the confirmation. Cancel and Esc only close it.
 */
function onConfirm() {
    open.value = false;
    emit('confirm');
}

/**
 * Ctrl+Enter (Cmd+Enter on macOS) confirms, as it saves in the other modals.
 */
defineShortcuts(computed(() => open.value
    ? { meta_enter: { handler: onConfirm, usingInput: true } }
    : {}
));
</script>

<template>
    <!-- No close button: Cancel is the first focusable element, so Enter right after opening doesn't confirm. -->
    <UModal v-model:open="open" :title="title" :description="description" :close="false" :ui="{ footer: 'justify-end' }">
        <slot />

        <template #footer>
            <UButton label="Cancel" color="neutral" variant="outline" @click="open = false" />
            <UButton :label="confirmLabel" :icon="confirmIcon" :color="color" @click="onConfirm" />
        </template>
    </UModal>
</template>
