// ================= Styles des catégories =================
const STYLES_CATEGORIES = {
  "Hôpital public":            { couleur: "#c0392b", forme: "carre",    taille: 18 },
  "Hôpital privé":             { couleur: "#8e44ad", forme: "carre",    taille: 18 },
  "Centre de santé":           { couleur: "#2980b9", forme: "triangle", taille: 17 },
  "Centre médico social":      { couleur: "#16a085", forme: "losange",  taille: 15 },
  "Centre médico-chirurgical": { couleur: "#16a085", forme: "losange",  taille: 15 },
  "Poste de santé":            { couleur: "#27ae60", forme: "rond",     taille: 13 }
};
// Catégories inconnues : un style différent est attribué automatiquement
const COULEURS_AUTO = ["#e67e22", "#34495e", "#d35400", "#1abc9c", "#f1c40f", "#e84393"];
const FORMES_AUTO = ["rond", "carre", "triangle", "losange"];
const stylesAuto = {};

function styleDe(cat) {
  if (STYLES_CATEGORIES[cat]) return STYLES_CATEGORIES[cat];
  if (!stylesAuto[cat]) {
    const i = Object.keys(stylesAuto).length;
    stylesAuto[cat] = {
      couleur: COULEURS_AUTO[i % COULEURS_AUTO.length],
      forme: FORMES_AUTO[i % FORMES_AUTO.length],
      taille: 14
    };
  }
  return stylesAuto[cat];
}

// Couleurs de la carte par commune (nombre de structures)
const PALIERS = [
  { max: 0,        couleur: "#fde0c5", label: "0 (non équipée)" },
  { max: 4,        couleur: "#d6efc7", label: "1 – 4" },
  { max: 9,        couleur: "#9bd48f", label: "5 – 9" },
  { max: 19,       couleur: "#4fae6a", label: "10 – 19" },
  { max: Infinity, couleur: "#1b7a43", label: "20 et +" }
];
const couleurPour = n => PALIERS.find(p => n <= p.max).couleur;

