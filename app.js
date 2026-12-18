// ============================================================
//  JS Labo · Pharmacie V3
//  Connexion Supabase : l'URL et la clé PUBLIQUE (publishable).
//  Ne mettez jamais ici la clé "secret" ni "service_role".
//
//  Plan du fichier
//   1 Réglages et outils        6 Ouverture de l'espace, données
//   2 Thème                     7 Hors connexion (file d'attente)
//   3 Vues, gélules (portail)   8 Pages : tableau, produits, ventes,
//   4 Connexion / inscription       dettes, paramètres
//   5 Fenêtres                  9 Administrateur · 10 Démarrage
// ============================================================
const SUPABASE_URL = "https://slrvrpeitoumqmhisptc.supabase.co";
const SUPABASE_KEY = "sb_publishable_EtkjQKNVRESyxeBncST0_g_q9tELCb9";

const JOURS_ALERTE = 30;          // jours avant péremption pour l'alerte
const PAGE_PRODUITS = 30;         // produits affichés à la fois
const PAGE_VENTES = 30;           // ventes affichées à la fois
const NOM_PAR_DEFAUT = "Ma pharmacie";

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ============================================================
//  1. RÉGLAGES ET OUTILS
// ============================================================
const $ = (id) => document.getElementById(id);

function creer(tag, classe, texte) {
  const n = document.createElement(tag);
  if (classe) n.className = classe;
  if (texte !== undefined && texte !== null) n.textContent = texte;
  return n;
}

function icone(nom) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "ico");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#i-" + nom);
  svg.appendChild(use);
  return svg;
}

function vider(noeud) { noeud.replaceChildren(); }
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

function message(id, texte, type) {
  const zone = $(id);
  if (!zone) return;
  zone.textContent = texte || "";
  zone.className = (zone.classList.contains("aide-bloc") ? "aide-bloc" : "msg") + (type ? " is-" + type : "");
}

let minuteurToast = null;
function toast(texte, type) {
  const t = $("toast");
  t.textContent = texte;
  t.className = "toast" + (type ? " is-" + type : "");
  t.hidden = false;
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => { t.hidden = true; }, 3400);
}

function occupe(bouton, etatOccupe, texteOccupe) {
  if (etatOccupe) {
    bouton.dataset.texte = bouton.textContent;
    bouton.textContent = texteOccupe;
    bouton.disabled = true;
    bouton.classList.add("is-busy");
  } else {
    bouton.textContent = bouton.dataset.texte || bouton.textContent;
    bouton.disabled = false;
    bouton.classList.remove("is-busy", "is-succes");
  }
}

// Petite coche verte sur le bouton quand la connexion réussit
async function succes(bouton) {
  bouton.classList.remove("is-busy");
  bouton.classList.add("is-succes");
  bouton.textContent = "Connecté";
  await pause(700);
}

// La carte tremble quand le mot de passe est faux
function secouer() {
  const carte = $("panel-auth");
  carte.classList.remove("secoue");
  void carte.offsetWidth;
  carte.classList.add("secoue");
  carte.addEventListener("animationend", () => carte.classList.remove("secoue"), { once: true });
}

function estReseau(err) {
  const m = ((err && err.message) || "").toLowerCase();
  return /failed to fetch|networkerror|network request|load failed|fetch failed|timeout|offline|err_internet/.test(m);
}

function traduireErreur(err) {
  const brut = (err && err.message) || "";
  const m = brut.toLowerCase();
  if (m.includes("invalid login")) return "Adresse e-mail ou mot de passe incorrect.";
  if (m.includes("email not confirmed")) return "Confirmez d'abord votre adresse e-mail (vérifiez votre boîte de réception).";
  if (m.includes("already registered") || m.includes("already been registered")) return "Cette adresse e-mail est déjà utilisée.";
  if (m.includes("at least 6") || m.includes("weak password")) return "Le mot de passe doit contenir au moins 6 caractères.";
  if (m.includes("different from the old")) return "Le nouveau mot de passe doit être différent de l'ancien.";
  if (m.includes("valid email") || m.includes("invalid email")) return "Adresse e-mail invalide.";
  if (m.includes("rate limit") || m.includes("too many")) return "Trop de tentatives. Réessayez dans quelques minutes.";
  if (estReseau(err)) return "Problème de connexion internet. Réessayez.";
  if (m.includes("accès refusé")) return "Accès refusé.";
  if (/stock insuffisant|panier est vide|produit introuvable|quantité invalide|montant invalide|montant versé|nom du client|dette introuvable|total invalide/.test(m)) return brut;
  if (m.includes("non connecté") || m.includes("jwt")) return "Votre session a expiré. Reconnectez-vous.";
  return "Une erreur est survenue. Réessayez.";
}

// Montants en FCFA : 12 500 FCFA
const formatNombre = new Intl.NumberFormat("fr-FR");
function fcfa(n) {
  return formatNombre.format(Number(n) || 0).replace(/[\u202f\u00a0]/g, " ") + " FCFA";
}

// ---------- Dates ----------
function dateISO(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function joursRestants(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const cible = new Date(y, m - 1, d);
  const auj = new Date();
  const debutAuj = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate());
  return Math.round((cible - debutAuj) / 86400000);
}
function formaterDate(dateStr) {
  if (!dateStr) return "—";
  const [y, m, d] = dateStr.split("-");
  return d + "/" + m + "/" + y;
}
function dateCourte(iso) {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function dateHeure(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) +
    " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
function dateRelative(iso) {
  const d = new Date(iso);
  const auj = new Date();
  const debut = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ecart = Math.round((debut(auj) - debut(d)) / 86400000);
  const heure = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (ecart === 0) return "Aujourd'hui " + heure;
  if (ecart === 1) return "Hier " + heure;
  return dateCourte(iso) + " " + heure;
}
function debutJour() { const a = new Date(); return new Date(a.getFullYear(), a.getMonth(), a.getDate()); }
function debutSemaine() { const j = debutJour(); j.setDate(j.getDate() - ((j.getDay() + 6) % 7)); return j; }
function debutMois() { const a = new Date(); return new Date(a.getFullYear(), a.getMonth(), 1); }

function normaliser(s) {
  return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 3) | 8).toString(16);
  });
}

// ---------- Stockage local (jamais bloquant) ----------
function lire(cle, defaut) {
  try { const v = localStorage.getItem(cle); return v ? JSON.parse(v) : defaut; } catch (e) { return defaut; }
}
function ecrire(cle, valeur) {
  try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) { /* plein ou interdit : on continue */ }
}
function effacer(cle) {
  try { localStorage.removeItem(cle); } catch (e) { /* rien */ }
}
const cle = (nom) => "jsl-" + nom + "-" + etat.uid;

// ---------- Produits : alertes ----------
function alertes(p) {
  const liste = [];
  const j = joursRestants(p.date_peremption);
  if (j !== null && j < 0) liste.push({ cle: "perime", texte: "Périmé", classe: "badge-bad", rang: 0 });
  else if (j !== null && j <= JOURS_ALERTE) liste.push({ cle: "bientot", texte: "Expire bientôt", classe: "badge-warn", rang: 1 });
  if (p.quantite <= p.seuil_alerte) liste.push({ cle: "bas", texte: "Stock bas", classe: "badge-low", rang: 2 });
  return liste;
}
function creerBadges(p) {
  const al = alertes(p);
  const frag = document.createDocumentFragment();
  if (al.length === 0) frag.appendChild(creer("span", "badge badge-ok", "OK"));
  al.forEach((a) => frag.appendChild(creer("span", "badge " + a.classe, a.texte)));
  return frag;
}
function detailPeremption(p) {
  const j = joursRestants(p.date_peremption);
  if (j === null) return "Pas de date de péremption";
  const d = formaterDate(p.date_peremption);
  if (j < 0) return "Périmé depuis " + Math.abs(j) + " j (" + d + ")";
  if (j === 0) return "Expire aujourd'hui (" + d + ")";
  return "Expire le " + d + " (dans " + j + " j)";
}
function nomClient(v) {
  const n = [v.client_prenom, v.client_nom].filter(Boolean).join(" ");
  return n || "Client non renseigné";
}

// ============================================================
//  État
// ============================================================
const MQ_BUREAU = window.matchMedia("(min-width: 1000px)");

function etatInitial() {
  return {
    uid: null, email: "", admin: false, pret: false, ouvrant: false, bienvenue: false,
    hors: false, premiere: false,
    pharmacie: { nom: NOM_PAR_DEFAUT, ville: "" },
    catalogue: [],                // tous les produits (nom, stock, prix…)
    filtre: "tous", nbAffiches: PAGE_PRODUITS,
    ventes: [], ventesPlus: false, limiteVentes: PAGE_VENTES,
    totaux: { jour: [0, 0], semaine: [0, 0], mois: [0, 0] },
    dettes: [],
    file: [], rejets: [],         // opérations faites hors connexion
    panier: [], enEdition: null, produitMenu: null, detteOuverte: null,
    pharmacies: [], statsAdmin: null,
  };
}
let etat = etatInitial();
let modeRecuperation = /type=recovery/.test(window.location.hash);
let flux = false; // une connexion / inscription est en cours (on évite les doublons)

// ============================================================
//  2. THÈME (clair / sombre)
// ============================================================
function themeActuel() {
  return document.documentElement.getAttribute("data-theme") === "sombre" ? "sombre" : "clair";
}
function majCouleurBarre() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const dedans = vueActive === "app" || vueActive === "admin";
  meta.setAttribute("content", dedans && themeActuel() === "sombre" ? "#06211A" : "#F4F8F2");
}
function appliquerTheme(t) {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem("jsl-theme", t); } catch (e) { /* rien */ }
  document.querySelectorAll("[data-theme-choix]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.themeChoix === t));
  });
  majCouleurBarre();
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-theme-toggle]")) appliquerTheme(themeActuel() === "sombre" ? "clair" : "sombre");
  const c = e.target.closest("[data-theme-choix]");
  if (c) appliquerTheme(c.dataset.themeChoix);
});

// ============================================================
//  3. VUES ET GÉLULES DU PORTAIL
// ============================================================
let vueActive = "loading";
function afficherVue(nom) {
  vueActive = nom;
  const portail = nom === "auth" || nom === "recovery" || nom === "welcome";
  $("view-loading").hidden = nom !== "loading";
  $("view-auth").hidden = !portail;
  $("view-app").hidden = nom !== "app";
  $("view-admin").hidden = nom !== "admin";
  if (portail) {
    demarrerCapsules();
    panneauAuth(nom === "recovery" ? "recovery" : nom === "welcome" ? "welcome" : "auth");
  }
  majCouleurBarre();
  window.scrollTo(0, 0);
}

