import { useState } from "react";
import AddressSelects from "./AddressSelects.jsx";

/**
 * Shared repeatable add/edit/delete card workflow for array-backed registration steps.
 */
export default function RepeatableCardStep({
  title,
  singularLabel,
  dataKey,
  items = [],
  emptyDraft,
  fields,
  columns,
  onSaveList,
  showToast,
}) {
  const [draft, setDraft] = useState(() => ({ ...emptyDraft }));
  const [editingIndex, setEditingIndex] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  function updateDraft(updates) {
    setDraft((prev) => ({ ...prev, ...updates }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(updates)) {
        delete next[key];
      }
      return next;
    });
  }

  function validateDraft() {
    const nextErrors = {};
    for (const field of fields) {
      if (field.optional) continue;
      const val = draft[field.name];
      if (val === undefined || val === null || String(val).trim() === "") {
        nextErrors[field.name] = `${field.label} is required`;
      } else if (
        field.type === "email" &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim())
      ) {
        nextErrors[field.name] = "Enter a valid email address";
      } else if (field.type === "number") {
        const num = Number(val);
        if (Number.isNaN(num) || num <= (field.min ?? 0)) {
          nextErrors[field.name] = `${field.label} must be greater than ${field.min ?? 0}`;
        } else if (field.max !== undefined && num > field.max) {
          nextErrors[field.name] = `${field.label} cannot exceed ${field.max}`;
        }
      }
    }

    if (!draft.province?.trim()) nextErrors.province = "Province is required";
    if (!draft.district?.trim()) nextErrors.district = "District is required";
    if (!draft.dsOffice?.trim()) nextErrors.dsOffice = "DS Office is required";

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validateDraft()) {
      if (showToast) showToast("Please complete all required fields", "error");
      return;
    }

    const nextItems =
      editingIndex !== null
        ? items.map((item, idx) => (idx === editingIndex ? { ...draft } : item))
        : [...items, { ...draft }];

    setSaving(true);
    try {
      await onSaveList(dataKey, nextItems);
      setDraft({ ...emptyDraft });
      setEditingIndex(null);
      setErrors({});
      if (showToast) {
        showToast(
          editingIndex !== null
            ? `${singularLabel} updated`
            : `${singularLabel} added`,
          "success"
        );
      }
    } catch (err) {
      if (showToast) {
        showToast(
          err?.message || `Failed to save ${singularLabel.toLowerCase()}`,
          "error"
        );
      }
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(index) {
    setDraft({ ...emptyDraft, ...items[index] });
    setEditingIndex(index);
    setErrors({});
  }

  function handleCancelEdit() {
    setDraft({ ...emptyDraft });
    setEditingIndex(null);
    setErrors({});
  }

  async function handleDelete(index) {
    const nextItems = items.filter((_, idx) => idx !== index);
    setSaving(true);
    try {
      await onSaveList(dataKey, nextItems);
      if (editingIndex === index) {
        handleCancelEdit();
      } else if (editingIndex !== null && editingIndex > index) {
        setEditingIndex(editingIndex - 1);
      }
      if (showToast) showToast(`${singularLabel} removed`, "info");
    } catch (err) {
      if (showToast) {
        showToast(
          err?.message || `Failed to delete ${singularLabel.toLowerCase()}`,
          "error"
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="form-shell">
      <div className="panel-card">
        <div className="row between">
          <h3>{title}</h3>
          <span className="badge muted">{items.length} added</span>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col.key}>{col.label}</th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="muted">
                    No {title.toLowerCase()} added yet.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={`${item.nicPassport || "row"}-${idx}`}>
                    {columns.map((col) => (
                      <td key={col.key}>
                        {col.render ? col.render(item) : item[col.key] || "—"}
                      </td>
                    ))}
                    <td>
                      <div className="row">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleEdit(idx)}
                          disabled={saving}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDelete(idx)}
                          disabled={saving}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <form className="expense-card" onSubmit={handleSubmit}>
        <h3>
          {editingIndex !== null
            ? `Edit ${singularLabel}`
            : `Add ${singularLabel}`}
        </h3>
        <div className="form-grid">
          {fields.map((field) => {
            const inputId = `${dataKey}-${field.name}`;
            const hasError = Boolean(errors[field.name]);
            return (
              <div
                key={field.name}
                className={hasError ? "field has-error" : "field"}
              >
                <label htmlFor={inputId}>
                  {field.label}
                  {field.optional ? " (Optional)" : ""}
                </label>
                {field.type === "select" ? (
                  <select
                    id={inputId}
                    value={draft[field.name] ?? ""}
                    onChange={(e) =>
                      updateDraft({ [field.name]: e.target.value })
                    }
                  >
                    <option value="">Select {field.label.toLowerCase()}</option>
                    {(field.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={inputId}
                    type={field.type || "text"}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={draft[field.name] ?? ""}
                    onChange={(e) =>
                      updateDraft({ [field.name]: e.target.value })
                    }
                  />
                )}
                {hasError && <p className="err">{errors[field.name]}</p>}
              </div>
            );
          })}

          <AddressSelects
            idPrefix={dataKey}
            value={draft}
            onChange={updateDraft}
            errors={errors}
          />
        </div>

        <div className="row">
          <button type="submit" className="btn btn-green" disabled={saving}>
            {saving
              ? "Saving..."
              : editingIndex !== null
                ? `Update ${singularLabel}`
                : `Add ${singularLabel}`}
          </button>
          {editingIndex !== null && (
            <button
              type="button"
              className="btn"
              onClick={handleCancelEdit}
              disabled={saving}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
