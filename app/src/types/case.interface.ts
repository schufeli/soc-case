import type { Artifact } from '@/types/artifact.interface';
import type { Entity } from '@/types/entity.interface';
import type { Ioc } from '@/types/ioc.interface';
import type { TimelineEntry } from '@/types/timeline.interface';

export type Severity = 'low' | 'medium' | 'high' | 'critical';

export interface Case {
    id: string;
    createdAt: string;
    modifiedAt: string;
    meta: CaseMeta;
    timeline: TimelineEntry[];
    iocs: Ioc[];
    entities: Entity[];
    artifacts: Artifact[];
}

interface CaseMeta {
    title: string;
    summary: string;
    severity: Severity;
    
}