function panneauAuth(nom) {
  $("panel-auth").hidden = nom !== "auth";
  $("panel-forgot").hidden = nom !== "forgot";
  $("panel-recovery").hidden = nom !== "recovery";
  $("panel-welcome").hidden = nom !== "welcome";
}

// Gélules 3D vert / blanc / menthe, qui fuient le doigt ou la souris
let capsulesCreees = false;
function demarrerCapsules() {
  if (capsulesCreees) return;
  capsulesCreees = true;
  const zone = $("capsules");
  let graine = 20261217;
  const alea = () => {
    graine |= 0; graine = (graine + 0x6d2b79f5) | 0;
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entre = (a, b) => a + alea() * (b - a);
  const paires = [["#17935A", "#FFFFFF"], ["#FFFFFF", "#CDEBD8"], ["#0B6B43", "#FFFFFF"], ["#CDEBD8", "#17935A"], ["#2FB879", "#F4F8F2"]];
  const total = window.innerWidth < 600 ? 12 : 18;
  for (let i = 0; i < total; i++) {
    const c = creer("span", "capsule");
    const gros = i % 4 === 0;
    const [c1, c2] = paires[i % paires.length];
    const s = c.style;
    s.setProperty("--x", entre(-4, 92).toFixed(1) + "%");
    s.setProperty("--y", entre(-4, 92).toFixed(1) + "%");
    s.setProperty("--w", (gros ? entre(96, 140) : entre(48, 90)).toFixed(0) + "px");
    s.setProperty("--r", entre(-80, 80).toFixed(0) + "deg");
    s.setProperty("--dr", entre(-40, 40).toFixed(0) + "deg");
    s.setProperty("--dx", entre(-60, 60).toFixed(0) + "px");
    s.setProperty("--dy", entre(-70, 70).toFixed(0) + "px");
    s.setProperty("--d", entre(5, 9.5).toFixed(1) + "s");       // plus rapide
    s.setProperty("--dl", "-" + entre(0, 9).toFixed(1) + "s");
    s.setProperty("--o", (gros ? entre(0.8, 0.95) : entre(0.55, 0.9)).toFixed(2));
    s.setProperty("--c", c1);
    s.setProperty("--c2", c2);
    zone.appendChild(c);
  }

  // Réaction au toucher / à la souris : les gélules s'écartent
  let point = null, image = 0, relache = 0;
  const RAYON = 230;
  const appliquer = () => {
    image = 0;
    if (!point) return;
    for (const c of zone.children) {
      const r = c.getBoundingClientRect();
      const px = parseFloat(c.dataset.px) || 0;
      const py = parseFloat(c.dataset.py) || 0;
      const dx = r.left + r.width / 2 - px - point.x;
      const dy = r.top + r.height / 2 - py - point.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = d < RAYON ? ((RAYON - d) / RAYON) * 90 : 0;
      c.dataset.px = (dx / d * f).toFixed(0);
      c.dataset.py = (dy / d * f).toFixed(0);
      c.style.setProperty("--px", c.dataset.px + "px");
      c.style.setProperty("--py", c.dataset.py + "px");
    }
  };
  const pousser = (e) => {
    if (vueActive !== "auth" && vueActive !== "recovery" && vueActive !== "welcome") return;
    clearTimeout(relache);
    point = { x: e.clientX, y: e.clientY };
    if (!image) image = requestAnimationFrame(appliquer);
  };
  const lacher = () => {
    clearTimeout(relache);
    relache = setTimeout(() => {
      point = null;
      for (const c of zone.children) { c.dataset.px = 0; c.dataset.py = 0; c.style.setProperty("--px", "0px"); c.style.setProperty("--py", "0px"); }
    }, 350);
  };
  window.addEventListener("pointermove", pousser, { passive: true });
  window.addEventListener("pointerdown", pousser, { passive: true });
  window.addEventListener("pointerup", lacher);
  window.addEventListener("pointercancel", lacher);
  document.addEventListener("pointerleave", lacher);
}

// ============================================================
//  5. FENÊTRES (dialog)
// ============================================================
function ouvrirDlg(dlg) { if (!dlg.open) dlg.showModal(); }
function fermerDlg(dlg) { if (dlg.open) dlg.close(); }
document.querySelectorAll("dialog").forEach((dlg) => {
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
});

function confirmer(titre, texte, libelle) {
  const dlg = $("dlg-confirm");
  $("dc-titre").textContent = titre;
  $("dc-texte").textContent = texte;
  $("dc-ok").textContent = libelle || "Supprimer";
  dlg.returnValue = "";
  return new Promise((resolve) => {
    dlg.addEventListener("close", () => resolve(dlg.returnValue === "ok"), { once: true });
    ouvrirDlg(dlg);
  });
}

// ============================================================
//  4. CONNEXION, INSCRIPTION, GOOGLE, MOT DE PASSE
// ============================================================
function choisirOnglet(nom) {
  const connexion = nom === "login";
  $("form-login").hidden = !connexion;
  $("form-signup").hidden = connexion;
  $("tab-login").classList.toggle("is-active", connexion);
  $("tab-signup").classList.toggle("is-active", !connexion);
  $("tab-login").setAttribute("aria-selected", String(connexion));
  $("tab-signup").setAttribute("aria-selected", String(!connexion));
  $("tab-login").tabIndex = connexion ? 0 : -1;
  $("tab-signup").tabIndex = connexion ? -1 : 0;
  $("auth-titre").textContent = connexion ? "Bon retour parmi nous." : "Créez votre espace.";
  $("auth-lead").textContent = connexion
    ? "Connectez-vous pour retrouver votre pharmacie."
    : "Quelques informations et votre pharmacie est prête.";
  message("login-msg", ""); message("signup-msg", ""); message("google-msg", "");
}
$("tab-login").addEventListener("click", () => choisirOnglet("login"));
$("tab-signup").addEventListener("click", () => choisirOnglet("signup"));
[$("tab-login"), $("tab-signup")].forEach((t) => {
  t.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const versInscription = $("tab-login").classList.contains("is-active");
      choisirOnglet(versInscription ? "signup" : "login");
      (versInscription ? $("tab-signup") : $("tab-login")).focus();
    }
  });
});

// Afficher / masquer un mot de passe
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-oeil]");
  if (!b) return;
  const champ = $(b.dataset.oeil);
  const visible = champ.type === "text";
  champ.type = visible ? "password" : "text";
  b.setAttribute("aria-pressed", String(!visible));
  b.setAttribute("aria-label", visible ? "Afficher le mot de passe" : "Masquer le mot de passe");
  b.querySelector("use").setAttribute("href", visible ? "#i-eye" : "#i-eye-off");
});

// ---------- Vérification de l'e-mail à l'inscription ----------
const DOMAINES_FAUX = new Set([
  "exemple.com", "exemple.fr", "exemple.net", "example.com", "example.org", "example.net",
  "test.com", "test.fr", "test.test", "domain.com", "email.com", "abc.com", "xyz.com", "aaa.com",
  "mailinator.com", "yopmail.com", "tempmail.com", "10minutemail.com", "guerrillamail.com",
]);
function verifierEmail(valeur) {
  const v = valeur.trim().toLowerCase();
  if (!v) return { etat: "vide" };
  const m = /^[^\s@]+@([^\s@]+\.[^\s@]{2,})$/.exec(v);
  if (!m) return { etat: "format" };
  if (DOMAINES_FAUX.has(m[1])) return { etat: "faux", domaine: m[1] };
  return { etat: "ok" };
}
function majEmailInscription(apresSaisie) {
  const champ = $("signup-email").parentElement;
  const r = verifierEmail($("signup-email").value);
  champ.classList.toggle("is-valide", r.etat === "ok");
  champ.classList.toggle("is-invalide", r.etat === "faux" || (r.etat === "format" && apresSaisie));
  if (r.etat === "faux") message("signup-email-aide", "« " + r.domaine + " » n'est pas une vraie adresse. Utilisez la vôtre.", "error");
  else if (r.etat === "format" && apresSaisie) message("signup-email-aide", "Cette adresse e-mail ne semble pas valide.", "error");
  else message("signup-email-aide", "");
  return r.etat === "ok";
}
$("signup-email").addEventListener("input", () => majEmailInscription(false));
$("signup-email").addEventListener("blur", () => majEmailInscription(true));

$("form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("login-email").value.trim();
  const password = $("login-password").value;
  if (!email || !password) { message("login-msg", "Remplissez l'adresse e-mail et le mot de passe.", "error"); secouer(); return; }

  const btn = $("login-submit");
  occupe(btn, true, "Connexion…");
  message("login-msg", "");
  flux = true;
  try {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    $("login-password").value = "";
    await succes(btn);
    await ouvrirSession(data.session);
  } catch (err) {
    message("login-msg", traduireErreur(err), "error");
    secouer();
  } finally {
    flux = false;
    occupe(btn, false);
  }
});

$("form-signup").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nom = $("signup-nom").value.trim();
  const ville = $("signup-ville").value.trim();
  const email = $("signup-email").value.trim();
  const password = $("signup-password").value;

  if (!nom || !ville || !email || !password) { message("signup-msg", "Remplissez tous les champs.", "error"); secouer(); return; }
  if (!majEmailInscription(true)) { message("signup-msg", "Saisissez une vraie adresse e-mail.", "error"); secouer(); return; }
  if (password.length < 6) { message("signup-msg", "Le mot de passe doit contenir au moins 6 caractères.", "error"); secouer(); return; }
  if (!$("signup-cgu").checked) { message("signup-msg", "Cochez la case pour accepter les conditions d'utilisation.", "error"); return; }

  const btn = $("signup-submit");
  occupe(btn, true, "Inscription…");
  message("signup-msg", "");
  flux = true;
  try {
    // Le nom et la ville partent avec l'inscription : la base crée la pharmacie toute seule.
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { nom, ville } } });
    if (error) throw error;
    $("signup-password").value = "";
    if (data.session) {
      await succes(btn);
      etat.premiere = true;               // première connexion : on va droit aux produits
      await ouvrirSession(data.session);
    } else {
      message("signup-msg", "Compte créé. Vérifiez votre e-mail pour confirmer, puis connectez-vous.", "ok");
    }
  } catch (err) {
    message("signup-msg", traduireErreur(err), "error");
    secouer();
  } finally {
    flux = false;
    occupe(btn, false);
  }
});

