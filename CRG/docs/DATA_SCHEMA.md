# CRG data schema, roles and workflow

## Collections
| Path | Purpose |
|---|---|
| `users/{uid}` | Existing portal profile. Needs `role: 'staff' \| 'admin'` (and optional `displayName`). Written only by Admin SDK / console. |
| `crg_applications/{id}` | One CRG application (document below). |
| `crg_applications/{id}/history/{hid}` | Append-only status history (written in the same batch as every status change). |
| `counters/crg_{YYYY}` | `{ value }` for sequential refs `CRG-2026-00001`. |
| Storage `crg/{id}/{docType}/{file}` | Uploaded documents (PDF/JPG/PNG, max 10 MB). |

## `crg_applications` document
```
refNo, status, createdBy (uid), createdByName, createdAt, updatedAt, updatedBy, submittedAt
client:            { name, idNo, phone, email }
company:           { names: { primary, alt1, alt2 }, objectives, registeredAddress, district, province }
members:           [ { name, idNo, address, phone, guaranteeAmount } ]
directors:         [ { name, idNo, address, email, phone, consent } ]
secretary:         { name, regNo, address, contact }
beneficialOwners:  [ { name, idNo, nationality, address, natureOfControl } ]
documents:         { nicPassport|form5|form18|form19|aoa|nameApproval: [ { name, path, url, size, contentType, uploadedAt, uploadedBy } ] }
fees:              { governmentFee, serviceFee, total }          // total is recalculated by the app
payment:           { status: Unpaid|Partial|Paid, date, receiptNo }
correctionRemarks, verifiedBy, verifiedByName, verifiedAt        // set by Admin
erocReferenceNo, erocSubmittedDate                               // staff: Ready -> Submitted to eROC
companyRegNo                                                     // staff: Submitted -> Pending BO Submission
boReferenceNo, boSubmittedDate                                   // staff: Pending BO -> Completed
```

## Status workflow (enforced in `utils/workflow.js` AND `firestore.rules`)
| From | To | Who | Required |
|---|---|---|---|
| (new) | Draft | Staff | created in own name |
| Draft / Correction Required | Pending Verification | Staff (owner) | all steps valid, all 6 document types |
| Pending Verification | Correction Required | Admin | `correctionRemarks` (min 5 chars) |
| Pending Verification | Ready for eROC Submission | Admin | both verification boxes ticked |
| Ready for eROC Submission | Submitted to eROC | Staff (owner) | `erocReferenceNo`, `erocSubmittedDate` |
| Submitted to eROC | Pending BO Submission | Staff (owner) | `companyRegNo` |
| Pending BO Submission | Completed | Staff (owner) | `boReferenceNo`, `boSubmittedDate` |

## Who can do what
| Action | Staff | Admin |
|---|---|---|
| Create application | own, as Draft | no |
| Read | only their own | all |
| Edit form + documents | own, Draft / Correction Required | never |
| Update payment details | own, until Completed | no |
| Record eROC / company reg / BO references | own, in order | no |
| Verify / return for correction | no | Pending Verification only |
| Delete | own Draft | no |
