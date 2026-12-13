<script setup lang="ts">
import { computed, reactive, ref, useId, useTemplateRef, watch } from 'vue';
import { defineShortcuts } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import type { Artifact } from '@/types/artifact.interface';
import type { Case } from '@/types/case.interface';
import type { FormError } from '@nuxt/ui';

const props = defineProps<{
    currentCase: Case;
    /** The artifact whose file is removed. */
    artifact?: Artifact;
}>();

/**
 * Whether the modal is open; bind with v-model:open.
 */
const open = defineModel<boolean>('open', { default: false });

const caseStore = useCaseStore();

/**
 * Id of the form, so the submit button in the modal footer can belong to it.
 */
const formId = useId();

/**
 * The form, to submit it (with validation) from the Ctrl+Enter shortcut.
 */
const form = useTemplateRef('form');

/**
 * Whether the stored file is being deleted.
 */
const isSaving = ref(false);

/**
 * The analyst's reason, logged on the timeline and kept on the artifact.
 */
const state = reactive({ reason: '' });

/**
 * Empties the reason each time the modal opens.
 */
watch(open, value => {
    if (value) state.reason = '';
});

/**
 * Validates the form: the reason is required.
 */
function validate(values: Partial<typeof state>): FormError[] {
    return values.reason?.trim() ? [] : [{ name: 'reason', message: 'Enter a reason.' }];
}

/**
 * Removes the file (the store deletes the stored contents and marks the artifact as removed).
 */
async function onSubmit() {
    if (!props.artifact) return;
    isSaving.value = true;
    try {
        await caseStore.removeArtifact(props.currentCase.id, props.artifact.id, state.reason.trim());
    } finally {
        isSaving.value = false;
    }
    open.value = false;
}

/**
 * Ctrl+Enter (Cmd+Enter on macOS) confirms, as it saves in the other modals.
 */
defineShortcuts(computed(() => open.value && !isSaving.value
    ? { meta_enter: { handler: () => form.value?.submit(), usingInput: true } }
    : {}
));
</script>

<template>
    <UModal
        v-model:open="open"
        title="Remove file?"
        :description="`The stored file of ${artifact?.name ?? ''} will be deleted from this browser. Its name, size and SHA-256 stay in the case, marked as removed. This can't be undone.`"
        :dismissible="!isSaving"
        :ui="{ footer: 'justify-end' }"
    >
        <template #body>
            <UForm ref="form" :id="formId" :state="state" :validate="validate" @submit="onSubmit">
                <UFormField label="Reason" name="reason" required>
                    <UTextarea
                        v-model="state.reason"
                        :rows="2"
                        autoresize
                        autofocus
                        placeholder="e.g. Wrong export, re-uploaded as signins-jdoe.csv"
                        class="w-full"
                    />
                </UFormField>
            </UForm>
        </template>

        <template #footer>
            <UButton label="Cancel" color="neutral" variant="outline" :disabled="isSaving" @click="open = false" />
            <UButton type="submit" :form="formId" label="Remove file" icon="i-lucide-trash-2" color="error" :loading="isSaving" />
        </template>
    </UModal>
</template>
