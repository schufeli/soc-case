import { computed, ref, watch } from 'vue';
import { useRoute, useRouter, type LocationQuery } from 'vue-router';
import { watchDebounced } from '@vueuse/core';

/** Same shape as TanStack's SortingState (UTable v-model:sorting). */
export type SortingState = { id: string; desc: boolean }[];
/** Same shape as TanStack's ColumnFiltersState (UTable v-model:column-filters). */
export type ColumnFiltersState = { id: string; value: unknown }[];

export interface TableFilterOptions {
    /** Query key for the free-text search (UTable global filter), e.g. 'q'. Omit for no search. */
    search?: string;
    /** Multi-value filters: query key -> column id, e.g. { severity: 'severity' }. */
    facets?: Record<string, string>;
    /** Sorting used while the URL has none. It is never written to the URL. */
    defaultSorting?: SortingState;
}

/** Query key for the sorting, e.g. sort=severity,-createdAt. */
const SORT_KEY = 'sort';
/** How long the search waits after the last keystroke before it updates the URL. */
const SEARCH_DEBOUNCE_MS = 300;

type ManagedQuery = Record<string, string | undefined>;

/** 'severity,-createdAt' -> [{ id: 'severity', desc: false }, { id: 'createdAt', desc: true }] */
const parseSorting = (value: string): SortingState =>
    value.split(',').filter(Boolean).map(part => ({ id: part.replace(/^-/, ''), desc: part.startsWith('-') }));

/** Inverse of parseSorting. */
const formatSorting = (sorting: SortingState): string =>
    sorting.map(sort => (sort.desc ? '-' : '') + sort.id).join(',');

/**
 * Search, facet filters and sorting for a UTable, kept in the URL query of the current route.
 * The state survives reloads and going back from a detail page, and can be bookmarked.
 *
 * The table reacts to every change immediately. The URL is updated with router.replace (no history
 * entries): at once for clicks (facets, sorting), debounced for the search, because browsers
 * throttle frequent URL updates.
 */
export function useTableFilters(options: TableFilterOptions = {}) {
    const route = useRoute();
    const router = useRouter();

    const routeName = route.name;
    const facetKeys = options.facets ?? {};
    const defaultSorting = options.defaultSorting ?? [];
    const managedKeys = [...(options.search ? [options.search] : []), ...Object.keys(facetKeys), SORT_KEY];

    /** Free-text search, for UTable v-model:global-filter. */
    const globalFilter = ref('');

    /** Selected values per facet, keyed by column id. */
    const facetValues = ref<Record<string, string[]>>({});

    /** Current sorting, for UTable v-model:sorting. */
    const sorting = ref<SortingState>([...defaultSorting]);

    /** The managed query values last written by this composable, to ignore their echo from the router. */
    let lastWritten: string | undefined;

    /** The managed keys of a route query, as plain strings. */
    function pickManaged(query: LocationQuery): ManagedQuery {
        return Object.fromEntries(managedKeys.map(key => {
            const value = query[key];
            return [key, typeof value === 'string' && value ? value : undefined];
        }));
    }

    /** The current state as query values. Empty and default values are left out. */
    function toQuery(): ManagedQuery {
        const query: ManagedQuery = {};
        if (options.search) query[options.search] = globalFilter.value.trim() || undefined;
        for (const [key, columnId] of Object.entries(facetKeys)) {
            query[key] = facetValues.value[columnId]?.join(',') || undefined;
        }
        const sort = formatSorting(sorting.value);
        query[SORT_KEY] = sort && sort !== formatSorting(defaultSorting) ? sort : undefined;
        return query;
    }

    /** Applies the URL query to the state, unless it is the echo of our own last write. */
    function readQuery() {
        const query = pickManaged(route.query);
        if (JSON.stringify(query) === lastWritten) return;
        lastWritten = JSON.stringify(query);

        if (options.search) globalFilter.value = query[options.search] ?? '';
        facetValues.value = Object.fromEntries(Object.entries(facetKeys).map(([key, columnId]) =>
            [columnId, query[key]?.split(',').filter(Boolean) ?? []]
        ));
        sorting.value = query[SORT_KEY] ? parseSorting(query[SORT_KEY]) : [...defaultSorting];
    }

    /** Writes the state to the URL, if it changed and we are still on the same route. */
    function writeQuery() {
        if (route.name !== routeName) return;
        const next = toQuery();
        if (JSON.stringify(next) === JSON.stringify(pickManaged(route.query))) return;
        lastWritten = JSON.stringify(next);

        const query: LocationQuery = { ...route.query };
        for (const [key, value] of Object.entries(next)) {
            if (value) query[key] = value;
            else delete query[key];
        }
        router.replace({ query });
    }

    readQuery();
    watch(() => route.query, () => { if (route.name === routeName) readQuery(); });
    watch([facetValues, sorting], writeQuery, { deep: true });
    watchDebounced(globalFilter, writeQuery, { debounce: SEARCH_DEBOUNCE_MS });

    /** Active facet filters, for UTable v-model:column-filters. */
    const columnFilters = computed<ColumnFiltersState>({
        get: () => Object.entries(facetValues.value)
            .filter(([, values]) => values.length)
            .map(([id, value]) => ({ id, value })),
        set: filters => {
            facetValues.value = Object.fromEntries(Object.values(facetKeys).map(columnId => {
                const value = filters.find(filter => filter.id === columnId)?.value;
                return [columnId, Array.isArray(value) ? value.map(String) : []];
            }));
        }
    });

    /** Selected values of one facet, for a TableFacetFilter v-model or custom controls. */
    function facet(columnId: string) {
        return computed<string[]>({
            get: () => facetValues.value[columnId] ?? [],
            set: values => { facetValues.value = { ...facetValues.value, [columnId]: values }; }
        });
    }

    /** Whether a search or any facet filter is active (sorting doesn't count). */
    const hasFilters = computed(() =>
        globalFilter.value.trim() !== '' || Object.values(facetValues.value).some(values => values.length)
    );

    /** Clears the search and all facet filters. Sorting is kept. */
    function clearFilters() {
        globalFilter.value = '';
        facetValues.value = {};
    }

    return { globalFilter, columnFilters, sorting, facet, hasFilters, clearFilters };
}
