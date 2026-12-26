import {
  CapTableState,
  ImportRowPayload,
  OptionGrant,
  ShareIssue,
  Stakeholder,
  StakeholderRole,
  StakeholderType,
} from '../types/capTable';
import { CSV_HEADER } from '../data/seedData';
import { isValidISODate } from '../utils/dates';
import { hashPayload } from '../utils/ids';
import {
  calculateCapTable,
  CapTableSummary,
  checkAuthorizedCapital,
} from './capTableCalculations';
import {
  isNonNegativeWholeNumber,
  isPositiveWholeNumber,
  parseDecimalStrict,
  parseWholeNumberStrict,
} from './validations';
import { formatINR, formatShares } from '../utils/currency';

export const EXPECTED_HEADERS = CSV_HEADER.split(',');
export const MAX_CSV_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_CSV_ROWS = 5000;

export type ImportIssueSeverity = 'error' | 'warning' | 'duplicate';

export interface ImportRowIssue {
  rowNumber: number; // 1-indexed data row (header is line 1, first data row is line 2)
  name: string;
  recordType: string;
  field: string;
  message: string;
  severity: ImportIssueSeverity;
}

export interface ParsedImportRow {
  rowNumber: number;
  raw: Record<string, string>;
  payload?: ImportRowPayload;
  payloadHash?: string;
  status: 'valid' | 'warning' | 'duplicate' | 'error';
  issues: ImportRowIssue[];
}

export interface ImportPreviewSummary {
  stakeholdersToCreate: Array<{ name: string; role: StakeholderRole; email: string; type: StakeholderType }>;
  existingStakeholdersMatched: Array<{ name: string; stakeholderId: string }>;
  shareIssuesToAdd: number;
  optionGrantsToAdd: number;
  proposedIssuedShares: number;
  proposedOutstandingOptions: number;
  proposedUnallocatedPool: number;
  projectedBasicDenominator: number;
  projectedFullyDilutedDenominator: number;
  projectedSummary: CapTableSummary;
  authorizedCapitalCheck: ReturnType<typeof checkAuthorizedCapital>;
}

export interface ImportAnalysisResult {
  fileName: string;
  headerValid: boolean;
  missingHeaders: string[];
  totalRows: number;
  validRowsCount: number;
  errorRowsCount: number;
  warningRowsCount: number;
  duplicateRowsCount: number;
  canProceedToPreview: boolean;
  canConfirm: boolean;
  rows: ParsedImportRow[];
  issues: ImportRowIssue[];
  preview?: ImportPreviewSummary;
}

/**
 * RFC 4180 compliant CSV parser handling quoted fields, escaped quotes,
 * commas inside quotes, CRLF/LF newlines, and UTF-8 BOM.
 */
export function parseCSVMatrix(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  // Drop completely empty trailing lines
  return rows.filter((row) => row.some((cell) => cell.length > 0));
}

function normalizeRole(raw: string): StakeholderRole | null {
  const val = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const map: Record<string, StakeholderRole> = {
    founder: 'founder',
    angel: 'angel_investor',
    angel_investor: 'angel_investor',
    vc: 'vc',
    venture_capital: 'vc',
    employee: 'employee',
    advisor: 'advisor',
    other: 'other',
  };
  return map[val] ?? null;
}

