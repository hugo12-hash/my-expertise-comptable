// Copie les ressources de pdf.js (polices, décodeurs d'images scannées) dans public/.
// Lancé automatiquement avant « npm run dev » et « npm run build ».
import { cpSync, rmSync } from "node:fs";

const source = new URL("../node_modules/pdfjs-dist/", import.meta.url);
const cible = new URL("../public/pdfjs/", import.meta.url);

rmSync(cible, { recursive: true, force: true });
for (const dossier of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  cpSync(new URL(`${dossier}/`, source), new URL(`${dossier}/`, cible), { recursive: true });
}
