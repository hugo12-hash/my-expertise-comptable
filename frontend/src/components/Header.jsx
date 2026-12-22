import React from "react";
import { Link, NavLink } from "react-router-dom";
import { MODULES } from "../lib/modules";

export function Logo() {
  return (
    <span className="logo">
      MY<span className="logo__tag">Expertise comptable</span>
    </span>
  );
}

export default function Header() {
  return (
    <header className="header">
      <Link to="/" className="header__logo" aria-label="Accueil"><Logo /></Link>
      <nav className="header__nav" aria-label="Modules">
        {MODULES.map((m) => (
          <NavLink key={m.id} to={m.route}>{m.court}</NavLink>
        ))}
      </nav>
    </header>
  );
}
