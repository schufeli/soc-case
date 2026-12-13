<script setup lang="ts">
import { computed, reactive, ref, useId, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { defineShortcuts, useToast } from '@nuxt/ui/composables';
import { useCaseStore } from '@/stores/case.store';
import { useDateTime } from '@/composables/useDateTime';
import { ARTIFACT_FORMAT, ARTIFACT_SIZE_WARNING } from '@/constants/artifact.constant';
import { ENTITY_TYPES } from '@/constants/entity.constant';
import type { Artifact, ArtifactFormat } from '@/types/artifact.interface';
import type { Case } from '@/types/case.interface';
import type { FormError } from '@nuxt/ui';

const props = defineProps<{
    currentCase: Case;
    /** The artifact to edit. Omit to add a new one. */
    artifact?: Artifact;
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
 * Whether the file is being hashed and stored. The modal stays open until it is done.
 */
const isSaving = ref(false);

/**
 * The fields the analyst edits. `file` is only used when adding; `collectedAt` is the value of the
 * datetime-local input; `removedReason` only when editing a removed artifact.
 */
const state = reactive({
    file: null as File | null,
    format: 'other' as ArtifactFormat,
    source: '',
    collectedAt: '',
    entityIds: [] as string[],
    comment: '',
    removedReason: ''
});

/**
 * Options of the format picker.
 */
const formatItems = Object.entries(ARTIFACT_FORMAT).map(([value, meta]) => ({ value, label: meta.label, icon: meta.icon }));

/**
 * Options of the entity picker: the entities of this case.
 */
const entityItems = computed(() => props.currentCase.entities.map(entity => ({
    value: entity.id, label: entity.name, icon: ENTITY_TYPES[entity.type].icon
})));

/**
 * Whether the chosen file is large enough to warn about (it is hashed in memory).
 */
const isLarge = computed(() => (state.file?.size ?? 0) > ARTIFACT_SIZE_WARNING);

/**
 * Guesses the format from the file name and its first 64 KB. The analyst can correct it.
 */
async function detectFormat(file: File): Promise<ArtifactFormat> {
    const name = file.name.toLowerCase();
    if (name.endsWith('.eml')) return 'eml';
    const head = await file.slice(0, 64 * 1024).text();
    if (name.endsWith('.csv') && /correlation id/i.test(head) && /conditional access/i.test(head)) return 'entra-signin-csv';
    if (name.endsWith('.json') && head.includes('"userPrincipalName"') && head.includes('"createdDateTime"')) return 'entra-signin-json';
    if (name.endsWith('.json') && head.includes('Microsoft-Windows-PowerShell')) return 'ps-events-json';
    if (/\.(txt|log|csv|json|xml)$/.test(name) || file.type.startsWith('text/')) return 'text';
    return 'other';
}

/**
 * Detects the format when a file is chosen, unless another file was chosen in the meantime.
 */
watch(() => state.file, async file => {
    if (!file) return;
    const format = await detectFormat(file);
    if (state.file === file) state.format = format;
});

/**
 * Fills the form with the artifact being edited, or empties it for a new one.
 */
function resetState() {
    state.file = null;
    state.format = props.artifact?.format ?? 'other';
    state.source = props.artifact?.source ?? '';
    state.collectedAt = toInput(props.artifact?.collectedAt ?? new Date().toISOString());
    state.entityIds = [...props.artifact?.entityIds ?? []];
    state.comment = props.artifact?.comment ?? '';
    state.removedReason = props.artifact?.removedReason ?? '';
}

/**
 * Resets the form each time the modal opens.
 */
watch(open, value => {
    if (value) resetState();
}, { immediate: true });

/**
 * Validates the form: a file (when adding), the source and the collection time are required, and
 * the removal reason on a removed artifact.
 */
function validate(values: Partial<typeof state>): FormError[] {
    const errors: FormError[] = [];
    if (!props.artifact && !values.file) errors.push({ name: 'file', message: 'Choose a file.' });
    if (!values.source?.trim()) errors.push({ name: 'source', message: 'Enter where it came from.' });
    if (!values.collectedAt) errors.push({ name: 'collectedAt', message: 'Enter when it was collected.' });
    if (props.artifact?.removedAt && !values.removedReason?.trim()) errors.push({ name: 'removedReason', message: 'Enter a reason.' });
    return errors;
}

/**
 * Saves the changes to the artifact, or adds the file (hashed and stored by the store). Outside the
 * Artifacts tab a toast confirms it. If storing fails (e.g. the browser's storage is full), the
 * modal stays open and a toast shows the error.
 */
async function onSubmit() {
    const input = {
        format: state.format,
        source: state.source.trim(),
        collectedAt: fromInput(state.collectedAt),
        entityIds: state.entityIds.length ? [...state.entityIds] : undefined,
        comment: state.comment.trim() || undefined
    };

    if (props.artifact) {
        caseStore.updateArtifact(props.currentCase.id, props.artifact.id, { ...input, removedReason: state.removedReason.trim() });
        open.value = false;
        return;
    }
    if (!state.file) return;

    isSaving.value = true;
    try {
        await caseStore.addArtifact(props.currentCase.id, state.file, input);
    } catch (error) {
        console.error(error);
        toast.add({
            title: 'Artifact not added',
            description: 'The file could not be stored in this browser. Free up space or try a smaller file.',
            icon: 'i-lucide-circle-alert',
            color: 'error'
        });
        return;
    } finally {
        isSaving.value = false;
    }
    open.value = false;

    if (route.name === 'case-artifacts') return;
    toast.add({
        title: 'Artifact added',
        icon: 'i-lucide-paperclip',
        actions: [{
            label: 'View artifacts',
            color: 'neutral',
            variant: 'outline',
            onClick: () => { router.push({ name: 'case-artifacts', params: { id: props.currentCase.id } }); }
        }]
    });
}

/**
 * Ctrl+Enter (Cmd+Enter on macOS) saves, also while typing in a field. Esc closes (UModal).
 */
defineShortcuts(computed(() => open.value && !isSaving.value
    ? { meta_enter: { handler: () => form.value?.submit(), usingInput: true } }
    : {}
));
</script>

<template>
    <UModal
        v-model:open="open"
        :title="artifact ? 'Edit artifact' : 'Add artifact'"
        :description="artifact ? undefined : 'The file is stored only in this browser and hashed with SHA-256.'"
        :dismissible="!isSaving"
        :ui="{ content: 'sm:max-w-2xl' }"
    >
        <slot />

        <template #body>
            <UForm ref="form" :id="formId" :state="state" :validate="validate" class="flex flex-col gap-4" @submit="onSubmit">
                <UFormField v-if="!artifact" label="File" name="file" required>
                    <UFileUpload
                        v-model="state.file"
                        icon="i-lucide-upload"
                        label="Drop a file here"
                        description="Log exports, event exports, emails…"
                        layout="list"
                        :disabled="isSaving"
                        class="w-full"
                    />
                </UFormField>
                <p v-else class="break-all font-mono text-sm text-highlighted">{{ artifact.name }}</p>

                <UAlert
                    v-if="isLarge"
                    color="warning"
                    variant="subtle"
                    icon="i-lucide-triangle-alert"
                    title="Large file"
                    description="Files above 500 MB are hashed in memory and may slow down or fail in the browser."
                />

                <div class="grid gap-4 sm:grid-cols-2">
                    <UFormField label="Format" name="format" required>
                        <USelect
                            v-model="state.format"
                            :items="formatItems"
                            :icon="ARTIFACT_FORMAT[state.format].icon"
                            class="w-full"
                        />
                    </UFormField>

                    <UFormField label="Collected" name="collectedAt" required>
                        <UInput v-model="state.collectedAt" type="datetime-local" class="w-full" />
                    </UFormField>
                </div>

                <UFormField label="Source" name="source" required>
                    <UInput
                        v-model="state.source"
                        :autofocus="!!artifact"
                        autocomplete="off"
                        placeholder="e.g. Entra admin center export, Get-WinEvent on SRV-DC01"
                        class="w-full"
                    />
                </UFormField>

                <UFormField label="Entities" name="entityIds" :hint="entityItems.length ? undefined : 'No entities in this case yet'">
                    <USelectMenu
                        v-model="state.entityIds"
                        :items="entityItems"
                        value-key="value"
                        multiple
                        :disabled="!entityItems.length"
                        placeholder="The users, hosts… it belongs to"
                        class="w-full"
                    />
                </UFormField>

                <UFormField label="Comment" name="comment">
                    <UTextarea
                        v-model="state.comment"
                        :rows="2"
                        autoresize
                        placeholder="e.g. Sign-ins of j.doe, last 30 days"
                        class="w-full"
                    />
                </UFormField>

                <UFormField v-if="artifact?.removedAt" label="Reason for removal" name="removedReason" required>
                    <UTextarea v-model="state.removedReason" :rows="2" autoresize class="w-full" />
                </UFormField>
            </UForm>
        </template>

        <template #footer>
            <div class="flex w-full items-center justify-end gap-2">
                <span class="me-auto hidden items-center gap-1 text-xs text-dimmed sm:flex">
                    <UKbd value="meta" /><UKbd value="enter" /> to save
                </span>
                <UButton label="Cancel" color="neutral" variant="outline" :disabled="isSaving" @click="open = false" />
                <UButton type="submit" :form="formId" :label="artifact ? 'Save' : 'Add artifact'" :loading="isSaving" />
            </div>
        </template>
    </UModal>
</template>
