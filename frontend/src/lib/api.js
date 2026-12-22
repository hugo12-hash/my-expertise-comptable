// Couche d'accès à l'API backend.
// Le jeton d'auth est conservé en mémoire (variable de module) et réinjecté
// dans chaque requête via l'en-tête X-Auth-Token.

let authToken = "";

export function setToken(t) {
  authToken = t || "";
}

export function getToken() {
  return authToken;
}

// Indique si un mot de passe est requis côté serveur.
export async function fetchAuthStatus() {
  const r = await fetch("/api/auth-status");
  if (!r.ok) throw new Error("Impossible de contacter le serveur.");
  return r.json(); // { auth_required: bool }
}

// Tente la connexion. Renvoie le jeton si succès.
export async function login(password) {
  const form = new FormData();
  form.append("password", password);
  const r = await fetch("/api/login", { method: "POST", body: form });
  if (r.status === 401) {
    throw new Error("Mot de passe incorrect.");
  }
  if (!r.ok) throw new Error("Erreur de connexion.");
  const data = await r.json();
  setToken(data.token);
  return data;
}

// Module Relevés bancaires : extraction (renvoie JSON).
export async function extractReleves(file, options = {}) {
  const { forceAi = false, forceImage = false, geminiKey = "" } = options;
  const form = new FormData();
  form.append("file", file);
  form.append("force_ai", forceAi ? "true" : "false");
  form.append("force_image", forceImage ? "true" : "false");
  form.append("gemini_key", geminiKey);
  const r = await fetch("/api/releves/extract", {
    method: "POST",
    headers: { "X-Auth-Token": authToken },
    body: form,
  });
  if (r.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (!r.ok) {
    const detail = await safeDetail(r);
    throw new Error(detail || "Erreur lors de l'extraction.");
  }
  return r.json();
}

// Module Relevés bancaires : génération Excel (renvoie un blob à télécharger).
export async function downloadRelevesExcel(
  file,
  compteBanque,
  compteContrepartie,
  options = {}
) {
  const { forceAi = false, forceImage = false, geminiKey = "" } = options;
  const form = new FormData();
  form.append("file", file);
  form.append("compte_banque", compteBanque);
  form.append("compte_contrepartie", compteContrepartie);
  form.append("force_ai", forceAi ? "true" : "false");
  form.append("force_image", forceImage ? "true" : "false");
  form.append("gemini_key", geminiKey);
  const r = await fetch("/api/releves/excel", {
    method: "POST",
    headers: { "X-Auth-Token": authToken },
    body: form,
  });
  if (!r.ok) {
    const detail = await safeDetail(r);
    throw new Error(detail || "Erreur lors de la génération.");
  }
  return r.blob();
}

// Module Banque Electrip : parse le CSV, renvoie toutes les lignes.
export async function parseElectrip(file) {
  const form = new FormData();
  form.append("file", file);
  const r = await fetch("/api/electrip/parse", {
    method: "POST",
    headers: { "X-Auth-Token": authToken },
    body: form,
  });
  if (r.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (!r.ok) {
    const detail = await safeDetail(r);
    throw new Error(detail || "Erreur lors de la lecture du CSV.");
  }
  return r.json();
}

// Module Banque Electrip : génère le CSV retraité des lignes sélectionnées.
export async function downloadElectripCsv(file, indices) {
  const form = new FormData();
  form.append("file", file);
  form.append("indices", indices.join(","));
  const r = await fetch("/api/electrip/csv", {
    method: "POST",
    headers: { "X-Auth-Token": authToken },
    body: form,
  });
  if (!r.ok) {
    const detail = await safeDetail(r);
    throw new Error(detail || "Erreur lors de la génération du CSV.");
  }
  return r.blob();
}

// Module Points en suspens : parse l'export comptable, renvoie les lignes.
export async function parsePoints(file) {
  const form = new FormData();
  form.append("file", file);
  const r = await fetch("/api/points/parse", {
    method: "POST",
    headers: { "X-Auth-Token": authToken },
    body: form,
  });
  if (r.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (!r.ok) {
    const detail = await safeDetail(r);
    throw new Error(detail || "Erreur lors de la lecture du fichier.");
  }
  return r.json();
}

// Module Points en suspens : génère le texte à partir des lignes + demandes libres.
export async function genererPoints(lignes, demandesLibres, options = {}) {
  const { inclureLibelle = false, longueurLibelle = 25 } = options;
  const r = await fetch("/api/points/generer", {
    method: "POST",
    headers: {
      "X-Auth-Token": authToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      lignes,
      demandes_libres: demandesLibres,
      inclure_libelle: inclureLibelle,
      longueur_libelle: longueurLibelle,
    }),
  });
  if (!r.ok) {
    const detail = await safeDetail(r);
    throw new Error(detail || "Erreur lors de la génération.");
  }
  return r.json();
}

// Module Points en suspens : génère la checklist HTML autonome (blob à télécharger).
export async function downloadChecklistPoints(lignes, demandesLibres, options = {}) {
  const {
    inclureLibelle = false,
    longueurLibelle = 25,
    client = "",
    cabinetEmail = "",
  } = options;
  const r = await fetch("/api/points/checklist", {
    method: "POST",
    headers: {
      "X-Auth-Token": authToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      lignes,
      demandes_libres: demandesLibres,
      inclure_libelle: inclureLibelle,
      longueur_libelle: longueurLibelle,
      client,
      cabinet_email: cabinetEmail,
    }),
  });
  if (!r.ok) {
    const detail = await safeDetail(r);
    throw new Error(detail || "Erreur lors de la génération de la checklist.");
  }
  return r.blob();
}

// Module Email fiscal : génère l'objet + le corps de l'email depuis le PDF.
export async function genererEmailFiscal(file, factureJointe) {
  const form = new FormData();
  form.append("file", file);
  form.append("facture_jointe", factureJointe ? "true" : "false");
  const r = await fetch("/api/email/generer", {
    method: "POST",
    headers: { "X-Auth-Token": authToken },
    body: form,
  });
  if (r.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (!r.ok) {
    const detail = await safeDetail(r);
    throw new Error(detail || "Erreur lors de la génération.");
  }
  return r.json();
}

// Module TVA clients : dus clients par taux à la date d'arrêté (vide = auto).
export async function parseTva(file, dateArrete = "") {
  const form = new FormData();
  form.append("file", file);
  form.append("date_arrete", dateArrete);
  const r = await fetch("/api/tva/parse", {
    method: "POST",
    headers: { "X-Auth-Token": authToken },
    body: form,
  });
  if (r.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (!r.ok) {
    const detail = await safeDetail(r);
    throw new Error(detail || "Erreur lors de la lecture du fichier.");
  }
  return r.json();
}

async function safeDetail(r) {
  try {
    const j = await r.json();
    return j.detail;
  } catch {
    return null;
  }
}
