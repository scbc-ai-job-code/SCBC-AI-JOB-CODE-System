export function isFirebaseConfigured() {
  const apiKey = import.meta.env.VITE_FB_API_KEY;
  const projectId = import.meta.env.VITE_FB_PROJECT_ID;
  return Boolean(
    apiKey &&
      projectId &&
      !apiKey.startsWith("your-") &&
      !projectId.startsWith("your-")
  );
}

export function withTimeout(promise, ms = 2500, label = "Request timed out") {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

const LOCAL_STORAGE_KEY = "crp_local_registrations";

export function loadLocalRegistrations() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getLocalRegistration(id) {
  const all = loadLocalRegistrations();
  return all[id] || null;
}

export function saveLocalRegistration(id, patch) {
  try {
    const all = loadLocalRegistrations();
    const existing = all[id] || {};
    all[id] = { ...existing, ...patch, id };
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(all));
    return all[id];
  } catch {
    return null;
  }
}
