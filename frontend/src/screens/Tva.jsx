import React, { useState, useMemo } from "react";
import { theme } from "../lib/theme";
import { arrondi, eclater, ventiler } from "../lib/tva";
import { parseTva } from "../lib/api";
import FileDrop from "../components/FileDrop";
import ModuleShell from "../components/ModuleShell";
import { Message, champ, primaryBtn, smallBtn } from "../components/ui";

const TAUX = ["20", "10", "5.5", "2.1", "0"];
const NATURES = {
  facture: "Facture",
  facture_n1: "Facture N-1",
  avoir: "Avoir",
  acompte: "Acompte / attente",
  trop_percu: "Trop-perçu",
  autre: "Autre écriture",
};
// Un encaissement reçu d'avance part à 20 % ; une facture N-1 n'a pas de défaut.
const tauxDefaut = (l) =>
  l.nature === "acompte" || l.nature === "trop_percu" ? "20" : "";

const fmt = (n) =>
  n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const labelTaux = (t) => `${t.replace(".", ",")} %`;
const dateFr = (iso) => (iso ? iso.split("-").reverse().join("/") : "");

export default function Tva() {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [choix, setChoix] = useState({}); // { idLigne: { taux, eclat } }, voir lib/tva.js
  const [enTtc, setEnTtc] = useState(false);
  const [ouverts, setOuverts] = useState(new Set());
  const [showHelp, setShowHelp] = useState(false);
  const [copie, setCopie] = useState("");

  const charger = async (f, date = "") => {
    setBusy(true);
    setError("");
    setCopie("");
    try {
      const d = await parseTva(f, date);
      setData(d);
      // Les choix déjà faits sont gardés quand on change seulement la date.
      setChoix((prev) => {
        const next = {};
        d.lignes.forEach((l) => {
          if (!l.ventilation) next[l.id] = prev[l.id] || { taux: tauxDefaut(l) };
        });
        return next;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const pickFile = (f) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".csv")) {
      setError("Le fichier doit être un CSV.");
      return;
    }
    setData(null);
    setChoix({});
    setOuverts(new Set());
    setFile(f);
    charger(f);
  };

  const reset = () => {
    setFile(null);
    setData(null);
    setChoix({});
    setOuverts(new Set());
    setError("");
    setCopie("");
  };

  const tableau = useMemo(() => {
    if (!data) return null;
    const utilises = new Set(["20", "10"]);
    const parCompte = {};
    data.lignes.forEach((l) => {
      const v = ventiler(l, choix);
      if (v) Object.keys(v).forEach((t) => utilises.add(t));
      (parCompte[l.compte] ||= []).push({ ...l, v });
    });
    const taux = [...utilises].sort((a, b) => Number(b) - Number(a));
    const vide = () => Object.fromEntries(taux.map((t) => [t, { ht: 0, ttc: 0, tva: 0 }]));
    const total = vide();
    let solde = 0;
    let nonReparti = 0;
    const comptes = data.comptes.map((c) => {
      const lignes = parCompte[c.compte] || [];
      const sommes = vide();
      let reste = 0;
      lignes.forEach((l) => {
        if (!l.v) {
          reste += l.ttc;
          return;
        }
        Object.entries(l.v).forEach(([t, x]) => {
          ["ht", "ttc", "tva"].forEach((k) => {
            sommes[t][k] += x[k];
            total[t][k] += x[k];
          });
        });
      });
      solde += c.solde;
      nonReparti += reste;
      return {
        ...c,
        lignes,
        sommes,
        aChoisir: lignes.some((l) => !l.v),
        partielle: lignes.some((l) => l.partielle),
      };
    });
    const reparti = taux.reduce((s, t) => s + total[t].ttc, 0);
    return {
      taux,
      comptes,
      total,
      solde: arrondi(solde),
      nonReparti: arrondi(nonReparti),
      nbAChoisir: data.lignes.filter((l) => !ventiler(l, choix)).length,
      ecart: arrondi(solde - reparti - nonReparti),
    };
  }, [data, choix]);

  // Lignes sans taux connu, regroupées par compte.
  const aRegler = useMemo(() => {
    if (!data) return [];
    const g = {};
    data.lignes.filter((l) => !l.ventilation).forEach((l) => (g[l.compte] ||= []).push(l));
    return Object.values(g);
  }, [data]);

  const changer = (ids, valeurs) =>
    setChoix((prev) => {
      const next = { ...prev };
      ids.forEach((id) => (next[id] = { ...next[id], ...valeurs }));
      return next;
    });

  const mode = enTtc ? "ttc" : "ht";

  const copier = async () => {
    const n = (x) => arrondi(x).toFixed(2).replace(".", ",");
    const cellule = (x) => (Math.abs(x) < 0.005 ? "" : n(x));
    const { taux, comptes, total, solde } = tableau;
    const M = enTtc ? "TTC" : "HT";
    const lignes = [
      ["N° de compte", "Intitulé", `Sld. ${dateFr(data.date_arrete)}`,
        ...taux.map((t) => `${labelTaux(t)} ${M}`)],
      ...comptes.map((c) => [c.compte, c.intitule, n(c.solde),
        ...taux.map((t) => cellule(c.sommes[t][mode]))]),
      ["", "Total", n(solde), ...taux.map((t) => n(total[t][mode]))],
      ["", "TVA sur les dus", "", ...taux.map((t) => n(total[t].tva))],
    ];
    const esc = (s) =>
      String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = `<table>${lignes
      .map((r, i) => {
        const c = comptes[i - 1];
        const fond = c && c.partielle ? "background:#FCE4B0;" : "";
        const gras = i === 0 || i > comptes.length ? "font-weight:bold;" : "";
        return `<tr>${r
          .map((x, j) =>
            `<td style="${fond}${gras}${j > 1 ? "text-align:right;" : ""}">${esc(x)}</td>`)
          .join("")}</tr>`;
      })
      .join("")}</table>`;
    const texte = lignes.map((r) => r.join("\t")).join("\r\n");
    try {
      if (window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([texte], { type: "text/plain" }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(texte);
      }
      setCopie("ok");
      setTimeout(() => setCopie(""), 2500);
    } catch {
      setCopie("erreur");
    }
  };

  const basculer = (compte) =>
    setOuverts((prev) => {
      const next = new Set(prev);
      if (!next.delete(compte)) next.add(compte);
      return next;
    });

  return (
    <ModuleShell
      titre="Dus clients par taux de TVA"
      intro="Déposez l'export du grand livre, écritures lettrées comprises."
      largeur={1080}
      onReset={file ? reset : null}
      aide={
        <button onClick={() => setShowHelp(true)} style={smallBtn()}>Comment exporter les données ?</button>
      }
    >
        <FileDrop
          file={file}
          accept=".csv"
          invite="Glissez votre export CSV ici"
          onFile={pickFile}
          occupe={busy}
        />

        {error && <Message ton="erreur">{error}</Message>}

        {data && tableau && (
          <>
            {data.alertes.map((a) => <Message key={a} ton="warn">{a}</Message>)}

            {aRegler.length > 0 && (
              <section style={{ marginTop: 32 }}>
                <h2 style={h2()}>Taux à choisir</h2>
                <p style={{ margin: "0 0 14px", fontSize: 13.5, color: theme.textMuted, lineHeight: 1.5 }}>
                  L'export ne donne pas le taux de ces lignes. Les acomptes et trop-perçus sont proposés à 20 %.
                  Si une facture a deux taux, éclatez-la.
                </p>
                <div style={carte()}>
                  {aRegler.map((lignes) => (
                    <div key={lignes[0].compte} style={{ borderBottom: `1px solid ${theme.border}`, padding: "12px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                        <strong style={{ fontSize: 14, flex: 1 }}>
                          {lignes[0].compte} · {lignes[0].intitule}
                        </strong>
                        {lignes.length > 1 && (
                          <label style={{ fontSize: 12.5, color: theme.textMuted }}>
                            Tout le compte à{" "}
                            <select
                              value=""
                              onChange={(e) => changer(lignes.map((l) => l.id), { taux: e.target.value, eclat: null })}
                              style={champ()}
                            >
                              <option value="" disabled>Choisir…</option>
                              {TAUX.map((t) => <option key={t} value={t}>{labelTaux(t)}</option>)}
                            </select>
                          </label>
                        )}
                      </div>
                      {lignes.map((l) => (
                        <LigneATaux
                          key={l.id}
                          ligne={l}
                          choix={choix[l.id] || {}}
                          onChange={(valeurs) => changer([l.id], valeurs)}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section style={{ marginTop: 32 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap", marginBottom: 14 }}>
                <h2 style={{ ...h2(), margin: 0 }}>Dus clients au</h2>
                <input
                  type="date"
                  aria-label="Date d'arrêté"
                  value={data.date_arrete}
                  disabled={busy}
                  onChange={(e) => e.target.value && charger(file, e.target.value)}
                  style={{ ...champ(), colorScheme: "light" }}
                />
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={enTtc}
                    onChange={(e) => setEnTtc(e.target.checked)}
                    style={{ accentColor: theme.accent, width: 16, height: 16 }}
                  />
                  Afficher en TTC
                </label>
                <button
                  onClick={copier}
                  style={{ ...primaryBtn(false), width: "auto", marginLeft: "auto", padding: "12px 20px" }}
                >
                  {copie === "ok" ? "✓ Copié" : "Copier pour Excel"}
                </button>
              </div>

              {copie === "erreur" && (
                <Message ton="erreur">Le navigateur a bloqué la copie. Sélectionnez le tableau, puis Ctrl+C.</Message>
              )}
              {tableau.nbAChoisir > 0 && (
                <Message ton="warn">
                  {fmt(tableau.nonReparti)} € TTC ne sont pas dans les colonnes de taux :{" "}
                  {tableau.nbAChoisir} ligne(s) sans taux choisi.
                </Message>
              )}
              {tableau.ecart !== 0 && (
                <Message ton="erreur">Écart de {fmt(tableau.ecart)} € entre les soldes et la répartition.</Message>
              )}

              <div style={{ ...carte(), overflowX: "auto", marginTop: 12 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
                  <thead>
                    <tr style={{ color: theme.textMuted }}>
                      <th style={cell("left")}>N° de compte</th>
                      <th style={cell("left")}>Intitulé</th>
                      <th style={cell()}>Solde TTC</th>
                      {tableau.taux.map((t) => (
                        <th key={t} style={cell()}>{labelTaux(t)} {enTtc ? "TTC" : "HT"}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableau.comptes.map((c) => (
                      <React.Fragment key={c.compte}>
                        <tr
                          onClick={() => basculer(c.compte)}
                          style={{ cursor: "pointer", background: c.partielle ? theme.warnSoft : "transparent" }}
                        >
                          <td style={cell("left")}>
                            <button
                              aria-expanded={ouverts.has(c.compte)}
                              style={{ background: "none", border: "none", color: "inherit", font: "inherit", cursor: "pointer", padding: 0 }}
                            >
                              <span style={{ display: "inline-block", width: 16, color: theme.textDim }}>
                                {ouverts.has(c.compte) ? "▾" : "▸"}
                              </span>
                              {c.compte}
                            </button>
                          </td>
                          <td style={cell("left")}>
                            {c.intitule}
                            {c.aChoisir && <span style={{ color: theme.accentText }}> · taux à choisir</span>}
                          </td>
                          <td style={cell()}>{fmt(c.solde)}</td>
                          {tableau.taux.map((t) => <Montant key={t} v={c.sommes[t][mode]} />)}
                        </tr>
                        {ouverts.has(c.compte) &&
                          c.lignes.map((l) => (
                            <tr key={l.id} style={{ fontSize: 12.5, color: theme.textMuted, background: l.partielle ? theme.warnSoft : theme.surface }}>
                              <td style={{ ...cell("left"), paddingLeft: 32 }}>{l.date}</td>
                              <td style={cell("left")}>
                                {NATURES[l.nature]} {l.piece} · {l.libelle}
                                {l.partielle && (
                                  <span style={{ color: theme.warn }}>
                                    {" "}· payée {fmt(l.regle)} sur {fmt(l.montant_origine)}
                                  </span>
                                )}
                              </td>
                              <td style={cell()}>{fmt(l.ttc)}</td>
                              {tableau.taux.map((t) => <Montant key={t} v={l.v?.[t]?.[mode] || 0} />)}
                            </tr>
                          ))}
                      </React.Fragment>
                    ))}
                    <tr style={{ fontWeight: 700 }}>
                      <td style={cell("left")} />
                      <td style={cell("left")}>Total</td>
                      <td style={cell()}>{fmt(tableau.solde)}</td>
                      {tableau.taux.map((t) => <td key={t} style={cell()}>{fmt(tableau.total[t][mode])}</td>)}
                    </tr>
                    <tr style={{ fontWeight: 700, color: theme.accentText }}>
                      <td style={cell("left")} />
                      <td style={cell("left")}>TVA sur les dus</td>
                      <td style={cell()} />
                      {tableau.taux.map((t) => <td key={t} style={cell()}>{fmt(tableau.total[t].tva)}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, fontSize: 12.5, color: theme.textMuted }}>
                <span style={{ width: 14, height: 14, borderRadius: theme.radius, background: theme.warnSoft, border: `1px solid ${theme.warn}` }} />
                Facture payée en partie, reste dû réparti au prorata des taux.
              </div>
            </section>
          </>
        )}
      {showHelp && (
        <div
          onClick={() => setShowHelp(false)}
          style={{ position: "fixed", inset: 0, zIndex: 10, background: theme.overlay, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
        >
          <div
            role="dialog"
            aria-label="Comment exporter les données"
            onClick={(e) => e.stopPropagation()}
            style={{ background: theme.bg, border: `1px solid ${theme.borderStrong}`, borderRadius: theme.radius, padding: 28, maxWidth: 520 }}
          >
            <h2 style={h2()}>Export grand-livre dans ACD</h2>
            <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.8, color: theme.textMuted }}>
              <li>Tous les journaux</li>
              <li>Clients : de C à Czzzzzzzzzzzz</li>
              <li>Généraux : de 10000000 à 79999999</li>
              <li>Période : du début de l'exercice à la fin du mois voulu, ou après</li>
              <li>Lettrage : <strong style={{ color: theme.text }}>Toutes les écritures (lettrées et non lettrées)</strong></li>
              <li>Solde et révision : tous les comptes</li>
              <li>Format Windows, délimiteur point-virgule</li>
            </ul>
            <button onClick={() => setShowHelp(false)} style={{ ...smallBtn(), marginTop: 20 }}>Fermer</button>
          </div>
        </div>
      )}
    </ModuleShell>
  );
}

function Montant({ v }) {
  return (
    <td style={{ ...cell(), color: v < -0.004 ? theme.red : "inherit" }}>
      {Math.abs(v) < 0.005 ? "" : fmt(v)}
    </td>
  );
}

// Ligne sans taux connu : un taux unique, ou une facture éclatée en deux taux.
function LigneATaux({ ligne: l, choix: c, onChange }) {
  const e = c.eclat;
  const res = e && eclater(l, e);
  const majEclat = (valeurs) => onChange({ eclat: { ...e, ...valeurs } });

  return (
    <div style={{ marginTop: 10, fontSize: 13.5 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <span style={{ width: 78, color: theme.textMuted }}>{l.date}</span>
        <span style={{ width: 124, color: theme.textMuted }}>{NATURES[l.nature]}</span>
        <span style={{ flex: "1 1 200px" }}>{l.libelle}</span>
        <span style={{ width: 90, textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{fmt(l.ttc)}</span>
        {!e && (
          <select
            aria-label={`Taux de ${l.libelle}`}
            value={c.taux || ""}
            onChange={(ev) => onChange({ taux: ev.target.value })}
            style={champ({ width: 104, borderColor: c.taux ? theme.borderStrong : theme.warn })}
          >
            <option value="">À choisir</option>
            {TAUX.map((t) => <option key={t} value={t}>{labelTaux(t)}</option>)}
          </select>
        )}
        <button
          onClick={() => onChange({ eclat: e ? null : { taux: ["20", "10"], ht: "", saisie: 0 } })}
          style={smallBtn({ width: e ? 208 : 92, padding: "7px 10px" })}
        >
          {e ? "Revenir à un seul taux" : "Éclater"}
        </button>
      </div>

      {e && (
        <div style={{ margin: "10px 0 14px", padding: "14px 16px", background: theme.surfaceSoft, borderLeft: `3px solid ${theme.accent}` }}>
          {l.partielle && (
            <p style={{ marginBottom: 10, color: theme.textMuted }}>
              Saisissez le HT de la facture complète ({fmt(l.montant_origine)} TTC).
              Le reste dû de {fmt(l.ttc)} est réparti au prorata.
            </p>
          )}
          {[0, 1].map((i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: i ? 8 : 0 }}>
              <select
                aria-label={`Taux de la part ${i + 1}`}
                value={e.taux[i]}
                onChange={(ev) => majEclat({ taux: e.taux.map((t, j) => (j === i ? ev.target.value : t)) })}
                style={champ({ width: 90 })}
              >
                {TAUX.map((t) => <option key={t} value={t}>{labelTaux(t)}</option>)}
              </select>
              <label style={{ color: theme.textMuted }}>
                HT{" "}
                <input
                  aria-label={`HT de la part ${i + 1}`}
                  value={e.saisie === i ? e.ht : res.facture ? fmt(Math.abs(res.facture[i].ht)) : ""}
                  onChange={(ev) => majEclat({ ht: ev.target.value, saisie: i })}
                  inputMode="decimal"
                  placeholder={e.saisie === i ? "0,00" : "calculé"}
                  style={champ({ width: 104, marginLeft: 4, textAlign: "right", fontVariantNumeric: "tabular-nums" })}
                />
              </label>
              {res.facture && (
                <span style={{ color: theme.textMuted, fontVariantNumeric: "tabular-nums" }}>
                  TVA {fmt(Math.abs(res.facture[i].tva))}, TTC {fmt(Math.abs(res.facture[i].ttc))}
                  {l.partielle && <strong style={{ color: theme.text }}> · dû {fmt(res.du[i].ttc)}</strong>}
                </span>
              )}
            </div>
          ))}
          {res.erreur && <p style={{ marginTop: 10, color: e.ht ? theme.red : theme.warn }}>{res.erreur}</p>}
        </div>
      )}
    </div>
  );
}

function h2() {
  return { fontFamily: theme.fontTitle, fontSize: 24, fontWeight: 700, letterSpacing: "-0.3px", margin: "0 0 8px" };
}

function carte() {
  return { borderRadius: theme.radius, border: `1px solid ${theme.border}`, background: theme.surface, boxShadow: theme.shadow, overflow: "hidden" };
}

function cell(align = "right") {
  return {
    padding: "10px 14px",
    textAlign: align,
    whiteSpace: align === "right" ? "nowrap" : "normal",
    borderBottom: `1px solid ${theme.border}`,
    fontVariantNumeric: "tabular-nums",
  };
}
