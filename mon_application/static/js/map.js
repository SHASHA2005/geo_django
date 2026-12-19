// ---------- Styles par catégorie ----------
const STYLES_CATEGORIES = {
  "Hôpital public":            { couleur: "#c0392b", forme: "carre",    taille: 18 },
  "Hôpital privé":             { couleur: "#8e44ad", forme: "carre",    taille: 18 },
  "Centre de santé":           { couleur: "#2980b9", forme: "triangle", taille: 16 },
  "Centre médico-chirurgical": { couleur: "#16a085", forme: "losange",  taille: 16 },
  "Poste de santé":            { couleur: "#27ae60", forme: "rond",     taille: 12 }
};
const STYLE_DEFAUT = { couleur: "#7f8c8d", forme: "rond", taille: 12 };

const norm = s => (s || "").toString().trim().toUpperCase();
const esc = s => (s == null ? "" : String(s)).replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// CSS d'une forme (utilisé pour les marqueurs ET la légende)
function formeCss(style, t) {
  t = t || style.taille;
  if (style.forme === "triangle") {
    return "width:0;height:0;border-left:" + t / 2 + "px solid transparent;" +
           "border-right:" + t / 2 + "px solid transparent;" +
           "border-bottom:" + t + "px solid " + style.couleur + ";";
  }
  let css = "width:" + t + "px;height:" + t + "px;background:" + style.couleur +
            ";border:2px solid #fff;box-shadow:0 0 3px rgba(0,0,0,.6);";
  if (style.forme === "rond") css += "border-radius:50%;";
  if (style.forme === "losange") css += "transform:rotate(45deg);";
  return css;
}

function creerIcone(style) {
  const t = style.taille;
  return L.divIcon({
    className: "",
    html: '<div style="' + formeCss(style) + '"></div>',
    iconSize: [t, t],
    iconAnchor: [t / 2, t / 2],
    popupAnchor: [0, -t / 2]
  });
}

