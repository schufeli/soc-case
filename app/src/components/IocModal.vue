<script setup lang="ts">
import { computed, reactive, ref, useId, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { defineShortcuts, useToast } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import { useIoc } from '@/composables/useIoc';
import { MISP_TYPES } from '@/constants/ioc.constant';
import type { Case } from '@/types/case.interface';
import type { Ioc } from '@/types/ioc.interface';
import type { FormError } from '@nuxt/ui';

const props = defineProps<{
    currentCase: Case;
    /** The IOC to edit. Omit to add a new one. */
    ioc?: Ioc;
}>();

/**
 * Whether the modal is open; bind with v-model:open.
 */
const open = defineModel<boolean>('open', { default: false });

const route = useRoute();
const router = useRouter();
const toast = useToast();
const caseStore = useCaseStore();
const { refang, detectType } = useIoc();

/**
 * Id of the form, so the submit button in the modal footer can belong to it.
 */
const formId = useId();

/**
 * The form, to submit it (with validation) from the Ctrl+Enter shortcut.
 */
const form = useTemplateRef('form');

/**
 * The fields the analyst edits.
 */
const state = reactive({ value: '', type: '', comment: '' });

/**
 * Whether the analyst picked the type by hand (or edits an existing IOC). Until then the type
 * follows the detected type of the value.
 */
const typeChosen = ref(false);

/**
 * Options of the type picker: the MISP type name, described by its label. Searchable by both.
 */
const typeItems = Object.entries(MISP_TYPES).map(([value, meta]) => ({ value, label: value, description: meta.label }));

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
 * Fills the form with the IOC being edited, or empties it for a new one.
 */
function resetState() {
    typeChosen.value = !!props.ioc;
    state.value = props.ioc?.value ?? '';
    state.type = props.ioc?.type ?? '';
    state.comment = props.ioc?.comment ?? '';
    initialState.value = snapshot();
}

/**
 * Resets the form each time the modal opens.
 */
watch(open, value => {
    if (value) resetState();
}, { immediate: true });

/**
 * Sets the type, if it is one of the offered MISP types.
 */
function applyType(type: string) {
    if (MISP_TYPES[type]) state.type = type;
}

/**
 * The analyst picked a type: from now on it no longer follows the value.
 */
function onTypeSelect(type: string) {
    typeChosen.value = true;
    applyType(type);
}

/**
 * Sets the value and, unless the type was picked by hand, the type detected from it.
 */
function setValue(value: string) {
    state.value = value;
    if (typeChosen.value) return;
    const type = detectType(refang(value));
    if (type) applyType(type);
}

/**
 * Refangs pasted text before it goes into the field, e.g. 'hxxps://evil[.]com' -> 'https://evil.com'.
 */
function onPaste(event: ClipboardEvent) {
    const text = event.clipboardData?.getData('text');
    const input = event.target as HTMLInputElement | null;
    if (!text || !input) return;
    event.preventDefault();
    const start = input.selectionStart ?? state.value.length;
    const end = input.selectionEnd ?? state.value.length;
    setValue(refang(state.value.slice(0, start) + text + state.value.slice(end)));
}

/**
 * Validates the form: value and type are required, and the same type and value can only be in a
 * case once (compared case-insensitively).
 */
function validate(values: Partial<typeof state>): FormError[] {
    const errors: FormError[] = [];
    const value = refang(values.value ?? '');
    if (!value) errors.push({ name: 'value', message: 'Enter a value.' });
    if (!values.type) errors.push({ name: 'type', message: 'Choose a type.' });
    const duplicate = props.currentCase.iocs.some(item =>
        item.id !== props.ioc?.id && item.type === values.type && item.value.toLowerCase() === value.toLowerCase()
    );
    if (value && duplicate) errors.push({ name: 'value', message: 'This IOC is already in this case.' });
    return errors;
}

/**
 * Saves the changes to the IOC, or adds the new one (timestamped by the store). Outside the IOC
 * tab a toast confirms it.
 */
function onSubmit() {
    const input = {
        value: refang(state.value),
        type: state.type,
        comment: state.comment.trim() || undefined
    };
    open.value = false;

    if (props.ioc) {
        caseStore.updateIoc(props.currentCase.id, props.ioc.id, input);
        return;
    }
    caseStore.addIoc(props.currentCase.id, input);
    if (route.name === 'case-iocs') return;
    toast.add({
        title: 'IOC added',
        icon: 'i-lucide-fingerprint',
        actions: [{
            label: 'View IOCs',
            color: 'neutral',
            variant: 'outline',
            onClick: () => { router.push({ name: 'case-iocs', params: { id: props.currentCase.id } }); }
        }]
    });
}

/**
 * Ctrl+Enter (Cmd+Enter on macOS) saves, also while typing in a field. Esc closes (UModal).
 */
defineShortcuts(computed(() => open.value
    ? { meta_enter: { handler: () => form.value?.submit(), usingInput: true } }
    : {}
));
</script>

<template>
    <UModal v-model:open="open" :dismissible="!isDirty" @close:prevent="isDiscardOpen = true" :title="ioc ? 'Edit IOC' : 'Add IOC'" :ui="{ content: 'sm:max-w-2xl' }">
        <slot />

        <template #body>
            <UForm ref="form" :id="formId" :state="state" :validate="validate" class="flex flex-col gap-4" @submit="onSubmit">
                <UFormField
                    label="Value"
                    name="value"
                    required
                    help="Defanged values (hxxp, [.], [@]) are refanged on paste. The type is detected from the value."
                >
                    <UInput
                        :model-value="state.value"
                        autofocus
                        autocomplete="off"
                        spellcheck="false"
                        placeholder="e.g. 203.0.113.7, evil.example, a SHA-256 hash"
                        class="w-full"
                        :ui="{ base: 'font-mono' }"
                        @update:model-value="setValue(String($event))"
                        @paste="onPaste"
                        @blur="setValue(refang(state.value))"
                    />
                </UFormField>

                <UFormField label="Type" name="type" required>
                    <USelectMenu
                        :model-value="state.type"
                        :items="typeItems"
                        value-key="value"
                        :filter-fields="['label', 'description']"
                        placeholder="Choose a MISP type"
                        class="w-full"
                        :ui="{ base: 'font-mono', itemLabel: 'font-mono' }"
                        @update:model-value="onTypeSelect"
                    />
                </UFormField>

                <UFormField label="Comment" name="comment">
                    <UTextarea
                        v-model="state.comment"
                        :rows="2"
                        autoresize
                        placeholder="e.g. C2 server contacted by the payload"
                        class="w-full"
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
                <UButton type="submit" :form="formId" :label="ioc ? 'Save' : 'Add IOC'" />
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
