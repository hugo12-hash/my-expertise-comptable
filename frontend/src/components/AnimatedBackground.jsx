import React, { useState, useEffect, useRef, useCallback } from "react";

/**
 * Fond animé partagé : un halo ambre suit la souris en douceur, avec un
 * second halo en miroir et une vignette. Utilisé par l'accueil et les modules.
 *
 * Usage :
 *   <AnimatedBackground />   // à placer en premier enfant d'un conteneur
 *
 * Le composant pose un fond fixe (position: fixed) couvrant tout l'écran,
 * derrière le contenu (zIndex 0). Le contenu doit être en position relative
 * avec un zIndex supérieur.
 */
export default function AnimatedBackground() {
  const [target, setTarget] = useState({ x: 0.5, y: 0.25 });
  const pos = useRef({ x: 0.5, y: 0.25 });
  const [, force] = useState(0);
  const raf = useRef(null);

  const onMove = useCallback((e) => {
    setTarget({
      x: e.clientX / window.innerWidth,
      y: e.clientY / window.innerHeight,
    });
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [onMove]);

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
    <>
      <div
        aria-hidden
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 0,
          background: `radial-gradient(620px circle at ${px}% ${py}%, rgba(255,182,39,0.18), rgba(255,182,39,0.06) 40%, transparent 68%)`,
          transition: "background 0.05s linear",
        }}
      />
      <div
        aria-hidden
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 0,
          background: `radial-gradient(900px circle at ${100 - px}% ${
            100 - py
          }%, rgba(255,84,32,0.10), transparent 60%)`,
          transition: "background 0.08s linear",
        }}
      />
      <div
        aria-hidden
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 0,
          background:
            "radial-gradient(ellipse at 50% 0%, transparent 55%, rgba(0,0,0,0.55) 100%)",
        }}
      />
    </>
  );
}
