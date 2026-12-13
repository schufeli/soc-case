<script setup lang="ts">
import { SEVERITY } from '@/constants/case.constant';
import { useDateTime } from '@/composables/useDateTime';
import type { Case } from '@/types/case.interface';
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useResizeObserver } from '@vueuse/core';

const props = defineProps<{ currentCase: Case }>();

const { formatDateTime, formatRelative, formatFull } = useDateTime();

const severity = computed(() => SEVERITY[props.currentCase.meta.severity]);

/** The incident entry of the timeline, for the occurrence time. Missing in cases from before the timeline. */
const incident = computed(() => props.currentCase.timeline.find(entry => entry.kind === 'incident'));

/**
 * Whether the full summary is shown; collapsed to two lines by default.
 */
const isSummaryOpen = ref(false);

/**
 * The summary paragraph, to find out whether two lines cut it off.
 */
const summary = useTemplateRef<HTMLElement>('summary');

/**
 * Whether the collapsed summary is cut off; only then the Show more button appears.
 */
const isSummaryClamped = ref(false);

useResizeObserver(summary, () => {
    if (summary.value && !isSummaryOpen.value) isSummaryClamped.value = summary.value.scrollHeight > summary.value.clientHeight + 1;
});

/**
 * Collapses the summary again when another case is opened.
 */
watch(() => props.currentCase.id, () => { isSummaryOpen.value = false; });
</script>

<template>
    <header class="flex min-w-0 flex-col gap-1">
        <div class="flex flex-wrap items-center gap-2">
            <h1 class="min-w-0 break-words text-xl font-semibold">{{ currentCase.meta.title }}</h1>
            <UBadge :color="severity.color" :variant="severity.variant" :icon="severity.icon" :label="severity.label" />
        </div>

        <div v-if="currentCase.meta.summary" class="flex flex-col items-start">
            <p
                id="case-summary"
                ref="summary"
                :class="['max-w-[75ch] whitespace-pre-line text-muted', !isSummaryOpen && 'line-clamp-2']"
            >
                {{ currentCase.meta.summary }}
            </p>
            <UButton
                v-if="isSummaryClamped || isSummaryOpen"
                :label="isSummaryOpen ? 'Show less' : 'Show more'"
                :aria-expanded="isSummaryOpen"
                aria-controls="case-summary"
                color="neutral"
                variant="link"
                size="xs"
                class="-ms-1 px-1"
                @click="isSummaryOpen = !isSummaryOpen"
            />
        </div>

        <p class="text-xs text-dimmed">
            <template v-if="incident">
                Occurred
                <time :datetime="incident.occurredAt" :title="formatFull(incident.occurredAt)">
                    {{ formatDateTime(incident.occurredAt) }}
                </time>
                ·
            </template>
            Created
            <time :datetime="currentCase.createdAt" :title="formatFull(currentCase.createdAt)">
                {{ formatDateTime(currentCase.createdAt) }}
            </time>
            · Modified
            <time :datetime="currentCase.modifiedAt" :title="formatFull(currentCase.modifiedAt)">
                {{ formatRelative(currentCase.modifiedAt) }}
            </time>
        </p>
    </header>
</template>