function normalizeStakeholderType(raw: string): StakeholderType | null {
  const val = raw.trim().toLowerCase();
  if (val === 'individual') return 'individual';
  if (val === 'organization' || val === 'organisation' || val === 'entity') return 'organization';
  return null;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function collectExistingExternalHashes(state: CapTableState): Record<string, string> {
  const hashes: Record<string, string> = {};
  for (const batch of state.importBatches) {
    if (batch.status === 'reversed') continue;
    Object.assign(hashes, batch.externalPayloadHashes);
  }
  return hashes;
}

export function analyzeImportCSV(
  csvText: string,
  fileName: string,
  state: CapTableState
): ImportAnalysisResult {
  const matrix = parseCSVMatrix(csvText);

  if (matrix.length === 0) {
    return {
      fileName,
      headerValid: false,
      missingHeaders: EXPECTED_HEADERS,
      totalRows: 0,
      validRowsCount: 0,
      errorRowsCount: 0,
      warningRowsCount: 0,
      duplicateRowsCount: 0,
      canProceedToPreview: false,
      canConfirm: false,
      rows: [],
      issues: [
        {
          rowNumber: 1,
          name: '—',
          recordType: '—',
          field: 'File',
          message: 'CSV file is empty. Include the template header and at least one data row.',
          severity: 'error',
        },
      ],
    };
  }

  const headerRow = matrix[0].map((h) => h.trim());
  const missingHeaders = EXPECTED_HEADERS.filter((req) => !headerRow.includes(req));

  if (missingHeaders.length > 0) {
    return {
      fileName,
      headerValid: false,
      missingHeaders,
      totalRows: Math.max(0, matrix.length - 1),
      validRowsCount: 0,
      errorRowsCount: missingHeaders.length,
      warningRowsCount: 0,
      duplicateRowsCount: 0,
      canProceedToPreview: false,
      canConfirm: false,
      rows: [],
      issues: missingHeaders.map((hdr) => ({
        rowNumber: 1,
        name: '—',
        recordType: '—',
        field: hdr,
        message: `Required header "${hdr}" is missing from the CSV file.`,
        severity: 'error' as const,
      })),
    };
  }

  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_CSV_ROWS) {
    return {
      fileName,
      headerValid: true,
      missingHeaders: [],
      totalRows: dataRows.length,
      validRowsCount: 0,
      errorRowsCount: 1,
      warningRowsCount: 0,
      duplicateRowsCount: 0,
      canProceedToPreview: false,
      canConfirm: false,
      rows: [],
      issues: [
        {
          rowNumber: 1,
          name: '—',
          recordType: '—',
          field: 'Row count',
          message: `CSV has ${formatShares(dataRows.length)} rows, exceeding the maximum of ${formatShares(MAX_CSV_ROWS)} rows.`,
          severity: 'error',
        },
      ],
    };
  }

  const existingHashes = collectExistingExternalHashes(state);
  const seenFileExternalIds = new Map<string, string>();
  const currentSummary = calculateCapTable(state);
  const poolCommittedTracker = new Map<string, number>();

  for (const ps of currentSummary.poolSummaries) {
    poolCommittedTracker.set(
      ps.pool.poolId,
      ps.outstandingGrants + ps.exercisedFromPool
    );
  }

  const parsedRows: ParsedImportRow[] = [];
  const allIssues: ImportRowIssue[] = [];

  dataRows.forEach((cells, index) => {
    const rowNumber = index + 2; // Line number in CSV (1 = header)
    const raw: Record<string, string> = {};
    headerRow.forEach((col, ci) => {
      raw[col] = (cells[ci] ?? '').trim();
    });

    const issues: ImportRowIssue[] = [];
    const name = raw.Name || '—';
    const recordTypeRaw = raw.Record_Type.toUpperCase();

    if (recordTypeRaw !== 'SHARE_ISSUANCE' && recordTypeRaw !== 'OPTION_GRANT') {
      issues.push({
        rowNumber,
        name,
        recordType: raw.Record_Type || '—',
        field: 'Record_Type',
        message: `Unsupported Record_Type "${raw.Record_Type || '(empty)'}". Expected SHARE_ISSUANCE or OPTION_GRANT.`,
        severity: 'error',
      });
    }

    const externalRecordId = raw.External_Record_ID;
    if (!externalRecordId) {
      issues.push({
        rowNumber,
        name,
        recordType: recordTypeRaw || '—',
        field: 'External_Record_ID',
        message: 'External_Record_ID is required to support idempotent re-imports.',
        severity: 'error',
      });
    }

    if (!raw.Name) {
      issues.push({
        rowNumber,
        name,
        recordType: recordTypeRaw || '—',
        field: 'Name',
        message: 'Enter a stakeholder name.',
        severity: 'error',
      });
    }

    if (raw.Email && !EMAIL_REGEX.test(raw.Email)) {
      issues.push({
        rowNumber,
        name,
        recordType: recordTypeRaw || '—',
        field: 'Email',
        message: `Invalid email format "${raw.Email}".`,
        severity: 'error',
      });
    }

    const stakeholderType = normalizeStakeholderType(raw.Stakeholder_Type);
    if (!stakeholderType) {
      issues.push({
        rowNumber,
        name,
        recordType: recordTypeRaw || '—',
        field: 'Stakeholder_Type',
        message: `Invalid Stakeholder_Type "${raw.Stakeholder_Type}". Use individual or organization.`,
        severity: 'error',
      });
    }

    const role = normalizeRole(raw.Role);
    if (!role) {
      issues.push({
        rowNumber,
        name,
        recordType: recordTypeRaw || '—',
        field: 'Role',
        message: `Unknown Role "${raw.Role}". Use founder, angel_investor, vc, employee, advisor, or other.`,
        severity: 'error',
      });
    }

    const shareClass = state.shareClasses.find(
      (sc) => sc.className.toLowerCase() === raw.Share_Class.toLowerCase()
    );
    if (!shareClass) {
      issues.push({
        rowNumber,
        name,
        recordType: recordTypeRaw || '—',
        field: 'Share_Class',
        message: `Unknown share class "${raw.Share_Class || '(empty)'}". Available: ${state.shareClasses.map((s) => s.className).join(', ')}.`,
        severity: 'error',
      });
    }

    if (!raw.Record_Date || !isValidISODate(raw.Record_Date)) {
      issues.push({
        rowNumber,
        name,
        recordType: recordTypeRaw || '—',
        field: 'Record_Date',
        message: `Invalid Record_Date "${raw.Record_Date || '(empty)'}". Use YYYY-MM-DD.`,
        severity: 'error',
      });
    }

    let payload: ImportRowPayload | undefined;

    if (recordTypeRaw === 'SHARE_ISSUANCE') {
      const qty = parseWholeNumberStrict(raw.Quantity);
      if (qty === null || Number.isNaN(qty) || !isPositiveWholeNumber(qty)) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Quantity',
          message: 'Quantity must be a positive whole number.',
          severity: 'error',
        });
      }

      const fv = parseDecimalStrict(raw.Face_Value_Per_Share);
      if (fv === null || Number.isNaN(fv) || fv <= 0) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Face_Value_Per_Share',
          message: 'Face_Value_Per_Share must be a positive number.',
          severity: 'error',
        });
      }

      const ip = parseDecimalStrict(raw.Issue_Price_Per_Share);
      if (ip === null || Number.isNaN(ip) || ip < 0) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Issue_Price_Per_Share',
          message: 'Issue_Price_Per_Share must be a non-negative number.',
          severity: 'error',
        });
      } else if (fv !== null && !Number.isNaN(fv) && ip < fv) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Issue_Price_Per_Share',
          message: 'Issue_Price_Per_Share cannot be less than Face_Value_Per_Share.',
          severity: 'error',
        });
      }

      if (!issues.some((i) => i.severity === 'error') && stakeholderType && role && shareClass && qty && fv && ip !== null) {
        payload = {
          recordType: 'SHARE_ISSUANCE',
          externalRecordId,
          stakeholderExternalId: raw.Stakeholder_External_ID,
          stakeholderType,
          name: raw.Name,
          email: raw.Email,
          role,
          shareClassName: shareClass.className,
          quantity: qty,
          recordDate: raw.Record_Date,
          faceValuePerShare: fv,
          issuePricePerShare: ip,
        };
      }
    } else if (recordTypeRaw === 'OPTION_GRANT') {
      const granted = parseWholeNumberStrict(raw.Granted_Quantity);
      const exercised = raw.Exercised_Quantity ? parseWholeNumberStrict(raw.Exercised_Quantity) : 0;
      const cancelled = raw.Cancelled_Quantity ? parseWholeNumberStrict(raw.Cancelled_Quantity) : 0;
      const vested = raw.Vested_Quantity ? parseWholeNumberStrict(raw.Vested_Quantity) : 0;
      const exPrice = parseDecimalStrict(raw.Exercise_Price_Per_Share);

      if (granted === null || Number.isNaN(granted) || !isPositiveWholeNumber(granted)) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Granted_Quantity',
          message: 'Granted_Quantity must be a positive whole number.',
          severity: 'error',
        });
      }

      if (exercised === null || Number.isNaN(exercised) || !isNonNegativeWholeNumber(exercised)) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Exercised_Quantity',
          message: 'Exercised_Quantity must be a non-negative whole number.',
          severity: 'error',
        });
      }

      if (cancelled === null || Number.isNaN(cancelled) || !isNonNegativeWholeNumber(cancelled)) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Cancelled_Quantity',
          message: 'Cancelled_Quantity must be a non-negative whole number.',
          severity: 'error',
        });
      }

      if (vested === null || Number.isNaN(vested) || !isNonNegativeWholeNumber(vested)) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Vested_Quantity',
          message: 'Vested_Quantity must be a non-negative whole number.',
          severity: 'error',
        });
      }

      if (exPrice === null || Number.isNaN(exPrice) || exPrice < 0) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Exercise_Price_Per_Share',
          message: 'Exercise_Price_Per_Share must be a non-negative number.',
          severity: 'error',
        });
      }

      if (
        granted !== null &&
        !Number.isNaN(granted) &&
        exercised !== null &&
        !Number.isNaN(exercised) &&
        cancelled !== null &&
        !Number.isNaN(cancelled) &&
        vested !== null &&
        !Number.isNaN(vested)
      ) {
        const outstanding = granted - exercised - cancelled;
        if (outstanding < 0) {
          issues.push({
            rowNumber,
            name,
            recordType: recordTypeRaw,
            field: 'Exercised_Quantity / Cancelled_Quantity',
            message: 'Exercised + Cancelled options cannot exceed Granted quantity.',
            severity: 'error',
          });
        } else if (vested > outstanding) {
          issues.push({
            rowNumber,
            name,
            recordType: recordTypeRaw,
            field: 'Vested_Quantity',
            message: `Vested quantity (${formatShares(vested)}) cannot exceed outstanding options (${formatShares(outstanding)}).`,
            severity: 'error',
          });
        }
      }

      const pool = raw.Pool_Name
        ? state.esopPools.find((p) => p.poolName.toLowerCase() === raw.Pool_Name.toLowerCase())
        : undefined;

      if (raw.Pool_Name && !pool) {
        issues.push({
          rowNumber,
          name,
          recordType: recordTypeRaw,
          field: 'Pool_Name',
          message: `Unknown ESOP pool "${raw.Pool_Name}". Available: ${state.esopPools.map((p) => p.poolName).join(', ')}.`,
          severity: 'error',
        });
      }

      if (
        !issues.some((i) => i.severity === 'error') &&
        stakeholderType &&
        role &&
        shareClass &&
        granted &&
        exercised !== null &&
        cancelled !== null &&
        vested !== null &&
        exPrice !== null
      ) {
        payload = {
          recordType: 'OPTION_GRANT',
          externalRecordId,
          stakeholderExternalId: raw.Stakeholder_External_ID,
          stakeholderType,
          name: raw.Name,
          email: raw.Email,
          role,
          shareClassName: shareClass.className,
          recordDate: raw.Record_Date,
          exercisePricePerShare: exPrice,
          grantedQuantity: granted,
          exercisedQuantity: exercised,
          cancelledQuantity: cancelled,
          vestedQuantity: vested,
          poolName: pool?.poolName ?? '',
        };
      }
    }

    let payloadHash: string | undefined;
    let isDuplicate = false;

    if (payload) {
      payloadHash = hashPayload(payload);

      // Check existing imported batches
      if (externalRecordId in existingHashes) {
        if (existingHashes[externalRecordId] === payloadHash) {
          isDuplicate = true;
          issues.push({
            rowNumber,
            name,
            recordType: payload.recordType,
            field: 'External_Record_ID',
            message: `Already imported with identical payload (${externalRecordId}). Will be skipped.`,
            severity: 'duplicate',
          });
        } else {
          issues.push({
            rowNumber,
            name,
            recordType: payload.recordType,
            field: 'External_Record_ID',
            message: `Conflict: "${externalRecordId}" was previously imported with different data.`,
            severity: 'error',
          });
        }
      } else if (seenFileExternalIds.has(externalRecordId)) {
        if (seenFileExternalIds.get(externalRecordId) === payloadHash) {
          isDuplicate = true;
          issues.push({
            rowNumber,
            name,
            recordType: payload.recordType,
            field: 'External_Record_ID',
            message: `Duplicate row within this CSV (${externalRecordId}). Will be skipped.`,
            severity: 'duplicate',
          });
        } else {
          issues.push({
            rowNumber,
            name,
            recordType: payload.recordType,
            field: 'External_Record_ID',
            message: `Conflict within this CSV: "${externalRecordId}" appears multiple times with different values.`,
            severity: 'error',
          });
        }
      } else {
        seenFileExternalIds.set(externalRecordId, payloadHash);
      }

      // Pool over-allocation warning for non-duplicate option grants
      if (
        !isDuplicate &&
        !issues.some((i) => i.severity === 'error') &&
        payload.recordType === 'OPTION_GRANT' &&
        payload.poolName
      ) {
        const pool = state.esopPools.find(
          (p) => p.poolName.toLowerCase() === payload!.poolName!.toLowerCase()
        );
        if (pool) {
          const prev = poolCommittedTracker.get(pool.poolId) ?? 0;
          const addedCommitted = (payload.grantedQuantity ?? 0) - (payload.cancelledQuantity ?? 0);
          const next = prev + addedCommitted;
          poolCommittedTracker.set(pool.poolId, next);
          if (next > pool.poolCapacity) {
            issues.push({
              rowNumber,
              name,
              recordType: payload.recordType,
              field: 'Pool_Name',
              message: `${pool.poolName} will be over-allocated by ${formatShares(next - pool.poolCapacity)} options. Allowed with warning.`,
              severity: 'warning',
            });
          }
        }
      }
    }

    allIssues.push(...issues);

    const hasError = issues.some((i) => i.severity === 'error');
    const hasWarning = issues.some((i) => i.severity === 'warning');

    const status: ParsedImportRow['status'] = hasError
      ? 'error'
      : isDuplicate
        ? 'duplicate'
        : hasWarning
          ? 'warning'
          : 'valid';

    parsedRows.push({
      rowNumber,
      raw,
      payload,
      payloadHash,
      status,
      issues,
    });
  });

  // Build projected state for non-duplicate valid/warning rows
  const activeRows = parsedRows.filter(
    (r) => (r.status === 'valid' || r.status === 'warning') && r.payload
  );

  // Check aggregate authorized capital impact across all share issuances in this CSV
  let proposedIssueNominal = 0;
  let proposedIssueQty = 0;
  for (const r of activeRows) {
    if (r.payload?.recordType === 'SHARE_ISSUANCE') {
      proposedIssueQty += r.payload.quantity ?? 0;
      proposedIssueNominal += (r.payload.quantity ?? 0) * (r.payload.faceValuePerShare ?? 0);
    }
  }

  const authorizedCapitalCheck = checkAuthorizedCapital(
    state.company.authorizedShareCapital,
    state.shareIssues,
    proposedIssueQty,
    proposedIssueQty > 0 ? proposedIssueNominal / proposedIssueQty : 0
  );

  if (proposedIssueQty > 0 && !authorizedCapitalCheck.allowed) {
    allIssues.push({
      rowNumber: 0,
      name: 'Batch Total',
      recordType: 'SHARE_ISSUANCE',
      field: 'Authorized Capital',
      message: `Combined nominal value of imported share issues (${formatINR(authorizedCapitalCheck.proposedNominalCapital)}) pushes total nominal capital to ${formatINR(authorizedCapitalCheck.projectedNominalCapital)}, exceeding authorized capital (${formatINR(authorizedCapitalCheck.authorizedCapital)}) by ${formatINR(authorizedCapitalCheck.exceedsBy)}.`,
      severity: 'error',
    });
  }

  const validRowsCount = parsedRows.filter((r) => r.status === 'valid').length;
  const warningRowsCount = parsedRows.filter((r) => r.status === 'warning').length;
  const duplicateRowsCount = parsedRows.filter((r) => r.status === 'duplicate').length;
  const errorRowsCount = parsedRows.filter((r) => r.status === 'error').length;

  const hasBlockingErrors =
    errorRowsCount > 0 || (proposedIssueQty > 0 && !authorizedCapitalCheck.allowed);

  // Compute simulated preview state without mutating live state
  let preview: ImportPreviewSummary | undefined;
  if (!hasBlockingErrors) {
    const simulated = simulateImportState(state, activeRows);
    const projectedSummary = calculateCapTable(simulated.nextState);
    preview = {
      stakeholdersToCreate: simulated.stakeholdersToCreate,
      existingStakeholdersMatched: simulated.existingStakeholdersMatched,
      shareIssuesToAdd: simulated.shareIssuesAdded,
      optionGrantsToAdd: simulated.optionGrantsAdded,
      proposedIssuedShares: projectedSummary.totalBasicShares,
      proposedOutstandingOptions: projectedSummary.totalOutstandingOptions,
      proposedUnallocatedPool: projectedSummary.totalUnallocatedESOP,
      projectedBasicDenominator: projectedSummary.totalBasicShares,
      projectedFullyDilutedDenominator: projectedSummary.fullyDilutedDenominator,
      projectedSummary,
      authorizedCapitalCheck,
    };
  }

  return {
    fileName,
    headerValid: true,
    missingHeaders: [],
    totalRows: parsedRows.length,
    validRowsCount,
    errorRowsCount,
    warningRowsCount,
    duplicateRowsCount,
    canProceedToPreview: !hasBlockingErrors && activeRows.length > 0,
    canConfirm: !hasBlockingErrors && activeRows.length > 0,
    rows: parsedRows,
    issues: allIssues,
    preview,
  };
}