// ================= Utilitaires =================
const norm = s => (s || "").toString().trim().toUpperCase();
const esc = s => (s == null ? "" : String(s)).replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function formeCss(style, t) {
  t = t || style.taille;
  if (style.forme === "triangle") {
    return "width:0;height:0;border-left:" + t / 2 + "px solid transparent;" +
           "border-right:" + t / 2 + "px solid transparent;" +
           "border-bottom:" + t + "px solid " + style.couleur + ";" +
           "filter:drop-shadow(0 0 1px #000);";
  }
  let css = "width:" + t + "px;height:" + t + "px;background:" + style.couleur +
            ";border:2px solid #fff;box-shadow:0 0 3px rgba(0,0,0,.6);box-sizing:border-box;";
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

function popupHtml(p, cat, latlng) {
  const st = styleDe(cat);
  return '<div class="pop">' +
    '<div class="pop-titre">' + esc(p.nom) + '</div>' +
    '<span class="pop-badge" style="background:' + st.couleur + '">' + esc(cat) + '</span>' +
    '<div class="pop-ligne">Commune : <strong>' + esc(p.commune || "-") + '</strong></div>' +
    '<a class="pop-lien" target="_blank" rel="noopener" ' +
    'href="https://www.google.com/maps/dir/?api=1&destination=' + latlng.lat + ',' + latlng.lng + '">' +
    '➜ Itinéraire</a></div>';
}

// ================= Carte =================
// ================= Carte =================
function map_init_basic(map, options) {
  const $ = id => document.getElementById(id);
  const etat = { commune: "", categories: new Set(), choro: true };
  const refs = { cases: [], cptCat: new Map() };
  let communes = null;
  let items = [];     // { p, cat, latlng, marker, nomN, communeN }
  let comptes = {};   // structures par commune

  // ---------- Couches ----------
  const communesLayer = L.geoJSON(null, {
    style: styleCommune,
    onEachFeature: function (feature, layer) {
      const n = comptes[norm(feature.properties.nom)] || 0;
      layer.bindTooltip(
        "<strong>" + esc(feature.properties.nom) + "</strong><br>" + n + " structure(s)",
        { sticky: true }
      );
      layer.on({
        click: () => choisirCommune(feature.properties.nom),
        mouseover: e => e.target.setStyle({ weight: 3, fillOpacity: 0.75 }),
        mouseout: e => communesLayer.resetStyle(e.target)
      });
    }
  }).addTo(map);

  const cluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 45,
    disableClusteringAtZoom: 17,
    iconCreateFunction: function (c) {
      const n = c.getChildCount();
      const t = n < 10 ? 34 : n < 50 ? 42 : 50;
      return L.divIcon({
        html: '<div class="cluster" style="width:' + t + 'px;height:' + t + 'px">' + n + '</div>',
        className: "cluster-wrap",
        iconSize: [t, t]
      });
    }
  }).addTo(map);

  L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);

  function styleCommune(feature) {
    const n = comptes[norm(feature.properties.nom)] || 0;
    return {
      color: "#1f4e5f",
      weight: etat.commune ? 3 : 1.5,
      fillColor: etat.choro ? couleurPour(n) : "#3d8fa6",
      fillOpacity: etat.choro ? 0.55 : 0.12
    };
  }

  // ---------- Filtrage ----------
  const dansCommune = it => !etat.commune || it.communeN === norm(etat.commune);
  const filtrer = () => items.filter(it => dansCommune(it) && etat.categories.has(it.cat));

  // ---------- Affichage ----------
  function afficher() {
    communesLayer.clearLayers();
    communesLayer.addData({
      type: "FeatureCollection",
      features: communes.features.filter(
        f => !etat.commune || norm(f.properties.nom) === norm(etat.commune)
      )
    });

    const visibles = filtrer();
    cluster.clearLayers();
    cluster.addLayers(visibles.map(i => i.marker));

    const cpt = {};
    items.forEach(it => { if (dansCommune(it)) cpt[it.cat] = (cpt[it.cat] || 0) + 1; });
    refs.cptCat.forEach((el, cat) => { el.textContent = cpt[cat] || 0; });

    $("resume-nombre").textContent = visibles.length;
    $("resume-detail").innerHTML =
      "structure(s) affichée(s) sur " + items.length +
      (etat.commune ? "<br>Commune : <strong>" + esc(etat.commune) + "</strong>" : "");

    majStats();
  }

  function zoomer() {
    const b = communesLayer.getBounds();
    if (b.isValid()) map.fitBounds(b, { padding: [30, 30] });
  }

  function choisirCommune(nom) {
    etat.commune = nom;
    $("f-commune").value = nom;
    afficher();
    zoomer();
  }

  // ---------- Statistiques par commune ----------
    // ---------- Statistiques par commune ----------
  function majStats() {
    const lignes = communes.features
      .map(f => ({ nom: f.properties.nom, n: comptes[norm(f.properties.nom)] || 0 }))
      .sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom));
    const max = Math.max(1, ...lignes.map(l => l.n));
    const total = lignes.reduce((s, l) => s + l.n, 0);
    const moyenne = lignes.length ? (total / lignes.length).toFixed(1) : 0;
    const sansStructure = lignes.filter(l => l.n === 0).length;

    const kpi =
      '<div class="st-kpis">' +
        '<div class="st-kpi"><strong>' + total + '</strong><span>Structures</span></div>' +
        '<div class="st-kpi"><strong>' + lignes.length + '</strong><span>Communes</span></div>' +
        '<div class="st-kpi"><strong>' + moyenne + '</strong><span>Moyenne</span></div>' +
        '<div class="st-kpi' + (sansStructure ? ' alerte' : '') + '"><strong>' + sansStructure +
        '</strong><span>Sans structure</span></div>' +
      '</div>';

    const barres = lignes.map((l, i) =>
      '<div class="st-ligne' + (norm(l.nom) === norm(etat.commune) ? " actif" : "") +
      '" data-nom="' + esc(l.nom) + '" title="' + esc(l.nom) + ' : ' + l.n + ' structure(s)">' +
      '<span class="st-rang">' + (i + 1) + '</span>' +
      '<span class="st-nom">' + esc(l.nom) + '</span>' +
      '<span class="st-barre"><span style="width:' + (l.n / max * 100) + '%;background:' +
      couleurBarre(l.n) + '"></span></span>' +
      '<span class="st-n">' + l.n + '</span></div>'
    ).join("");

    $("stats").innerHTML = kpi + '<div class="st-liste">' + barres + '</div>';

    $("stats").querySelectorAll(".st-ligne").forEach(el =>
      el.addEventListener("click", () => choisirCommune(el.dataset.nom)));
  }
  const COULEURS_BARRES = ["#e9a46a", "#8fcf7e", "#5db96f", "#2f9a58", "#1b7a43"];
