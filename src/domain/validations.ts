import { CapTableState, OptionGrant, StakeholderRole, StakeholderType } from '../types/capTable';
import { isFutureDate, isValidISODate } from '../utils/dates';
import { formatINR, formatShares } from '../utils/currency';
import { checkAuthorizedCapital, getOutstandingOptions } from './capTableCalculations';

export type FieldErrors = Record<string, string>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isPositiveWholeNumber(val: number): boolean {
  return Number.isFinite(val) && Number.isInteger(val) && val > 0;
}

export function isNonNegativeWholeNumber(val: number): boolean {
  return Number.isFinite(val) && Number.isInteger(val) && val >= 0;
}

export interface StakeholderFormValues {
  stakeholderType: StakeholderType;
  legalName: string;
  email: string;
  role: StakeholderRole;
}

export function validateStakeholderForm(values: StakeholderFormValues): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.legalName.trim()) {
    errors.legalName = 'Enter a stakeholder name.';
  } else if (values.legalName.trim().length < 2) {
    errors.legalName = 'Stakeholder name must be at least 2 characters.';
  }

  if (values.email.trim() && !EMAIL_REGEX.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.stakeholderType) {
    errors.stakeholderType = 'Select a stakeholder type.';
  }

  if (!values.role) {
    errors.role = 'Select a stakeholder role.';
  }

  return errors;
}

export interface ShareIssueFormValues {
  shareClassId: string;
  quantityRaw: string;
  issueDate: string;
  faceValueRaw: string;
  issuePriceRaw: string;
}

export function parseWholeNumberStrict(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return null;
  if (!/^-?\d+$/.test(cleaned)) return NaN;
  const num = Number(cleaned);
  return Number.isSafeInteger(num) ? num : NaN;
}

export function parseDecimalStrict(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return null;
  if (!/^-?\d+(\.\d{1,4})?$/.test(cleaned)) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

export function validateShareIssueForm(
  values: ShareIssueFormValues,
  state: CapTableState
): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.shareClassId || !state.shareClasses.some((c) => c.shareClassId === values.shareClassId)) {
    errors.shareClassId = 'Select a valid share class.';
  }

  const quantity = parseWholeNumberStrict(values.quantityRaw);
  if (quantity === null || Number.isNaN(quantity) || !isPositiveWholeNumber(quantity)) {
    errors.quantity = 'Enter a positive whole number of shares.';
  }

  if (!values.issueDate.trim()) {
    errors.issueDate = 'Select an issue date.';
  } else if (!isValidISODate(values.issueDate)) {
    errors.issueDate = 'Enter a valid date (YYYY-MM-DD).';
  } else if (isFutureDate(values.issueDate)) {
    errors.issueDate = 'Issue date cannot be in the future for a completed issuance.';
  }

  const faceValue = parseDecimalStrict(values.faceValueRaw);
  if (faceValue === null || Number.isNaN(faceValue) || faceValue <= 0) {
    errors.faceValue = 'Enter a positive face value per share.';
  }

  const issuePrice = parseDecimalStrict(values.issuePriceRaw);
  if (issuePrice === null || Number.isNaN(issuePrice) || issuePrice < 0) {
    errors.issuePrice = 'Enter a valid non-negative issue price per share.';
  } else if (
    faceValue !== null &&
    !Number.isNaN(faceValue) &&
    faceValue > 0 &&
    issuePrice < faceValue
  ) {
    errors.issuePrice = 'Issue price cannot be below face value in this demo.';
  }

  if (
    quantity !== null &&
    !Number.isNaN(quantity) &&
    quantity > 0 &&
    faceValue !== null &&
    !Number.isNaN(faceValue) &&
    faceValue > 0
  ) {
    const check = checkAuthorizedCapital(
      state.company.authorizedShareCapital,
      state.shareIssues,
      quantity,
      faceValue
    );
    if (!check.allowed) {
      errors.authorizedCapital = `Projected nominal capital (${formatINR(check.projectedNominalCapital)}) exceeds configured authorized capital (${formatINR(check.authorizedCapital)}) by ${formatINR(check.exceedsBy)}.`;
    }
  }

  return errors;
}

