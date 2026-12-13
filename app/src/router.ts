import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import CaseDetailView from '@/views/CaseDetailView.vue';
import CaseDetailTimelineView from '@/views/case/CaseDetailTimelineView.vue';
import { useAppStore } from '@/stores/app.store';

/**
 * Extends vue-router's RouteMeta with app-specific metadata.
 * This includes title and optional icon.
 */
declare module 'vue-router' {
    interface RouteMeta {
        /**
         * Title of the route.
         */
        title?: string;
        /**
         * Optional icon for the route.
         */
        icon?: string;
        /**
         * If the route is on the navbar
         */
        onNavbar?: boolean;
    }
}

/**
 * Array of route definitions.
 * Each route includes path, name, component, and metadata.
 */
const routes: Array<RouteRecordRaw> = [
    {
        path: '/',
        component: () => import('@/layouts/DefaultLayout.vue'),
        children: [
            {
                path: '',
                name: 'default',
                redirect: { name: 'cases' }
            },
            {
                path: 'cases',
                name: 'cases',
                component: () => import('@/views/CasesView.vue'),
                meta: {
                    title: 'Cases',
                    icon: 'i-lucide-folder-kanban',
                    onNavbar: true,
                }
            },
            {
                path: '/cases/:id',
                component: CaseDetailView,
                children: [
                    { path: '', name: 'case-detail', redirect: to => ({ name: 'case-timeline', params: to.params }) },
                    { path: 'timeline', name: 'case-timeline', component: CaseDetailTimelineView },
                    { path: 'iocs', name: 'case-iocs', component: () => import('@/views/case/CaseDetailIocView.vue') },
                    { path: 'entities', name: 'case-entities', component: () => import('@/views/case/CaseDetailEntityView.vue') },
                    { path: 'artifacts', name: 'case-artifacts', component: () => import('@/views/case/CaseDetailArtifactView.vue') }
                ]
            },
            {
                path: ':pathMatch(.*)*',
                name: 'not-found',
                component: () => import('@/views/NotFoundView.vue')
            }
        ]
    }
];

const router = createRouter({
    history: createWebHistory(),
    routes: routes,
    scrollBehavior() {
        return { top: 0 };
    }
});

/**
 * Navigation errors (e.g. a lazy route chunk failing to load) show the error page.
 */
router.onError(err => {
    console.error(err);
    useAppStore().setError(err);
});

/**
 * Navigating to another page leaves the error page.
 */
router.afterEach((to, from) => {
    if (to.path !== from.path) useAppStore().clearError();
});

export default router;