const couleurBarre = n => COULEURS_BARRES[PALIERS.findIndex(p => n <= p.max)];

  // ---------- Recherche avec résultats directs ----------
  const boite = () => $("suggestions");

  function fermerSuggestions() {
    boite().classList.remove("ouvert");
    boite().innerHTML = "";
  }

  function allerA(it) {
    $("f-recherche").value = it.p.nom;
    fermerSuggestions();
    cluster.zoomToShowLayer(it.marker, () => it.marker.openPopup());
    if (window.innerWidth <= 800) basculerSidebar(false);
  }

  function chercher() {
    const q = norm($("f-recherche").value);
    if (!q) { fermerSuggestions(); return; }

    const trouves = filtrer().filter(it => it.nomN.includes(q));
    // Les noms qui commencent par la saisie passent en premier
    trouves.sort((a, b) =>
      (b.nomN.startsWith(q) - a.nomN.startsWith(q)) || a.nomN.localeCompare(b.nomN));

    const ul = boite();
    ul.innerHTML = "";
    if (!trouves.length) {
      ul.innerHTML = '<li class="vide">Aucune structure trouvée.</li>';
    } else {
      trouves.slice(0, 8).forEach(it => {
        const li = document.createElement("li");
        li.innerHTML =
          '<span class="li-symbole"><span style="' + formeCss(styleDe(it.cat), 12) + '"></span></span>' +
          '<span class="li-texte"><strong>' + esc(it.p.nom) + '</strong>' +
          '<small>' + esc(it.cat) + ' · ' + esc(it.p.commune || "-") + '</small></span>';
        li.addEventListener("click", () => allerA(it));
        ul.appendChild(li);
      });
      if (trouves.length > 8) {
        const li = document.createElement("li");
        li.className = "vide";
        li.textContent = "+ " + (trouves.length - 8) + " autres, précisez votre recherche";
        ul.appendChild(li);
      }
      ul._premier = trouves[0];
    }
    ul.classList.add("ouvert");
  }

  // ---------- Réinitialisation ----------
  function reinitialiser() {
    etat.commune = "";
    etat.categories = new Set(refs.cats);
    $("f-commune").value = "";
    $("f-recherche").value = "";
    refs.cases.forEach(c => (c.checked = true));
    fermerSuggestions();
    map.closePopup();
    afficher();
    zoomer();
  }

  function basculerSidebar(ouvrir) {
    $("sidebar").classList.toggle("ouverte", ouvrir);
  }

  // ---------- Légende ----------
  function ajouterLegende() {
    const Legende = L.Control.extend({
      options: { position: "bottomright" },
      onAdd: function () {
        const div = L.DomUtil.create("div", "legende");
        L.DomEvent.disableClickPropagation(div);
        let html = '<div class="lg-titre">Types de structures</div>';
        refs.cats.forEach(cat => {
          html += '<div class="lg-ligne"><span class="lg-sym"><span style="' +
                  formeCss(styleDe(cat), 12) + '"></span></span>' + esc(cat) + '</div>';
        });
        html += '<div class="lg-choro"><div class="lg-titre">Structures par commune</div>';
        PALIERS.forEach(p => {
          html += '<div class="lg-ligne"><span class="lg-carre" style="background:' +
                  p.couleur + '"></span>' + p.label + '</div>';
        });
        html += "</div>";
        div.innerHTML = html;
        refs.legende = div;
        return div;
      }
    });
    new Legende().addTo(map);
  }

  // ---------- Panneau : initialisation ----------
  function initPanneau() {
    // Communes
    communes.features.map(f => f.properties.nom)
      .sort((a, b) => a.localeCompare(b))
      .forEach(nom => {
        const o = document.createElement("option");
        o.value = nom; o.textContent = nom;
        $("f-commune").appendChild(o);
      });
    $("f-commune").addEventListener("change", e => {
      if (e.target.value) choisirCommune(e.target.value);
      else { etat.commune = ""; afficher(); zoomer(); }
      chercher();
    });

    // Recherche
    $("f-recherche").addEventListener("input", chercher);
    $("f-recherche").addEventListener("focus", chercher);
    $("f-recherche").addEventListener("keydown", e => {
      if (e.key === "Enter" && boite()._premier) { e.preventDefault(); allerA(boite()._premier); }
      if (e.key === "Escape") fermerSuggestions();
    });
    document.addEventListener("click", e => {
      if (!e.target.closest(".recherche-box")) fermerSuggestions();
    });

    // Catégories
    refs.cats = [...new Set(items.map(i => i.cat))].sort();
    etat.categories = new Set(refs.cats);
    refs.cats.forEach(cat => {
      const ligne = document.createElement("label");
      ligne.className = "pf-cat";
      ligne.innerHTML =
        '<input type="checkbox" checked>' +
        '<span class="pf-symbole"><span style="' + formeCss(styleDe(cat), 12) + '"></span></span>' +
        '<span class="pf-nom">' + esc(cat) + '</span>' +
        '<span class="pf-compte">0</span>';
      const input = ligne.querySelector("input");
      input.addEventListener("change", () => {
        input.checked ? etat.categories.add(cat) : etat.categories.delete(cat);
        afficher();
      });
      refs.cases.push(input);
      refs.cptCat.set(cat, ligne.querySelector(".pf-compte"));
      $("f-cats").appendChild(ligne);
    });

    // Choroplèthe
    $("f-choro").addEventListener("change", e => {
      etat.choro = e.target.checked;
      if (refs.legende) refs.legende.classList.toggle("sans-choro", !etat.choro);
      afficher();
    });

    $("btn-reset").addEventListener("click", reinitialiser);
    $("btn-sidebar").addEventListener("click", () =>
      basculerSidebar(!$("sidebar").classList.contains("ouverte")));
  }

  // ---------- Chargement des données ----------
  Promise.all([
    fetch("/api/communes/").then(r => r.json()),
    fetch("/api/etablissements/").then(r => r.json())
  ])
    .then(([c, e]) => {
      c.features = c.features.filter(f => f.geometry);
      communes = c;

      e.features.forEach(f => {
        if (!f.geometry) return;
        const p = f.properties;
        const cat = p.categorie || "Autre";
        const [lng, lat] = f.geometry.coordinates;
        const latlng = L.latLng(lat, lng);
        const marker = L.marker(latlng, { icon: creerIcone(styleDe(cat)), title: p.nom });
        marker.bindPopup(popupHtml(p, cat, latlng));
        const communeN = norm(p.commune);
        comptes[communeN] = (comptes[communeN] || 0) + 1;
        items.push({ p, cat, latlng, marker, nomN: norm(p.nom), communeN });
      });

      initPanneau();
      ajouterLegende();
      afficher();
      zoomer();
    })
    .catch(err => {
      console.error("Erreur de chargement :", err);
      $("resume-detail").textContent = "Erreur de chargement des données.";
    });
}