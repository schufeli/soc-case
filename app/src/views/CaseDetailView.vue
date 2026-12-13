<script setup lang="ts">
import { useCurrentCase } from '@/composables/useCurrentCase';
import type { TabsItem } from '@nuxt/ui';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();
const { currentCase } = useCurrentCase();

/** Neutral count badge next to a tab label; hidden when there is nothing in the tab yet. */
const countBadge = (count = 0) => count ? { label: count, color: 'neutral' as const, variant: 'subtle' as const, size: 'sm' as const } : undefined;

/**
 * Each tab is a child route (see router: case-timeline, case-iocs, ...), with the number of items
 * it holds so the analyst sees where there is something without opening every tab.
 */
const tabs = computed<TabsItem[]>(() => [
    { value: 'case-timeline', label: 'Timeline', badge: countBadge(currentCase.value?.timeline.length) },
    { value: 'case-iocs', label: 'IOCs', badge: countBadge(currentCase.value?.iocs.length) },
    { value: 'case-entities', label: 'Entities', badge: countBadge(currentCase.value?.entities.length) },
    { value: 'case-artifacts', label: 'Artifacts', badge: countBadge(currentCase.value?.artifacts.length) }
]);

/** Label of the active tab, to name the tab panel. */
const activeLabel = computed(() => tabs.value.find(tab => tab.value === activeTab.value)?.label);

/** The active tab is the name of the current child route. */
const activeTab = computed({
    get: () => String(route.name),
    set: name => { router.push({ name, params: route.params }) }
});

</script>
<template>
    <div v-if="currentCase" class="flex flex-col gap-3 lg:flex-1 lg:min-h-0">
        <CaseActionBar :current-case="currentCase" class="shrink-0" />

        <CaseHeader :current-case="currentCase" class="shrink-0" />

        <UTabs
            v-model="activeTab"
            :items="tabs"
            :content="false"
            variant="link"
            color="primary"
            class="w-full shrink-0"
            :ui="{ trigger: 'text-muted data-[state=active]:text-default' }"
        />

        <!-- From lg up the tab content fills the remaining height, so a tab can scroll inside its own panel. -->
        <div role="tabpanel" :aria-label="activeLabel" class="@container flex flex-col lg:flex-1 lg:min-h-0">
            <RouterView />
        </div>
    </div>

    <UEmpty
        v-else
        icon="i-lucide-search-x"
        title="Case not found"
        description="It may have been deleted, or it was created in another browser."
        :actions="[{ label: 'Back to cases', icon: 'i-lucide-arrow-left', variant: 'subtle', to: '/cases' }]"
        variant="naked"
    />
</template>