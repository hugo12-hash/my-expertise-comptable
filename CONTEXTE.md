# Contexte du projet

À lire avant toute modification. L'installation et l'organisation du code sont dans `README.md`.

## Public et règles

- **Nom de l'application : MY ATELIER.** « MY EXPERTISE COMPTABLE » est le nom du cabinet : il reste dans ce que
  reçoivent les clients (emails, checklist).
- Outil interne d'un cabinet d'expertise comptable, utilisé par des collègues non techniques. Tout est en français.
- Services gratuits uniquement, sans carte bancaire.
- Jamais de donnée client dans le dépôt.

## Conventions

- **Direction artistique** : fond #FAFAFA, vert #17BD73 pour les aplats et les très gros titres, #0A7A48 pour les
  petits textes verts, boutons noirs, cartes blanches à angles de 2 px. Titres en Host Grotesk, mots forts de
  l'accueil en Archivo élargi, texte en Inter (polices libres, servies par l'application).
- **Couleurs** : via `frontend/src/lib/theme.js` et les variables en tête de `frontend/src/styles.css`.
- **Écrans** : `<ModuleShell>` pour le cadre et `<FileDrop>` pour le dépôt de fichier.
- **Composants partagés** : `frontend/src/components/ui.jsx`. Les compléter plutôt que recopier un style.
- **Accueil** : montants inventés uniquement, jamais tirés d'un dossier client.
- **Pas de stockage navigateur** (localStorage, sessionStorage).
- **Backend** : la logique va dans `modules/`, la route reste mince. Une `ValueError` devient une erreur 400 lisible.
- **Ajouter un module** : `modules/x.py`, `routes/x.py` (à inclure dans `main.py`), un appel dans `lib/api.js`,
  un écran dans `screens/`, la route dans `main.jsx`, l'entrée dans `lib/modules.js` et sa vignette dans `Home.jsx`.

## Export ACD

CSV du grand livre, séparateur `;`, encodage latin-1, lu par `modules/export_acd.py`.

| Module | Lettrage | Comptes généraux |
|---|---|---|
| Points en suspens | Sans les écritures lettrées | 47100000 |
| TVA clients | Toutes les écritures | 10000000 à 79999999 |

Comptes `F...` = fournisseurs, `C...` = clients.

## TVA clients

- Le taux vient des lignes 70x / 44571 de même journal, date et pièce que la facture.
- Une facture lettrée avec un règlement postérieur à la date d'arrêté est encore due.
- Règlements non lettrés : montant identique, puis même nom, puis montant presque identique. Pour un compte
  propre à un client, ils soldent ensuite la facture la plus ancienne.
- Paiement partiel : reste réparti au prorata des taux, ligne colorée (`theme.partial`).
- Ligne « éclatée » : deux taux à partir d'un seul HT saisi (`frontend/src/lib/tva.js`). Si la facture est payée en
  partie, on saisit le HT d'origine et le reste dû suit au prorata.
- Acomptes, trop-perçus et factures N-1 : taux choisi par l'utilisateur (20 % proposé pour les deux premiers).

## À valider

- Points en suspens, section Ventes : le numéro de facture est lu dans la colonne `Pièce`.
- Relevés : OCR et Gemini non testés en conditions réelles. En cas d'erreur 404 de Gemini, mettre à jour
  `MODELS_TO_TRY` dans `modules/pdf_extractor.py`.
