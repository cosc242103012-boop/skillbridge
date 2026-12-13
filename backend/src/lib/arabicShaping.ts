// Arabic-script shaping (Arabic, Urdu, Persian, Pashto, Sindhi...) and simplified bidirectional ordering.
// Needed because PDFs do not shape text: every letter must be mapped to its initial/medial/final/isolated glyph by us.
// FORMS is generated from Unicode Arabic Presentation Forms data, filtered to glyphs present in the bundled font
// (assets/fonts/FreeSerif-Subset.ttf): base code point -> [isolated, final, initial, medial] (0 = absent).
// LIMITS (documented in TESTING_REPORT.md): vowel marks (harakat) are dropped, and the bidi logic is built for NAMES and short
// titles (one paragraph, no embedded isolates/overrides), not for arbitrary documents.
// prettier-ignore
const FORMS: Record<number, [number, number, number, number]> = {1569:[65152,0,0,0],1570:[65153,65154,0,0],1571:[65155,65156,0,0],1572:[65157,65158,0,0],1573:[65159,65160,0,0],1574:[65161,65162,65163,65164],1575:[65165,65166,0,0],1576:[65167,65168,65169,65170],1577:[65171,65172,0,0],1578:[65173,65174,65175,65176],1579:[65177,65178,65179,65180],1580:[65181,65182,65183,65184],1581:[65185,65186,65187,65188],1582:[65189,65190,65191,65192],1583:[65193,65194,0,0],1584:[65195,65196,0,0],1585:[65197,65198,0,0],1586:[65199,65200,0,0],1587:[65201,65202,65203,65204],1588:[65205,65206,65207,65208],1589:[65209,65210,65211,65212],1590:[65213,65214,65215,65216],1591:[65217,65218,65219,65220],1592:[65221,65222,65223,65224],1593:[65225,65226,65227,65228],1594:[65229,65230,65231,65232],1601:[65233,65234,65235,65236],1602:[65237,65238,65239,65240],1603:[65241,65242,65243,65244],1604:[65245,65246,65247,65248],1605:[65249,65250,65251,65252],1606:[65253,65254,65255,65256],1607:[65257,65258,65259,65260],1608:[65261,65262,0,0],1609:[65263,65264,64488,64489],1610:[65265,65266,65267,65268],1649:[64336,64337,0,0],1655:[64477,0,0,0],1657:[64358,64359,64360,64361],1658:[64350,64351,64352,64353],1659:[64338,64339,64340,64341],1662:[64342,64343,64344,64345],1663:[64354,64355,64356,64357],1664:[64346,64347,64348,64349],1667:[64374,64375,64376,64377],1668:[64370,64371,64372,64373],1670:[64378,64379,64380,64381],1671:[64382,64383,64384,64385],1672:[64392,64393,0,0],1676:[64388,64389,0,0],1677:[64386,64387,0,0],1678:[64390,64391,0,0],1681:[64396,64397,0,0],1688:[64394,64395,0,0],1700:[64362,64363,64364,64365],1702:[64366,64367,64368,64369],1705:[64398,64399,64400,64401],1709:[64467,64468,64469,64470],1711:[64402,64403,64404,64405],1713:[64410,64411,64412,64413],1715:[64406,64407,64408,64409],1722:[64414,64415,0,0],1723:[64416,64417,64418,64419],1726:[64426,64427,64428,64429],1728:[64420,64421,0,0],1729:[64422,64423,64424,64425],1733:[64480,64481,0,0],1734:[64473,64474,0,0],1735:[64471,64472,0,0],1736:[64475,64476,0,0],1737:[64482,64483,0,0],1739:[64478,64479,0,0],1740:[64508,64509,64510,64511],1744:[64484,64485,64486,64487],1746:[64430,64431,0,0],1747:[64432,64433,0,0]};
// prettier-ignore
const LIGATURES: Record<number, [number, number]> = {1570:[65269,65270],1571:[65271,65272],1573:[65273,65274],1575:[65275,65276]}; // lam + alef variant -> [isolated, final]
const LAM = 0x644, TATWEEL = 0x640;
const MARKS = /[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g;
const ZWNJ = 0x200c, ZWJ = 0x200d;

export type Dir = 'R' | 'L' | 'N';
export const isArabicScript = (cp: number) => (cp >= 0x600 && cp <= 0x6ff) || (cp >= 0x750 && cp <= 0x77f) || (cp >= 0xfb50 && cp <= 0xfdff) || (cp >= 0xfe70 && cp <= 0xfeff);
const isArabicNeutral = (cp: number) => cp === 0x60c || cp === 0x61b || cp === 0x61f || cp === 0x66a || cp === 0x66b || cp === 0x66c || cp === 0x6d4;
const isArabicDigit = (cp: number) => (cp >= 0x660 && cp <= 0x669) || (cp >= 0x6f0 && cp <= 0x6f9);

export function direction(cp: number): Dir {
  if (isArabicScript(cp) && !isArabicNeutral(cp) && !isArabicDigit(cp)) return 'R';
  if (cp === 0x20 || cp === 0xa0 || cp === 0x2d || cp === 0x2e || cp === 0x2c || cp === 0x27 || cp === 0x2019 || cp === 0x2010 || cp === 0x2011 || isArabicNeutral(cp) || cp === ZWNJ || cp === ZWJ) return 'N';
  return 'L';
}

const canJoinNext = (cp: number) => cp === TATWEEL || (FORMS[cp] ? FORMS[cp][2] !== 0 : false); // dual-joining: connects to the following letter
const canJoinPrev = (cp: number) => cp === TATWEEL || (FORMS[cp] ? FORMS[cp][1] !== 0 : false); // dual or right-joining: connects to the previous letter

/** Shape one logical-order run of Arabic-script text into presentation-form code points (still logical order). */
export function shapeArabic(run: number[]): number[] {
  const s = run.filter((c) => c !== ZWJ);
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const cp = s[i], prev = i > 0 ? s[i - 1] : 0;
    const joinPrev = prev !== 0 && prev !== ZWNJ && canJoinNext(prev) && canJoinPrev(cp);
    if (cp === LAM && LIGATURES[s[i + 1]]) { const l = LIGATURES[s[i + 1]]; out.push(joinPrev && l[1] ? l[1] : l[0]); i++; continue; }
    const f = FORMS[cp];
    if (!f) { out.push(cp); continue; }
    const next = s[i + 1];
    const joinNext = next !== undefined && next !== ZWNJ && canJoinNext(cp) && canJoinPrev(next);
    let form = joinPrev ? (joinNext ? 3 : 1) : joinNext ? 2 : 0; // medial, final, initial, isolated
    if (!f[form]) form = form === 3 ? (f[1] ? 1 : 0) : 0;      // fall back: medial->final->isolated
    out.push(f[form] || f[0] || cp);
  }
  return out;
}

