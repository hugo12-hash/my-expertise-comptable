import React, { Suspense, lazy, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import "@fontsource-variable/inter";
import "@fontsource-variable/host-grotesk";
import "@fontsource-variable/archivo/wdth.css";
import "./styles.css";

import { fetchAuthStatus, getToken } from "./lib/api";
import { theme } from "./lib/theme";
import Login from "./screens/Login";
import Home from "./screens/Home";
import Releves from "./screens/Releves";
import Points from "./screens/Points";
import Email from "./screens/Email";
import Tva from "./screens/Tva";

// Chargé à la demande : les bibliothèques PDF sont lourdes.
const Pdf = lazy(() => import("./screens/pdf"));

function App() {
  // États d'authentification :
  // - loading : on interroge le serveur pour savoir si un mot de passe est requis
  // - authRequired : le serveur exige un mot de passe
  // - authed : l'utilisateur est connecté (ou aucun mot de passe n'est requis)
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchAuthStatus()
      .then((data) => {
        if (cancelled) return;
        if (!data.auth_required) {
          // Pas de mot de passe configuré → accès direct
          setAuthRequired(false);
          setAuthed(true);
        } else {
          setAuthRequired(true);
          // Déjà un jeton en mémoire ? (peu probable après un reload, mais au cas où)
          setAuthed(Boolean(getToken()));
        }
      })
      .catch(() => {
        // Si le serveur ne répond pas, on affiche quand même le login
        if (!cancelled) {
          setAuthRequired(true);
          setAuthed(false);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: theme.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: theme.textDim,
          fontFamily: theme.font,
          fontSize: 14,
        }}
      >
        Chargement…
      </div>
    );
  }

  // Si l'auth est requise et qu'on n'est pas connecté → écran de login
  if (authRequired && !authed) {
    return <Login onSuccess={() => setAuthed(true)} />;
  }

  // Application principale (routeur)
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/releves" element={<Releves />} />
        <Route path="/points" element={<Points />} />
        <Route path="/email" element={<Email />} />
        <Route path="/tva" element={<Tva />} />
        <Route path="/pdf/:outil?" element={<Suspense fallback={null}><Pdf /></Suspense>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
