# MY ATELIER

Application web interne du cabinet : on dépose un fichier, on récupère un résultat
prêt à l'emploi. Les fichiers sont traités en mémoire et ne sont jamais enregistrés.

| Module | Entrée | Résultat |
|---|---|---|
| Outils PDF | PDF | Fusionner, découper, extraire, organiser, entièrement dans le navigateur |
| Relevés bancaires | PDF natif ou scanné | Excel comptable (contreparties 512 / 471) |
| Points en suspens | Export grand livre ACD | Liste des justificatifs manquants, checklist client |
| Email fiscal | Déclaration PDF | Message client selon le solde |
| TVA clients | Export grand livre ACD | Dus clients par taux de TVA, à coller dans Excel |

## Organisation du code

```
backend/
  main.py          assemble les routes et sert le frontend compilé
  auth.py          mot de passe unique et jeton
  routes/          une route par module : reçoit les fichiers, renvoie JSON ou fichier
  modules/         logique métier en Python pur, sans dépendance au web
  tests/
frontend/src/
  main.jsx         routeur et accès par mot de passe
  screens/         un écran par module
  components/      éléments partagés (cadre, dépôt de fichier, boutons)
  lib/pdf/         lecture, aperçu et fabrication des PDF
  lib/             appels à l'API, thème, liste des modules, calculs TVA
```

## Développement local

```bash
# Terminal 1
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Terminal 2 : http://localhost:5173, les appels /api vont vers le port 8000
cd frontend
npm install
npm run dev
```

Contrôles : `cd backend && python -m pytest`, `cd frontend && npm test`, et `ruff check backend` depuis la racine.

## Hébergement

`Dockerfile` construit toute l'application. `render.yaml` la décrit pour Render :
chaque push sur `main` la redéploie.

| Variable | Rôle |
|---|---|
| `APP_PASSWORD` | Mot de passe d'accès. **Sans elle, l'application est ouverte à tous.** |
| `GEMINI_API_KEY` | Facultative, pour l'extraction des relevés par IA |

## Confidentialité

Ce dépôt ne doit contenir ni export, ni PDF, ni donnée client : `.gitignore` exclut
les fichiers CSV, Excel et PDF. Les tests utilisent des données fictives.
