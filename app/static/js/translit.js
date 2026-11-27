/*
 * NameTranslit - offline English -> Sinhala / Tamil company-name converter.
 *
 * Why this exists: the old code asked a free online service (MyMemory) for the
 * translation. That service has a small daily quota, echoes proper nouns back in
 * English and is blocked on many networks, so users kept seeing
 * "suggestion unavailable - please type it manually".
 *
 * This module works completely offline and instantly:
 *   1. Known company words (Holdings, Trading, International, ...) and the
 *      "(Pvt) Ltd" / "PLC" endings are replaced with their proper Sinhala/Tamil forms.
 *   2. Every other word is transliterated phonetically (how it sounds), which is
 *      how company names are normally written in Sinhala and Tamil.
 *   3. Short ALL-CAPS abbreviations (ABC, SCBC) are spelt letter by letter.
 *
 * The result is only a suggestion; the form fields stay editable.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.NameTranslit = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const ZWJ = "\u200D";

  // ---------- Script tables ----------
  const SCRIPTS = {
    si: {
      virama: "\u0DCA",
      cons: {
        K: "ක", KH: "ඛ", G: "ග", CH: "ච", J: "ජ", T: "ට", D: "ඩ", TH: "ත", DH: "ද",
        N: "න", P: "ප", F: "ෆ", B: "බ", BH: "භ", M: "ම", Y: "ය", R: "ර", L: "ල",
        V: "ව", SH: "ෂ", S: "ස", H: "හ", Z: "ස"
      },
      sign: {
        A: "", AA: "ා", I: "ි", II: "ී", U: "ු", UU: "ූ", E: "ෙ", EE: "ේ",
        O: "ො", OO: "ෝ", AI: "ෛ", AU: "ෞ"
      },
      indep: {
        A: "අ", AA: "ආ", I: "ඉ", II: "ඊ", U: "උ", UU: "ඌ", E: "එ", EE: "ඒ",
        O: "ඔ", OO: "ඕ", AI: "ඓ", AU: "ඖ"
      },
      nasal: "ං",
      // consonants that can take the "ra" conjunct: ක්‍ර ට්‍ර ප්‍ර ...
      rakar: ["K", "KH", "G", "T", "D", "TH", "DH", "P", "B", "BH", "F", "S", "SH"],
      letters: {
        A: "ඒ", B: "බී", C: "සී", D: "ඩී", E: "ඊ", F: "එෆ්", G: "ජී", H: "එච්", I: "අයි",
        J: "ජේ", K: "කේ", L: "එල්", M: "එම්", N: "එන්", O: "ඕ", P: "පී", Q: "කියු",
        R: "ආර්", S: "එස්", T: "ටී", U: "යූ", V: "වී", W: "ඩබ්ලිව්", X: "එක්ස්",
        Y: "වයි", Z: "සෙඩ්"
      }
    },
    ta: {
      virama: "\u0BCD",
      cons: {
        K: "க", KH: "க", G: "க", CH: "ச", J: "ஜ", T: "ட", D: "ட", TH: "த", DH: "த",
        N: "ன", P: "ப", F: "ஃப", B: "ப", BH: "ப", M: "ம", Y: "ய", R: "ர", L: "ல",
        V: "வ", SH: "ஷ", S: "ஸ", H: "ஹ", Z: "ஸ"
      },
      sign: {
        A: "", AA: "ா", I: "ி", II: "ீ", U: "ு", UU: "ூ", E: "ெ", EE: "ே",
        O: "ொ", OO: "ோ", AI: "ை", AU: "ௌ"
      },
      indep: {
        A: "அ", AA: "ஆ", I: "இ", II: "ஈ", U: "உ", UU: "ஊ", E: "எ", EE: "ஏ",
        O: "ஒ", OO: "ஓ", AI: "ஐ", AU: "ஔ"
      },
      nasal: "ங்",
      rakar: [],
      letters: {
        A: "ஏ", B: "பி", C: "சி", D: "டி", E: "ஈ", F: "எஃப்", G: "ஜி", H: "எச்", I: "ஐ",
        J: "ஜே", K: "கே", L: "எல்", M: "எம்", N: "என்", O: "ஓ", P: "பி", Q: "கியூ",
        R: "ஆர்", S: "எஸ்", T: "டி", U: "யூ", V: "வி", W: "டபிள்யூ", X: "எக்ஸ்",
        Y: "வை", Z: "செட்"
      }
    }
  };

  // ---------- Known words / endings ----------
  const PHRASES = [
    // (Pvt) Ltd, Private Limited, (Private) Limited Company ...
    {
      re: /(?:\(\s*)?\b(?:private|pvt)\b\.?(?:\s*\))?\s*(?:\(\s*)?\b(?:limited|ltd)\b\.?(?:\s*\))?(?:\s+\b(?:company|co)\b\.?)?/i,
      si: "(පුද්ගලික) සමාගම",
      ta: "(தனியார்) கம்பனி"
    },
    {
      re: /\b(?:public\s+limited(?:\s+company)?|plc)\b\.?/i,
      si: "පීඑල්සී",
      ta: "பிஎல்சி"
    }
  ];

  const DICT = {
    pvt: ["පුද්ගලික", "தனியார்"],
    private: ["පුද්ගලික", "தனியார்"],
    limited: ["ලිමිටඩ්", "லிமிடெட்"],
    ltd: ["ලිමිටඩ්", "லிமிடெட்"],
    company: ["සමාගම", "கம்பனி"],
    co: ["සමාගම", "கம்பனி"],
    holdings: ["හෝල්ඩිංස්", "ஹோல்டிங்ஸ்"],
    trading: ["ට්‍රේඩින්", "டிரேடிங்"],
    traders: ["ට්‍රේඩර්ස්", "டிரேடர்ஸ்"],
    lanka: ["ලංකා", "லங்கா"],
    ceylon: ["සිලෝන්", "சிலோன்"],
    international: ["ඉන්ටර්නැෂනල්", "இன்டர்நேஷனல்"],
    global: ["ග්ලෝබල්", "குளோபல்"],
    group: ["ග්‍රෲප්", "குரூப்"],
    enterprises: ["එන්ටර්ප්‍රයිසස්", "என்டர்பிரைசஸ்"],
    enterprise: ["එන්ටර්ප්‍රයිස්", "என்டர்பிரைஸ்"],
    solutions: ["සොලූෂන්ස්", "சொல்யூஷன்ஸ்"],
    technologies: ["ටෙක්නොලොජීස්", "டெக்னாலஜீஸ்"],
    technology: ["ටෙක්නොලොජි", "டெக்னாலஜி"],
    industries: ["ඉන්ඩස්ට්‍රීස්", "இன்டஸ்ட்ரீஸ்"],
    services: ["සර්විසස්", "சர்வீசஸ்"],
    service: ["සර්විස්", "சர்வீஸ்"],
    construction: ["කන්ස්ට්‍රක්ෂන්", "கன்ஸ்ட்ரக்ஷன்"],
    constructions: ["කන්ස්ට්‍රක්ෂන්ස්", "கன்ஸ்ட்ரக்ஷன்ஸ்"],
    exports: ["එක්ස්පෝර්ට්ස්", "எக்ஸ்போர்ட்ஸ்"],
    imports: ["ඉම්පෝර්ට්ස්", "இம்போர்ட்ஸ்"],
    engineering: ["එන්ජිනියරින්", "இன்ஜினியரிங்"],
    investments: ["ඉන්වෙස්ට්මන්ට්ස්", "இன்வெஸ்ட்மென்ட்ஸ்"],
    developers: ["ඩිවැලපර්ස්", "டெவலப்பர்ஸ்"],
    foods: ["ෆූඩ්ස්", "புட்ஸ்"],
    travels: ["ට්‍රැවල්ස්", "டிராவல்ஸ்"],
    and: ["සහ", "மற்றும்"],
    the: ["", ""]
  };

  // ---------- Phoneme building ----------
  const isVowel = c => !!c && "aeiou".indexOf(c) >= 0;

  const CONS_DIGRAPH = { ch: "CH", sh: "SH", th: "TH", ph: "F", gh: "G", kh: "KH", dh: "DH", bh: "BH", wh: "V" };
  const VOWEL_DIGRAPH = {
    aa: "AA", ee: "II", ea: "II", ie: "II", oo: "UU", ou: "AU", ow: "AU",
    ai: "EE", ay: "EE", ei: "EE", ey: "EE", oa: "OO", oi: "AI", oy: "AI",
    au: "OO", aw: "OO", eu: "UU", ew: "UU"
  };
  const CONS_SINGLE = {
    b: "B", d: "D", f: "F", g: "G", h: "H", j: "J", k: "K", l: "L", m: "M",
    n: "N", p: "P", q: "K", r: "R", s: "S", t: "T", v: "V", w: "V", z: "Z"
  };
  const VOWEL_SINGLE = { a: "A", e: "E", i: "I", o: "O", u: "U" };

  function normalise(word) {
    let w = word.toLowerCase();
    w = w.replace(/^kn/, "n").replace(/^wr/, "r").replace(/^ps/, "s");
    w = w.replace(/tch/g, "ch").replace(/dge/g, "je").replace(/ck/g, "k");
    w = w.replace(/(tion|sion|cian)/g, "shan");
    w = w.replace(/qu/g, "kw").replace(/x/g, "ks");
    w = w.replace(/([bcdfgklmnprstvz])\1/g, "$1");     // double consonants -> single
    w = w.replace(/([aeiou])h$/, "$1");                 // silent final h (Sarah)
    // silent final e (Lake, Table): consonant + e with an earlier vowel
    if (/[^aeiouy]e$/.test(w) && w.length > 3 && /[aeiouy]/.test(w.slice(0, -2))) {
      w = w.slice(0, -1);
    }
    return w;
  }

  function toPhonemes(word) {
    const w = normalise(word);
    const ph = [];
    let i = 0;

    while (i < w.length) {
      const c = w[i];
      const two = w.substr(i, 2);
      const next = w[i + 1];
      const after = w[i + 2];

      if (!/[a-z]/.test(c)) { i += 1; continue; }

      // "ng"
      if (two === "ng") {
        ph.push({ t: "NASAL" });
        if (isVowel(after)) ph.push({ t: "C", p: "G" });
        i += 2; continue;
      }
      // n before k / g -> nasal
      if (c === "n" && (next === "k" || next === "g")) {
        ph.push({ t: "NASAL" });
        i += 1; continue;
      }
      // r-coloured vowels: ar, er, ir, ur, or when not followed by a vowel
      if (next === "r" && !isVowel(after) && after !== "y" && "aeiou".indexOf(c) >= 0) {
        if (c === "a") ph.push({ t: "V", p: "AA" });
        else if (c === "o") ph.push({ t: "V", p: "OO" });
        else ph.push({ t: "V", p: "A" });
        ph.push({ t: "C", p: "R" });
        i += 2; continue;
      }
      if (CONS_DIGRAPH[two]) { ph.push({ t: "C", p: CONS_DIGRAPH[two] }); i += 2; continue; }
      if (VOWEL_DIGRAPH[two]) { ph.push({ t: "V", p: VOWEL_DIGRAPH[two] }); i += 2; continue; }

      if (c === "c") {
        ph.push({ t: "C", p: (next === "e" || next === "i" || next === "y") ? "S" : "K" });
        i += 1; continue;
      }
      if (c === "y") {
        const prev = w[i - 1];
        const asVowel = (i > 0 && !isVowel(prev) && !isVowel(next)) || (i === 0 && next && !isVowel(next));
        ph.push(asVowel ? { t: "V", p: "I" } : { t: "C", p: "Y" });
        i += 1; continue;
      }
      if (CONS_SINGLE[c]) { ph.push({ t: "C", p: CONS_SINGLE[c] }); i += 1; continue; }
      if (VOWEL_SINGLE[c]) { ph.push({ t: "V", p: VOWEL_SINGLE[c], single: true }); i += 1; continue; }
      i += 1;
    }

    return adjustVowels(ph);
  }

  // Decide long/short vowels from the syllable shape and add glides.
  function adjustVowels(ph) {
    const out = [];
    for (let k = 0; k < ph.length; k++) {
      const cur = ph[k];
      const n1 = ph[k + 1];
      const n2 = ph[k + 2];
      const isFinal = k === ph.length - 1;

      if (cur.t !== "V" || !cur.single) { out.push(cur); continue; }

      let p = cur.p;
      const openSyllable = n1 && n1.t === "C" && n2 && n2.t === "V";

      if (p === "A" && isFinal) p = "AA";
      else if (p === "O" && (isFinal || openSyllable)) p = "OO";
      else if (p === "E" && openSyllable) p = "EE";
      else if (p === "E" && isFinal && k > 0) p = "II";          // me, he
      else if (p === "U") {
        const closed = n1 && n1.t === "C" && (!n2 || n2.t !== "V");
        if (closed && k > 0) p = "A";                              // sun, bus -> "san", "bas"
      }

      out.push({ t: "V", p });

      // glide between i/u and a following vowel (Media -> Mediya)
      if ((cur.p === "I" || cur.p === "U") && n1 && n1.t === "V") {
        out.push({ t: "C", p: cur.p === "I" ? "Y" : "V" });
      }
    }
    return out;
  }

  // ---------- Rendering ----------
  function render(phonemes, lang) {
    const S = SCRIPTS[lang];
    let out = "";
    let open = false;     // a consonant was written and still waits for its vowel
    let lastCons = null;

    phonemes.forEach((p, idx) => {
      if (p.t === "V") {
        out += open ? S.sign[p.p] : S.indep[p.p];
        open = false;
        return;
      }

      if (p.t === "NASAL") {
        if (lang === "si") {
          if (open) { out += S.virama + S.cons.N; lastCons = "N"; }   // rare: no vowel before the nasal
          else out += S.nasal;
        } else {
          out += (open ? S.virama : "") + S.nasal;                    // ங்
          open = false;
        }
        return;
      }

      // consonant
      let glyph = S.cons[p.p];
      if (lang === "ta") {
        if (p.p === "S" && idx === 0 && phonemes[1] && phonemes[1].t === "V") glyph = "ச";
        if (p.p === "N" && idx === 0) glyph = "ந";
      }

      if (open) {
        if (lang === "si" && p.p === "R" && S.rakar.indexOf(lastCons) >= 0) {
          out += S.virama + ZWJ + glyph;       // ක්‍ර, ට්‍ර ...
          lastCons = "R";
          return;
        }
        out += S.virama;
      }
      out += glyph;
      open = true;
      lastCons = p.p;
    });

    if (open) out += S.virama;
    return out;
  }

  function spellLetters(word, lang) {
    const L = SCRIPTS[lang].letters;
    return word.toUpperCase().split("").map(ch => L[ch] || ch).join("");
  }

  function convertWord(word, lang, allowSpelling) {
    const lower = word.toLowerCase();
    if (DICT[lower]) return DICT[lower][lang === "si" ? 0 : 1];

    // short ALL-CAPS abbreviations -> letter by letter (ABC, SCBC)
    if (allowSpelling && word.length >= 2 && word.length <= 4 && word === word.toUpperCase()) {
      return spellLetters(word, lang);
    }
    return render(toPhonemes(word), lang);
  }

  /**
   * Convert an English company name to Sinhala ("si") or Tamil ("ta").
   * Spaces, digits, brackets and punctuation are kept as typed.
   */
  function transliterate(text, lang) {
    if (!text || !SCRIPTS[lang]) return "";
    const input = String(text);
    const hasLower = /[a-z]/.test(input);                // all-caps input -> don't spell letters out

    // 1) swap known endings such as "(Pvt) Ltd" / "PLC" for placeholders
    let work = input;
    PHRASES.forEach((p, k) => {
      work = work.replace(new RegExp(p.re.source, "gi"), "\uE000" + k + "\uE001");
    });

    // 2) walk through placeholders, words and separators
    const parts = [];
    const master = /\uE000(\d+)\uE001|([A-Za-z]+)|([^A-Za-z\uE000]+)/g;
    let m;
    while ((m = master.exec(work)) !== null) {
      if (m[1] !== undefined) parts.push(PHRASES[Number(m[1])][lang]);
      else if (m[2] !== undefined) parts.push(convertWord(m[2], lang, hasLower));
      else parts.push(m[3]);
    }

    return parts.join("").replace(/\s{2,}/g, " ").trim();
  }

  return { transliterate };
});