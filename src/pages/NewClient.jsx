import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CascadingDropdown from '../components/CascadingDropdown';
import FileUpload from '../components/FileUpload';
import ProgressBar from '../components/ProgressBar';
import SearchableDropdown from '../components/SearchableDropdown';
import SignaturePad from '../components/SignaturePad';
import StatusBadge from '../components/StatusBadge';
import formFields from '../config/formFields.json';
import { useAuth } from '../context/AuthContext';
import {
  formatCurrency,
  generateNextClientId,
  previewNextClientId,
  saveClientRecord,
} from '../services/lprService';
import {
  calculateAge,
  calculateExpenseTotal,
  calculateFundingGap,
  calculateProjectCost,
} from '../utils/calculations';
import {
  getDistricts,
  getDsDivisions,
  getGnDivisions,
  getProvinces,
} from '../utils/locationHelpers';
import { validateNIC, validateRequired } from '../utils/validations';

const DRAFT_STORAGE_KEY = 'lpr_new_client_wizard_draft_v1';

function createEmptyExpense() {
  return {
    itemName: '',
    description: '',
    quantity: 1,
    unitPrice: 0,
    totalCost: 0,
    supplierName: '',
    quotationNo: '',
    quotationAmount: 0,
  };
}

function createInitialFormState(user) {
  const empId = user?.uid
    ? `EMP-${user.uid.slice(0, 6).toUpperCase()}`
    : 'EMP-101';

  return {
    clientId: '',
    fullName: '',
    nic: '',
    dob: '',
    age: '',
    contact: '',
    address: '',
    occupationType: '',
    province: '',
    district: '',
    dsDivision: '',
    gnDivision: '',
    employer: '',
    designation: '',
    netIncome: '',
    yearsEmployment: '',
    businessName: '',
    businessRegNo: '',
    businessType: '',
    businessAddress: '',
    annualBusinessIncome: '',
    loanType: '',
    loanAmount: '',
    purposeCategory: '',
    purposeDescription: '',
    repaymentPeriod: '',
    existingLoan: false,
    existingLoanInstitution: '',
    existingLoanBalance: '',
    existingLoanInstallment: '',
    expenses: [createEmptyExpense()],
    totalProjectCost: 0,
    loanRequested: '',
    ownContribution: 0,
    fundingGap: 0,
    nicCopy: '',
    addressProof: '',
    bankStatement: '',
    quotation: '',
    otherDocs: '',
    signature: '',
    declarationDate: new Date().toISOString().slice(0, 10),
    employeeId: empId,
    branch: 'Colombo',
    remarks: '',
  };
}

function isSectionVisible(section, formData) {
  if (!section.conditional) return true;
  const { field, equals } = section.conditional;
  const currentValue = formData[field];
  if (Array.isArray(equals)) {
    return equals.includes(currentValue);
  }
  return currentValue === equals;
}