// ---------- Carte ----------
function map_init_basic(map, options) {
  let communes = null;   // GeoJSON des communes
  let etabs = null;      // GeoJSON des établissements
  const etat = { commune: "", recherche: "", categories: new Set() };
  const refs = {};       // éléments du panneau

  const communesLayer = L.geoJSON(null, {
    style: styleCommune,
    onEachFeature: function (feature, layer) {
      layer.bindTooltip(feature.properties.nom, { sticky: true });
      layer.on({
        click: () => choisirCommune(feature.properties.nom),
        mouseover: e => e.target.setStyle({ fillOpacity: 0.35 }),
        mouseout: e => communesLayer.resetStyle(e.target)
      });
    }
  }).addTo(map);

  const etabLayer = L.layerGroup().addTo(map);

  function styleCommune() {
    return {
      color: "#1f4e5f",
      weight: etat.commune ? 3 : 2,
      fillColor: "#3d8fa6",
      fillOpacity: etat.commune ? 0.08 : 0.15
    };
  }

  // Établissements correspondant à la commune et à la recherche (sans filtre catégorie)
  function etabsDeBase() {
    return etabs.features.filter(f => {
      const p = f.properties;
      if (etat.commune && norm(p.commune) !== norm(etat.commune)) return false;
      if (etat.recherche && !norm(p.nom).includes(norm(etat.recherche))) return false;
      return true;
    });
  }

  // ---------- Affichage ----------
  function afficher() {
    // Communes
    communesLayer.clearLayers();
    const feats = communes.features.filter(
      f => !etat.commune || norm(f.properties.nom) === norm(etat.commune)
    );
    communesLayer.addData({ type: "FeatureCollection", features: feats });

    // Établissements
    etabLayer.clearLayers();
    const base = etabsDeBase();
    const comptes = {};
    let affiches = 0;

    base.forEach(f => {
      const p = f.properties;
      const cat = p.categorie || "Autre";
      comptes[cat] = (comptes[cat] || 0) + 1;
      if (!etat.categories.has(cat)) return;

      const [lng, lat] = f.geometry.coordinates;
      const style = STYLES_CATEGORIES[cat] || STYLE_DEFAUT;
      L.marker([lat, lng], { icon: creerIcone(style) })
        .bindPopup(
          "<strong>" + esc(p.nom) + "</strong><br>" +
          "Catégorie : " + esc(cat) + "<br>" +
          "Commune : " + esc(p.commune || "-")
        )
        .addTo(etabLayer);
      affiches++;
    });

    // Compteurs du panneau
    refs.compteurs.forEach((el, cat) => { el.textContent = comptes[cat] || 0; });
    refs.resume.innerHTML =
      "<strong>" + affiches + "</strong> établissement(s) affiché(s)" +
      (etat.commune ? "<br>Commune : <strong>" + esc(etat.commune) + "</strong>" : "");
  }

  function zoomer() {
    const b = communesLayer.getBounds();
    if (b.isValid()) map.fitBounds(b, { padding: [30, 30] });
  }

  function choisirCommune(nom) {
    etat.commune = nom;
    refs.select.value = nom;
    afficher();
    zoomer();
  }

  function reinitialiser() {
    etat.commune = "";
    etat.recherche = "";
    etat.categories = new Set(refs.toutesCategories);
    refs.select.value = "";
    refs.recherche.value = "";
    refs.cases.forEach(c => (c.checked = true));
    afficher();
    zoomer();
  }

  // ---------- Panneau de filtres ----------
  function construirePanneau() {
    const cats = [...new Set(etabs.features.map(f => f.properties.categorie || "Autre"))].sort();
    refs.toutesCategories = cats;
    etat.categories = new Set(cats);
    refs.cases = [];
    refs.compteurs = new Map();

    const Panneau = L.Control.extend({
      options: { position: "topleft" },
      onAdd: function () {
        const div = L.DomUtil.create("div", "panneau-filtres");
        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        div.innerHTML =
          '<div class="pf-titre">Filtres</div>' +
          '<label class="pf-label">Commune</label>' +
          '<select class="pf-select"><option value="">Toutes les communes</option></select>' +
          '<label class="pf-label">Rechercher un établissement</label>' +
          '<input class="pf-recherche" type="search" placeholder="Nom...">' +
          '<label class="pf-label">Catégories</label>' +
          '<div class="pf-cats"></div>' +
          '<div class="pf-resume"></div>' +
          '<button type="button" class="pf-reset">Réinitialiser</button>';

        // Liste des communes
        refs.select = div.querySelector(".pf-select");
        communes.features
          .map(f => f.properties.nom)
          .sort((a, b) => a.localeCompare(b))
          .forEach(nom => {
            const o = document.createElement("option");
            o.value = nom;
            o.textContent = nom;
            refs.select.appendChild(o);
          });
        refs.select.addEventListener("change", () => {
          if (refs.select.value) {
            choisirCommune(refs.select.value);
          } else {
            etat.commune = "";
            afficher();
            zoomer();
          }
        });

        // Recherche
        refs.recherche = div.querySelector(".pf-recherche");
        refs.recherche.addEventListener("input", () => {
          etat.recherche = refs.recherche.value;
          afficher();
        });

        // Catégories avec légende
        const zoneCats = div.querySelector(".pf-cats");
        cats.forEach(cat => {
          const s = STYLES_CATEGORIES[cat] || STYLE_DEFAUT;
          const ligne = document.createElement("label");
          ligne.className = "pf-cat";
          ligne.innerHTML =
            '<input type="checkbox" checked>' +
            '<span class="pf-symbole"><span style="' + formeCss(s, 12) + '"></span></span>' +
            '<span class="pf-nom">' + esc(cat) + '</span>' +
            '<span class="pf-compte">0</span>';
          const input = ligne.querySelector("input");
          input.addEventListener("change", () => {
            input.checked ? etat.categories.add(cat) : etat.categories.delete(cat);
            afficher();
          });
          refs.cases.push(input);
          refs.compteurs.set(cat, ligne.querySelector(".pf-compte"));
          zoneCats.appendChild(ligne);
        });

        refs.resume = div.querySelector(".pf-resume");
        div.querySelector(".pf-reset").addEventListener("click", reinitialiser);
        return div;
      }
    });

    new Panneau().addTo(map);
  }

  // ---------- Chargement des données ----------
  Promise.all([
    fetch("/api/communes/").then(r => r.json()),
    fetch("/api/etablissements/").then(r => r.json())
  ])
    .then(([c, e]) => {
      // On ignore les communes sans géométrie
      c.features = c.features.filter(f => f.geometry);
      communes = c;
      etabs = e;
      construirePanneau();
      afficher();
      zoomer();
    })
    .catch(err => console.error("Erreur de chargement :", err));
}