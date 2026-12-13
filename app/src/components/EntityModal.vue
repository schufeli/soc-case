<script setup lang="ts">
import { computed, reactive, ref, useId, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { defineShortcuts, useToast } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import { ENTITY_ROLE, ENTITY_TYPES } from '@/constants/entity.constant';
import type { Case } from '@/types/case.interface';
import type { Entity, EntityRole, EntityType } from '@/types/entity.interface';
import type { FormError } from '@nuxt/ui';

const props = defineProps<{
    currentCase: Case;
    /** The entity to edit. Omit to add a new one. */
    entity?: Entity;
}>();

/**
 * Whether the modal is open; bind with v-model:open.
 */
const open = defineModel<boolean>('open', { default: false });

const route = useRoute();
const router = useRouter();
const toast = useToast();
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
 * The fields the analyst edits. `details` keeps the values of every type the analyst tried, so
 * switching the type back and forth loses nothing; only the chosen type's fields are saved.
 */
const state = reactive({
    type: 'account' as EntityType,
    name: '',
    role: 'related' as EntityRole,
    details: {} as Record<string, string>,
    comment: ''
});

/**
 * Options of the type picker.
 */
const typeItems = Object.entries(ENTITY_TYPES).map(([value, meta]) => ({ value, label: meta.label, icon: meta.icon }));

/**
 * Options of the role picker.
 */
const roleItems = Object.entries(ENTITY_ROLE).map(([value, meta]) => ({ value, label: meta.label, icon: meta.icon }));

/**
 * Meta of the chosen type: name label and the type-specific fields.
 */
const typeMeta = computed(() => ENTITY_TYPES[state.type]);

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
 * Fills the form with the entity being edited, or empties it for a new one.
 */
function resetState() {
    state.type = props.entity?.type ?? 'account';
    state.name = props.entity?.name ?? '';
    state.role = props.entity?.role ?? 'related';
    state.details = { ...props.entity?.details };
    state.comment = props.entity?.comment ?? '';
    initialState.value = snapshot();
}

/**
 * Resets the form each time the modal opens.
 */
watch(open, value => {
    if (value) resetState();
}, { immediate: true });

/**
 * Validates the form: type, name and role are required, and the same type and name can only be in
 * a case once (compared case-insensitively).
 */
function validate(values: Partial<typeof state>): FormError[] {
    const errors: FormError[] = [];
    const name = values.name?.trim() ?? '';
    if (!values.type) errors.push({ name: 'type', message: 'Choose a type.' });
    if (!name) errors.push({ name: 'name', message: 'Enter a name.' });
    if (!values.role) errors.push({ name: 'role', message: 'Choose a role.' });
    const duplicate = props.currentCase.entities.some(item =>
        item.id !== props.entity?.id && item.type === values.type && item.name.toLowerCase() === name.toLowerCase()
    );
    if (name && duplicate) errors.push({ name: 'name', message: 'This entity is already in this case.' });
    return errors;
}

/**
 * Saves the changes to the entity, or adds the new one (timestamped by the store). Only the filled
 * fields of the chosen type are kept. Outside the Entities tab a toast confirms it.
 */
function onSubmit() {
    const details = Object.fromEntries(typeMeta.value.fields
        .map(field => [field.key, state.details[field.key]?.trim() ?? ''])
        .filter(([, value]) => value));
    const input = {
        type: state.type,
        name: state.name.trim(),
        role: state.role,
        details,
        comment: state.comment.trim() || undefined
    };
    open.value = false;

    if (props.entity) {
        caseStore.updateEntity(props.currentCase.id, props.entity.id, input);
        return;
    }
    caseStore.addEntity(props.currentCase.id, input);
    if (route.name === 'case-entities') return;
    toast.add({
        title: 'Entity added',
        icon: 'i-lucide-users',
        actions: [{
            label: 'View entities',
            color: 'neutral',
            variant: 'outline',
            onClick: () => { router.push({ name: 'case-entities', params: { id: props.currentCase.id } }); }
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
    <UModal v-model:open="open" :dismissible="!isDirty" @close:prevent="isDiscardOpen = true" :title="entity ? 'Edit entity' : 'Add entity'" :ui="{ content: 'sm:max-w-2xl' }">
        <slot />

        <template #body>
            <UForm ref="form" :id="formId" :state="state" :validate="validate" class="flex flex-col gap-4" @submit="onSubmit">
                <div class="grid gap-4 sm:grid-cols-2">
                    <UFormField label="Type" name="type" required>
                        <USelectMenu
                            v-model="state.type"
                            :items="typeItems"
                            value-key="value"
                            :icon="typeMeta.icon"
                            :search-input="false"
                            class="w-full"
                        />
                    </UFormField>

                    <UFormField label="Role" name="role" required>
                        <USelect
                            v-model="state.role"
                            :items="roleItems"
                            :icon="ENTITY_ROLE[state.role].icon"
                            class="w-full"
                        />
                    </UFormField>
                </div>

                <UFormField :label="typeMeta.nameLabel" name="name" required>
                    <UInput
                        v-model="state.name"
                        autofocus
                        autocomplete="off"
                        spellcheck="false"
                        :placeholder="typeMeta.namePlaceholder"
                        class="w-full"
                        :ui="{ base: typeMeta.nameMono ? 'font-mono' : '' }"
                    />
                </UFormField>

                <div v-if="typeMeta.fields.length" class="grid gap-4 sm:grid-cols-2">
                    <UFormField
                        v-for="field in typeMeta.fields"
                        :key="`${state.type}-${field.key}`"
                        :label="field.label"
                        :name="`details.${field.key}`"
                    >
                        <USelect
                            v-if="field.options"
                            v-model="state.details[field.key]"
                            :items="field.options"
                            placeholder="Choose…"
                            class="w-full"
                        />
                        <UInput
                            v-else
                            v-model="state.details[field.key]"
                            autocomplete="off"
                            spellcheck="false"
                            :placeholder="field.placeholder"
                            class="w-full"
                            :ui="{ base: field.mono ? 'font-mono' : '' }"
                        />
                    </UFormField>
                </div>

                <UFormField label="Comment" name="comment">
                    <UTextarea
                        v-model="state.comment"
                        :rows="2"
                        autoresize
                        placeholder="e.g. Signed in from the attacker's IP after the phishing mail"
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
                <UButton type="submit" :form="formId" :label="entity ? 'Save' : 'Add entity'" />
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
