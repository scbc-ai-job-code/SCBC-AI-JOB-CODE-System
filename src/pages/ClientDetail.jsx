import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import CascadingDropdown from '../components/CascadingDropdown';
import FileUpload from '../components/FileUpload';
import SearchableDropdown from '../components/SearchableDropdown';
import SignaturePad from '../components/SignaturePad';
import StatusBadge from '../components/StatusBadge';
import formFields from '../config/formFields.json';
import {
  deleteClient,
  formatCurrency,
  getClientById,
  saveClientRecord,
} from '../services/lprService';
import { generateLPRReport } from '../utils/generatePDF';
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

const IMAGE_PATTERN = /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i;

const CURRENCY_FIELD_IDS = new Set([
  'netIncome',
  'annualBusinessIncome',
  'loanAmount',
  'totalProjectCost',
  'loanRequested',
  'ownContribution',
  'fundingGap',
  'unitPrice',
  'totalCost',
  'quotationAmount',
]);

function isImageUrl(url) {
  if (!url) return false;
  return String(url).startsWith('data:image/') || IMAGE_PATTERN.test(String(url));
}

export default function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [client, setClient] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    getClientById(id)
      .then((data) => {
        if (active) {
          setClient(data);
          setEditForm(data);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const computedEdit = useMemo(() => {
    if (!editForm) return null;
    const age = editForm.dob ? calculateAge(editForm.dob) : editForm.age ?? '';
    const expenses = (Array.isArray(editForm.expenses) ? editForm.expenses : []).map((exp) => ({
      ...exp,
      totalCost: calculateExpenseTotal(exp.quantity, exp.unitPrice),
    }));
    const totalProjectCost = calculateProjectCost(expenses);
    const loanRequested = Number(editForm.loanRequested ?? editForm.loanAmount) || 0;
    const ownContribution = Number(editForm.ownContribution) || 0;
    const fundingGap = calculateFundingGap(totalProjectCost, loanRequested, ownContribution);

    return {
      ...editForm,
      age,
      expenses,
      totalProjectCost,
      fundingGap,
    };
  }, [editForm]);

  const handleStartEdit = () => {
    setEditForm(JSON.parse(JSON.stringify(client)));
    setNotice('');
    setEditing(true);
  };

  const handleEditField = (fieldId, value) => {
    setEditForm((prev) => {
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
      }
      return next;
    });
  };

  const handleEditExpense = (index, fieldId, value) => {
    setEditForm((prev) => {
      const nextExpenses = [...(prev.expenses || [])];
      const updated = { ...nextExpenses[index], [fieldId]: value };
      updated.totalCost = calculateExpenseTotal(updated.quantity, updated.unitPrice);
      nextExpenses[index] = updated;
      return { ...prev, expenses: nextExpenses };
    });
  };

  const handleAddExpense = () => {
    setEditForm((prev) => ({
      ...prev,
      expenses: [
        ...(prev.expenses || []),
        {
          itemName: '',
          description: '',
          quantity: 1,
          unitPrice: 0,
          totalCost: 0,
          supplierName: '',
          quotationNo: '',
          quotationAmount: 0,
        },
      ],
    }));
  };

  const handleRemoveExpense = (index) => {
    setEditForm((prev) => {
      const list = prev.expenses || [];
      if (list.length <= 1) return prev;
      return { ...prev, expenses: list.filter((_, i) => i !== index) };
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!computedEdit) return;
    setSaving(true);
    try {
      const saved = await saveClientRecord(id, computedEdit);
      setClient(saved);
      setEditForm(saved);
      setEditing(false);
      setNotice('Client LPR record updated successfully.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete client record ${client?.clientId || id}? This cannot be undone.`)) {
      return;
    }
    await deleteClient(id);
    navigate('/dashboard');
  };

  if (loading) {
    return (
      <div className="glass max-w-4xl text-center py-12 text-sm" style={{ color: 'var(--muted)' }}>
        Loading client LPR dossier...
      </div>
    );
  }

  if (!client) {
    return (
      <div className="glass max-w-2xl space-y-4">
        <h1 className="text-xl font-bold m-0">Client Not Found</h1>
        <p className="text-sm m-0" style={{ color: 'var(--muted)' }}>
          No Loan Purpose Report exists for ID <code>{id}</code>.
        </p>
        <button type="button" className="btn-gold" onClick={() => navigate('/dashboard')}>
          ← Back to Dashboard
        </button>
      </div>
    );
  }

  const displayName = client.fullName || client.clientName || 'Unnamed Client';
  const documentFields = formFields.sections.find((s) => s.id === 'documents')?.fields || [];
  const expensesList = Array.isArray(client.expenses) ? client.expenses : [];

  const formatReadValue = (field, rawVal) => {
    if (field.type === 'toggle') {
      return rawVal ? 'Yes' : 'No';
    }
    if (rawVal === undefined || rawVal === null || rawVal === '') {
      return '—';
    }
    if (CURRENCY_FIELD_IDS.has(field.id)) {
      return formatCurrency(rawVal, 'LKR');
    }
    return String(rawVal);
  };

  return (
    <div className="max-w-5xl space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold m-0" style={{ color: 'var(--text)' }}>
              {displayName}
            </h1>
            <StatusBadge status={client.status} />
          </div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            Client ID: <strong style={{ color: 'var(--gold)' }}>{client.clientId || client.id}</strong>
            {client.nic ? ` • NIC: ${client.nic}` : ''}
            {client.updatedAt ? ` • Updated ${new Date(client.updatedAt).toLocaleString()}` : ''}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" className="btn" onClick={() => navigate('/dashboard')}>
            ← Dashboard
          </button>
          {!editing ? (
            <button type="button" className="btn" onClick={handleStartEdit}>
              Edit
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => setEditing(false)}>
              Cancel Edit
            </button>
          )}
          <button
            type="button"
            className="btn-gold"
            onClick={() => generateLPRReport(client)}
          >
            Export PDF
          </button>
          <button
            type="button"
            className="btn"
            style={{ color: 'var(--bad)', borderColor: 'rgba(248, 113, 113, 0.4)' }}
            onClick={handleDelete}
          >
            Delete
          </button>
        </div>
      </div>

      {notice && (
        <div
          className="glass text-sm flex items-center justify-between"
          style={{
            padding: '0.85rem 1.2rem',
            borderColor: 'rgba(16, 185, 129, 0.45)',
            color: 'var(--emerald)',
          }}
        >
          <span>{notice}</span>
          <button
            type="button"
            className="text-xs bg-transparent border-0 cursor-pointer"
            style={{ color: 'var(--muted)' }}
            onClick={() => setNotice('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {editing && computedEdit ? (
        <form onSubmit={handleSaveEdit} className="space-y-6">
          <div className="glass flex flex-wrap items-center justify-between gap-4">
            <div className="field mb-0 min-w-[220px]">
              <label>LPR Status</label>
              <select
                value={computedEdit.status || 'draft'}
                onChange={(e) => handleEditField('status', e.target.value)}
              >
                <option value="draft">Draft</option>
                <option value="pending">Pending</option>
                <option value="complete">Complete</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <button type="button" className="btn" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-green" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>

          {formFields.sections.map((section) => {
            if (section.conditional) {
              const val = computedEdit[section.conditional.field];
              if (!section.conditional.equals.includes(val)) return null;
            }

            if (section.array) {
              return (
                <section className="glass space-y-4" key={section.id}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold m-0" style={{ color: 'var(--gold)' }}>
                      {section.title}
                    </h2>
                    <button
                      type="button"
                      className="btn-gold text-xs py-1.5 px-3"
                      onClick={handleAddExpense}
                    >
                      + Add Another Expense
                    </button>
                  </div>
                  {(computedEdit.expenses || []).map((exp, idx) => (
                    <div className="expense-card" key={idx}>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-sm font-semibold" style={{ color: 'var(--gold)' }}>
                          Expense #{idx + 1}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-xs" style={{ color: 'var(--emerald)' }}>
                            {formatCurrency(exp.totalCost, 'LKR')}
                          </span>
                          {computedEdit.expenses.length > 1 && (
                            <button
                              type="button"
                              className="btn text-xs py-1 px-2.5 text-red-400"
                              onClick={() => handleRemoveExpense(idx)}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="form-grid">
                        {section.fields.map((field) => {
                          if (field.type === 'auto') {
                            return (
                              <div className="field" key={field.id}>
                                <label>{field.label}</label>
                                <input
                                  type="text"
                                  readOnly
                                  value={formatCurrency(exp.totalCost, 'LKR')}
                                />
                              </div>
                            );
                          }
                          if (field.type === 'textarea') {
                            return (
                              <div className="field md:col-span-2" key={field.id}>
                                <label>{field.label}</label>
                                <textarea
                                  rows="2"
                                  value={exp[field.id] || ''}
                                  onChange={(e) => handleEditExpense(idx, field.id, e.target.value)}
                                />
                              </div>
                            );
                          }
                          return (
                            <div className="field" key={field.id}>
                              <label>{field.label}</label>
                              <input
                                type={field.type === 'number' ? 'number' : 'text'}
                                value={exp[field.id] ?? ''}
                                onChange={(e) => handleEditExpense(idx, field.id, e.target.value)}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </section>
              );
            }

            return (
              <section className="glass space-y-4" key={section.id}>
                <h2 className="text-base font-semibold m-0" style={{ color: 'var(--gold)' }}>
                  {section.title}
                </h2>
                <div className="form-grid">
                  {section.fields.map((field) => {
                    const val = computedEdit[field.id];
                    if (field.type === 'auto') {
                      let displayAuto = val || '—';
                      if (field.id === 'totalProjectCost') {
                        displayAuto = formatCurrency(computedEdit.totalProjectCost, 'LKR');
                      } else if (field.id === 'fundingGap') {
                        displayAuto = formatCurrency(computedEdit.fundingGap, 'LKR');
                      } else if (field.id === 'age') {
                        displayAuto = computedEdit.age !== '' ? `${computedEdit.age} years` : '—';
                      }
                      return (
                        <div className="field" key={field.id}>
                          <label>{field.label}</label>
                          <input type="text" readOnly value={displayAuto} />
                        </div>
                      );
                    }
                    if (field.type === 'cascading') {
                      const opts =
                        field.id === 'province'
                          ? getProvinces()
                          : field.id === 'district'
                            ? getDistricts(computedEdit.province)
                            : getDsDivisions(computedEdit.province, computedEdit.district);
                      return (
                        <CascadingDropdown
                          key={field.id}
                          label={field.label}
                          value={val || ''}
                          options={opts}
                          disabled={
                            (field.id === 'district' && !computedEdit.province) ||
                            (field.id === 'dsDivision' && !computedEdit.district)
                          }
                          onChange={(nextVal) => handleEditField(field.id, nextVal)}
                        />
                      );
                    }
                    if (field.type === 'searchable') {
                      return (
                        <SearchableDropdown
                          key={field.id}
                          label={field.label}
                          value={val || ''}
                          options={getGnDivisions(
                            computedEdit.province,
                            computedEdit.district,
                            computedEdit.dsDivision
                          )}
                          onChange={(nextVal) => handleEditField(field.id, nextVal)}
                        />
                      );
                    }
                    if (field.type === 'file') {
                      return (
                        <div className="md:col-span-2" key={field.id}>
                          <FileUpload
                            label={field.label}
                            value={val || ''}
                            onChange={(url) => handleEditField(field.id, url)}
                          />
                        </div>
                      );
                    }
                    if (field.type === 'signature') {
                      return (
                        <div className="md:col-span-2" key={field.id}>
                          <SignaturePad
                            label={field.label}
                            value={val || ''}
                            onChange={(sig) => handleEditField(field.id, sig)}
                          />
                        </div>
                      );
                    }
                    if (field.type === 'toggle') {
                      return (
                        <div className="field" key={field.id}>
                          <label>{field.label}</label>
                          <select
                            value={val ? 'true' : 'false'}
                            onChange={(e) => handleEditField(field.id, e.target.value === 'true')}
                          >
                            <option value="false">No</option>
                            <option value="true">Yes</option>
                          </select>
                        </div>
                      );
                    }
                    if (field.type === 'select') {
                      return (
                        <div className="field" key={field.id}>
                          <label>{field.label}</label>
                          <select
                            value={val || ''}
                            onChange={(e) => handleEditField(field.id, e.target.value)}
                          >
                            <option value="">Select...</option>
                            {(field.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    }
                    if (field.type === 'textarea') {
                      return (
                        <div className="field md:col-span-2" key={field.id}>
                          <label>{field.label}</label>
                          <textarea
                            rows="3"
                            value={val || ''}
                            onChange={(e) => handleEditField(field.id, e.target.value)}
                          />
                        </div>
                      );
                    }
                    return (
                      <div className="field" key={field.id}>
                        <label>{field.label}</label>
                        <input
                          type={field.type === 'number' ? 'number' : field.type || 'text'}
                          value={val ?? ''}
                          onChange={(e) => handleEditField(field.id, e.target.value)}
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <div className="flex justify-end gap-3">
            <button type="button" className="btn" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-green" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-6">
          {/* Read-only Sections */}
          {formFields.sections.map((section) => {
            if (section.conditional) {
              const condVal = client[section.conditional.field];
              if (!section.conditional.equals.includes(condVal)) return null;
            }

            if (section.id === 'documents') {
              return (
                <section className="glass space-y-4" key={section.id}>
                  <h2 className="text-base font-semibold m-0" style={{ color: 'var(--gold)' }}>
                    {section.title}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {documentFields.map((docField) => {
                      const url = client[docField.id];
                      return (
                        <div
                          key={docField.id}
                          className="p-3.5 rounded-xl space-y-2.5"
                          style={{
                            background: 'rgba(11, 15, 25, 0.55)',
                            border: '1px solid var(--line)',
                          }}
                        >
                          <div className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                            {docField.label}
                          </div>
                          {url ? (
                            <div className="space-y-2">
                              {isImageUrl(url) && (
                                <img
                                  src={url}
                                  alt={docField.label}
                                  className="max-h-28 w-full object-contain rounded-lg"
                                  style={{ border: '1px solid var(--line)' }}
                                />
                              )}
                              <a
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-block text-xs font-semibold hover:underline"
                                style={{ color: 'var(--cyan)' }}
                              >
                                Preview / Open Document ↗
                              </a>
                            </div>
                          ) : (
                            <div className="text-xs" style={{ color: 'var(--muted)' }}>
                              Not uploaded
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            }

            if (section.array) {
              return (
                <section className="glass space-y-4" key={section.id}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold m-0" style={{ color: 'var(--gold)' }}>
                      {section.title}
                    </h2>
                    <span className="text-sm font-semibold" style={{ color: 'var(--emerald)' }}>
                      Total: {formatCurrency(client.totalProjectCost, 'LKR')}
                    </span>
                  </div>
                  {expensesList.length === 0 ? (
                    <div className="text-sm" style={{ color: 'var(--muted)' }}>
                      No expense items recorded.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr
                            className="text-xs uppercase tracking-wider"
                            style={{ borderBottom: '1px solid var(--line)', color: 'var(--muted)' }}
                          >
                            <th className="py-2.5 pr-4">Item / Expense</th>
                            <th className="py-2.5 px-4">Supplier</th>
                            <th className="py-2.5 px-4">Quotation</th>
                            <th className="py-2.5 px-4">Qty × Unit Price</th>
                            <th className="py-2.5 pl-4 text-right">Total Cost</th>
                          </tr>
                        </thead>
                        <tbody>
                          {expensesList.map((exp, idx) => (
                            <tr
                              key={idx}
                              style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.1)' }}
                            >
                              <td className="py-3 pr-4">
                                <div className="font-medium">{exp.itemName || '—'}</div>
                                {exp.description && (
                                  <div className="text-xs" style={{ color: 'var(--muted)' }}>
                                    {exp.description}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4" style={{ color: 'var(--muted)' }}>
                                {exp.supplierName || '—'}
                              </td>
                              <td className="py-3 px-4" style={{ color: 'var(--muted)' }}>
                                {exp.quotationNo || '—'}
                              </td>
                              <td className="py-3 px-4">
                                {exp.quantity || 0} × {formatCurrency(exp.unitPrice, 'LKR')}
                              </td>
                              <td
                                className="py-3 pl-4 text-right font-semibold"
                                style={{ color: 'var(--emerald)' }}
                              >
                                {formatCurrency(exp.totalCost, 'LKR')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            }

            return (
              <section className="glass space-y-4" key={section.id}>
                <h2 className="text-base font-semibold m-0" style={{ color: 'var(--gold)' }}>
                  {section.title}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  {section.fields.map((field) => {
                    if (field.type === 'signature') {
                      return (
                        <div key={field.id} className="md:col-span-2 space-y-1.5">
                          <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                            {field.label}
                          </div>
                          {client.signature ? (
                            <img
                              src={client.signature}
                              alt="Client signature"
                              className="max-h-28 rounded-xl p-2"
                              style={{
                                background: 'rgba(11, 15, 25, 0.7)',
                                border: '1px solid var(--line)',
                              }}
                            />
                          ) : (
                            <div style={{ color: 'var(--muted)' }}>No signature captured</div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div
                        key={field.id}
                        className={field.type === 'textarea' ? 'md:col-span-2 space-y-1' : 'space-y-1'}
                      >
                        <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                          {field.label}
                        </div>
                        <div className="font-medium" style={{ color: 'var(--text)' }}>
                          {formatReadValue(field, client[field.id])}
                        </div>
                      </div>
                    );
                  })}

                  {section.id === 'loan' && client.existingLoan && (
                    <div
                      className="md:col-span-2 p-3.5 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3"
                      style={{
                        background: 'rgba(11, 15, 25, 0.5)',
                        border: '1px solid rgba(234, 179, 8, 0.3)',
                      }}
                    >
                      <div>
                        <div className="text-xs" style={{ color: 'var(--muted)' }}>
                          Existing Lending Institution
                        </div>
                        <div className="font-medium mt-0.5">
                          {client.existingLoanInstitution || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs" style={{ color: 'var(--muted)' }}>
                          Outstanding Balance
                        </div>
                        <div className="font-medium mt-0.5">
                          {formatCurrency(client.existingLoanBalance, 'LKR')}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs" style={{ color: 'var(--muted)' }}>
                          Monthly Installment
                        </div>
                        <div className="font-medium mt-0.5">
                          {formatCurrency(client.existingLoanInstallment, 'LKR')}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
