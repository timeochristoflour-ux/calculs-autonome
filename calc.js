/* Calculs 2026 — mêmes formules que les tableurs des kits (voir E:\argent\outils). */
const R = {
  qc: {
    fed: [[0, .14], [58523, .205], [117045, .26], [181440, .29], [258482, .33]],
    prov: [[0, .14], [54345, .19], [108680, .24], [132245, .2575]],
    fedBpa: 16452, fedCr: .14, abat: .165, provBpa: 18952, provCr: .14,
    exem: 3500, mga: 74600, msga: 85000, base: .106, sup1: .02, sup2: .08,
    rqap: .00764, rqapMax: 103000,
  },
  on: {
    fed: [[0, .14], [58523, .205], [117045, .26], [181440, .29], [258482, .33]],
    prov: [[0, .0505], [53891, .0915], [107785, .1116], [150000, .1216], [220000, .1316]],
    fedBpa: 16452, fedCr: .14, provBpa: 12989, provCr: .0505, sur1: 5818, sur2: 7446,
    exem: 3500, ympe: 74600, yampe: 85000, base: .099, sup1: .02, sup2: .08,
  },
};

function bracketTax(x, br) {
  let t = 0;
  for (let i = 0; i < br.length; i++) {
    const lo = br[i][0], hi = i + 1 < br.length ? br[i + 1][0] : Infinity;
    if (x > lo) t += (Math.min(x, hi) - lo) * br[i][1];
  }
  return t;
}

function calcQC(profit, other) {
  const p = R.qc, P = Math.max(0, profit), O = Math.max(0, other);
  const g = Math.max(0, Math.min(P, p.mga) - p.exem);
  const rrq1 = g * (p.base + p.sup1);
  const rrq2 = Math.max(0, Math.min(P, p.msga) - p.mga) * p.sup2;
  const rqap = Math.min(P, p.rqapMax) * p.rqap;
  const ded = g * (p.base / 2 + p.sup1) + rrq2;
  const fed = x => Math.max(0, bracketTax(x, p.fed) - p.fedBpa * p.fedCr) * (1 - p.abat);
  const prov = x => Math.max(0, bracketTax(x, p.prov) - p.provBpa * p.provCr);
  const t = Math.max(0, P + O - ded);
  const fedI = fed(t) - fed(O), provI = prov(t) - prov(O);
  const total = rrq1 + rrq2 + rqap + fedI + provI;
  return { rrq: rrq1 + rrq2, rqap, fed: fedI, prov: provI, total, pct: P ? total / P : 0, month: total / 12 };
}

function ohp(x) {
  if (x <= 20000) return 0;
  if (x <= 36000) return Math.min(300, .06 * (x - 20000));
  if (x <= 48000) return Math.min(450, 300 + .06 * (x - 36000));
  if (x <= 72000) return Math.min(600, 450 + .25 * (x - 48000));
  if (x <= 200000) return Math.min(750, 600 + .25 * (x - 72000));
  return Math.min(900, 750 + .25 * (x - 200000));
}

function calcON(profit, other) {
  const p = R.on, P = Math.max(0, profit), O = Math.max(0, other);
  const g = Math.max(0, Math.min(P, p.ympe) - p.exem);
  const cpp1 = g * (p.base + p.sup1);
  const cpp2 = Math.max(0, Math.min(P, p.yampe) - p.ympe) * p.sup2;
  const ded = g * (p.base / 2 + p.sup1) + cpp2;
  const fed = x => Math.max(0, bracketTax(x, p.fed) - p.fedBpa * p.fedCr);
  const provBasic = x => Math.max(0, bracketTax(x, p.prov) - p.provBpa * p.provCr);
  const prov = x => { const b = provBasic(x); return b + .2 * Math.max(0, b - p.sur1) + .36 * Math.max(0, b - p.sur2) + ohp(x); };
  const t = Math.max(0, P + O - ded);
  const fedI = fed(t) - fed(O), provI = prov(t) - prov(O);
  const total = cpp1 + cpp2 + fedI + provI;
  return { cpp: cpp1 + cpp2, fed: fedI, prov: provI, total, pct: P ? total / P : 0, month: total / 12 };
}

function taxesQC(amount, mode) {
  const TPS = .05, TVQ = .09975, k = 1 + TPS + TVQ;
  const ht = mode === "retirer" ? amount / k : amount;
  const tps = ht * TPS, tvq = ht * TVQ;
  return { ht, tps, tvq, ttc: ht + tps + tvq };
}

/* Salaire net d'un salarié au Québec, 2026 (estimation). */
function netQC(G) {
  G = Math.max(0, G);
  const p = R.qc, g = Math.max(0, Math.min(G, 74600) - 3500);
  const qpp2 = Math.max(0, Math.min(G, 85000) - 74600) * .04;
  const qpp = g * .063 + qpp2, qpip = Math.min(G, 103000) * .0043, ei = Math.min(G, 68900) * .013;
  const enh = g * .01 + qpp2;
  const fedCred = (p.fedBpa + Math.min(1501, G) + g * .053 + ei + qpip) * p.fedCr;
  const fed = Math.max(0, bracketTax(G - enh, p.fed) - fedCred) * (1 - p.abat);
  const prov = Math.max(0, bracketTax(Math.max(0, G - enh - Math.min(.06 * G, 1450)), p.prov) - p.provBpa * p.provCr);
  const net = G - qpp - qpip - ei - fed - prov;
  return { qpp, qpip, ei, fed, prov, net };
}

/* Taxes de vente par province, 2026. */
const PROV = {
  QC: { n: "Québec", gst: .05, pst: .09975, pl: "TVQ" }, ON: { n: "Ontario", hst: .13 },
  BC: { n: "Colombie-Britannique", gst: .05, pst: .07, pl: "TVP" }, AB: { n: "Alberta", gst: .05, pst: 0 },
  SK: { n: "Saskatchewan", gst: .05, pst: .06, pl: "TVP" }, MB: { n: "Manitoba", gst: .05, pst: .07, pl: "TVD" },
  NB: { n: "Nouveau-Brunswick", hst: .15 }, NS: { n: "Nouvelle-Écosse", hst: .14 },
  PE: { n: "Île-du-Prince-Édouard", hst: .15 }, NL: { n: "Terre-Neuve-et-Labrador", hst: .15 },
  YT: { n: "Yukon", gst: .05, pst: 0 }, NT: { n: "Territoires du Nord-Ouest", gst: .05, pst: 0 }, NU: { n: "Nunavut", gst: .05, pst: 0 },
};
function salesTax(code, amount, mode) {
  const p = PROV[code], rate = p.hst !== undefined ? p.hst : p.gst + p.pst;
  const base = mode === "retirer" ? amount / (1 + rate) : amount;
  const lines = p.hst !== undefined ? [["TVH", p.hst, base * p.hst]]
    : [["TPS", p.gst, base * p.gst]].concat(p.pst ? [[p.pl, p.pst, base * p.pst]] : []);
  return { base, rate, lines, total: base * (1 + rate) };
}

if (typeof module !== "undefined") module.exports = { calcQC, calcON, taxesQC, netQC, salesTax };
