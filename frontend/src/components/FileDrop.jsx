import React, { useRef, useState } from "react";

// Zone de dépôt : glisser un fichier, cliquer ou utiliser le clavier.
// Avec « multiple », onFile reçoit la liste des fichiers.
export default function FileDrop({ file, accept, invite, onFile, multiple = false, occupe = false }) {
  const ref = useRef(null);
  const [survol, setSurvol] = useState(false);
  const ouvrir = () => ref.current?.click();
  const recevoir = (fichiers) => fichiers.length && onFile(multiple ? [...fichiers] : fichiers[0]);

  return (
    <div
      className={`depot${survol ? " depot--survol" : ""}${file ? " depot--plein" : ""}`}
      role="button"
      tabIndex={0}
      onClick={ouvrir}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          ouvrir();
        }
      }}
      onDragOver={(e) => { e.preventDefault(); setSurvol(true); }}
      onDragLeave={() => setSurvol(false)}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setSurvol(false); recevoir(e.dataTransfer.files); }}
    >
      <input
        ref={ref}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          recevoir(e.target.files);
          e.target.value = ""; // permet de redéposer le même fichier
        }}
      />
      <strong>{occupe ? "Lecture en cours…" : file ? file.name : invite}</strong>
      <span>{file ? `${(file.size / 1024).toFixed(1)} Ko, cliquez pour changer` : "ou cliquez pour parcourir"}</span>
    </div>
  );
}
