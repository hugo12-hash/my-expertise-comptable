import React, { useEffect, useRef, useState } from "react";
import { vignette } from "../../lib/pdf/lecture";

const FORMAT = 1.4142; // hauteur / largeur du cadre (A4)

// Aperçu d'une page, dessiné seulement quand il approche de l'écran.
export function Miniature({ page }) {
  const cadre = useRef(null);
  const [visible, setVisible] = useState(false);
  const [image, setImage] = useState(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    const o = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          o.disconnect();
        }
      },
      { rootMargin: "500px" }
    );
    o.observe(cadre.current);
    return () => o.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    let actif = true;
    vignette(page.pdf, page.num).then(
      (v) => actif && setImage(v),
      () => actif && setErreur(true)
    );
    return () => {
      actif = false;
    };
  }, [visible, page.pdf, page.num]);

  let style;
  if (image) {
    // La page tient toujours dans le cadre, même couchée ou pivotée.
    const { largeur: l, hauteur: h } = image;
    const couchee = page.rot % 180 !== 0;
    const k = Math.min(1 / (couchee ? h : l), FORMAT / (couchee ? l : h));
    style = { width: `${l * k * 100}%`, transform: `translate(-50%, -50%) rotate(${page.angle ?? page.rot}deg)` };
  }
  return (
    <span className="mini-page" ref={cadre}>
      {image && <img src={image.url} alt="" style={style} draggable="false" />}
      {erreur && <span className="mini-page__erreur">Aperçu impossible</span>}
    </span>
  );
}