export interface OptionGrantFormValues {
  shareClassId: string;
  poolId: string; // '' means unpooled
  grantDate: string;
  grantedQuantityRaw: string;
  vestedQuantityRaw: string;
  exercisePriceRaw: string;
}

export function validateOptionGrantForm(
  values: OptionGrantFormValues,
  state: CapTableState
): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.shareClassId || !state.shareClasses.some((c) => c.shareClassId === values.shareClassId)) {
    errors.shareClassId = 'Select an underlying share class.';
  }

  if (values.poolId && !state.esopPools.some((p) => p.poolId === values.poolId)) {
    errors.poolId = 'Select a valid ESOP pool.';
  }

  if (!values.grantDate.trim()) {
    errors.grantDate = 'Select a grant date.';
  } else if (!isValidISODate(values.grantDate)) {
    errors.grantDate = 'Enter a valid grant date (YYYY-MM-DD).';
  }

  const granted = parseWholeNumberStrict(values.grantedQuantityRaw);
  if (granted === null || Number.isNaN(granted) || !isPositiveWholeNumber(granted)) {
    errors.grantedQuantity = 'Enter a positive whole number of options.';
  }

  const vested = parseWholeNumberStrict(values.vestedQuantityRaw);
  if (vested === null || Number.isNaN(vested) || !isNonNegativeWholeNumber(vested)) {
    errors.vestedQuantity = 'Enter a whole number of vested options (0 or greater).';
  } else if (granted !== null && !Number.isNaN(granted) && vested > granted) {
    errors.vestedQuantity = `Vested quantity cannot exceed granted quantity (${formatShares(granted)}).`;
  }

  const exercisePrice = parseDecimalStrict(values.exercisePriceRaw);
  if (exercisePrice === null || Number.isNaN(exercisePrice) || exercisePrice < 0) {
    errors.exercisePrice = 'Enter a valid non-negative exercise price per share.';
  }

  return errors;
}

export function validateExerciseOptions(grant: OptionGrant, quantityRaw: string): FieldErrors {
  const errors: FieldErrors = {};
  const qty = parseWholeNumberStrict(quantityRaw);

  if (qty === null || Number.isNaN(qty) || !isPositiveWholeNumber(qty)) {
    errors.quantity = 'Enter a positive whole number of options to exercise.';
    return errors;
  }

  if (qty > grant.vestedOutstandingQuantity) {
    errors.quantity = `Cannot exercise ${formatShares(qty)} options. Only ${formatShares(grant.vestedOutstandingQuantity)} vested options are available.`;
  }

  return errors;
}

export function validateCancelOptions(
  grant: OptionGrant,
  quantityRaw: string,
  reason: string
): FieldErrors {
  const errors: FieldErrors = {};
  const outstanding = getOutstandingOptions(grant);
  const qty = parseWholeNumberStrict(quantityRaw);

  if (qty === null || Number.isNaN(qty) || !isPositiveWholeNumber(qty)) {
    errors.quantity = 'Enter a positive whole number of options to cancel.';
  } else if (qty > outstanding) {
    errors.quantity = `Cannot cancel ${formatShares(qty)} options. Only ${formatShares(outstanding)} options are outstanding.`;
  }

  if (!reason.trim()) {
    errors.reason = 'Provide a reason for cancelling options.';
  }

  return errors;
}

export function validateCompanySettings(
  companyName: string,
  authorizedCapitalRaw: string
): FieldErrors {
  const errors: FieldErrors = {};

  if (!companyName.trim()) {
    errors.companyName = 'Enter a company name.';
  }

  const cap = parseDecimalStrict(authorizedCapitalRaw);
  if (cap === null || Number.isNaN(cap) || cap <= 0) {
    errors.authorizedShareCapital = 'Enter a positive authorized nominal share capital amount.';
  }

  return errors;
}