$("btn-google").addEventListener("click", async () => {
  const btn = $("btn-google");
  btn.disabled = true;
  message("google-msg", "");
  try {
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + window.location.pathname },
    });
    if (error) throw error;
    setTimeout(() => { btn.disabled = false; }, 4000);
  } catch (err) {
    btn.disabled = false;
    message("google-msg", traduireErreur(err), "error");
  }
});

$("link-forgot").addEventListener("click", () => {
  $("forgot-email").value = $("login-email").value.trim();
  message("forgot-msg", "");
  panneauAuth("forgot");
  $("forgot-email").focus();
});
$("link-back").addEventListener("click", () => panneauAuth("auth"));

$("form-forgot").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("forgot-email").value.trim();
  if (!email) return message("forgot-msg", "Saisissez votre adresse e-mail.", "error");
  const btn = $("forgot-submit");
  occupe(btn, true, "Envoi…");
  try {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname });
    if (error) throw error;
    message("forgot-msg", "Si un compte existe avec cette adresse, un lien vient d'être envoyé. Vérifiez aussi vos courriers indésirables.", "ok");
  } catch (err) {
    message("forgot-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

$("form-recovery").addEventListener("submit", async (e) => {
  e.preventDefault();
  const p1 = $("rec-password").value;
  const p2 = $("rec-confirm").value;
  if (p1.length < 6) return message("rec-msg", "Le mot de passe doit contenir au moins 6 caractères.", "error");
  if (p1 !== p2) return message("rec-msg", "Les deux mots de passe ne sont pas identiques.", "error");
  const btn = $("rec-submit");
  occupe(btn, true, "Enregistrement…");
  try {
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) throw error;
    $("rec-password").value = ""; $("rec-confirm").value = "";
    modeRecuperation = false;
    history.replaceState(null, "", window.location.pathname);
    toast("Mot de passe modifié.", "ok");
    const { data } = await sb.auth.getSession();
    await ouvrirSession(data.session);
  } catch (err) {
    message("rec-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

// Première connexion avec Google : nom et ville de la pharmacie
$("form-welcome").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nom = $("welcome-nom").value.trim();
  const ville = $("welcome-ville").value.trim();
  if (!nom || !ville) { message("welcome-msg", "Renseignez le nom et la ville.", "error"); return; }
  const btn = $("welcome-submit");
  occupe(btn, true, "Enregistrement…");
  try {
    const { data, error } = await sb.from("pharmacies").update({ nom, ville }).eq("id", etat.uid).select("nom, ville");
    if (error) throw error;
    if (!data || data.length === 0) throw new Error("update refused");
    etat.pharmacie = { nom: data[0].nom, ville: data[0].ville };
    etat.bienvenue = false;
    etat.premiere = true;
    afficherVue("loading");
    await ouvrirEspace();
  } catch (err) {
    afficherVue("welcome");
    message("welcome-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

// ============================================================
//  Déconnexion (efface tout ce qui est affiché)
// ============================================================
function reinitialiser() {
  etat = etatInitial();
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  fermerMenu(); fermerPicker();
  [
    "tb-produits", "cards-produits", "liste-surveiller", "liste-dernieres", "v-historique", "dt-liste",
    "v-cart", "pk-liste", "tb-admin", "cards-admin", "fa-contenu", "as-villes",
  ].forEach((id) => vider($(id)));
  document.querySelectorAll("#view-app form, #view-admin input, #view-app input[type=search]").forEach((f) => {
    if (f.reset) f.reset(); else f.value = "";
  });
  ["st-produits", "st-perimes", "st-bientot", "st-bas", "dt-nb", "as-total", "as-produits", "as-semaine", "as-mois"].forEach((id) => { $(id).textContent = "0"; });
  ["st-ventes", "tot-jour", "tot-semaine", "tot-mois", "dt-total"].forEach((id) => { $(id).textContent = fcfa(0); });
  $("v-total").textContent = fcfa(0);
  $("sb-nom").textContent = NOM_PAR_DEFAUT;
  $("sb-ville").textContent = "";
  $("h-tableau").textContent = "Bonjour";
  $("tb-date").textContent = "";
  $("adm-count").textContent = "";
  $("bandeau-reseau").hidden = true;
  $("v-credit-zone").hidden = true;
  ["p-list-msg", "v-msg", "v-histo-msg", "set-msg", "mdp-msg", "adm-msg", "dp-msg", "dt-msg", "as-msg"].forEach((id) => message(id, ""));
  $("login-password").value = "";
  document.querySelectorAll("#p-filtres .chip").forEach((c) => {
    c.classList.toggle("is-active", c.dataset.filtre === "tous");
    c.setAttribute("aria-pressed", String(c.dataset.filtre === "tous"));
  });
  choisirOngletVentes("nouvelle");
  choisirOngletAdmin("stats");
  document.querySelectorAll("#view-app .page").forEach((s) => { s.hidden = true; });
  if (window.location.hash && !/access_token|type=recovery/.test(window.location.hash)) {
    history.replaceState(null, "", window.location.pathname);
  }
}

async function deconnecter() {
  if (etat.hors || !navigator.onLine) {
    const ok = await confirmer(
      "Se déconnecter sans internet ?",
      "Sans connexion, vous ne pourrez pas rouvrir votre espace avant le retour d'internet. Vos ventes en attente seront envoyées à votre prochaine connexion.",
      "Se déconnecter");
    if (!ok) return;
  } else if (etat.file.length > 0) {
    await synchroniser();
  }
  const uid = etat.uid;
  try { await sb.auth.signOut(); } catch (e) { /* on continue quand même */ }
  if (uid) { effacer("jsl-cache-" + uid); effacer("jsl-cat-" + uid); }
  effacer("jsl-dernier");
  reinitialiser();
  choisirOnglet("login");
  afficherVue("auth");
}
$("btn-logout").addEventListener("click", deconnecter);
$("btn-logout-2").addEventListener("click", deconnecter);
$("btn-logout-admin").addEventListener("click", deconnecter);

// ============================================================
//  6. OUVERTURE DE L'ESPACE ET CHARGEMENT DES DONNÉES
// ============================================================
async function ouvrirSession(session) {
  if (!session) { afficherVue("auth"); return; }
  if (etat.pret && etat.uid === session.user.id) return;
  if (etat.ouvrant) return;
  if (etat.bienvenue && etat.uid === session.user.id) return;
  etat.ouvrant = true;
  afficherVue("loading");
  try {
    etat.uid = session.user.id;
    etat.email = session.user.email || "";

    const { data: estAdmin, error: errAdmin } = await sb.rpc("est_admin");
    if (errAdmin && estReseau(errAdmin)) throw errAdmin;
    etat.admin = !errAdmin && estAdmin === true;
    ecrire("jsl-dernier", { uid: etat.uid, email: etat.email, admin: etat.admin });

    if (etat.admin) {
      await chargerAdmin();
      afficherVue("admin");
      $("h-admin").focus();
      etat.pret = true;
    } else {
      await chargerPharmacie();
      if (etat.pharmacie.nom === NOM_PAR_DEFAUT || !etat.pharmacie.ville) {
        // Première connexion avec Google : on demande le nom et la ville
        etat.bienvenue = true;
        $("welcome-nom").value = etat.pharmacie.nom === NOM_PAR_DEFAUT ? "" : etat.pharmacie.nom;
        $("welcome-ville").value = etat.pharmacie.ville;
        message("welcome-msg", "");
        afficherVue("welcome");
      } else {
        await ouvrirEspace();
      }
    }
  } catch (err) {
    if (estReseau(err) && ouvrirHorsLigne(etat.uid, etat.email)) {
      /* ouvert avec les dernières données de cet appareil */
    } else {
      etat.uid = null;
      afficherVue("auth");
      message("login-msg", traduireErreur(err), "error");
    }
  } finally {
    etat.ouvrant = false;
  }
}

async function ouvrirEspace() {
  etat.file = lire(cle("file"), []);
  etat.rejets = lire(cle("rejets"), []);
  await chargerDonnees();
  rendreTout();
  afficherVue("app");
  if (etat.premiere) history.replaceState(null, "", "#produits");
  afficherPage(etat.premiere ? "produits" : routeActuelle(), false);
  etat.premiere = false;
  etat.pret = true;
  synchroniser();
}

async function chargerDonnees() {
  await Promise.all([chargerCatalogue(), chargerVentes(), chargerDettes()]);
  sauverCache();
}

async function chargerPharmacie() {
  const { data, error } = await sb.from("pharmacies").select("nom, ville").maybeSingle();
  if (error) throw error;
  etat.pharmacie = { nom: (data && data.nom) || NOM_PAR_DEFAUT, ville: (data && data.ville) || "" };
}

// Tous les produits sont gardés sur l'appareil : recherche instantanée et ventes sans internet.
async function chargerCatalogue() {
  const jour = dateISO(new Date());
  const st = await sb.rpc("statistiques_pharmacie", { p_jour: jour });
  if (st.error) throw st.error;
  const total = (st.data && st.data.produits) || 0;
  const pages = Math.ceil(total / 100);
  const morceaux = new Array(pages);
  let suivant = 0;
  const ouvrier = async () => {
    for (;;) {
      const i = suivant++;
      if (i >= pages) return;
      const r = await sb.rpc("lister_produits", { p_terme: "", p_filtre: "tous", p_limite: 100, p_decalage: i * 100, p_jour: jour });
      if (r.error) throw r.error;
      morceaux[i] = r.data || [];
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, pages) }, ouvrier));
  const vus = new Map();
  morceaux.flat().forEach((p) => vus.set(p.id, {
    id: p.id, nom: p.nom, quantite: p.quantite, prix: p.prix, seuil_alerte: p.seuil_alerte, date_peremption: p.date_peremption,
  }));
  etat.catalogue = Array.from(vus.values());
  appliquerFileAuCatalogue();
  ecrire(cle("cat"), etat.catalogue);
}

async function chargerVentes() {
  const demande = etat.limiteVentes + 1;
  const hist = await sb
    .from("ventes")
    .select("id, client_nom, client_prenom, total, created_at, a_credit")
    .order("created_at", { ascending: false })
    .limit(demande);
  if (hist.error) throw hist.error;
  const lignes = hist.data || [];
  etat.ventesPlus = lignes.length > etat.limiteVentes;
  etat.ventes = lignes.slice(0, etat.limiteVentes);

  // Recettes = ventes payées comptant + paiements de dettes reçus (calculés par la base)
  const r = await sb.rpc("totaux_ventes", {
    p_jour: debutJour().toISOString(),
    p_semaine: debutSemaine().toISOString(),
    p_mois: debutMois().toISOString(),
  });
  if (r.error) throw r.error;
  etat.totaux = r.data;
}

async function chargerDettes() {
  const r = await sb
    .from("dettes")
    .select("id, client_nom, client_prenom, total, paye, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (r.error) throw r.error;
  etat.dettes = r.data || [];
}

function sauverCache() {
  ecrire(cle("cache"), {
    pharmacie: etat.pharmacie, ventes: etat.ventes, ventesPlus: etat.ventesPlus,
    totaux: etat.totaux, dettes: etat.dettes, quand: Date.now(),
  });
}

// ============================================================
//  7. HORS CONNEXION : file d'attente et synchronisation
// ============================================================
function ouvrirHorsLigne(uid, email) {
  if (!uid) return false;
  etat.uid = uid; etat.email = email || "";
  const c = lire(cle("cache"), null);
  const cat = lire(cle("cat"), null);
  if (!c || !cat) return false;
  etat.hors = true;
  etat.pharmacie = c.pharmacie; etat.ventes = c.ventes; etat.ventesPlus = false;
  etat.totaux = c.totaux; etat.dettes = c.dettes; etat.catalogue = cat;
  etat.file = lire(cle("file"), []);
  etat.rejets = lire(cle("rejets"), []);
  rendreTout();
  afficherVue("app");
  afficherPage(routeActuelle(), false);
  etat.pret = true;
  return true;
}

function appliquerFileAuCatalogue() {
  // Après un rechargement depuis le serveur : on retire le stock des ventes pas encore envoyées
  etat.file.forEach((it) => {
    if (it.type === "paiement") return;
    it.args.p_lignes.forEach((l) => {
      const p = etat.catalogue.find((x) => x.id === l.produit_id);
      if (p) p.quantite = Math.max(0, p.quantite - l.quantite);
    });
  });
}

function sauverFile() { ecrire(cle("file"), etat.file); }

function enfiler(item) {
  etat.file.push(item);
  sauverFile();
  rendreBandeau();
}

async function appeler(it) {
  const base = { p_cle: it.cle, p_quand: it.quand };
  try {
    if (it.type === "vente") return await sb.rpc("enregistrer_vente", { ...it.args, ...base });
    if (it.type === "credit") return await sb.rpc("enregistrer_vente_credit", { ...it.args, ...base });
    return await sb.rpc("enregistrer_paiement_dette", { ...it.args, ...base });
  } catch (e) {
    return { error: e };
  }
}

// Envoie tout de suite si possible, sinon garde l'opération pour plus tard.
async function executer(item) {
  if (navigator.onLine && !etat.hors && etat.file.length === 0) {
    const r = await appeler(item);
    if (!r.error) return { data: r.data };
    if (!estReseau(r.error)) throw r.error;
  }
  enfiler(item);
  if (navigator.onLine && !etat.hors) synchroniser();
  return { enFile: true };
}

let synchroEnCours = false;
async function synchroniser() {
  if (synchroEnCours || !etat.uid || etat.hors || !navigator.onLine || etat.file.length === 0) return;
  synchroEnCours = true;
  let envoyees = 0, refusees = 0, session = true;
  try {
    const { data } = await sb.auth.getSession();
    if (!data || !data.session) { session = false; return; }
    while (etat.file.length > 0) {
      const it = etat.file[0];
      const r = await appeler(it);
      if (!r.error) {
        etat.file.shift(); envoyees++; sauverFile();
        continue;
      }
      const m = (r.error.message || "").toLowerCase();
      if (estReseau(r.error) || m.includes("jwt") || m.includes("non connecté")) break; // on réessaiera
      etat.file.shift(); refusees++; sauverFile();
      etat.rejets.push({ ...it, raison: traduireErreur(r.error) });
      ecrire(cle("rejets"), etat.rejets);
    }
  } finally {
    synchroEnCours = false;
  }
  if (!session) { toast("Reconnectez-vous pour envoyer vos ventes en attente.", "error"); rendreBandeau(); return; }
  if (envoyees || refusees) {
    try { await chargerDonnees(); } catch (e) { /* on garde l'affichage actuel */ }
    rendreTout();
    if (envoyees) toast(envoyees + (envoyees > 1 ? " opérations envoyées." : " opération envoyée."), "ok");
    if (refusees) toast(refusees + " opération(s) refusée(s). Touchez « Voir » en haut.", "error");
  } else {
    rendreBandeau();
  }
}

function rendreBandeau() {
  const n = etat.file.length, r = etat.rejets.length;
  const hors = !navigator.onLine || etat.hors;
  let texte = "";
  if (hors) texte = "Mode hors connexion" + (n ? " · " + n + " en attente d'envoi" : "") + ". Vos ventes seront envoyées au retour d'internet.";
  else if (n) texte = n + (n > 1 ? " opérations en attente d'envoi…" : " opération en attente d'envoi…");
  else if (r) texte = r + (r > 1 ? " opérations refusées lors de l'envoi." : " opération refusée lors de l'envoi.");
  $("bandeau-reseau").hidden = !texte;
  $("bandeau-reseau").classList.toggle("is-hors", hors);
  $("bandeau-texte").textContent = texte;
  $("bandeau-voir").hidden = r === 0;
}

$("bandeau-voir").addEventListener("click", () => {
  const liste = $("rj-liste");
  vider(liste);
  etat.rejets.forEach((it) => {
    const quoi = it.type === "paiement" ? "Paiement de " + fcfa(it.resume.montant) + " (" + it.resume.client + ")"
      : (it.type === "credit" ? "Vente à crédit" : "Vente") + " de " + fcfa(it.resume.total) + " (" + it.resume.client + ")";
    const li = creer("li");
    const g = creer("span");
    g.appendChild(document.createTextNode(quoi + " du " + dateHeure(it.quand)));
    g.appendChild(creer("small", "", it.raison));
    li.appendChild(g);
    liste.appendChild(li);
  });
  ouvrirDlg($("dlg-rejets"));
});
$("rj-ok").addEventListener("click", () => {
  etat.rejets = [];
  effacer(cle("rejets"));
  fermerDlg($("dlg-rejets"));
  rendreBandeau();
});

async function reprendreEnLigne() {
  rendreBandeau();
  if (!etat.uid) return;
  if (etat.hors) {
    try {
      const { data } = await sb.auth.getSession();
      if (!data || !data.session) { toast("Internet est revenu. Reconnectez-vous pour tout synchroniser.", "error"); return; }
      etat.hors = false;
      await chargerDonnees();
      rendreTout();
    } catch (e) { return; }
  }
  synchroniser();
}
window.addEventListener("online", reprendreEnLigne);
window.addEventListener("offline", rendreBandeau);

// Les ventes en attente, présentées comme des ventes normales
function ventesEnAttente() {
  return etat.file.filter((i) => i.type === "vente").map((i) => ({
    id: "attente-" + i.cle, client_nom: i.args.p_client_nom, client_prenom: i.args.p_client_prenom,
    total: i.resume.total, created_at: i.quand, attente: true, lignes: i.resume.lignes,
  })).reverse();
}

function dettesAffichees() {
  const liste = etat.dettes.map((d) => ({ ...d, attente: false }));
  etat.file.filter((i) => i.type === "paiement").forEach((i) => {
    const d = liste.find((x) => x.id === i.args.p_dette_id);
    if (d) d.paye += i.args.p_montant;
  });
  const locales = etat.file.filter((i) => i.type === "credit").map((i) => ({
    id: "attente-" + i.cle, client_nom: i.args.p_client_nom, client_prenom: i.args.p_client_prenom,
    total: i.resume.total, paye: i.args.p_verse, created_at: i.quand, attente: true,
  })).reverse();
  return locales.concat(liste.filter((d) => d.paye < d.total));
}

function totauxAffiches() {
  const t = {};
  ["jour", "semaine", "mois"].forEach((k) => { t[k] = [(etat.totaux[k] || [0, 0])[0], (etat.totaux[k] || [0, 0])[1]]; });
  const bornes = { jour: debutJour().getTime(), semaine: debutSemaine().getTime(), mois: debutMois().getTime() };
  etat.file.forEach((it) => {
    const argent = it.type === "vente" ? it.resume.total : it.type === "credit" ? it.args.p_verse : it.args.p_montant;
    const nb = it.type === "vente" ? 1 : 0;
    const quand = new Date(it.quand).getTime();
    Object.keys(bornes).forEach((k) => { if (quand >= bornes[k]) { t[k][0] += argent; t[k][1] += nb; } });
  });
  return t;
}

// ============================================================
//  8. PAGES
// ============================================================
const ROUTES = { tableau: "Tableau de bord", produits: "Produits", ventes: "Ventes", parametres: "Paramètres" };

function routeActuelle() {
  const h = window.location.hash.replace("#", "");
  return ROUTES[h] ? h : "tableau";
}

function afficherPage(nom, deplacerFocus) {
  fermerMenu(); fermerPicker();
  Object.keys(ROUTES).forEach((r) => { $("page-" + r).hidden = r !== nom; });
  document.querySelectorAll("[data-route]").forEach((a) => {
    if (a.dataset.route === nom) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("topbar-titre").textContent = ROUTES[nom];
  document.title = ROUTES[nom] + " · JS Labo Pharmacie";
  window.scrollTo(0, 0);
  if (deplacerFocus !== false) {
    const h = document.querySelector("#page-" + nom + " h1");
    if (h) h.focus({ preventScroll: true });
  }
}
window.addEventListener("hashchange", () => { if (vueActive === "app") afficherPage(routeActuelle()); });

function rendreTout() {
  rendreEntete();
  rendreTableau();
  rendreProduits();
  rendreVentes();
  rendreDettes();
  rendrePanier();
  rendreParametres();
  rendreBandeau();
}

function rendreEntete() {
  const p = etat.pharmacie;
  $("sb-nom").textContent = p.nom;
  $("sb-ville").textContent = p.ville;
  $("h-tableau").textContent = "Bonjour, " + p.nom;
  const d = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("tb-date").textContent = d.charAt(0).toUpperCase() + d.slice(1) + (p.ville ? " · " + p.ville : "");
}

// ---------- Tableau de bord ----------
function rendreTableau() {
  let perimes = 0, bientot = 0, bas = 0;
  etat.catalogue.forEach((p) => {
    const cles = alertes(p).map((a) => a.cle);
    if (cles.includes("perime")) perimes++;
    if (cles.includes("bientot")) bientot++;
    if (cles.includes("bas")) bas++;
  });
  $("st-produits").textContent = formatNombre.format(etat.catalogue.length);
  $("st-perimes").textContent = perimes;
  $("st-bientot").textContent = bientot;
  $("st-bas").textContent = bas;
  const [totalJour, nbJour] = totauxAffiches().jour;
  $("st-ventes").textContent = fcfa(totalJour);
  $("st-ventes-label").textContent = "Ventes du jour · " + nbJour + (nbJour > 1 ? " ventes" : " vente");

  const liste = $("liste-surveiller");
  vider(liste);
  const asurveiller = etat.catalogue
    .map((p) => ({ p, al: alertes(p) }))
    .filter((x) => x.al.length > 0)
    .sort((a, b) => Math.min(...a.al.map((z) => z.rang)) - Math.min(...b.al.map((z) => z.rang)));
  if (asurveiller.length === 0) {
    liste.appendChild(creer("li", "vide", etat.catalogue.length === 0
      ? "Aucun produit pour l'instant. Ajoutez-en dans Produits."
      : "Rien à signaler. Votre stock est en ordre."));
  }
  asurveiller.slice(0, 8).forEach(({ p }) => {
    const li = creer("li", "item");
    const main = creer("div", "item-main");
    main.appendChild(creer("div", "item-nom", p.nom));
    main.appendChild(creer("div", "item-meta", "Quantité : " + p.quantite + " · " + detailPeremption(p)));
    const b = creer("div", "item-badges");
    b.appendChild(creerBadges(p));
    main.appendChild(b);
    li.appendChild(main);
    liste.appendChild(li);
  });
  if (asurveiller.length > 8) liste.appendChild(creer("li", "vide vide-petit", "+ " + (asurveiller.length - 8) + " autres dans Produits"));

  const dv = $("liste-dernieres");
  vider(dv);
  const recentes = ventesEnAttente().concat(etat.ventes).slice(0, 5);
  if (recentes.length === 0) dv.appendChild(creer("li", "vide", "Aucune vente pour l'instant."));
  recentes.forEach((v) => dv.appendChild(creerLigneVente(v)));
}

function creerLigneVente(v) {
  const li = creer("li", "item est-cliquable");
  const bouton = creer("button", "item-bouton");
  bouton.type = "button";
  bouton.setAttribute("aria-label", "Voir la facture de " + nomClient(v) + ", " + fcfa(v.total));
  const main = creer("div", "item-main");
  main.appendChild(creer("div", "item-nom", nomClient(v)));
  main.appendChild(creer("div", "item-meta", dateRelative(v.created_at)));
  if (v.attente || v.a_credit) {
    const b = creer("div", "item-badges");
    b.appendChild(creer("span", "badge " + (v.attente ? "badge-low" : "badge-ok"), v.attente ? "En attente d'envoi" : "Crédit soldé"));
    main.appendChild(b);
  }
  bouton.append(main, creer("div", "item-droite", fcfa(v.total)));
  bouton.addEventListener("click", () => ouvrirFacture(v));
  li.appendChild(bouton);
  return li;
}

// ---------- Produits (liste locale : recherche et filtres instantanés) ----------
function produitsFiltres() {
  const terme = normaliser($("p-search").value.trim());
  return etat.catalogue.filter((p) => {
    if (terme && !normaliser(p.nom).includes(terme)) return false;
    if (etat.filtre === "tous") return true;
    return alertes(p).some((a) => (etat.filtre === "perimes" && a.cle === "perime") ||
      (etat.filtre === "bientot" && a.cle === "bientot") || (etat.filtre === "bas" && a.cle === "bas"));
  });
}

function boutonPoints(p) {
  const b = creer("button", "icone-btn");
  b.type = "button";
  b.setAttribute("aria-label", "Actions pour " + p.nom);
  b.setAttribute("aria-haspopup", "menu");
  b.appendChild(icone("dots"));
  b.addEventListener("click", (e) => { e.stopPropagation(); ouvrirActions(p, b); });
  return b;
}

function rendreProduits() {
  const tous = produitsFiltres();
  const visibles = tous.slice(0, etat.nbAffiches);
  const corps = $("tb-produits");
  const cartes = $("cards-produits");
  vider(corps); vider(cartes);

  $("p-count").textContent = formatNombre.format(etat.catalogue.length) + (etat.catalogue.length > 1 ? " produits" : " produit") +
    (tous.length !== etat.catalogue.length ? " · " + formatNombre.format(tous.length) + " affiché" + (tous.length > 1 ? "s" : "") : "");

  const vide = $("p-empty");
  if (tous.length === 0) {
    vide.hidden = false;
    vide.textContent = etat.catalogue.length === 0
      ? "Aucun produit pour l'instant. Appuyez sur « + » pour créer le premier."
      : "Aucun produit ne correspond.";
  } else {
    vide.hidden = true;
  }
  $("p-plus").hidden = tous.length <= visibles.length;

  visibles.forEach((p) => {
    const tr = creer("tr");
    tr.appendChild(creer("td", "nom", p.nom));
    tr.appendChild(creer("td", "num", formatNombre.format(p.quantite)));
    tr.appendChild(creer("td", "num", p.prix > 0 ? formatNombre.format(p.prix) : "—"));
    tr.appendChild(creer("td", "num", formatNombre.format(p.seuil_alerte)));
    tr.appendChild(creer("td", "", formaterDate(p.date_peremption)));
    const tdEtat = creer("td");
    const badges = creer("div", "badges");
    badges.appendChild(creerBadges(p));
    tdEtat.appendChild(badges);
    tr.appendChild(tdEtat);
    const tdAct = creer("td", "actions-cell");
    tdAct.appendChild(boutonPoints(p));
    tr.appendChild(tdAct);
    corps.appendChild(tr);

    // Bloc compact (téléphone) : le nom prend toute la largeur, sans image
    const li = creer("li", "item");
    const main = creer("div", "item-main");
    main.appendChild(creer("div", "item-nom", p.nom));
    main.appendChild(creer("div", "item-meta", "Qté " + formatNombre.format(p.quantite) + " · " + (p.prix > 0 ? fcfa(p.prix) : "Prix à définir")));
    main.appendChild(creer("div", "item-meta", detailPeremption(p)));
    const b = creer("div", "item-badges");
    b.appendChild(creerBadges(p));
    main.appendChild(b);
    li.append(main, boutonPoints(p));
    cartes.appendChild(li);
  });
}
$("p-search").addEventListener("input", () => { etat.nbAffiches = PAGE_PRODUITS; rendreProduits(); });
$("p-plus").addEventListener("click", () => { etat.nbAffiches += PAGE_PRODUITS; rendreProduits(); });
$("p-filtres").addEventListener("click", (e) => {
  const c = e.target.closest(".chip");
  if (!c) return;
  etat.filtre = c.dataset.filtre;
  etat.nbAffiches = PAGE_PRODUITS;
  document.querySelectorAll("#p-filtres .chip").forEach((x) => {
    x.classList.toggle("is-active", x === c);
    x.setAttribute("aria-pressed", String(x === c));
  });
  rendreProduits();
});

// Menu des trois points : petit menu sur ordinateur, panneau du bas sur téléphone
let menuOuvert = null;
function fermerMenu() { if (menuOuvert) { menuOuvert.remove(); menuOuvert = null; } }

function ouvrirActions(p, bouton) {
  fermerMenu();
  etat.produitMenu = p;
  if (!MQ_BUREAU.matches) {
    $("da-titre").textContent = p.nom;
    ouvrirDlg($("dlg-actions"));
    return;
  }
  const menu = creer("div", "menu");
  menu.setAttribute("role", "menu");
  const bMod = creer("button", "", "");
  bMod.type = "button"; bMod.setAttribute("role", "menuitem");
  bMod.append(icone("edit"), document.createTextNode("Modifier"));
  bMod.addEventListener("click", () => { fermerMenu(); ouvrirFormProduit(p); });
  const bSup = creer("button", "danger", "");
  bSup.type = "button"; bSup.setAttribute("role", "menuitem");
  bSup.append(icone("trash"), document.createTextNode("Supprimer"));
  bSup.addEventListener("click", () => { fermerMenu(); supprimerProduit(p); });
  menu.append(bMod, bSup);
  document.body.appendChild(menu);
  const r = bouton.getBoundingClientRect();
  const largeur = menu.offsetWidth, hauteur = menu.offsetHeight;
  const enHaut = r.bottom + 6 + hauteur > window.innerHeight;
  menu.style.top = (enHaut ? r.top - hauteur - 6 : r.bottom + 6) + "px";
  menu.style.left = Math.max(8, r.right - largeur) + "px";
  menuOuvert = menu;
  bMod.focus();
}
document.addEventListener("click", (e) => { if (menuOuvert && !menuOuvert.contains(e.target)) fermerMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { fermerMenu(); fermerPicker(); } });
window.addEventListener("resize", fermerMenu);
window.addEventListener("scroll", fermerMenu, true);

$("da-modifier").addEventListener("click", () => { fermerDlg($("dlg-actions")); ouvrirFormProduit(etat.produitMenu); });
$("da-supprimer").addEventListener("click", () => { fermerDlg($("dlg-actions")); supprimerProduit(etat.produitMenu); });
$("da-fermer").addEventListener("click", () => fermerDlg($("dlg-actions")));

function internetRequis() {
  if (navigator.onLine && !etat.hors) return false;
  toast("Une connexion internet est nécessaire pour modifier les produits.", "error");
  return true;
}

// ---------- Ajouter / modifier un produit ----------
function ouvrirFormProduit(p) {
  if (internetRequis()) return;
  etat.enEdition = p ? p.id : null;
  $("dp-titre").textContent = p ? "Modifier le produit" : "Ajouter un produit";
  $("dp-submit").textContent = p ? "Enregistrer" : "Ajouter";
  $("dp-nom").value = p ? p.nom : "";
  $("dp-qte").value = p ? p.quantite : 0;
  $("dp-prix").value = p ? p.prix : 0;
  $("dp-seuil").value = p ? p.seuil_alerte : 5;
  $("dp-date").value = p && p.date_peremption ? p.date_peremption : "";
  message("dp-msg", "");
  ouvrirDlg($("dlg-produit"));
  $("dp-nom").focus();
}
$("btn-ajouter").addEventListener("click", () => ouvrirFormProduit(null));
$("dp-cancel").addEventListener("click", () => fermerDlg($("dlg-produit")));
$("dp-fermer").addEventListener("click", () => fermerDlg($("dlg-produit")));

function trierCatalogue() {
  etat.catalogue.sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }));
  ecrire(cle("cat"), etat.catalogue);
}

$("form-produit").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nom = $("dp-nom").value.trim();
  const quantite = parseInt($("dp-qte").value, 10);
  const prix = parseInt($("dp-prix").value, 10);
  const seuil = parseInt($("dp-seuil").value, 10);
  const date = $("dp-date").value || null;

  if (!nom) return message("dp-msg", "Donnez un nom au produit.", "error");
  if (Number.isNaN(quantite) || quantite < 0) return message("dp-msg", "La quantité doit être 0 ou plus.", "error");
  if (Number.isNaN(prix) || prix < 0) return message("dp-msg", "Le prix doit être 0 ou plus.", "error");
  if (Number.isNaN(seuil) || seuil < 0) return message("dp-msg", "Le seuil d'alerte doit être 0 ou plus.", "error");

  const donnees = { nom, quantite, prix, seuil_alerte: seuil, date_peremption: date };
  const btn = $("dp-submit");
  occupe(btn, true, "Enregistrement…");
  try {
    const modif = Boolean(etat.enEdition);
    if (modif) {
      const r = await sb.from("produits").update(donnees).eq("id", etat.enEdition);
      if (r.error) throw r.error;
      const p = etat.catalogue.find((x) => x.id === etat.enEdition);
      if (p) Object.assign(p, donnees);
    } else {
      const r = await sb.from("produits").insert(donnees).select("id").single();
      if (r.error) throw r.error;
      etat.catalogue.push({ id: r.data.id, ...donnees });
    }
    trierCatalogue();
    fermerDlg($("dlg-produit"));
    toast(modif ? "Produit modifié." : "Produit ajouté.", "ok");
    rendreTableau(); rendreProduits();
  } catch (err) {
    message("dp-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

async function supprimerProduit(p) {
  if (internetRequis()) return;
  const ok = await confirmer(
    "Supprimer ce produit ?",
    "« " + p.nom + " » sera supprimé définitivement. L'historique de vos ventes est conservé.",
    "Supprimer");
  if (!ok) return;
  const { error } = await sb.from("produits").delete().eq("id", p.id);
  if (error) { message("p-list-msg", traduireErreur(error), "error"); return; }
  etat.catalogue = etat.catalogue.filter((x) => x.id !== p.id);
  etat.panier = etat.panier.filter((l) => l.id !== p.id);
  ecrire(cle("cat"), etat.catalogue);
  toast("Produit supprimé.", "ok");
  rendreTableau(); rendreProduits(); rendrePanier();
}

// ---------- Ventes : onglets ----------
function choisirOngletVentes(nom) {
  document.querySelectorAll("[data-vtab]").forEach((t) => {
    const actif = t.dataset.vtab === nom;
    t.classList.toggle("is-active", actif);
    t.setAttribute("aria-selected", String(actif));
    t.tabIndex = actif ? 0 : -1;
    $("vpanel-" + t.dataset.vtab).hidden = !actif;
  });
  if (nom !== "nouvelle") fermerPicker();
}
document.querySelectorAll("[data-vtab]").forEach((t) => {
  t.addEventListener("click", () => choisirOngletVentes(t.dataset.vtab));
  t.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const ordre = ["nouvelle", "histo", "dettes"];
    const i = ordre.indexOf(t.dataset.vtab) + (e.key === "ArrowRight" ? 1 : -1);
    const suivant = ordre[(i + ordre.length) % ordre.length];
    choisirOngletVentes(suivant);
    $("vtab-" + suivant).focus();
  });
});

// ---------- Ventes : choix d'un produit dans le stock ----------
function ouvrirPicker() {
  $("picker").hidden = false;
  $("picker-fond").hidden = false;
  $("v-ajouter").setAttribute("aria-expanded", "true");
  $("pk-search").value = "";
  rendrePicker();
  if (MQ_BUREAU.matches) $("pk-search").focus();
}
function fermerPicker() {
  $("picker").hidden = true;
  $("picker-fond").hidden = true;
  $("v-ajouter").setAttribute("aria-expanded", "false");
}
$("v-ajouter").addEventListener("click", () => { if ($("picker").hidden) ouvrirPicker(); else fermerPicker(); });
$("pk-fermer").addEventListener("click", fermerPicker);
$("picker-fond").addEventListener("click", fermerPicker);
document.addEventListener("click", (e) => {
  if (!$("picker").hidden && MQ_BUREAU.matches && !e.target.closest(".picker-zone")) fermerPicker();
});
$("pk-search").addEventListener("input", rendrePicker);

function rendrePicker() {
  const zone = $("pk-liste");
  vider(zone);
  const terme = normaliser($("pk-search").value.trim());
  const trouves = etat.catalogue.filter((p) => !terme || normaliser(p.nom).includes(terme)).slice(0, 60);
  if (trouves.length === 0) {
    zone.appendChild(creer("li", "vide vide-petit", etat.catalogue.length === 0
      ? "Aucun produit en stock. Ajoutez-en dans Produits."
      : "Aucun produit ne correspond."));
    return;
  }
  trouves.forEach((p) => {
    const li = creer("li");
    const b = creer("button", "resultat");
    b.type = "button";
    const gauche = creer("span");
    gauche.appendChild(document.createTextNode(p.nom));
    gauche.appendChild(creer("small", "", p.quantite > 0 ? "En stock : " + formatNombre.format(p.quantite) : "Rupture de stock"));
    b.append(gauche, creer("span", "resultat-prix", p.prix > 0 ? fcfa(p.prix) : "Prix à définir"));
    if (p.quantite <= 0 || p.prix <= 0) {
      b.disabled = true;
      b.title = p.quantite <= 0 ? "Rupture de stock" : "Définissez d'abord le prix de ce produit dans Produits.";
    } else {
      b.addEventListener("click", () => { ajouterAuPanier(p); fermerPicker(); });
    }
    li.appendChild(b);
    zone.appendChild(li);
  });
}

function ajouterAuPanier(p) {
  message("v-msg", "");
  const ligne = etat.panier.find((l) => l.id === p.id);
  if (ligne) {
    if (ligne.quantite >= p.quantite) { message("v-msg", "Stock maximum atteint pour « " + p.nom + " » (" + p.quantite + ").", "error"); return; }
    ligne.quantite += 1;
    ligne.stock = p.quantite;
  } else {
    etat.panier.push({ id: p.id, nom: p.nom, prix: p.prix, stock: p.quantite, quantite: 1 });
  }
  rendrePanier();
}

function totalPanier() { return etat.panier.reduce((s, l) => s + l.quantite * l.prix, 0); }

function rendrePanier() {
  const liste = $("v-cart");
  vider(liste);
  $("v-cart-vide").hidden = etat.panier.length > 0;
  etat.panier.forEach((l, i) => {
    const li = creer("li", "ligne-panier");
    li.appendChild(creer("div", "nom", l.nom));
    li.appendChild(creer("div", "sous-total", fcfa(l.quantite * l.prix)));
    li.appendChild(creer("div", "detail", fcfa(l.prix) + " l'unité · stock " + l.stock));

    const pas = creer("div", "pas");
    const moins = creer("button", "", "");
    moins.type = "button"; moins.setAttribute("aria-label", "Retirer une unité de " + l.nom);
    moins.appendChild(icone("minus"));
    moins.disabled = l.quantite <= 1;
    moins.addEventListener("click", () => { l.quantite -= 1; rendrePanier(); });
    const val = creer("span", "val", String(l.quantite));
    const plus = creer("button", "", "");
    plus.type = "button"; plus.setAttribute("aria-label", "Ajouter une unité de " + l.nom);
    plus.appendChild(icone("plus"));
    plus.disabled = l.quantite >= l.stock;
    plus.addEventListener("click", () => { l.quantite += 1; rendrePanier(); });
    const retirer = creer("button", "retirer", "");
    retirer.type = "button"; retirer.setAttribute("aria-label", "Enlever " + l.nom + " du panier");
    retirer.appendChild(icone("close"));
    retirer.addEventListener("click", () => { etat.panier.splice(i, 1); rendrePanier(); });
    pas.append(moins, val, plus, retirer);
    li.appendChild(pas);
    liste.appendChild(li);
  });
  $("v-total").textContent = fcfa(totalPanier());
  majCredit();
}

// ---------- Ventes : vente à crédit ----------
function majCredit() {
  const credit = $("v-credit").checked;
  $("v-credit-zone").hidden = !credit;
  const verse = parseInt($("v-verse").value, 10) || 0;
  $("v-reste").textContent = fcfa(Math.max(0, totalPanier() - verse));
  const btn = $("v-submit");
  if (!btn.disabled) btn.textContent = credit ? "Enregistrer à crédit" : "Enregistrer la vente";
}
$("v-credit").addEventListener("change", majCredit);
$("v-verse").addEventListener("input", majCredit);

$("form-vente").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (etat.panier.length === 0) return message("v-msg", "Ajoutez au moins un produit au panier.", "error");
  const credit = $("v-credit").checked;
  const prenom = $("v-prenom").value.trim();
  const nom = $("v-nom").value.trim();
  const total = totalPanier();
  const verse = parseInt($("v-verse").value, 10) || 0;

  if (credit) {
    if (!prenom && !nom) return message("v-msg", "Pour une vente à crédit, indiquez le nom du client.", "error");
    if (verse < 0) return message("v-msg", "Le montant versé ne peut pas être négatif.", "error");
    if (verse >= total) return message("v-msg", "Le montant versé doit être inférieur au total. Sinon, décochez « Vente à crédit ».", "error");
  }

  const btn = $("v-submit");
  occupe(btn, true, "Enregistrement…");
  message("v-msg", "");
  try {
    const lignes = etat.panier.map((l) => ({ produit_id: l.id, quantite: l.quantite }));
    const resume = {
      client: [prenom, nom].filter(Boolean).join(" ") || "Client non renseigné",
      total,
      lignes: etat.panier.map((l) => ({ nom_produit: l.nom, quantite: l.quantite, prix_unitaire: l.prix, sous_total: l.quantite * l.prix })),
    };
    const item = {
      cle: uuid(), type: credit ? "credit" : "vente", quand: new Date().toISOString(),
      args: { p_client_nom: nom || null, p_client_prenom: prenom || null, p_lignes: lignes, ...(credit ? { p_verse: verse } : {}) },
      resume,
    };
    const r = await executer(item);

    // Le stock baisse tout de suite à l'écran (et sur l'appareil)
    etat.panier.forEach((l) => {
      const p = etat.catalogue.find((x) => x.id === l.id);
      if (p) p.quantite = Math.max(0, p.quantite - l.quantite);
    });
    ecrire(cle("cat"), etat.catalogue);
    const venteLocale = { id: "attente-" + item.cle, client_nom: nom, client_prenom: prenom, total, created_at: item.quand, attente: true, lignes: resume.lignes };

    etat.panier = [];
    $("form-vente").reset();
    $("v-credit-zone").hidden = true;
    rendrePanier();

    if (r.enFile) {
      toast(credit ? "Vente à crédit enregistrée (envoi dès le retour d'internet)." : "Vente enregistrée (envoi dès le retour d'internet).", "ok");
      rendreTout();
      if (!credit) ouvrirFacture(venteLocale);
    } else {
      toast(credit ? "Vente à crédit enregistrée." : "Vente enregistrée.", "ok");
      await Promise.all([chargerVentes(), chargerDettes()]);
      sauverCache();
      rendreTout();
      if (!credit) {
        const vente = etat.ventes.find((v) => v.id === r.data);
        if (vente) ouvrirFacture(vente);
      } else {
        choisirOngletVentes("dettes");
      }
    }
  } catch (err) {
    message("v-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
    majCredit();
  }
});

// ---------- Ventes : historique et recettes ----------
function rendreVentes() {
  const t = totauxAffiches();
  const nb = (n) => n + (n > 1 ? " ventes" : " vente");
  $("tot-jour").textContent = fcfa(t.jour[0]);
  $("tot-jour-label").textContent = "Aujourd'hui · " + nb(t.jour[1]);
  $("tot-semaine").textContent = fcfa(t.semaine[0]);
  $("tot-semaine-label").textContent = "Cette semaine · " + nb(t.semaine[1]);
  $("tot-mois").textContent = fcfa(t.mois[0]);
  $("tot-mois-label").textContent = "Ce mois · " + nb(t.mois[1]);

  const liste = $("v-historique");
  vider(liste);
  const toutes = ventesEnAttente().concat(etat.ventes);
  if (toutes.length === 0) liste.appendChild(creer("li", "vide", "Aucune vente enregistrée pour l'instant."));
  toutes.forEach((v) => liste.appendChild(creerLigneVente(v)));
  $("v-plus").hidden = !etat.ventesPlus;
}

$("v-plus").addEventListener("click", async () => {
  if (!navigator.onLine || etat.hors) { message("v-histo-msg", "Connexion internet requise pour voir plus de ventes.", "error"); return; }
  const btn = $("v-plus");
  occupe(btn, true, "Chargement…");
  try {
    etat.limiteVentes += PAGE_VENTES;
    await chargerVentes();
    rendreVentes();
  } catch (err) {
    message("v-histo-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

// ---------- Dettes (cahier) ----------
function rendreDettes() {
  const dettes = dettesAffichees();
  const total = dettes.reduce((s, d) => s + (d.total - d.paye), 0);
  $("dt-total").textContent = fcfa(total);
  $("dt-nb").textContent = String(dettes.length);
  $("dt-pastille").hidden = dettes.length === 0;
  $("dt-pastille").textContent = String(dettes.length);

  const liste = $("dt-liste");
  vider(liste);
  if (dettes.length === 0) liste.appendChild(creer("li", "vide", "Aucune dette en cours. Les clients à crédit apparaîtront ici."));
  dettes.forEach((d) => {
    const li = creer("li", "item est-cliquable");
    const b = creer("button", "item-bouton");
    b.type = "button";
    const main = creer("div", "item-main");
    main.appendChild(creer("div", "item-nom", nomClient(d)));
    main.appendChild(creer("div", "item-meta", "Crédit du " + dateCourte(d.created_at) + " · payé " + fcfa(d.paye) + " sur " + fcfa(d.total)));
    if (d.attente) {
      const bd = creer("div", "item-badges");
      bd.appendChild(creer("span", "badge badge-low", "En attente d'envoi"));
      main.appendChild(bd);
    }
    b.append(main, creer("div", "item-droite dette", fcfa(d.total - d.paye)));
    b.addEventListener("click", () => {
      if (d.attente) { toast("Cette dette sera disponible dès l'envoi (retour d'internet).", "error"); return; }
      ouvrirDette(d);
    });
    li.appendChild(b);
    liste.appendChild(li);
  });
}

function majDialogDette() {
  const d = dettesAffichees().find((x) => x.id === etat.detteOuverte.id) || etat.detteOuverte;
  etat.detteOuverte = d;
  $("dd-total").textContent = fcfa(d.total);
  $("dd-paye").textContent = fcfa(d.paye);
  $("dd-reste").textContent = fcfa(d.total - d.paye);
  $("dd-montant").max = d.total - d.paye;
}

async function ouvrirDette(d) {
  etat.detteOuverte = d;
  $("dd-titre").textContent = nomClient(d);
  $("dd-date").textContent = "Crédit du " + dateHeure(d.created_at);
  $("dd-montant").value = "";
  message("dd-msg", "");
  majDialogDette();
  const zone = $("dd-lignes");
  vider(zone);
  ouvrirDlg($("dlg-dette"));
  if (!navigator.onLine || etat.hors) { zone.appendChild(creer("li", "", "Détail des produits indisponible sans internet.")); return; }
  const r = await sb.from("lignes_dette").select("nom_produit, quantite, sous_total").eq("dette_id", d.id).order("nom_produit");
  if (r.error) { zone.appendChild(creer("li", "", traduireErreur(r.error))); return; }
  (r.data || []).forEach((l) => {
    const li = creer("li");
    li.append(creer("span", "", l.quantite + " × " + l.nom_produit), creer("span", "", fcfa(l.sous_total)));
    zone.appendChild(li);
  });
}
$("dd-fermer").addEventListener("click", () => fermerDlg($("dlg-dette")));
$("dd-solder").addEventListener("click", () => {
  $("dd-montant").value = etat.detteOuverte.total - etat.detteOuverte.paye;
  $("form-paiement").requestSubmit();
});

$("form-paiement").addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = etat.detteOuverte;
  const reste = d.total - d.paye;
  const montant = parseInt($("dd-montant").value, 10);
  if (Number.isNaN(montant) || montant < 1) return message("dd-msg", "Saisissez le montant reçu.", "error");
  if (montant > reste) return message("dd-msg", "Le montant dépasse le reste à payer (" + fcfa(reste) + ").", "error");

  const btn = $("dd-submit");
  occupe(btn, true, "Enregistrement…");
  message("dd-msg", "");
  try {
    const item = {
      cle: uuid(), type: "paiement", quand: new Date().toISOString(),
      args: { p_dette_id: d.id, p_montant: montant },
      resume: { montant, client: nomClient(d), solde: montant === reste },
    };
    const r = await executer(item);
    if (r.enFile) {
      rendreTout();
      if (montant === reste) {
        fermerDlg($("dlg-dette"));
        toast("Dette soldée. La facture sera disponible après l'envoi (retour d'internet).", "ok");
      } else {
        majDialogDette();
        $("dd-montant").value = "";
        toast("Paiement enregistré (envoi dès le retour d'internet).", "ok");
      }
    } else {
      await Promise.all([chargerVentes(), chargerDettes()]);
      sauverCache();
      rendreTout();
      if (r.data) {
        fermerDlg($("dlg-dette"));
        toast("Dette soldée. Voici la facture.", "ok");
        const vr = await sb.from("ventes").select("id, client_nom, client_prenom, total, created_at, a_credit").eq("id", r.data).maybeSingle();
        if (vr.data) ouvrirFacture(vr.data);
      } else {
        majDialogDette();
        $("dd-montant").value = "";
        toast("Paiement enregistré.", "ok");
      }
    }
  } catch (err) {
    message("dd-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

// ---------- Facture ----------
async function ouvrirFacture(vente) {
  const zone = $("fa-contenu");
  vider(zone);
  zone.appendChild(creer("p", "", "Chargement de la facture…"));
  ouvrirDlg($("dlg-facture"));

  let lignes = vente.lignes || null;
  let detailsAbsents = false;
  if (!lignes) {
    if (!navigator.onLine || etat.hors) {
      detailsAbsents = true; lignes = [];
    } else {
      const { data, error } = await sb
        .from("lignes_vente")
        .select("nom_produit, quantite, prix_unitaire, sous_total")
        .eq("vente_id", vente.id)
        .order("nom_produit", { ascending: true });
      if (error) { vider(zone); zone.appendChild(creer("p", "", traduireErreur(error))); return; }
      lignes = data || [];
      detailsAbsents = lignes.length === 0;
    }
  }
  vider(zone);

  const ent = creer("div", "fa-entete");
  const gauche = creer("div");
  gauche.appendChild(creer("h2", "", etat.pharmacie.nom));
  if (etat.pharmacie.ville) gauche.appendChild(creer("p", "", etat.pharmacie.ville));
  const droite = creer("div");
  const titre = creer("p", "fa-titre", "Facture");
  titre.id = "fa-titre";
  droite.appendChild(titre);
  droite.appendChild(creer("p", "", vente.attente ? "N° en attente" : "N° " + String(vente.id).slice(0, 8).toUpperCase()));
  ent.append(gauche, droite);
  zone.appendChild(ent);

  const info = creer("div", "fa-info");
  info.appendChild(creer("div", "", "Date : " + dateHeure(vente.created_at)));
  info.appendChild(creer("div", "", "Client : " + nomClient(vente)));
  zone.appendChild(info);

  if (detailsAbsents) {
    zone.appendChild(creer("p", "fa-note", "Le détail des produits n'est plus conservé pour cette vente (seules les 5 dernières factures sont détaillées). Le total reste enregistré."));
  } else {
    const table = creer("table", "fa-table");
    const thead = creer("thead");
    const trh = creer("tr");
    [["Produit", ""], ["Qté", "num"], ["Prix", "num"], ["Total", "num"]].forEach(([t, c]) => {
      const th = creer("th", c, t); th.scope = "col"; trh.appendChild(th);
    });
    thead.appendChild(trh);
    table.appendChild(thead);
    const tbody = creer("tbody");
    lignes.forEach((l) => {
      const tr = creer("tr");
      tr.appendChild(creer("td", "", l.nom_produit));
      tr.appendChild(creer("td", "num", String(l.quantite)));
      tr.appendChild(creer("td", "num", fcfa(l.prix_unitaire)));
      tr.appendChild(creer("td", "num", fcfa(l.sous_total)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    zone.appendChild(table);
  }

  const total = creer("div", "fa-total");
  total.append(creer("span", "", "Total"), creer("span", "", fcfa(vente.total)));
  zone.appendChild(total);
  if (vente.a_credit) zone.appendChild(creer("p", "fa-note", "Vente à crédit entièrement réglée."));
  if (vente.attente) zone.appendChild(creer("p", "fa-note", "Vente faite sans internet : elle sera envoyée automatiquement au retour du réseau."));
  zone.appendChild(creer("p", "fa-merci", "Merci de votre visite."));
}
$("fa-close").addEventListener("click", () => fermerDlg($("dlg-facture")));
$("fa-print").addEventListener("click", () => window.print());

// ---------- Paramètres ----------
function rendreParametres() {
  $("set-nom").value = etat.pharmacie.nom === NOM_PAR_DEFAUT ? "" : etat.pharmacie.nom;
  $("set-ville").value = etat.pharmacie.ville;
  $("set-email").value = etat.email;
  appliquerTheme(themeActuel());
}

$("form-pharmacie").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nom = $("set-nom").value.trim();
  const ville = $("set-ville").value.trim();
  if (!nom || !ville) return message("set-msg", "Renseignez le nom et la ville.", "error");

  const btn = $("set-submit");
  occupe(btn, true, "Enregistrement…");
  message("set-msg", "");
  try {
    const { data, error } = await sb.from("pharmacies").update({ nom, ville }).eq("id", etat.uid).select("nom, ville");
    if (error) throw error;
    if (!data || data.length === 0) throw new Error("update refused");
    etat.pharmacie = { nom: data[0].nom, ville: data[0].ville };
    rendreEntete();
    sauverCache();
    message("set-msg", "Informations enregistrées.", "ok");
  } catch (err) {
    message("set-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

$("form-mdp").addEventListener("submit", async (e) => {
  e.preventDefault();
  const p1 = $("set-mdp").value;
  const p2 = $("set-mdp2").value;
  if (p1.length < 6) return message("mdp-msg", "Le mot de passe doit contenir au moins 6 caractères.", "error");
  if (p1 !== p2) return message("mdp-msg", "Les deux mots de passe ne sont pas identiques.", "error");

  const btn = $("mdp-submit");
  occupe(btn, true, "Enregistrement…");
  message("mdp-msg", "");
  try {
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) throw error;
    $("set-mdp").value = ""; $("set-mdp2").value = "";
    message("mdp-msg", "Mot de passe modifié.", "ok");
  } catch (err) {
    message("mdp-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

// Installation sur l'écran d'accueil
let inviteInstallation = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  inviteInstallation = e;
  $("btn-installer").hidden = false;
});
window.addEventListener("appinstalled", () => { $("btn-installer").hidden = true; toast("Application installée.", "ok"); });
$("btn-installer").addEventListener("click", async () => {
  if (!inviteInstallation) return;
  inviteInstallation.prompt();
  try { await inviteInstallation.userChoice; } catch (e) { /* ignoré */ }
  inviteInstallation = null;
  $("btn-installer").hidden = true;
});
(function aideIphone() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const installee = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  $("aide-ios").hidden = !(ios && !installee);
})();

// ============================================================
//  9. ADMINISTRATEUR
// ============================================================
function choisirOngletAdmin(nom) {
  document.querySelectorAll("[data-atab]").forEach((t) => {
    const actif = t.dataset.atab === nom;
    t.classList.toggle("is-active", actif);
    t.setAttribute("aria-selected", String(actif));
    t.tabIndex = actif ? 0 : -1;
    $("apanel-" + t.dataset.atab).hidden = !actif;
  });
}
document.querySelectorAll("[data-atab]").forEach((t) => t.addEventListener("click", () => choisirOngletAdmin(t.dataset.atab)));

async function chargerAdmin() {
  const [liste, stats] = await Promise.all([sb.rpc("admin_lister_pharmacies"), sb.rpc("admin_statistiques")]);
  if (liste.error) throw liste.error;
  etat.pharmacies = liste.data || [];
  etat.statsAdmin = stats.error ? null : stats.data;
  rendreStatsAdmin();
  rendreAdmin();
}

function rendreStatsAdmin() {
  const s = etat.statsAdmin;
  message("as-msg", s ? "" : "Statistiques indisponibles pour le moment.", s ? "" : "error");
  $("as-total").textContent = formatNombre.format(s ? s.total_pharmacies : etat.pharmacies.length);
  $("as-produits").textContent = formatNombre.format(s ? s.total_produits : 0);
  $("as-semaine").textContent = formatNombre.format(s ? s.nouvelles_semaine : 0);
  $("as-mois").textContent = formatNombre.format(s ? s.nouvelles_mois : 0);
  const villes = (s && s.villes) || [];
  $("as-nbvilles").textContent = villes.length + (villes.length > 1 ? " villes" : " ville");
  const ul = $("as-villes");
  vider(ul);
  if (villes.length === 0) ul.appendChild(creer("li", "", "Aucune ville renseignée."));
  villes.forEach((v) => {
    const li = creer("li", "", v.ville + " ");
    li.appendChild(creer("b", "", String(v.nb)));
    ul.appendChild(li);
  });
}

function rendreAdmin() {
  const terme = normaliser($("adm-search").value.trim());
  const visibles = etat.pharmacies.filter((p) =>
    !terme || [p.nom, p.ville, p.email].some((x) => normaliser(x).includes(terme)));
  const tri = $("adm-tri").value;
  visibles.sort((a, b) => {
    if (tri === "nom") return (a.nom || "").localeCompare(b.nom || "", "fr", { sensitivity: "base" });
    if (tri === "ville") return (a.ville || "").localeCompare(b.ville || "", "fr", { sensitivity: "base" });
    if (tri === "produits") return (b.nb_produits || 0) - (a.nb_produits || 0);
    return new Date(b.inscrit_le) - new Date(a.inscrit_le);
  });

  const total = etat.pharmacies.length;
  $("adm-count").textContent = total + (total > 1 ? " pharmacies" : " pharmacie") +
    (terme ? " · " + visibles.length + " affichée" + (visibles.length > 1 ? "s" : "") : "");

  const corps = $("tb-admin");
  const cartes = $("cards-admin");
  vider(corps); vider(cartes);

  const vide = $("adm-empty");
  vide.hidden = visibles.length > 0;
  vide.textContent = total === 0 ? "Aucune pharmacie inscrite pour l'instant." : "Aucune pharmacie ne correspond.";

  visibles.forEach((p) => {
    const derniere = p.derniere_connexion ? dateRelative(p.derniere_connexion) : "Jamais";

    const tr = creer("tr");
    tr.appendChild(creer("td", "nom", p.nom));
    tr.appendChild(creer("td", "", p.ville || "—"));
    tr.appendChild(creer("td", "", p.email || "—"));
    tr.appendChild(creer("td", "", dateCourte(p.inscrit_le)));
    tr.appendChild(creer("td", "", derniere));
    tr.appendChild(creer("td", "num", formatNombre.format(p.nb_produits)));
    const td = creer("td", "actions-cell");
    td.style.width = "auto";
    const groupe = creer("div", "badges");
    groupe.style.justifyContent = "flex-end";
    groupe.append(lienEcrire(p), boutonSupprimerPharmacie(p));
    td.appendChild(groupe);
    tr.appendChild(td);
    corps.appendChild(tr);

    const li = creer("li", "item");
    const main = creer("div", "item-main");
    main.appendChild(creer("div", "item-nom", p.nom));
    main.appendChild(creer("div", "item-meta", (p.ville || "—") + " · " + (p.email || "—")));
    main.appendChild(creer("div", "item-meta",
      "Inscrite le " + dateCourte(p.inscrit_le) + " · Connexion : " + derniere + " · " +
      formatNombre.format(p.nb_produits) + (p.nb_produits > 1 ? " produits" : " produit")));
    const actions = creer("div", "badges");
    actions.append(lienEcrire(p), boutonSupprimerPharmacie(p));
    main.appendChild(actions);
    li.appendChild(main);
    cartes.appendChild(li);
  });
}
$("adm-search").addEventListener("input", rendreAdmin);
$("adm-tri").addEventListener("change", rendreAdmin);

function lienEcrire(p) {
  const a = creer("a", "btn btn-ghost btn-small lien-ecrire");
  a.href = "mailto:" + encodeURIComponent(p.email || "") + "?subject=" + encodeURIComponent("JS Labo Pharmacie");
  a.setAttribute("aria-label", "Écrire à " + p.nom);
  a.append(icone("mail"), document.createTextNode("Écrire"));
  return a;
}

function boutonSupprimerPharmacie(p) {
  const b = creer("button", "btn btn-danger btn-small", "Supprimer");
  b.type = "button";
  b.setAttribute("aria-label", "Supprimer la pharmacie " + p.nom);
  b.addEventListener("click", () => supprimerPharmacie(p));
  return b;
}

async function supprimerPharmacie(p) {
  const ok = await confirmer(
    "Supprimer cette pharmacie ?",
    "« " + p.nom + " » (" + (p.email || "sans e-mail") + ") sera supprimée définitivement avec son compte, ses produits et ses ventes. Cette action est irréversible.",
    "Supprimer définitivement");
  if (!ok) return;
  message("adm-msg", "");
  const { error } = await sb.rpc("admin_supprimer_pharmacie", { p_id: p.id });
  if (error) { message("adm-msg", traduireErreur(error), "error"); return; }
  toast("Pharmacie supprimée.", "ok");
  try { await chargerAdmin(); } catch (err) { message("adm-msg", traduireErreur(err), "error"); }
}

// ============================================================
//  10. DÉMARRAGE
// ============================================================
async function demarrer() {
  appliquerTheme(themeActuel());

  // Réactions aux changements de session (autre onglet, expiration, retour de Google, lien de récupération)
  sb.auth.onAuthStateChange((evenement, session) => {
    // On sort de la fonction avant tout appel à Supabase (évite un blocage).
    setTimeout(() => {
      if (evenement === "PASSWORD_RECOVERY") {
        modeRecuperation = true;
        afficherVue("recovery");
      } else if (evenement === "SIGNED_OUT") {
        if (etat.uid || etat.pret) { reinitialiser(); afficherVue("auth"); }
      } else if (evenement === "SIGNED_IN" && session && !modeRecuperation && !flux) {
        ouvrirSession(session);
      }
    }, 0);
  });

  const dernier = lire("jsl-dernier", null);
  try {
    if (!navigator.onLine && dernier && !dernier.admin) {
      // Pas de réseau : on ouvre directement avec les dernières données de l'appareil
      etat.uid = dernier.uid;
      if (ouvrirHorsLigne(dernier.uid, dernier.email)) return;
      etat.uid = null;
    }
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    if (modeRecuperation && data.session) {
      afficherVue("recovery");
    } else {
      await ouvrirSession(data.session);
    }
  } catch (err) {
    if (dernier && !dernier.admin && ouvrirHorsLigne(dernier.uid, dernier.email)) return;
    afficherVue("auth");
    message("login-msg", traduireErreur(err), "error");
  }
}

// Application installable + ouverture sans internet
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => { /* ignoré */ }); });
}

demarrer();
