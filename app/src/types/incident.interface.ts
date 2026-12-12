import type { Ioc } from "@/types/ioc.interface";

export interface Incident {
    id: string;
    title: string;
    summary: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    createdAt: string;
    updatedAt: string;
    iocs: Ioc[];
}