export default function NewClient() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const sections = formFields.sections;

  const [currentStep, setCurrentStep] = useState(0);
  const [visitedSteps, setVisitedSteps] = useState(() => new Set([0]));
  const [formData, setFormData] = useState(() => {
    const base = createInitialFormState(user);
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.formData) {
          return { ...base, ...parsed.formData };
        }
      }
    } catch {
      // Ignore malformed draft
    }
    return base;
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftStatus, setDraftStatus] = useState(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.savedAt) {
          return `Restored draft from ${new Date(parsed.savedAt).toLocaleTimeString()}`;
        }
      }
    } catch {
      // Ignore
    }
    return '';
  });

  const latestStateRef = useRef({ formData, currentStep });
  useEffect(() => {
    latestStateRef.current = { formData, currentStep };
  }, [formData, currentStep]);

  // Restore saved step on initial load if draft existed
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.currentStep === 'number' && parsed.currentStep < sections.length) {
          setCurrentStep(parsed.currentStep);
        }
      }
    } catch {
      // Ignore
    }
  }, [sections.length]);

  // Auto-save to localStorage every 30 seconds
  const saveLocalDraft = useCallback((dataToSave, stepToSave) => {
    const now = new Date().toISOString();
    localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        formData: dataToSave,
        currentStep: stepToSave,
        savedAt: now,
      })
    );
    setDraftStatus(`Auto-saved at ${new Date(now).toLocaleTimeString()}`);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const { formData: latestData, currentStep: latestStep } = latestStateRef.current;
      saveLocalDraft(latestData, latestStep);
    }, 30000);
    return () => clearInterval(timer);
  }, [saveLocalDraft]);

  // Computed financials & age
  const computedForm = useMemo(() => {
    const age = calculateAge(formData.dob);
    const expenses = (Array.isArray(formData.expenses) ? formData.expenses : []).map((exp) => ({
      ...exp,
      totalCost: calculateExpenseTotal(exp.quantity, exp.unitPrice),
    }));

    const totalProjectCost = calculateProjectCost(expenses);
    const loanRequested =
      formData.loanRequested !== '' && formData.loanRequested !== undefined
        ? Number(formData.loanRequested) || 0
        : Number(formData.loanAmount) || 0;
    const ownContribution = Number(formData.ownContribution) || 0;
    const fundingGap = calculateFundingGap(totalProjectCost, loanRequested, ownContribution);

    return {
      ...formData,
      age,
      expenses,
      totalProjectCost,
      fundingGap,
    };
  }, [formData]);

  const activeSection = sections[currentStep];

  const visibleStepIndices = useMemo(
    () =>
      sections
        .map((sec, idx) => (isSectionVisible(sec, computedForm) ? idx : -1))
        .filter((idx) => idx !== -1),
    [sections, computedForm]
  );

  const handleFieldChange = (fieldId, value) => {
    setErrors((prev) => {
      if (!prev[fieldId]) return prev;
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });

    setFormData((prev) => {
      const next = { ...prev, [fieldId]: value };

      if (fieldId === 'province') {
        next.district = '';
        next.dsDivision = '';
        next.gnDivision = '';
      } else if (fieldId === 'district') {
        next.dsDivision = '';
        next.gnDivision = '';
      } else if (fieldId === 'dsDivision') {
        next.gnDivision = '';
      } else if (fieldId === 'loanAmount' && (!prev.loanRequested || prev.loanRequested === prev.loanAmount)) {
        next.loanRequested = value;
      }

      return next;
    });
  };

  const handleExpenseChange = (index, fieldId, value) => {
    setErrors((prev) => {
      const key = `expenses.${index}.${fieldId}`;
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

    setFormData((prev) => {
      const nextExpenses = [...(prev.expenses || [])];
      const updated = { ...nextExpenses[index], [fieldId]: value };
      updated.totalCost = calculateExpenseTotal(updated.quantity, updated.unitPrice);
      nextExpenses[index] = updated;
      return { ...prev, expenses: nextExpenses };
    });
  };

  const addExpenseRow = () => {
    setFormData((prev) => ({
      ...prev,
      expenses: [...(prev.expenses || []), createEmptyExpense()],
    }));
  };

  const removeExpenseRow = (index) => {
    setFormData((prev) => {
      const current = prev.expenses || [];
      if (current.length <= 1) return prev;
      return {
        ...prev,
        expenses: current.filter((_, idx) => idx !== index),
      };
    });
  };

  const validateSection = (section) => {
    if (!isSectionVisible(section, computedForm)) return true;

    const nextErrors = {};

    if (section.array) {
      const rows = computedForm.expenses || [];
      rows.forEach((row, idx) => {
        section.fields.forEach((field) => {
          if (field.type === 'auto') return;
          const val = row[field.id];
          if (field.required) {
            if (field.type === 'number') {
              if (!validateRequired(val) || Number(val) < 0) {
                nextErrors[`expenses.${idx}.${field.id}`] = `${field.label} is required`;
              }
            } else if (!validateRequired(val)) {
              nextErrors[`expenses.${idx}.${field.id}`] = `${field.label} is required`;
            }
          }
        });
      });
    } else {
      section.fields.forEach((field) => {
        if (field.type === 'auto') {
          if (field.id === 'age' && field.required && computedForm.age === '') {
            nextErrors.dob = 'Valid Date of Birth is required to compute age';
          }
          return;
        }

        const val = computedForm[field.id];

        if (field.required) {
          if (field.type === 'toggle') {
            if (typeof val !== 'boolean') {
              nextErrors[field.id] = `${field.label} is required`;
            }
          } else if (field.type === 'number') {
            if (!validateRequired(val) || Number.isNaN(Number(val))) {
              nextErrors[field.id] = `${field.label} is required`;
            }
          } else if (!validateRequired(val)) {
            nextErrors[field.id] = `${field.label} is required`;
          }
        }

        if (field.validation === 'nic_lk' && validateRequired(val)) {
          if (!validateNIC(val)) {
            nextErrors[field.id] = 'Enter a valid Sri Lankan NIC (9 digits + V/X or 12 digits)';
          }
        }
      });
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const goToStep = (targetIdx) => {
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    if (!isSectionVisible(sections[targetIdx], computedForm)) return;

    if (targetIdx > currentStep) {
      if (!validateSection(activeSection)) return;
    }

    setErrors({});
    setVisitedSteps((prev) => new Set([...prev, targetIdx]));
    setCurrentStep(targetIdx);
  };

  const handleNext = () => {
    if (!validateSection(activeSection)) return;
    const pos = visibleStepIndices.indexOf(currentStep);
    if (pos !== -1 && pos + 1 < visibleStepIndices.length) {
      const nextIdx = visibleStepIndices[pos + 1];
      setVisitedSteps((prev) => new Set([...prev, nextIdx]));
      setCurrentStep(nextIdx);
    }
  };

  const handlePrevious = () => {
    setErrors({});
    const pos = visibleStepIndices.indexOf(currentStep);
    if (pos > 0) {
      setCurrentStep(visibleStepIndices[pos - 1]);
    }
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    try {
      saveLocalDraft(computedForm, currentStep);
      let draftId = computedForm.clientId;
      if (!draftId) {
        draftId = await generateNextClientId();
        setFormData((prev) => ({ ...prev, clientId: draftId }));
      }
      await saveClientRecord(draftId, {
        ...computedForm,
        clientId: draftId,
        status: 'draft',
        createdBy: user?.email || 'officer@lprsystem.io',
      });
      setDraftStatus(`Draft saved (${draftId}) at ${new Date().toLocaleTimeString()}`);
    } catch (err) {
      setDraftStatus(`Local draft saved (cloud sync failed: ${err?.message || 'error'})`);
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDiscardDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setFormData(createInitialFormState(user));
    setCurrentStep(0);
    setVisitedSteps(new Set([0]));
    setErrors({});
    setDraftStatus('Draft cleared');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validateSection(activeSection)) return;

    setSubmitting(true);
    try {
      const clientId = computedForm.clientId || (await generateNextClientId());
      await saveClientRecord(clientId, {
        ...computedForm,
        clientId,
        status: 'pending',
        createdBy: user?.email || 'officer@lprsystem.io',
      });
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      navigate(`/client/${clientId}`);
    } catch (err) {
      setErrors({ submit: err?.message || 'Failed to submit client LPR.' });
    } finally {
      setSubmitting(false);
    }
  };

  const renderAutoValue = (field) => {
    if (field.id === 'clientId') {
      return computedForm.clientId || `${previewNextClientId()} (Auto on Save/Submit)`;
    }
    if (field.id === 'age') {
      return computedForm.age !== '' ? `${computedForm.age} years` : 'Calculated from DOB';
    }
    if (field.id === 'totalProjectCost') {
      return formatCurrency(computedForm.totalProjectCost, 'LKR');
    }
    if (field.id === 'fundingGap') {
      return formatCurrency(computedForm.fundingGap, 'LKR');
    }
    return computedForm[field.id] || 'Auto-generated';
  };

  const renderField = (field) => {
    const value = computedForm[field.id];
    const errorMsg = errors[field.id];

    if (field.type === 'auto') {
      return (
        <div className="field" key={field.id}>
          <label>
            {field.label}
            {field.required ? ' *' : ''}
          </label>
          <input
            type="text"
            readOnly
            value={renderAutoValue(field)}
            style={{ opacity: 0.85, color: 'var(--cyan)', cursor: 'default' }}
          />
          {errorMsg && <span className="text-xs text-red-400">{errorMsg}</span>}
        </div>
      );
    }

    if (field.type === 'cascading') {
      let options = [];
      let disabled = false;
      if (field.id === 'province') {
        options = getProvinces();
      } else if (field.id === 'district') {
        disabled = !computedForm.province;
        options = getDistricts(computedForm.province);
      } else if (field.id === 'dsDivision') {
        disabled = !computedForm.district;
        options = getDsDivisions(computedForm.province, computedForm.district);
      }

      return (
        <div key={field.id}>
          <CascadingDropdown
            label={field.label}
            value={value || ''}
            options={options}
            disabled={disabled}
            required={Boolean(field.required)}
            onChange={(val) => handleFieldChange(field.id, val)}
          />
          {errorMsg && <span className="text-xs text-red-400 block -mt-3 mb-3">{errorMsg}</span>}
        </div>
      );
    }

    if (field.type === 'searchable') {
      const options = getGnDivisions(
        computedForm.province,
        computedForm.district,
        computedForm.dsDivision
      );
      return (
        <div key={field.id}>
          <SearchableDropdown
            label={field.label}
            value={value || ''}
            options={options}
            required={Boolean(field.required)}
            placeholder="Search or enter GN Division..."
            onChange={(val) => handleFieldChange(field.id, val)}
          />
          {errorMsg && <span className="text-xs text-red-400 block -mt-3 mb-3">{errorMsg}</span>}
        </div>
      );
    }

    if (field.type === 'file') {
      return (
        <div key={field.id} className="md:col-span-2">
          <FileUpload
            label={field.label}
            value={value || ''}
            required={Boolean(field.required)}
            onChange={(url) => handleFieldChange(field.id, url)}
          />
          {errorMsg && <span className="text-xs text-red-400 block -mt-3 mb-3">{errorMsg}</span>}
        </div>
      );
    }

    if (field.type === 'signature') {
      return (
        <div key={field.id} className="md:col-span-2">
          <SignaturePad
            label={field.label}
            value={value || ''}
            required={Boolean(field.required)}
            onChange={(dataUrl) => handleFieldChange(field.id, dataUrl)}
          />
          {errorMsg && <span className="text-xs text-red-400 block -mt-3 mb-3">{errorMsg}</span>}
        </div>
      );
    }

    if (field.type === 'toggle') {
      const checked = Boolean(value);
      return (
        <div className="field" key={field.id}>
          <label>
            {field.label}
            {field.required ? ' *' : ''}
          </label>
          <button
            type="button"
            onClick={() => handleFieldChange(field.id, !checked)}
            className="flex items-center justify-between px-4 py-2.5 rounded-xl cursor-pointer"
            style={{
              background: 'rgba(11, 15, 25, 0.7)',
              border: `1px solid ${checked ? 'var(--emerald)' : 'var(--line)'}`,
              color: 'var(--text)',
            }}
          >
            <span className="text-sm">{checked ? 'Yes — Existing Loan Active' : 'No Existing Loan'}</span>
            <span
              className="w-10 h-5 rounded-full relative transition-colors"
              style={{ background: checked ? 'var(--emerald)' : 'rgba(148,163,184,0.3)' }}
            >
              <span
                className="w-4 h-4 rounded-full bg-slate-950 absolute top-0.5 transition-all"
                style={{ left: checked ? '22px' : '2px' }}
              />
            </span>
          </button>
          {errorMsg && <span className="text-xs text-red-400">{errorMsg}</span>}
        </div>
      );
    }

    if (field.type === 'select') {
      return (
        <div className="field" key={field.id}>
          <label>
            {field.label}
            {field.required ? ' *' : ''}
          </label>
          <select
            value={value || ''}
            required={Boolean(field.required)}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
          >
            <option value="">Select...</option>
            {(field.options || []).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {errorMsg && <span className="text-xs text-red-400">{errorMsg}</span>}
        </div>
      );
    }

    if (field.type === 'textarea') {
      return (
        <div className="field md:col-span-2" key={field.id}>
          <label>
            {field.label}
            {field.required ? ' *' : ''}
          </label>
          <textarea
            rows="3"
            value={value || ''}
            required={Boolean(field.required)}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
          />
          {errorMsg && <span className="text-xs text-red-400">{errorMsg}</span>}
        </div>
      );
    }

    return (
      <div className="field" key={field.id}>
        <label>
          {field.label}
          {field.required ? ' *' : ''}
        </label>
        <input
          type={field.type === 'number' ? 'number' : field.type || 'text'}
          value={value ?? ''}
          required={Boolean(field.required)}
          onChange={(e) => handleFieldChange(field.id, e.target.value)}
        />
        {errorMsg && <span className="text-xs text-red-400">{errorMsg}</span>}
      </div>
    );
  };

  const visibleStepPos = visibleStepIndices.indexOf(currentStep);
  const isFirstStep = visibleStepPos <= 0;
  const isLastStep = visibleStepPos === visibleStepIndices.length - 1;

  return (
    <div className="form-shell">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-50 m-0">New Client LPR Wizard</h1>
            <StatusBadge status={computedForm.clientId ? 'draft' : 'draft'} />
          </div>
          <p className="text-xs mt-1 mb-0" style={{ color: 'var(--muted)' }}>
            {draftStatus || 'Auto-saves locally every 30 seconds.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {draftStatus && (
            <button type="button" className="btn text-xs py-2 px-3" onClick={handleDiscardDraft}>
              Discard Draft
            </button>
          )}
          <button
            type="button"
            className="btn text-xs py-2 px-3.5"
            disabled={savingDraft}
            onClick={handleSaveDraft}
          >
            {savingDraft ? 'Saving Draft...' : 'Save as Draft'}
          </button>
          <button type="button" className="btn text-xs py-2 px-3" onClick={() => navigate('/dashboard')}>
            ← Dashboard
          </button>
        </div>
      </div>

      {/* Progress Bar & Step Chips */}
      <div className="glass space-y-4" style={{ padding: '1.2rem 1.4rem' }}>
        <ProgressBar current={currentStep + 1} total={sections.length} />

        <div className="step-chips">
          {sections.map((section, idx) => {
            const visible = isSectionVisible(section, computedForm);
            const isActive = idx === currentStep;
            const isDone = visitedSteps.has(idx) && idx < currentStep && visible;
            return (
              <button
                key={section.id}
                type="button"
                disabled={!visible}
                onClick={() => goToStep(idx)}
                className={`step-chip ${isActive ? 'active' : isDone ? 'done' : ''}`}
                title={!visible ? 'Available for Business / Self-employed applicants' : section.title}
              >
                <span>{idx + 1}.</span>
                <span>{section.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Section Form */}
      <form onSubmit={handleSubmit} className="glass space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-700/40">
          <div>
            <h2 className="text-lg font-bold m-0" style={{ color: 'var(--gold)' }}>
              Step {currentStep + 1}: {activeSection.title}
            </h2>
            <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--muted)' }}>
              Fields marked with * are required before proceeding.
            </p>
          </div>
          {activeSection.id === 'funding' && (
            <span className={`badge ${computedForm.fundingGap === 0 ? 'ok' : 'warn'}`}>
              Funding Gap: {formatCurrency(computedForm.fundingGap, 'LKR')}
            </span>
          )}
        </div>

        {errors.submit && (
          <div className="rounded-xl border border-red-400/50 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {errors.submit}
          </div>
        )}

        {activeSection.array ? (
          <div className="space-y-4">
            {(computedForm.expenses || []).map((expense, idx) => (
              <div className="expense-card" key={idx}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold" style={{ color: 'var(--gold)' }}>
                    Expense Item #{idx + 1}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold" style={{ color: 'var(--emerald)' }}>
                      Total: {formatCurrency(expense.totalCost, 'LKR')}
                    </span>
                    {computedForm.expenses.length > 1 && (
                      <button
                        type="button"
                        className="btn text-xs py-1 px-2.5 text-red-400"
                        onClick={() => removeExpenseRow(idx)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div className="form-grid">
                  {activeSection.fields.map((field) => {
                    const errKey = `expenses.${idx}.${field.id}`;
                    const errMsg = errors[errKey];

                    if (field.type === 'auto') {
                      return (
                        <div className="field" key={field.id}>
                          <label>{field.label}</label>
                          <input
                            type="text"
                            readOnly
                            value={formatCurrency(expense.totalCost, 'LKR')}
                            style={{ opacity: 0.85, color: 'var(--cyan)', cursor: 'default' }}
                          />
                        </div>
                      );
                    }

                    if (field.type === 'textarea') {
                      return (
                        <div className="field md:col-span-2" key={field.id}>
                          <label>
                            {field.label}
                            {field.required ? ' *' : ''}
                          </label>
                          <textarea
                            rows="2"
                            value={expense[field.id] || ''}
                            onChange={(e) => handleExpenseChange(idx, field.id, e.target.value)}
                          />
                          {errMsg && <span className="text-xs text-red-400">{errMsg}</span>}
                        </div>
                      );
                    }

                    return (
                      <div className="field" key={field.id}>
                        <label>
                          {field.label}
                          {field.required ? ' *' : ''}
                        </label>
                        <input
                          type={field.type === 'number' ? 'number' : 'text'}
                          min={field.type === 'number' ? '0' : undefined}
                          value={expense[field.id] ?? ''}
                          onChange={(e) => handleExpenseChange(idx, field.id, e.target.value)}
                        />
                        {errMsg && <span className="text-xs text-red-400">{errMsg}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button type="button" className="btn-gold text-sm" onClick={addExpenseRow}>
                + Add Another Expense
              </button>
              <div className="text-sm" style={{ color: 'var(--text)' }}>
                Total Project Cost:{' '}
                <strong style={{ color: 'var(--emerald)' }}>
                  {formatCurrency(computedForm.totalProjectCost, 'LKR')}
                </strong>
              </div>
            </div>
          </div>
        ) : (
          <div className="form-grid">
            {activeSection.fields.map((field) => renderField(field))}

            {/* Conditional Existing Loan Details inside Loan section */}
            {activeSection.id === 'loan' && computedForm.existingLoan && (
              <div
                className="md:col-span-2 p-4 rounded-xl space-y-3"
                style={{
                  background: 'rgba(11, 15, 25, 0.5)',
                  border: '1px solid rgba(234, 179, 8, 0.3)',
                }}
              >
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--gold)' }}>
                  Existing Loan Details
                </div>
                <div className="form-grid">
                  <div className="field mb-0">
                    <label>Lending Institution</label>
                    <input
                      type="text"
                      placeholder="Bank or Finance Company"
                      value={computedForm.existingLoanInstitution || ''}
                      onChange={(e) => handleFieldChange('existingLoanInstitution', e.target.value)}
                    />
                  </div>
                  <div className="field mb-0">
                    <label>Outstanding Balance (LKR)</label>
                    <input
                      type="number"
                      min="0"
                      value={computedForm.existingLoanBalance || ''}
                      onChange={(e) => handleFieldChange('existingLoanBalance', e.target.value)}
                    />
                  </div>
                  <div className="field mb-0">
                    <label>Monthly Installment (LKR)</label>
                    <input
                      type="number"
                      min="0"
                      value={computedForm.existingLoanInstallment || ''}
                      onChange={(e) => handleFieldChange('existingLoanInstallment', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-700/40">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              className="btn"
              disabled={isFirstStep}
              onClick={handlePrevious}
              style={isFirstStep ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
            >
              ← Previous
            </button>
            <button
              type="button"
              className="btn"
              disabled={savingDraft}
              onClick={handleSaveDraft}
            >
              {savingDraft ? 'Saving...' : 'Save as Draft'}
            </button>
          </div>

          <div>
            {!isLastStep ? (
              <button type="button" className="btn-gold" onClick={handleNext}>
                Next Step →
              </button>
            ) : (
              <button type="submit" className="btn-green" disabled={submitting}>
                {submitting ? 'Submitting LPR...' : 'Submit Client LPR'}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
