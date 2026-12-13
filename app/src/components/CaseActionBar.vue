<script setup lang="ts">
import { ref } from 'vue';
import { defineShortcuts, extractShortcuts } from '@nuxt/ui/composables';
import type { Case } from '@/types/case.interface';

defineProps<{ currentCase: Case }>();

/** One create action of the bar, e.g. New note, with its shortcut, e.g. ['alt', '1']. */
interface CaseAction {
    label: string;
    icon: string;
    kbds: string[];
    onSelect: () => void;
}

/**
 * Whether the New note modal is open.
 */
const isNoteOpen = ref(false);

/**
 * Whether the Add IOC modal is open.
 */
const isIocOpen = ref(false);

/**
 * Whether the Add entity modal is open.
 */
const isEntityOpen = ref(false);

/**
 * Whether the Add artifact modal is open.
 */
const isArtifactOpen = ref(false);

/**
 * The create actions of a case, one per area. Buttons, their key hints and the shortcuts all come
 * from this list, so they can't drift apart.
 */
const actions: CaseAction[] = [
    { label: 'New note', icon: 'i-lucide-notebook-pen', kbds: ['alt', '1'], onSelect: () => { isNoteOpen.value = true; } },
    { label: 'Add IOC', icon: 'i-lucide-fingerprint', kbds: ['alt', '2'], onSelect: () => { isIocOpen.value = true; } },
    { label: 'Add entity', icon: 'i-lucide-users', kbds: ['alt', '3'], onSelect: () => { isEntityOpen.value = true; } },
    { label: 'Add artifact', icon: 'i-lucide-paperclip', kbds: ['alt', '4'], onSelect: () => { isArtifactOpen.value = true; } }
];

/**
 * Registers the shortcuts of all actions on every case tab, also while typing in a field (Alt
 * combinations don't produce text there). Physical keys, so they work on every keyboard layout.
 */
defineShortcuts(
    Object.fromEntries(Object.entries(extractShortcuts(actions))
        .map(([key, handler]) => [key, { handler, usingInput: true }])),
    { layoutIndependent: true }
);
</script>

<template>
    <nav aria-label="Case actions" class="flex flex-wrap items-center gap-1 rounded-md border border-default bg-default p-1 shadow-xs dark:shadow-none">
        <CaseActionsMenu :current-case="currentCase">
            <UButton label="Case" icon="i-lucide-folder-cog" trailing-icon="i-lucide-chevron-down" color="neutral" variant="ghost" />
        </CaseActionsMenu>

        <USeparator orientation="vertical" class="mx-1 h-5" />

        <UButton
            v-for="action in actions"
            :key="action.label"
            :icon="action.icon"
            :aria-keyshortcuts="action.kbds.map(kbd => kbd[0].toUpperCase() + kbd.slice(1)).join('+')"
            color="neutral"
            variant="ghost"
            @click="action.onSelect()"
        >
            {{ action.label }}
            <span class="ms-1 hidden items-center gap-0.5 md:inline-flex" aria-hidden="true">
                <UKbd v-for="kbd in action.kbds" :key="kbd" :value="kbd" size="sm" />
            </span>
        </UButton>

        <TimelineNoteModal v-model:open="isNoteOpen" :current-case="currentCase" />
        <IocModal v-model:open="isIocOpen" :current-case="currentCase" />
        <EntityModal v-model:open="isEntityOpen" :current-case="currentCase" />
        <ArtifactModal v-model:open="isArtifactOpen" :current-case="currentCase" />
    </nav>
</template>
