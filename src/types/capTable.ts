export type StakeholderType = 'individual' | 'organization';

export type StakeholderRole =
  | 'founder'
  | 'angel_investor'
  | 'vc'
  | 'employee'
  | 'advisor'
  | 'other';

export type ShareClassType = 'common' | 'preferred';
export type RecordStatus = 'active' | 'voided';
export type OptionStatus = 'active' | 'fully_exercised' | 'cancelled';

export type LedgerStatus =
  | 'draft'
  | 'incomplete'
  | 'reconciliation_pending'
  | 'reconciled';

export type RecordSource = 'manual' | 'csv';
export type AuditSource = 'manual' | 'csv' | 'system';
export type OwnershipView = 'basic' | 'fully_diluted';

export interface QuickSetupEstimateRow {
  label: string;
  role: StakeholderRole | 'esop_pool';
  estimatedPct: number;
}

export interface Company {
  companyId: string;
  companyName: string;
  jurisdiction: string;
  currency: 'INR';
  authorizedShareCapital: number; // INR nominal capital, stored in rupees
  ledgerStatus: LedgerStatus;
  quickSetupEstimate?: QuickSetupEstimateRow[];
}

export interface Stakeholder {
  stakeholderId: string;
  externalId?: string;
  companyId: string;
  stakeholderType: StakeholderType;
  legalName: string;
  email?: string;
  role: StakeholderRole;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface ShareClass {
  shareClassId: string;
  companyId: string;
  className: string;
  classType: ShareClassType;
  faceValuePerShare: number;
  ownershipUnitRatio: 1;
  isActive: boolean;
}

export interface ShareIssue {
  shareIssueId: string;
  externalId?: string;
  importBatchId?: string;
  companyId: string;
  stakeholderId: string;
  shareClassId: string;
  quantity: number;
  issueDate: string; // YYYY-MM-DD
  faceValuePerShare: number;
  issuePricePerShare: number;
  status: RecordStatus;
  source: RecordSource;
  fromOptionGrantId?: string;
  notes?: string;
  createdAt: string;
}

export interface OptionGrant {
  optionGrantId: string;
  externalId?: string;
  importBatchId?: string;
  companyId: string;
  stakeholderId: string;
  shareClassId: string;
  poolId?: string;
  grantDate: string; // YYYY-MM-DD
  grantedQuantity: number;
  exercisedQuantity: number;
  cancelledQuantity: number;
  vestedOutstandingQuantity: number;
  exercisePricePerShare: number;
  status: OptionStatus;
  source: RecordSource;
  cancellationReason?: string;
  createdAt: string;
}

export interface ESOPPool {
  poolId: string;
  companyId: string;
  shareClassId: string;
  poolName: string;
  poolCapacity: number;
  status: 'active' | 'archived';
}

export interface UnsupportedRecord {
  recordId: string;
  instrumentType: string;
  holderName: string;
  description: string;
  source: RecordSource;
  createdAt: string;
}

export interface AuditEvent {
  auditEventId: string;
  companyId: string;
  actor: string;
  entityType:
    | 'Company'
    | 'Stakeholder'
    | 'ShareIssue'
    | 'OptionGrant'
    | 'ESOPPool'
    | 'ImportBatch'
    | 'System';
  entityId: string;
  entityName?: string;
  action: string;
  description: string;
  beforeState?: unknown;
  afterState?: unknown;
  createdAt: string;
  source: AuditSource;
}

export type ImportRecordType = 'SHARE_ISSUANCE' | 'OPTION_GRANT';

export interface ImportRowPayload {
  recordType: ImportRecordType;
  externalRecordId: string;
  stakeholderExternalId: string;
  stakeholderType: StakeholderType;
  name: string;
  email: string;
  role: StakeholderRole;
  shareClassName: string;
  quantity?: number;
  recordDate: string;
  faceValuePerShare?: number;
  issuePricePerShare?: number;
  exercisePricePerShare?: number;
  grantedQuantity?: number;
  exercisedQuantity?: number;
  cancelledQuantity?: number;
  vestedQuantity?: number;
  poolName?: string;
}

export interface ImportBatchRecordRef {
  entityType: 'Stakeholder' | 'ShareIssue' | 'OptionGrant';
  entityId: string;
  externalId?: string;
  payloadHash?: string;
}

export interface ImportBatch {
  batchId: string;
  companyId: string;
  fileName: string;
  uploadedBy: string;
  createdAt: string;
  stakeholdersDetected: number;
  stakeholdersCreated: number;
  recordsImported: number;
  shareIssuesCreated: number;
  optionGrantsCreated: number;
  duplicatesSkipped: number;
  warningsCount: number;
  status: 'completed' | 'reversed';
  reversedAt?: string;
  createdStakeholderIds: string[];
  createdShareIssueIds: string[];
  createdOptionGrantIds: string[];
  externalPayloadHashes: Record<string, string>;
  summaryNotes?: string;
}

export interface CapTableState {
  version: number;
  company: Company;
  shareClasses: ShareClass[];
  stakeholders: Stakeholder[];
  shareIssues: ShareIssue[];
  optionGrants: OptionGrant[];
  esopPools: ESOPPool[];
  unsupportedRecords: UnsupportedRecord[];
  importBatches: ImportBatch[];
  auditEvents: AuditEvent[];
  lastSavedAt: string;
}

export const ROLE_LABELS: Record<StakeholderRole, string> = {
  founder: 'Founder',
  angel_investor: 'Angel Investor',
  vc: 'VC',
  employee: 'Employee',
  advisor: 'Advisor',
  other: 'Other',
};

export const STAKEHOLDER_TYPE_LABELS: Record<StakeholderType, string> = {
  individual: 'Individual',
  organization: 'Organization',
};
