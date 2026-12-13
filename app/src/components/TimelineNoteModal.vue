<script setup lang="ts">
import { computed, reactive, ref, useId, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { defineShortcuts, useToast } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import { useDateTime } from '@/composables/useDateTime';
import type { Case } from '@/types/case.interface';
import type { TimelineEntry } from '@/types/timeline.interface';
import type { FormError } from '@nuxt/ui';

const props = defineProps<{
    currentCase: Case;
    /** The note or incident entry to edit. Omit to add a new note. */
    entry?: TimelineEntry;
}>();

/**
 * Whether the modal is open; bind with v-model:open.
 */
const open = defineModel<boolean>('open', { default: false });

const route = useRoute();
const router = useRouter();
const toast = useToast();
const caseStore = useCaseStore();
const { toInput, fromInput } = useDateTime();

/**
 * Id of the form, so the submit button in the modal footer can belong to it.
 */
const formId = useId();

/**
 * The form, to submit it (with validation) from the Ctrl+Enter shortcut.
 */
const form = useTemplateRef('form');

/**
 * Modal title: new note, or editing a note or the incident entry.
 */
const title = computed(() => {
    if (!props.entry) return 'New note';
    return props.entry.kind === 'incident' ? 'Edit incident' : 'Edit note';
});

/**
 * Whether the incident entry is edited: only then the time is editable. A note always keeps the
 * time it was saved.
 */
const isIncident = computed(() => props.entry?.kind === 'incident');

/**
 * The fields the analyst edits. `when` is the value of the datetime-local input (incident only).
 */
const state = reactive({ when: '', text: '' });

/**
 * Whether the dialog fills the whole window, for very long notes. Starts off each time it opens.
 */
const fullscreen = ref(false);

/**
 * The current form values as a string, to compare with the values the modal opened with.
 */
function snapshot(): string {
    return JSON.stringify(state);
}

/**
 * The form as it was when the modal opened, to tell whether the analyst changed anything.
 */
const initialState = ref('');

/**
 * Whether the form has unsaved changes; then Esc or a click outside asks before discarding them.
 */
const isDirty = computed(() => open.value && snapshot() !== initialState.value);

/**
 * Whether the "Discard changes?" confirmation is open.
 */
const isDiscardOpen = ref(false);

/**
 * Fills the form with the entry being edited, or with an empty text for a new note.
 */
function resetState() {
    fullscreen.value = false;
    state.when = props.entry ? toInput(props.entry.occurredAt) : '';
    state.text = props.entry?.text ?? '';
    initialState.value = snapshot();
}

/**
 * Resets the form each time the modal opens.
 */
watch(open, value => {
    if (value) resetState();
}, { immediate: true });

/**
 * Validates the form: notes need a text, the incident needs a time (its description may stay
 * empty, as in the New Case form).
 */
function validate(values: Partial<typeof state>): FormError[] {
    const errors: FormError[] = [];
    if (isIncident.value && !values.when) errors.push({ name: 'when', message: 'Enter when the incident occurred.' });
    if (!isIncident.value && !values.text?.trim()) errors.push({ name: 'text', message: 'Write the note.' });
    return errors;
}

/**
 * Saves the changes to the entry, or adds the new note (timestamped by the store with the moment
 * of saving). Outside the timeline tab a toast confirms it.
 */
function onSubmit() {
    const text = state.text.trim();
    open.value = false;

    if (props.entry) {
        caseStore.updateTimelineEntry(props.currentCase.id, props.entry.id,
            isIncident.value ? { occurredAt: fromInput(state.when), text } : { text });
        return;
    }
    caseStore.addNote(props.currentCase.id, { text });
    if (route.name === 'case-timeline') return;
    toast.add({
        title: 'Note added',
        icon: 'i-lucide-notebook-pen',
        actions: [{
            label: 'View timeline',
            color: 'neutral',
            variant: 'outline',
            onClick: () => { router.push({ name: 'case-timeline', params: { id: props.currentCase.id } }); }
        }]
    });
}

/**
 * Ctrl+Enter (Cmd+Enter on macOS) saves, also while typing in the editor. Esc closes (UModal).
 */
defineShortcuts(computed(() => open.value
    ? { meta_enter: { handler: () => form.value?.submit(), usingInput: true } }
    : {}
));
</script>

<template>
    <UModal v-model:open="open" :dismissible="!isDirty" @close:prevent="isDiscardOpen = true" :title="title" :fullscreen="fullscreen" :ui="{ content: fullscreen ? undefined : 'sm:max-w-5xl', body: 'flex flex-col' }">
        <slot />

        <template #actions>
            <UButton
                :icon="fullscreen ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'"
                :aria-label="fullscreen ? 'Exit full screen' : 'Full screen'"
                :aria-pressed="fullscreen"
                color="neutral"
                variant="ghost"
                @click="fullscreen = !fullscreen"
            />
        </template>

        <template #body>
            <UForm ref="form" :id="formId" :state="state" :validate="validate" class="flex flex-1 flex-col gap-4" @submit="onSubmit">
                <UFormField v-if="isIncident" label="Incident occurred" name="when" required>
                    <UInput v-model="state.when" type="datetime-local" />
                </UFormField>
                <UFormField
                    :label="isIncident ? 'How was it detected?' : 'Text'"
                    name="text"
                    class="flex flex-1 flex-col"
                    :ui="{ container: 'flex flex-1 flex-col' }"
                    :required="!isIncident"
                    :help="entry ? undefined : 'Timestamped with the moment you save.'"
                >
                    <MarkdownEditor
                        v-model="state.text"
                        autofocus
                        tall
                        placeholder="e.g. Analysed Entra ID sign-in logs, no hits for the malicious IP"
                    />
                </UFormField>
            </UForm>
        </template>

        <template #footer>
            <div class="flex w-full items-center justify-end gap-2">
                <span class="me-auto hidden items-center gap-1 text-xs text-dimmed sm:flex">
                    <UKbd value="meta" /><UKbd value="enter" /> to save
                </span>
                <UButton label="Cancel" color="neutral" variant="outline" @click="open = false" />
                <UButton type="submit" :form="formId" :label="entry ? 'Save' : 'Add note'" />
            </div>
        </template>
    </UModal>

    <ConfirmModal
        v-model:open="isDiscardOpen"
        title="Discard changes?"
        description="What you entered in this form will be lost."
        confirm-label="Discard"
        confirm-icon="i-lucide-trash-2"
        @confirm="open = false"
    />
</template>
