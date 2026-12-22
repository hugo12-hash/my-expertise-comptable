import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { theme, brandGradient } from "../lib/theme";

const MODULES = [
  {
    id: "releves",
    route: "/releves",
    label: "Relevés bancaires",
    desc: "PDF (scan ou natif) converti en Excel comptable, contreparties générées automatiquement.",
    status: "available",
    glyph: "₿",
    tag: "PDF → Excel",
  },
  {
    id: "electrip",
    route: "/electrip",
    label: "Banque Electrip",
    desc: "Retraite un export CSV, sélection des lignes par période, vérification du solde.",
    status: "available",
    glyph: "↹",
    tag: "CSV → CSV",
  },
  {
    id: "points",
    route: "/points",
    label: "Points en suspens",
    desc: "Génère la liste des justificatifs manquants à partir de l'export comptable.",
    status: "available",
    glyph: "◷",
    tag: "CSV → Liste",
  },
  {
    id: "email",
    route: "/email",
    label: "Email fiscal",
    desc: "Génère le message client à partir de la déclaration, selon le solde.",
    status: "available",
    glyph: "✉",
    tag: "PDF → Email",
  },
  {
    id: "tva",
    route: "/tva",
    label: "TVA clients",
    desc: "Ventile les dus clients par taux de TVA à la date choisie, prêts à coller dans Excel.",
    status: "available",
    glyph: "%",
    tag: "CSV → Tableau",
  },
];

export default function Home() {
  const navigate = useNavigate();
  const [target, setTarget] = useState({ x: 0.5, y: 0.3 });
  const pos = useRef({ x: 0.5, y: 0.3 });
  const [, force] = useState(0);
  const raf = useRef(null);

  const onMove = useCallback((e) => {
    setTarget({
      x: e.clientX / window.innerWidth,
      y: e.clientY / window.innerHeight,
    });
  }, []);

  useEffect(() => {
    const tick = () => {
      pos.current.x += (target.x - pos.current.x) * 0.06;
      pos.current.y += (target.y - pos.current.y) * 0.06;
      force((n) => (n + 1) % 1000000);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target]);

  const px = pos.current.x * 100;
  const py = pos.current.y * 100;

  return (
    <div
      onMouseMove={onMove}
      style={{
        position: "relative",
        minHeight: "100vh",
        width: "100%",
        background: theme.bg,
        overflow: "hidden",
        fontFamily: theme.font,
        color: theme.text,
      }}
    >
      <div
        aria-hidden
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          background: `radial-gradient(620px circle at ${px}% ${py}%, rgba(255,182,39,0.18), rgba(255,182,39,0.06) 40%, transparent 68%)`,
          zIndex: 0,
        }}
      />
      <div
        aria-hidden
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          background: `radial-gradient(900px circle at ${100 - px}% ${
            100 - py
          }%, rgba(255,84,32,0.10), transparent 60%)`,
          zIndex: 0,
        }}
      />
      <div
        aria-hidden
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse at 50% 0%, transparent 55%, rgba(0,0,0,0.55) 100%)",
          zIndex: 0,
        }}
      />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: 1080,
          margin: "0 auto",
          padding: "48px 28px 80px",
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 72,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 11,
                background: brandGradient,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 15,
                color: "#1A1205",
                boxShadow: "0 8px 24px rgba(255,182,39,0.25)",
              }}
            >
              MY
            </div>
            <div style={{ lineHeight: 1.2 }}>
              <div style={{ fontWeight: 600, fontSize: 15 }}>
                Expertise Comptable
              </div>
              <div style={{ fontSize: 12.5, color: theme.textDim }}>
                Plateforme d'automatisation
              </div>
            </div>
          </div>
          <div
            style={{
              fontSize: 12,
              color: theme.textDim,
              padding: "7px 13px",
              border: `1px solid ${theme.border}`,
              borderRadius: 999,
              background: "rgba(255,255,255,0.02)",
            }}
          >
            Espace interne
          </div>
        </header>

        <section style={{ marginBottom: 56, maxWidth: 680 }}>
          <div
            style={{
              fontSize: 12,
              letterSpacing: "2.5px",
              textTransform: "uppercase",
              color: theme.accent,
              marginBottom: 18,
              fontWeight: 600,
            }}
          >
            Outils du cabinet
          </div>
          <h1
            style={{
              fontSize: "clamp(34px, 6vw, 56px)",
              lineHeight: 1.04,
              margin: 0,
              fontWeight: 700,
              letterSpacing: "-1.5px",
            }}
          >
            Le travail répétitif,{" "}
            <span
              style={{
                background:
                  "linear-gradient(120deg, #FFD460, #FFB627 60%, #FF7A2F)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              traité tout seul.
            </span>
          </h1>
          <p
            style={{
              fontSize: 16.5,
              lineHeight: 1.6,
              color: theme.textMuted,
              marginTop: 22,
              maxWidth: 540,
            }}
          >
            Déposez un fichier, récupérez un résultat prêt à l'emploi. Chaque
            module prend en charge une tâche précise, sans manipulation
            technique.
          </p>
        </section>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: 16,
          }}
        >
          {MODULES.map((m) => (
            <ModuleCard key={m.id} module={m} onOpen={() => navigate(m.route)} />
          ))}
        </section>

        <footer
          style={{
            marginTop: 56,
            fontSize: 12.5,
            color: "#6B6862",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 999,
              background: theme.green,
              boxShadow: `0 0 8px ${theme.green}`,
            }}
          />
          Fichiers traités en mémoire, jamais stockés sur un serveur.
        </footer>
      </div>
    </div>
  );
}

