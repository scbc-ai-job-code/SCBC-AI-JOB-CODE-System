export const DOCUMENT_CARDS = [
  { key: "directorNic", label: "Director NIC / Passport", icon: "ID" },
  { key: "shareholderNic", label: "Shareholder NIC / Passport", icon: "SH" },
  { key: "secretaryConsent", label: "Company Secretary Consent", icon: "CS" },
  { key: "officeProof", label: "Registered Office Proof", icon: "OF" },
  { key: "boDeclaration", label: "Beneficial Ownership Decl", icon: "BO" },
];

export function validateStep1(data = {}) {
  const nextErrors = {};
  if (!data.companyType?.trim()) nextErrors.companyType = "Company type is required";
  if (!data.companyName?.trim()) nextErrors.companyName = "Company name is required";
  if (!data.applicantName?.trim()) nextErrors.applicantName = "Applicant name is required";
  if (!data.province?.trim()) nextErrors.province = "Province is required";
  if (!data.district?.trim()) nextErrors.district = "District is required";
  if (!data.dsOffice?.trim()) nextErrors.dsOffice = "DS office is required";
  if (!data.contactEmail?.trim()) {
    nextErrors.contactEmail = "Contact email is required";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contactEmail.trim())) {
    nextErrors.contactEmail = "Enter a valid email address";
  }
  if (!data.contactNumber?.trim()) {
    nextErrors.contactNumber = "Contact number is required";
  }
  return nextErrors;
}

export function validateStep6(data = {}) {
  if (data.officeSameAsCompany) return {};
  const office = data.registeredOffice || {};
  const nextErrors = {};
  if (!office.address1?.trim()) nextErrors.address1 = "Address Line 1 is required";
  if (!office.city?.trim()) nextErrors.city = "City is required";
  if (!office.province?.trim()) nextErrors.province = "Province is required";
  if (!office.district?.trim()) nextErrors.district = "District is required";
  if (!office.dsOffice?.trim()) nextErrors.dsOffice = "DS office is required";
  return nextErrors;
}

export function getSubmissionIssues(formData = {}, documents = {}) {
  const issues = [];

  const step1Errors = validateStep1(formData);
  if (Object.keys(step1Errors).length > 0) {
    issues.push("Step 1 (Company Registration) required fields");
  }

  if (!formData.directors?.length) {
    issues.push("Step 2 (at least one Director)");
  }

  if (!formData.stakeholders?.length) {
    issues.push("Step 3 (at least one Stakeholder)");
  }

  if (!formData.secretaries?.length) {
    issues.push("Step 4 (at least one Company Secretary)");
  }

  if (!formData.beneficialOwners?.length) {
    issues.push("Step 5 (at least one Beneficial Owner)");
  }

  const step6Errors = validateStep6(formData);
  if (Object.keys(step6Errors).length > 0) {
    issues.push("Step 6 (Registered Office address)");
  }

  const missingDocs = DOCUMENT_CARDS.filter((card) => !documents[card.key]);
  if (missingDocs.length > 0) {
    issues.push(
      `Step 7 (${missingDocs.map((d) => d.label).join(", ")})`
    );
  }

  return issues;
}
