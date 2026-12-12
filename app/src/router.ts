import { createRouter, createWebHistory, type RouteRecordRaw } from "vue-router";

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
                redirect: { name: 'incidents' }
            },
            {
                path: 'incidents',
                name: 'incidents',
                component: () => import('@/views/IncidentsView.vue'),
                meta: {
                    title: 'Incidents',
                    icon: 'carbon:calendar',
                    onNavbar: true,
                }
            },
            {
                path: 'incidents/:id',
                name: 'incident',
                component: () => import('@/views/IncidentDetailView.vue'),
                meta: {
                    title: 'Incident',
                    onNavbar: false,
                }
            },
        ]
    },
    {
        path: '/:pathMatch(.*)*',
        redirect: { name: 'incidents' }
    }
];

const router = createRouter({
    history: createWebHistory(),
    routes: routes,
    scrollBehavior() {
        return { top: 0 }
    }
});

export default router;