function ModuleCard({ module, onOpen }) {
  const ref = useRef(null);
  const [hover, setHover] = useState(false);
  const [local, setLocal] = useState({ x: 50, y: 50 });
  const available = module.status === "available";

  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    setLocal({
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
    });
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={available ? onOpen : undefined}
      style={{
        position: "relative",
        borderRadius: 18,
        padding: "26px 24px 24px",
        background: hover ? theme.surfaceHover : theme.surface,
        border: `1px solid ${
          hover && available ? theme.borderAccent : theme.border
        }`,
        backdropFilter: "blur(12px)",
        cursor: available ? "pointer" : "default",
        opacity: available ? 1 : 0.5,
        transition:
          "border-color 0.3s, background 0.3s, transform 0.3s, box-shadow 0.3s",
        transform: hover && available ? "translateY(-4px)" : "translateY(0)",
        boxShadow:
          hover && available
            ? "0 18px 50px rgba(0,0,0,0.5)"
            : "0 2px 10px rgba(0,0,0,0.3)",
        overflow: "hidden",
      }}
    >
      {available && (
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            opacity: hover ? 1 : 0,
            transition: "opacity 0.3s",
            background: `radial-gradient(300px circle at ${local.x}% ${local.y}%, rgba(255,182,39,0.14), transparent 65%)`,
          }}
        />
      )}

      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 20,
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 19,
            fontWeight: 600,
            background: available
              ? "linear-gradient(135deg, rgba(255,212,96,0.18), rgba(255,182,39,0.08))"
              : "rgba(255,255,255,0.04)",
            border: `1px solid ${
              available ? "rgba(255,182,39,0.25)" : "rgba(255,255,255,0.06)"
            }`,
            color: available ? theme.accentLight : theme.textDim,
          }}
        >
          {module.glyph}
        </div>
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 600,
            letterSpacing: "1px",
            textTransform: "uppercase",
            padding: "5px 10px",
            borderRadius: 999,
            color: available ? theme.accent : theme.textDim,
            background: available
              ? "rgba(255,182,39,0.1)"
              : "rgba(255,255,255,0.04)",
            border: `1px solid ${
              available ? "rgba(255,182,39,0.2)" : "rgba(255,255,255,0.06)"
            }`,
          }}
        >
          {module.tag}
        </span>
      </div>

      <h3
        style={{
          position: "relative",
          margin: "0 0 8px",
          fontSize: 17,
          fontWeight: 600,
          letterSpacing: "-0.3px",
          color: theme.text,
        }}
      >
        {module.label}
      </h3>
      <p
        style={{
          position: "relative",
          margin: 0,
          fontSize: 13.5,
          lineHeight: 1.55,
          color: "#9A958C",
        }}
      >
        {module.desc}
      </p>

      {available && (
        <div
          style={{
            position: "relative",
            marginTop: 20,
            display: "flex",
            alignItems: "center",
            gap: 7,
            fontSize: 13,
            fontWeight: 600,
            color: hover ? theme.accentLight : theme.textDim,
            transition: "color 0.3s",
          }}
        >
          Ouvrir
          <span
            style={{
              transform: hover ? "translateX(4px)" : "translateX(0)",
              transition: "transform 0.3s",
            }}
          >
            →
          </span>
        </div>
      )}
    </div>
  );
}
