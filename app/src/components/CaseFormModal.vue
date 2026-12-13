<script setup lang="ts">
import { computed, reactive, ref, useId, useTemplateRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { defineShortcuts } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import { SEVERITY } from '@/constants/case.constant';
import { useDateTime } from '@/composables/useDateTime';
import type { Case, Severity } from '@/types/case.interface';
import type { FormError, RadioGroupItem } from '@nuxt/ui';

const props = defineProps<{ currentCase?: Case }>();

/**
 * Whether the modal is open; bind with v-model:open to open it from outside the trigger.
 */
const open = defineModel<boolean>('open', { default: false });

const router = useRouter();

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
 * True when editing an existing case, false when creating a new one.
 */
const isEdit = computed(() => !!props.currentCase);

/**
 * The fields the analyst edits.
 */
const state = reactive<Case['meta']>({ title: '', summary: '', severity: 'medium' });

/**
 * When the incident occurred (datetime-local value) and how it was detected (Markdown).
 * Only for a new case: it becomes the first timeline entry and is edited there afterwards.
 */
const incident = reactive({ when: '', text: '' });

/**
 * The current form values as a string, to compare with the values the modal opened with.
 */
function snapshot(): string {
    return JSON.stringify([state, incident]);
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
 * Fills the form with the case being edited, or with the defaults for a new case.
 */
function resetState() {
    Object.assign(state, props.currentCase?.meta ?? { title: '', summary: '', severity: 'medium' });
    Object.assign(incident, { when: toInput(new Date().toISOString()), text: '' });
    initialState.value = snapshot();
}

/**
 * Resets the form each time the modal opens.
 */
watch(open, value => {
    if (value) resetState();
});

/**
 * Severity options, most severe first.
 */
const severityItems: RadioGroupItem[] = (Object.keys(SEVERITY) as Severity[]).map(severity => ({
    label: SEVERITY[severity].label,
    value: severity,
    icon: SEVERITY[severity].icon
}));

/**
 * Validates the form: the title is required, and for a new case the incident time.
 */
function validate(values: Partial<Case['meta']>): FormError[] {
    const errors: FormError[] = [];
    if (!values.title?.trim()) errors.push({ name: 'title', message: 'Enter a title.' });
    if (!isEdit.value && !incident.when) errors.push({ name: 'incidentWhen', message: 'Enter when the incident occurred.' });
    return errors;
}

/**
 * Creates the case and opens it, or saves the changes to the case being edited.
 */
function onSubmit() {
    if (props.currentCase) {
        caseStore.updateCase(props.currentCase.id, { meta: { ...state, title: state.title.trim() } });
        open.value = false;
        return;
    }
    const item = caseStore.createCase({
        ...state,
        incident: { occurredAt: fromInput(incident.when), text: incident.text.trim() }
    });
    open.value = false;
    router.push({ name: 'case-timeline', params: { id: item.id } });
}

/**
 * Ctrl+Enter (Cmd+Enter on macOS) saves, also while typing in a field, as in the other modals.
 */
defineShortcuts(computed(() => open.value
    ? { meta_enter: { handler: () => form.value?.submit(), usingInput: true } }
    : {}
));
</script>

<template>
    <UModal v-model:open="open" :dismissible="!isDirty" @close:prevent="isDiscardOpen = true" :title="isEdit ? 'Edit case' : 'New case'">
        <slot />

        <template #body>
            <UForm ref="form" :id="formId" :state="state" :validate="validate" class="flex flex-col gap-4" @submit="onSubmit">
                <UFormField label="Title" name="title" required>
                    <UInput v-model="state.title" placeholder="e.g. Suspicious OAuth consent grant" autofocus class="w-full" />
                </UFormField>
                <UFormField label="Severity" name="severity">
                    <URadioGroup v-model="state.severity" :items="severityItems" orientation="horizontal" variant="card"
                        :ui="{ fieldset: 'flex-wrap', item: 'flex-1' }" />
                </UFormField>
                <template v-if="!isEdit">
                    <UFormField label="Incident occurred" name="incidentWhen" required
                        help="When it happened, e.g. when the alert fired or the user called. Becomes the first timeline entry.">
                        <UInput v-model="incident.when" type="datetime-local" />
                    </UFormField>
                    <UFormField label="How was it detected?" name="incidentText">
                        <MarkdownEditor v-model="incident.text" placeholder="e.g. EDR alert on WS-042, user called the service desk" />
                    </UFormField>
                </template>
                <UFormField label="Summary" name="summary">
                    <UTextarea v-model="state.summary" placeholder="What happened, and what is in scope?" :rows="4" autoresize
                        class="w-full" />
                </UFormField>
            </UForm>
        </template>

        <template #footer>
            <div class="flex w-full items-center justify-end gap-2">
                <span class="me-auto hidden items-center gap-1 text-xs text-dimmed sm:flex">
                    <UKbd value="meta" /><UKbd value="enter" /> to save
                </span>
                <UButton label="Cancel" color="neutral" variant="outline" @click="open = false" />
                <UButton type="submit" :form="formId" :label="isEdit ? 'Save' : 'Create case'" />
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
