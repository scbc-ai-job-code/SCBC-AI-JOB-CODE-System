// CRG (Company Limited by Guarantee) module constants. Single source of truth for statuses, documents, locations and steps.
export const MODULE_CODE = 'CRG';
export const COLLECTION = 'crg_applications';
export const CRG_BASE = '/crg'; // the path where CRGRoutes is mounted in your router
export const ROLES = Object.freeze({ STAFF: 'staff', ADMIN: 'admin' });

export const STATUS = Object.freeze({
  DRAFT: 'Draft',
  PENDING: 'Pending Verification',
  CORRECTION: 'Correction Required',
  READY: 'Ready for eROC Submission',
  SUBMITTED: 'Submitted to eROC',
  PENDING_BO: 'Pending BO Submission',
  COMPLETED: 'Completed',
});
export const STATUS_LIST = Object.values(STATUS);
export const EDITABLE_STATUSES = [STATUS.DRAFT, STATUS.CORRECTION]; // staff may edit the form only in these

// Bootstrap 5 badge colours (same classes the CRP module uses)
export const STATUS_BADGE = Object.freeze({
  [STATUS.DRAFT]: 'secondary',
  [STATUS.PENDING]: 'warning text-dark',
  [STATUS.CORRECTION]: 'danger',
  [STATUS.READY]: 'info text-dark',
  [STATUS.SUBMITTED]: 'primary',
  [STATUS.PENDING_BO]: 'primary',
  [STATUS.COMPLETED]: 'success',
});

export const PAYMENT_STATUS = ['Unpaid', 'Partial', 'Paid'];
export const PAYMENT_BADGE = { Unpaid: 'secondary', Partial: 'warning text-dark', Paid: 'success' };

export const DOC_TYPES = [
  { key: 'nicPassport', label: 'NIC / Passport Copies', multiple: true },
  { key: 'form5', label: 'Signed Form 5', multiple: false },
  { key: 'form18', label: 'Signed Form 18', multiple: false },
  { key: 'form19', label: 'Signed Form 19', multiple: false },
  { key: 'aoa', label: 'Articles of Association (AOA)', multiple: false },
  { key: 'nameApproval', label: 'Name Approval Letter', multiple: false },
];

export const STEPS = [
  { n: 1, title: 'Company & Client' },
  { n: 2, title: 'Members' },
  { n: 3, title: 'Directors & Secretary' },
  { n: 4, title: 'Beneficial Owners' },
  { n: 5, title: 'Documents' },
  { n: 6, title: 'Fee & Payment' },
];

// Sri Lanka's 9 provinces and 25 districts (used in Step 1 Registered Address)
export const DISTRICTS_BY_PROVINCE = Object.freeze({
  Western: ['Colombo', 'Gampaha', 'Kalutara'],
  Central: ['Kandy', 'Matale', 'Nuwara Eliya'],
  Southern: ['Galle', 'Matara', 'Hambantota'],
  Northern: ['Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya'],
  Eastern: ['Ampara', 'Batticaloa', 'Trincomalee'],
  'North Western': ['Kurunegala', 'Puttalam'],
  'North Central': ['Anuradhapura', 'Polonnaruwa'],
  Uva: ['Badulla', 'Monaragala'],
  Sabaragamuwa: ['Ratnapura', 'Kegalle'],
});
export const PROVINCES = Object.keys(DISTRICTS_BY_PROVINCE);
export const DISTRICTS = Object.values(DISTRICTS_BY_PROVINCE).flat();

// Business minimums (change here only)
export const LIMITS = Object.freeze({
  MIN_MEMBERS: 1,
  MIN_DIRECTORS: 1,
  MIN_BO: 1,
  MIN_REMARKS_LENGTH: 5,
  MAX_FILE_MB: 10,
  ALLOWED_MIME: ['application/pdf', 'image/jpeg', 'image/png'],
});
