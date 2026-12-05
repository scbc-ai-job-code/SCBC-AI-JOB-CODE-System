import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import StepIndicator from '../components/StepIndicator.jsx';
import { CRG_BASE, STATUS, STEPS } from '../constants.js';
import Step1Company from '../form/Step1Company.jsx';
import Step2Members from '../form/Step2Members.jsx';
import Step3Directors from '../form/Step3Directors.jsx';
import Step4BeneficialOwners from '../form/Step4BeneficialOwners.jsx';
import Step5Documents from '../form/Step5Documents.jsx';
import Step6Fees from '../form/Step6Fees.jsx';
import useCRGUser from '../hooks/useCRGUser.js';
import { createApplication, getApplication, newApplicationId, saveDraft, submitForVerification, updateDocuments } from '../services/crgService.js';
import { emptyForm, toFormState } from '../utils/formModel.js';
import { setIn } from '../utils/objectPath.js';
import { validateForSubmit, validateStep } from '../utils/validation.js';
import { canCreate, canEditForm } from '../utils/workflow.js';

// Staff-only wizard. A Draft is created when Step 1 is completed and saved on every "Next", so documents can be uploaded in Step 5.
export default function CRGForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useCRGUser();
  const isNew = !id;
  const [newId] = useState(() => (isNew ? newApplicationId() : null));
  const appId = id || newId;
  const exists = useRef(!isNew);
  const appRefObj = useRef(null);

  const [app, setApp] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [step, setStep] = useState(1);
  const [done, setDone] = useState([]);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (isNew) return;
    getApplication(id).then((a) => {
      if (!a) setLoadError('Application not found.');
      else {
        const loaded = toFormState(a);
        appRefObj.current = a;
        setApp(a);
        setForm(loaded);
        setDone(STEPS.map((s) => s.n).filter((n) => Object.keys(validateStep(n, loaded)).length === 0));
      }
    }).catch(() => setLoadError('You do not have access to this application.')).finally(() => setLoading(false));
  }, [id, isNew]);

  const update = (path, value) => {
    setForm((f) => setIn(f, path, value));
    setErrors((e) => { if (!(path in e)) return e; const { [path]: _drop, ...rest } = e; return rest; });
    setNotice(null);
  };

  // Create the Draft the first time, otherwise update it.
  const persist = async (data = form) => {
    if (!exists.current) {
      await createApplication(appId, user, data);
      exists.current = true;
      const created = await getApplication(appId);
      appRefObj.current = created;
      setApp(created);
      return created;
    }
    const currentApp = appRefObj.current || app;
    if (currentApp) {
      await saveDraft(currentApp, user, data);
    }
    return currentApp;
  };

  const ensureApplication = async () => {
    if (exists.current && (appRefObj.current || app)) return appRefObj.current || app;
    return persist(form);
  };

  const guard = async (fn) => {
    setSaving(true);
    try { await fn(); return true; } catch (e) {
      if (e.errors && Object.keys(e.errors).length) setErrors(e.errors);
      setNotice({ type: 'danger', text: e.code === 'permission-denied' ? 'Not allowed: you can edit only your own Draft or Correction Required applications.' : e.message });
      return false;
    } finally { setSaving(false); }
  };

  const next = async () => {
    const found = validateStep(step, form);
    setErrors(found);
    if (Object.keys(found).length) { setNotice({ type: 'danger', text: 'Please fix the highlighted fields.' }); return; }
    if (step < STEPS.length && (await guard(() => persist()))) {
      setDone((d) => [...new Set([...d, step])]); setStep(step + 1); setNotice(null); window.scrollTo?.(0, 0);
    }
  };

  const saveOnly = async () => {
    if (!form.client.name.trim()) { setErrors({ 'client.name': 'Enter at least the client name to save a draft.' }); return; }
    if (await guard(() => persist())) setNotice({ type: 'success', text: 'Draft saved.' });
  };

  const onDocumentsChange = async (documents) => {
    const prevDocuments = form.documents;
    const merged = { ...form, documents };
    setForm(merged);
    const ok = await guard(async () => {
      if (!exists.current) await persist(merged);
      else await updateDocuments(appRefObj.current || app, user, documents);
    });
    if (!ok) {
      setForm((f) => ({ ...f, documents: prevDocuments }));
      throw new Error('Could not save uploaded document metadata.');
    }
  };

  const submit = async () => {
    const check = validateForSubmit(form);
    if (!check.ok) {
      setErrors(check.errors); setStep(check.stepsWithErrors[0]);
      setNotice({ type: 'danger', text: `Please complete the required fields (steps: ${check.stepsWithErrors.join(', ')}).` });
      return;
    }
    const ok = await guard(async () => {
      const current = await persist();
      await submitForVerification(current || (await getApplication(appId)), user, form);
    });
    if (ok) navigate(`${CRG_BASE}/${appId}`, { state: { message: 'Application submitted for verification.' } });
  };

  if (!user) return <div className="alert alert-warning m-3">Please sign in.</div>;
  if (isNew && !canCreate(user)) return <div className="alert alert-danger m-3">Only staff can create CRG applications.</div>;
  if (loading) return <div className="text-center py-5"><div className="spinner-border" role="status" /></div>;
  if (loadError) return <div className="alert alert-danger m-3">{loadError} <Link to={CRG_BASE}>Back to dashboard</Link></div>;
  if (!isNew && !canEditForm(app, user)) {
    return <div className="alert alert-warning m-3">This application can no longer be edited (status: {app.status}) or it belongs to another staff member. <Link to={`${CRG_BASE}/${id}`}>View it</Link></div>;
  }

  const stepProps = { form, update, errors, disabled: saving };
  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0">{isNew && !app ? 'New CRG Application' : `CRG Application ${app?.refNo || ''}`}</h4>
        <Link to={CRG_BASE} className="btn btn-outline-secondary btn-sm">Back to dashboard</Link>
      </div>

      {app?.status === STATUS.CORRECTION && app.correctionRemarks && (
        <div className="alert alert-warning"><strong>Correction required:</strong> {app.correctionRemarks}</div>
      )}
      <StepIndicator current={step} completed={done} allowJumpAll={!isNew} onSelect={setStep} />
      {notice && <div className={`alert alert-${notice.type}`}>{notice.text}</div>}

      <div className="card">
        <div className="card-body">
          {step === 1 && <Step1Company {...stepProps} />}
          {step === 2 && <Step2Members {...stepProps} />}
          {step === 3 && <Step3Directors {...stepProps} />}
          {step === 4 && <Step4BeneficialOwners {...stepProps} />}
          {step === 5 && <Step5Documents {...stepProps} appId={appId} user={user} onDocumentsChange={onDocumentsChange} ensureApplication={ensureApplication} />}
          {step === 6 && <Step6Fees {...stepProps} />}
        </div>
        <div className="card-footer d-flex justify-content-between flex-wrap gap-2">
          <button type="button" className="btn btn-outline-secondary" disabled={step === 1 || saving} onClick={() => setStep(step - 1)}>Back</button>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-outline-primary" disabled={saving} onClick={saveOnly}>Save Draft</button>
            {step < STEPS.length
              ? <button type="button" className="btn btn-primary" disabled={saving} onClick={next}>{saving ? 'Saving...' : 'Next'}</button>
              : <button type="button" className="btn btn-success" disabled={saving} onClick={submit}>{saving ? 'Submitting...' : 'Submit for Verification'}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
