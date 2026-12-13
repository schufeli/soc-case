<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useAppStore } from '@/stores/app.store';
import type { RadioGroupItem } from '@nuxt/ui';

const appStore = useAppStore();

const { timeZoneMode } = storeToRefs(appStore);

/**
 * Theme currently applied. Follows the OS until the analyst picks one, then stays explicit.
 */
const theme = computed<'light' | 'dark'>({
    get: () => appStore.isDark ? 'dark' : 'light',
    set: mode => appStore.setTheme(mode)
});

/**
 * Theme options; no 'system' option on purpose, the OS only decides the default.
 */
const themeItems: RadioGroupItem[] = [
    { label: 'Light', value: 'light', icon: 'i-lucide-sun' },
    { label: 'Dark', value: 'dark', icon: 'i-lucide-moon' }
];

/**
 * Time zone options; local shows the browser's IANA zone name.
 */
const timeZoneItems: RadioGroupItem[] = [
    { label: 'Local', value: 'local', description: Intl.DateTimeFormat().resolvedOptions().timeZone },
    { label: 'UTC', value: 'utc', description: 'Matches most log sources' }
];

/**
 * The keyboard shortcuts of the app, for reference. Defined where they are registered
 * (CaseActionBar, the modals); this list only shows them.
 */
const shortcuts: { label: string; kbds: string[] }[] = [
    { label: 'New note (on a case)', kbds: ['alt', '1'] },
    { label: 'Add IOC (on a case)', kbds: ['alt', '2'] },
    { label: 'Add entity (on a case)', kbds: ['alt', '3'] },
    { label: 'Add artifact (on a case)', kbds: ['alt', '4'] },
    { label: 'Save in a dialog', kbds: ['meta', 'enter'] },
    { label: 'Close a dialog', kbds: ['escape'] }
];
</script>

<template>
    <UModal title="Settings">
        <UButton icon="i-lucide-settings" aria-label="Settings" color="neutral" variant="ghost" />

        <template #body>
            <div class="flex flex-col gap-6">
                <UFormField label="Theme">
                    <URadioGroup v-model="theme" :items="themeItems" orientation="horizontal" variant="card"
                        :ui="{ item: 'flex-1' }" />
                </UFormField>
                <UFormField label="Time zone" help="Stored times are always UTC; this only changes how they are shown.">
                    <URadioGroup v-model="timeZoneMode" :items="timeZoneItems" orientation="horizontal" variant="card"
                        :ui="{ item: 'flex-1' }" />
                </UFormField>
                <section aria-labelledby="settings-shortcuts" class="flex flex-col gap-2">
                    <h3 id="settings-shortcuts" class="text-sm font-medium text-default">Keyboard shortcuts</h3>
                    <dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
                        <template v-for="shortcut in shortcuts" :key="shortcut.label">
                            <dt class="text-muted">{{ shortcut.label }}</dt>
                            <dd class="flex items-center gap-0.5">
                                <UKbd v-for="kbd in shortcut.kbds" :key="kbd" :value="kbd" />
                            </dd>
                        </template>
                    </dl>
                </section>
            </div>
        </template>
    </UModal>
</template>
