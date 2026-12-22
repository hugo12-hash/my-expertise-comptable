# Contexte du projet

À lire avant toute modification. L'installation et l'organisation du code sont dans `README.md`.

## Public et règles

- Outil interne d'un cabinet d'expertise comptable, utilisé par des collègues non techniques. Tout est en français.
- Services gratuits uniquement, sans carte bancaire.
- Jamais de donnée client dans le dépôt.

## Conventions

- **Couleurs** : via `frontend/src/lib/theme.js`.
- **Écrans** : `<AnimatedBackground />` en fond, contenu en `position: relative; zIndex: 1`.
- **Composants partagés** : `frontend/src/components/ui.jsx`. Les compléter plutôt que recopier un style.
- **Pas de stockage navigateur** (localStorage, sessionStorage).
- **Backend** : la logique va dans `modules/`, la route reste mince. Une `ValueError` devient une erreur 400 lisible.
- **Ajouter un module** : `modules/x.py`, `routes/x.py` (à inclure dans `main.py`), un appel dans `lib/api.js`,
  un écran dans `screens/`, la route dans `main.jsx` et la carte dans `Home.jsx`.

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
- Acomptes, trop-perçus et factures N-1 : taux choisi par l'utilisateur (20 % proposé pour les deux premiers).

## À valider

- Points en suspens, section Ventes : le numéro de facture est lu dans la colonne `Pièce`.
- Relevés : OCR et Gemini non testés en conditions réelles. En cas d'erreur 404 de Gemini, mettre à jour
  `MODELS_TO_TRY` dans `modules/pdf_extractor.py`.
