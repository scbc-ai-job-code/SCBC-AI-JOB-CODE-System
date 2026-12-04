import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import Layout from "../components/Layout.jsx";
import { db } from "../firebase.js";
import Step8Review from "./steps/Step8Review.jsx";
import {
  getLocalRegistration,
  isFirebaseConfigured,
  withTimeout,
} from "../utils/firestoreSync.js";

export default function Review() {
  const { id } = useParams();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadRecord() {
      setLoading(true);
      setError("");
      const localRecord = getLocalRegistration(id);

      if (!isFirebaseConfigured() || id.startsWith("local-")) {
        if (localRecord) {
          setRecord(localRecord);
        } else {
          setError("Registration record not found.");
        }
        setLoading(false);
        return;
      }

      try {
        const snap = await withTimeout(
          getDoc(doc(db, "registrations", id)),
          3000,
          "Firestore load timed out"
        );
        if (cancelled) return;
        if (!snap.exists()) {
          if (localRecord) {
            setRecord(localRecord);
          } else {
            setError("Registration record not found.");
          }
          setLoading(false);
          return;
        }
        setRecord({ id: snap.id, ...snap.data() });
      } catch (err) {
        if (!cancelled) {
          if (localRecord) {
            setRecord(localRecord);
          } else {
            setError(err?.message || "Failed to load registration.");
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadRecord();
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <Layout activeItem="review">
      <div className="page-heading">
        <div>
          <h2>Review &amp; Submit</h2>
          <p className="muted">
            Reference: {record?.refNo || id}
          </p>
        </div>
        <Link to={`/register/${id}`} className="btn">
          Edit Registration
        </Link>
      </div>

      {loading ? (
        <div className="glass">
          <p className="muted">Loading application summary...</p>
        </div>
      ) : error ? (
        <div className="notice">{error}</div>
      ) : (
        <Step8Review
          registrationId={id}
          refNo={record.refNo}
          formData={record.formData || {}}
          documents={record.documents || {}}
          documentNames={record.documentNames || {}}
          documentMeta={record.documentMeta || {}}
        />
      )}
    </Layout>
  );
}
