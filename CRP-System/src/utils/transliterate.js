/**
 * Transliterates Latin/IAST text into the target Indic script via Aksharamukha,
 * falling back to Google Input Tools if the primary request fails.
 */
async function transliterate(text, target, itc) {
  if (!text || !text.trim()) return "";

  try {
    const res = await fetch(
      `https://aksharamukha-plugin.appspot.com/api/public?source=IAST&target=${target}&text=${encodeURIComponent(text)}`
    );
    if (res.ok) return await res.text();
  } catch {
    // Fall through to Google Input Tools
  }

  try {
    const res = await fetch(
      `https://inputtools.google.com/request?text=${encodeURIComponent(text)}&itc=${itc}&num=1`
    );
    const data = await res.json();
    if (data[0] === "SUCCESS") return data[1][0][1][0];
  } catch {
    // Return empty string when both providers fail
  }

  return "";
}

/** Transliterates text into Tamil script. */
export function toTamil(text) {
  return transliterate(text, "Tamil", "ta-t-i0-und");
}

/** Transliterates text into Sinhala script. */
export function toSinhala(text) {
  return transliterate(text, "Sinhala", "si-t-i0-und");
}