/** Turn a logical string into code points in VISUAL (left-to-right drawing) order, with Arabic letters shaped. */
export function toVisual(text: string): number[] {
  const cps = [...text.normalize('NFC').replace(MARKS, '')].map((c) => c.codePointAt(0)!).filter((c) => c >= 0x20 && c !== 0x7f);
  if (!cps.length) return [];
  const dirs: Dir[] = cps.map(direction);
  const firstStrong = dirs.find((d) => d !== 'N');
  const base: 'R' | 'L' = firstStrong === 'R' ? 'R' : 'L';
  const res: ('R' | 'L')[] = dirs.map((d, i) => {
    if (d !== 'N') return d;
    let l: Dir = 'N', r: Dir = 'N';
    for (let j = i - 1; j >= 0; j--) if (dirs[j] !== 'N') { l = dirs[j]; break; }
    for (let j = i + 1; j < dirs.length; j++) if (dirs[j] !== 'N') { r = dirs[j]; break; }
    return l !== 'N' && l === r ? (l as 'R' | 'L') : base; // between two runs of the same direction a space belongs to them
  });
  const runs: { dir: 'R' | 'L'; cps: number[] }[] = [];
  cps.forEach((cp, i) => { const last = runs[runs.length - 1]; if (last && last.dir === res[i]) last.cps.push(cp); else runs.push({ dir: res[i], cps: [cp] }); });
  const ordered = base === 'R' ? [...runs].reverse() : runs;
  const out: number[] = [];
  for (const r of ordered) {
    if (r.dir === 'R') out.push(...shapeArabic(r.cps).filter((c) => c !== ZWNJ).reverse());
    else out.push(...r.cps.filter((c) => c !== ZWNJ && c !== ZWJ));
  }
  return out;
}

/** Code points that must exist in the font for this text to print (base letter OR one of its shaped forms). */
export const requiredGlyphChoices = (cp: number): number[] => (FORMS[cp] ? [cp, ...FORMS[cp].filter(Boolean)] : [cp]);
