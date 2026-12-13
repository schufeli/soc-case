import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useCaseStore } from '@/stores/case.store';

/**
 * The case for the current route (/cases/:id/...), looked up in the case store.
 * Stays reactive: switching to another case's URL updates it automatically.
 *
 * `currentCase` is undefined if no case with that id exists.
 */
export function useCurrentCase() {
    const route = useRoute();
    const caseStore = useCaseStore();

    const caseId = computed(() => String(route.params.id ?? ''));
    const currentCase = computed(() => caseStore.getCase(caseId.value));

    return { caseId, currentCase };
}
