import { AuditEvent, AuditSource } from '../types/capTable';
import { DEMO_ACTOR, DEMO_COMPANY_ID } from '../data/seedData';
import { generateId } from '../utils/ids';

interface CreateAuditParams {
  companyId?: string;
  actor?: string;
  entityType: AuditEvent['entityType'];
  entityId: string;
  entityName?: string;
  action: string;
  description: string;
  beforeState?: unknown;
  afterState?: unknown;
  source?: AuditSource;
}

export function createAuditEvent(params: CreateAuditParams): AuditEvent {
  return {
    auditEventId: generateId('audit'),
    companyId: params.companyId ?? DEMO_COMPANY_ID,
    actor: params.actor ?? DEMO_ACTOR,
    entityType: params.entityType,
    entityId: params.entityId,
    entityName: params.entityName,
    action: params.action,
    description: params.description,
    beforeState: params.beforeState,
    afterState: params.afterState,
    createdAt: new Date().toISOString(),
    source: params.source ?? 'manual',
  };
}