export function findMatchingStakeholder(
  stakeholders: Stakeholder[],
  payload: ImportRowPayload
): Stakeholder | undefined {
  if (payload.stakeholderExternalId) {
    const byExt = stakeholders.find(
      (s) => s.externalId && s.externalId === payload.stakeholderExternalId
    );
    if (byExt) return byExt;
  }
  if (payload.email) {
    const byEmail = stakeholders.find(
      (s) => s.email && s.email.toLowerCase() === payload.email.toLowerCase()
    );
    if (byEmail) return byEmail;
  }
  return stakeholders.find(
    (s) => s.legalName.toLowerCase() === payload.name.toLowerCase()
  );
}

function simulateImportState(state: CapTableState, activeRows: ParsedImportRow[]) {
  const stakeholders: Stakeholder[] = [...state.stakeholders];
  const shareIssues: ShareIssue[] = [...state.shareIssues];
  const optionGrants: OptionGrant[] = [...state.optionGrants];

  const stakeholdersToCreate: Array<{
    name: string;
    role: StakeholderRole;
    email: string;
    type: StakeholderType;
  }> = [];
  const existingStakeholdersMatchedMap = new Map<string, string>();

  let shareIssuesAdded = 0;
  let optionGrantsAdded = 0;

  activeRows.forEach((row, idx) => {
    const p = row.payload!;
    let stakeholder = findMatchingStakeholder(stakeholders, p);
    if (!stakeholder) {
      stakeholder = {
        stakeholderId: `preview-st-${idx}`,
        externalId: p.stakeholderExternalId || undefined,
        companyId: state.company.companyId,
        stakeholderType: p.stakeholderType,
        legalName: p.name,
        email: p.email || undefined,
        role: p.role,
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      stakeholders.push(stakeholder);
      stakeholdersToCreate.push({
        name: p.name,
        role: p.role,
        email: p.email,
        type: p.stakeholderType,
      });
    } else if (!stakeholder.stakeholderId.startsWith('preview-st-')) {
      existingStakeholdersMatchedMap.set(stakeholder.stakeholderId, stakeholder.legalName);
    }

    const shareClass = state.shareClasses.find(
      (c) => c.className.toLowerCase() === p.shareClassName.toLowerCase()
    )!;

    if (p.recordType === 'SHARE_ISSUANCE') {
      shareIssues.push({
        shareIssueId: `preview-issue-${idx}`,
        externalId: p.externalRecordId,
        companyId: state.company.companyId,
        stakeholderId: stakeholder.stakeholderId,
        shareClassId: shareClass.shareClassId,
        quantity: p.quantity!,
        issueDate: p.recordDate,
        faceValuePerShare: p.faceValuePerShare!,
        issuePricePerShare: p.issuePricePerShare!,
        status: 'active',
        source: 'csv',
        createdAt: new Date().toISOString(),
      });
      shareIssuesAdded++;
    } else {
      const pool = p.poolName
        ? state.esopPools.find((pl) => pl.poolName.toLowerCase() === p.poolName!.toLowerCase())
        : undefined;
      const granted = p.grantedQuantity!;
      const exercised = p.exercisedQuantity ?? 0;
      const cancelled = p.cancelledQuantity ?? 0;
      const outstanding = Math.max(0, granted - exercised - cancelled);
      optionGrants.push({
        optionGrantId: `preview-grant-${idx}`,
        externalId: p.externalRecordId,
        companyId: state.company.companyId,
        stakeholderId: stakeholder.stakeholderId,
        shareClassId: shareClass.shareClassId,
        poolId: pool?.poolId,
        grantDate: p.recordDate,
        grantedQuantity: granted,
        exercisedQuantity: exercised,
        cancelledQuantity: cancelled,
        vestedOutstandingQuantity: p.vestedQuantity ?? 0,
        exercisePricePerShare: p.exercisePricePerShare!,
        status:
          outstanding === 0
            ? exercised > 0
              ? 'fully_exercised'
              : 'cancelled'
            : 'active',
        source: 'csv',
        createdAt: new Date().toISOString(),
      });
      optionGrantsAdded++;
    }
  });

  const nextState: CapTableState = {
    ...state,
    stakeholders,
    shareIssues,
    optionGrants,
  };

  return {
    nextState,
    stakeholdersToCreate,
    existingStakeholdersMatched: Array.from(existingStakeholdersMatchedMap.entries()).map(
      ([stakeholderId, name]) => ({ stakeholderId, name })
    ),
    shareIssuesAdded,
    optionGrantsAdded,
  };
}
