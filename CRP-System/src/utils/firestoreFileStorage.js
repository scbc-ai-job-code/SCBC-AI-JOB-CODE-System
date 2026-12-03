import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../firebase.js";
import {
  isFirebaseConfigured,
  saveLocalRegistration,
  withTimeout,
} from "./firestoreSync.js";

const CHUNK_SIZE = 700000;

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Stores uploaded files in Firestore subcollection chunks (Spark free plan compatible)
 * without requiring paid Firebase Storage.
 */
export async function uploadDocumentFree(
  registrationId,
  key,
  file,
  existingDocs = {},
  existingNames = {},
  existingMeta = {},
  onProgress
) {
  if (onProgress) onProgress(5);

  if (!isFirebaseConfigured() || registrationId.startsWith("local-")) {
    const localUrl = URL.createObjectURL(file);
    saveLocalRegistration(registrationId, {
      documents: { ...existingDocs, [key]: localUrl },
      documentNames: { ...existingNames, [key]: file.name },
    });
    if (onProgress) onProgress(100);
    return {
      url: localUrl,
      meta: { name: file.name, size: file.size, chunkCount: 0 },
    };
  }

  const dataUrl = await readFileAsDataURL(file);
  const totalChunks = Math.max(1, Math.ceil(dataUrl.length / CHUNK_SIZE));

  for (let idx = 0; idx < totalChunks; idx += 1) {
    const chunk = dataUrl.slice(idx * CHUNK_SIZE, (idx + 1) * CHUNK_SIZE);
    await withTimeout(
      setDoc(
        doc(db, "registrations", registrationId, "fileChunks", `${key}_${idx}`),
        {
          key,
          index: idx,
          data: chunk,
        }
      ),
      8000,
      "Timed out uploading file chunk to Firestore"
    );
    if (onProgress) {
      onProgress(Math.round(((idx + 1) / totalChunks) * 90));
    }
  }

  const fileRefUrl = `firestore-file://${key}`;
  const meta = {
    name: file.name,
    size: file.size,
    mimeType: file.type || "application/octet-stream",
    chunkCount: totalChunks,
  };

  await withTimeout(
    setDoc(
      doc(db, "registrations", registrationId),
      {
        documents: { [key]: fileRefUrl },
        documentNames: { [key]: file.name },
        documentMeta: { [key]: meta },
      },
      { merge: true }
    ),
    5000,
    "Timed out saving document metadata"
  );

  saveLocalRegistration(registrationId, {
    documents: { ...existingDocs, [key]: fileRefUrl },
    documentNames: { ...existingNames, [key]: file.name },
    documentMeta: { ...existingMeta, [key]: meta },
  });

  if (onProgress) onProgress(100);
  return { url: fileRefUrl, meta };
}

/**
 * Opens or downloads a stored document (supports both direct URLs and Firestore-chunked files).
 */
export async function openStoredDocument(
  registrationId,
  key,
  url,
  filename,
  meta
) {
  if (!url) return;

  if (!url.startsWith("firestore-file://")) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  const chunkCount = meta?.chunkCount || 1;
  const parts = [];
  for (let idx = 0; idx < chunkCount; idx += 1) {
    const snap = await withTimeout(
      getDoc(
        doc(db, "registrations", registrationId, "fileChunks", `${key}_${idx}`)
      ),
      5000,
      "Timed out loading file from Firestore"
    );
    if (!snap.exists()) {
      throw new Error("File data not found in Firestore");
    }
    parts.push(snap.data().data || "");
  }

  const blob = dataUrlToBlob(parts.join(""));
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename || meta?.name || `${key}`;
  link.target = "_blank";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}
