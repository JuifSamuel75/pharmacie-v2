// ============================================================
//  JS Labo · Pharmacie V2
//  Connexion Supabase : l'URL et la clé PUBLIQUE (publishable).
//  Ne mettez jamais ici la clé "secret" ni "service_role".
// ============================================================
const SUPABASE_URL = "https://slrvrpeitoumqmhisptc.supabase.co";
const SUPABASE_KEY = "sb_publishable_EtkjQKNVRESyxeBncST0_g_q9tELCb9";

// Nombre de jours avant la péremption pour afficher une alerte
const JOURS_ALERTE = 30;
// Nombre de ventes affichées à la fois dans l'historique
const PAGE_VENTES = 30;
const NOM_PAR_DEFAUT = "Ma pharmacie";

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ============================================================
//  Outils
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

function vider(noeud) {
  noeud.replaceChildren();
}

function message(id, texte, type) {
  const zone = $(id);
  if (!zone) return;
  zone.textContent = texte || "";
  zone.className = "msg" + (type ? " is-" + type : "");
}

let minuteurToast = null;
function toast(texte, type) {
  const t = $("toast");
  t.textContent = texte;
  t.className = "toast" + (type ? " is-" + type : "");
  t.hidden = false;
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => { t.hidden = true; }, 3200);
}

function occupe(bouton, etat, texteOccupe) {
  if (etat) {
    bouton.dataset.texte = bouton.textContent;
    bouton.textContent = texteOccupe;
    bouton.disabled = true;
  } else {
    bouton.textContent = bouton.dataset.texte || bouton.textContent;
    bouton.disabled = false;
  }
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
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("load failed")) return "Problème de connexion internet. Réessayez.";
  if (m.includes("accès refusé")) return "Accès refusé.";
  if (m.includes("stock insuffisant") || m.includes("panier est vide") || m.includes("produit introuvable") || m.includes("quantité invalide")) return brut;
  if (m.includes("non connecté") || m.includes("jwt")) return "Votre session a expiré. Reconnectez-vous.";
  return "Une erreur est survenue. Réessayez.";
}

// Montants en FCFA : 12 500 FCFA
const formatNombre = new Intl.NumberFormat("fr-FR");
function fcfa(n) {
  return formatNombre.format(Number(n) || 0).replace(/[  ]/g, " ") + " FCFA";
}

// ---------- Dates ----------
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
  // Aujourd'hui 14:05 / Hier 09:30 / 12/11/2026
  const d = new Date(iso);
  const auj = new Date();
  const debut = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ecart = Math.round((debut(auj) - debut(d)) / 86400000);
  const heure = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (ecart === 0) return "Aujourd'hui " + heure;
  if (ecart === 1) return "Hier " + heure;
  return dateCourte(iso) + " " + heure;
}

function debutJour() {
  const a = new Date();
  return new Date(a.getFullYear(), a.getMonth(), a.getDate());
}
function debutSemaine() {
  const j = debutJour();
  const decalage = (j.getDay() + 6) % 7; // lundi = 0
  j.setDate(j.getDate() - decalage);
  return j;
}
function debutMois() {
  const a = new Date();
  return new Date(a.getFullYear(), a.getMonth(), 1);
}

// Alertes d'un produit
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
    uid: null,
    email: "",
    admin: false,
    pret: false,
    ouvrant: false,
    pharmacie: { nom: NOM_PAR_DEFAUT, ville: "" },
    produits: [],
    ventes: [],
    ventesPlus: false,
    limiteVentes: PAGE_VENTES,
    totaux: { jour: [0, 0], semaine: [0, 0], mois: [0, 0] },
    panier: [],
    enEdition: null,
    produitMenu: null,
    pharmacies: [],
  };
}
let etat = etatInitial();
let modeRecuperation = /type=recovery/.test(window.location.hash);

// ============================================================
//  Vues
// ============================================================
let vueActive = "loading";
function afficherVue(nom) {
  vueActive = nom;
  $("view-loading").hidden = nom !== "loading";
  $("view-auth").hidden = nom !== "auth" && nom !== "recovery";
  $("view-app").hidden = nom !== "app";
  $("view-admin").hidden = nom !== "admin";
  if (nom === "auth" || nom === "recovery") {
    demarrerCapsules();
    panneauAuth(nom === "recovery" ? "recovery" : "auth");
  }
  window.scrollTo(0, 0);
}

function panneauAuth(nom) {
  $("panel-auth").hidden = nom !== "auth";
  $("panel-forgot").hidden = nom !== "forgot";
  $("panel-recovery").hidden = nom !== "recovery";
}

// ============================================================
//  Capsules animées (fond de la page de connexion)
// ============================================================
let capsulesCreees = false;
function demarrerCapsules() {
  if (capsulesCreees) return;
  capsulesCreees = true;
  const zone = $("capsules");
  // Générateur pseudo-aléatoire : le décor est toujours le même
  let graine = 20261207;
  const alea = () => {
    graine |= 0; graine = (graine + 0x6d2b79f5) | 0;
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entre = (a, b) => a + alea() * (b - a);
  const couleurs = ["#7c5cff", "#9b7bff", "#6a45f5", "#b9a4ff", "#5b3df0"];
  const total = window.innerWidth < 600 ? 12 : 18;

  for (let i = 0; i < total; i++) {
    const c = creer("span", "capsule");
    const gros = i % 4 === 0;
    const largeur = gros ? entre(90, 130) : entre(44, 84);
    const s = c.style;
    s.setProperty("--x", entre(-4, 94).toFixed(1) + "%");
    s.setProperty("--y", entre(-4, 94).toFixed(1) + "%");
    s.setProperty("--w", largeur.toFixed(0) + "px");
    s.setProperty("--r", entre(-80, 80).toFixed(0) + "deg");
    s.setProperty("--dr", entre(-35, 35).toFixed(0) + "deg");
    s.setProperty("--dx", entre(-50, 50).toFixed(0) + "px");
    s.setProperty("--dy", entre(-60, 60).toFixed(0) + "px");
    s.setProperty("--d", entre(9, 18).toFixed(1) + "s");
    s.setProperty("--dl", "-" + entre(0, 12).toFixed(1) + "s");
    s.setProperty("--o", (gros ? entre(0.7, 0.9) : entre(0.4, 0.8)).toFixed(2));
    s.setProperty("--c", couleurs[i % couleurs.length]);
    zone.appendChild(c);
  }
}

// ============================================================
//  Fenêtres (dialog)
// ============================================================
function ouvrirDlg(dlg) {
  if (!dlg.open) dlg.showModal();
}
function fermerDlg(dlg) {
  if (dlg.open) dlg.close();
}
// Un clic sur le fond sombre ferme la fenêtre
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
//  Connexion, inscription, Google, mot de passe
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

$("form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("login-email").value.trim();
  const password = $("login-password").value;
  if (!email || !password) return message("login-msg", "Remplissez l'adresse e-mail et le mot de passe.", "error");

  const btn = $("login-submit");
  occupe(btn, true, "Connexion…");
  message("login-msg", "");
  try {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    $("login-password").value = "";
    await ouvrirSession(data.session);
  } catch (err) {
    message("login-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

$("form-signup").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nom = $("signup-nom").value.trim();
  const ville = $("signup-ville").value.trim();
  const email = $("signup-email").value.trim();
  const password = $("signup-password").value;

  if (!nom || !ville || !email || !password) return message("signup-msg", "Remplissez tous les champs.", "error");
  if (password.length < 6) return message("signup-msg", "Le mot de passe doit contenir au moins 6 caractères.", "error");
  if (!$("signup-cgu").checked) return message("signup-msg", "Cochez la case pour accepter les conditions d'utilisation.", "error");

  const btn = $("signup-submit");
  occupe(btn, true, "Inscription…");
  message("signup-msg", "");
  try {
    // Le nom et la ville partent avec l'inscription : la base crée la pharmacie toute seule.
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { nom, ville } },
    });
    if (error) throw error;
    $("signup-password").value = "";
    if (data.session) {
      await ouvrirSession(data.session);
    } else {
      message("signup-msg", "Compte créé. Vérifiez votre e-mail pour confirmer, puis connectez-vous.", "ok");
    }
  } catch (err) {
    message("signup-msg", traduireErreur(err), "error");
  } finally {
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
    // Le navigateur part vers Google ; on ne réactive pas le bouton tout de suite.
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
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    });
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

// ============================================================
//  Déconnexion (efface tout ce qui est affiché)
// ============================================================
function reinitialiser() {
  etat = etatInitial();
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  fermerMenu();
  [
    "tb-produits", "cards-produits", "liste-surveiller", "liste-dernieres", "v-historique",
    "v-cart", "v-results", "tb-admin", "cards-admin", "fa-contenu",
  ].forEach((id) => vider($(id)));
  document.querySelectorAll("#view-app form, #view-admin input, #view-app input[type=search]").forEach((f) => {
    if (f.reset) f.reset(); else f.value = "";
  });
  ["st-produits", "st-perimes", "st-bientot", "st-bas"].forEach((id) => { $(id).textContent = "0"; });
  ["st-ventes", "tot-jour", "tot-semaine", "tot-mois"].forEach((id) => { $(id).textContent = fcfa(0); });
  $("v-total").textContent = fcfa(0);
  $("sb-nom").textContent = NOM_PAR_DEFAUT;
  $("sb-ville").textContent = "";
  $("tb-pharmacie").textContent = "";
  $("adm-count").textContent = "";
  ["p-list-msg", "v-msg", "v-histo-msg", "set-msg", "mdp-msg", "adm-msg", "dp-msg"].forEach((id) => message(id, ""));
  $("login-password").value = "";
  document.querySelectorAll("#view-app .page").forEach((s) => { s.hidden = true; });
  if (window.location.hash && !/access_token|type=recovery/.test(window.location.hash)) {
    history.replaceState(null, "", window.location.pathname);
  }
}

async function deconnecter() {
  try { await sb.auth.signOut(); } catch (e) { /* on continue quand même */ }
  reinitialiser();
  choisirOnglet("login");
  afficherVue("auth");
}
$("btn-logout").addEventListener("click", deconnecter);
$("btn-logout-2").addEventListener("click", deconnecter);
$("btn-logout-admin").addEventListener("click", deconnecter);

// ============================================================
//  Ouverture de l'espace
// ============================================================
async function ouvrirSession(session) {
  if (!session) {
    afficherVue("auth");
    return;
  }
  if (etat.pret && etat.uid === session.user.id) return;
  if (etat.ouvrant) return;
  etat.ouvrant = true;
  afficherVue("loading");
  try {
    etat.uid = session.user.id;
    etat.email = session.user.email || "";

    const { data: estAdmin, error: errAdmin } = await sb.rpc("est_admin");
    etat.admin = !errAdmin && estAdmin === true;

    if (etat.admin) {
      await chargerAdmin();
      afficherVue("admin");
      $("h-admin").focus();
    } else {
      await chargerPharmacie();
      await Promise.all([chargerProduits(), chargerVentes()]);
      rendreTout();
      afficherVue("app");
      afficherPage(routeActuelle(), false);
    }
    etat.pret = true;
  } catch (err) {
    etat.uid = null;
    afficherVue("auth");
    message("login-msg", traduireErreur(err), "error");
  } finally {
    etat.ouvrant = false;
  }
}

async function chargerPharmacie() {
  const { data, error } = await sb.from("pharmacies").select("nom, ville").maybeSingle();
  if (error) throw error;
  etat.pharmacie = {
    nom: (data && data.nom) || NOM_PAR_DEFAUT,
    ville: (data && data.ville) || "",
  };
}

async function chargerProduits() {
  const { data, error } = await sb
    .from("produits")
    .select("id, nom, quantite, prix, seuil_alerte, date_peremption")
    .order("nom", { ascending: true })
    .limit(5000);
  if (error) throw error;
  etat.produits = data || [];
}

async function chargerVentes() {
  // Historique (les plus récentes d'abord)
  const demande = etat.limiteVentes + 1;
  const hist = await sb
    .from("ventes")
    .select("id, client_nom, client_prenom, total, created_at")
    .order("created_at", { ascending: false })
    .limit(demande);
  if (hist.error) throw hist.error;
  const lignes = hist.data || [];
  etat.ventesPlus = lignes.length > etat.limiteVentes;
  etat.ventes = lignes.slice(0, etat.limiteVentes);

  // Totaux jour / semaine / mois
  const depuis = new Date(Math.min(debutSemaine().getTime(), debutMois().getTime())).toISOString();
  let toutes = [];
  for (let debut = 0; ; debut += 1000) {
    const r = await sb
      .from("ventes")
      .select("total, created_at")
      .gte("created_at", depuis)
      .order("created_at", { ascending: false })
      .range(debut, debut + 999);
    if (r.error) throw r.error;
    toutes = toutes.concat(r.data || []);
    if (!r.data || r.data.length < 1000) break;
  }
  const t = { jour: [0, 0], semaine: [0, 0], mois: [0, 0] };
  const bornes = { jour: debutJour().getTime(), semaine: debutSemaine().getTime(), mois: debutMois().getTime() };
  toutes.forEach((v) => {
    const quand = new Date(v.created_at).getTime();
    Object.keys(bornes).forEach((k) => {
      if (quand >= bornes[k]) { t[k][0] += v.total; t[k][1] += 1; }
    });
  });
  etat.totaux = t;
}

// ============================================================
//  Navigation entre les pages
// ============================================================
const ROUTES = {
  tableau: "Tableau de bord",
  produits: "Produits",
  ventes: "Ventes",
  parametres: "Paramètres",
};

function routeActuelle() {
  const h = window.location.hash.replace("#", "");
  return ROUTES[h] ? h : "tableau";
}

function afficherPage(nom, deplacerFocus) {
  fermerMenu();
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

window.addEventListener("hashchange", () => {
  if (vueActive === "app") afficherPage(routeActuelle());
});

// ============================================================
//  Affichage
// ============================================================
function rendreTout() {
  rendreEntete();
  rendreTableau();
  rendreProduits();
  rendreVentes();
  rendrePanier();
  rendreResultatsVente();
  rendreParametres();
}

function rendreEntete() {
  const p = etat.pharmacie;
  $("sb-nom").textContent = p.nom;
  $("sb-ville").textContent = p.ville;
  $("tb-pharmacie").textContent = [p.nom, p.ville].filter(Boolean).join(" · ");
  $("bandeau-profil").hidden = !(p.nom === NOM_PAR_DEFAUT || !p.ville);
}

// ---------- Tableau de bord ----------
function rendreTableau() {
  let perimes = 0, bientot = 0, bas = 0;
  etat.produits.forEach((p) => {
    const cles = alertes(p).map((a) => a.cle);
    if (cles.includes("perime")) perimes++;
    if (cles.includes("bientot")) bientot++;
    if (cles.includes("bas")) bas++;
  });
  $("st-produits").textContent = formatNombre.format(etat.produits.length);
  $("st-perimes").textContent = perimes;
  $("st-bientot").textContent = bientot;
  $("st-bas").textContent = bas;
  const [totalJour, nbJour] = etat.totaux.jour;
  $("st-ventes").textContent = fcfa(totalJour);
  $("st-ventes-label").textContent = "Ventes du jour (" + nbJour + (nbJour > 1 ? " ventes" : " vente") + ")";

  // À surveiller : les plus urgents d'abord
  const liste = $("liste-surveiller");
  vider(liste);
  const asurveiller = etat.produits
    .map((p) => ({ p, al: alertes(p) }))
    .filter((x) => x.al.length > 0)
    .sort((a, b) => Math.min(...a.al.map((z) => z.rang)) - Math.min(...b.al.map((z) => z.rang)));
  if (asurveiller.length === 0) {
    liste.appendChild(creer("li", "vide", etat.produits.length === 0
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
  if (asurveiller.length > 8) {
    liste.appendChild(creer("li", "vide vide-petit", "+ " + (asurveiller.length - 8) + " autres dans Produits"));
  }

  // Dernières ventes
  const dv = $("liste-dernieres");
  vider(dv);
  if (etat.ventes.length === 0) dv.appendChild(creer("li", "vide", "Aucune vente pour l'instant."));
  etat.ventes.slice(0, 5).forEach((v) => dv.appendChild(creerLigneVente(v)));
}

function creerLigneVente(v) {
  const li = creer("li", "item est-cliquable");
  const bouton = creer("button", "item-bouton");
  bouton.type = "button";
  bouton.setAttribute("aria-label", "Voir la facture de " + nomClient(v) + ", " + fcfa(v.total));
  const main = creer("div", "item-main");
  main.appendChild(creer("div", "item-nom", nomClient(v)));
  main.appendChild(creer("div", "item-meta", dateRelative(v.created_at)));
  const droite = creer("div", "item-droite", fcfa(v.total));
  bouton.append(main, droite);
  bouton.addEventListener("click", () => ouvrirFacture(v));
  li.appendChild(bouton);
  return li;
}

// ---------- Produits ----------
function produitsFiltres() {
  const terme = $("p-search").value.trim().toLowerCase();
  return etat.produits.filter((p) => !terme || p.nom.toLowerCase().includes(terme));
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
  const visibles = produitsFiltres();
  const corps = $("tb-produits");
  const cartes = $("cards-produits");
  vider(corps); vider(cartes);

  const vide = $("p-empty");
  if (visibles.length === 0) {
    vide.hidden = false;
    vide.textContent = etat.produits.length === 0
      ? "Aucun produit pour l'instant. Appuyez sur « Ajouter » pour créer le premier."
      : "Aucun produit ne correspond à votre recherche.";
  } else {
    vide.hidden = true;
  }

  visibles.forEach((p) => {
    // Ligne de table (ordinateur)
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

    // Bloc compact (téléphone)
    const li = creer("li", "item");
    const main = creer("div", "item-main");
    main.appendChild(creer("div", "item-nom", p.nom));
    main.appendChild(creer("div", "item-meta",
      "Qté " + formatNombre.format(p.quantite) + " · " + (p.prix > 0 ? fcfa(p.prix) : "Prix à définir")));
    main.appendChild(creer("div", "item-meta", detailPeremption(p)));
    const b = creer("div", "item-badges");
    b.appendChild(creerBadges(p));
    main.appendChild(b);
    li.append(main, boutonPoints(p));
    cartes.appendChild(li);
  });
}
$("p-search").addEventListener("input", rendreProduits);

// Menu des trois points : petit menu sur ordinateur, panneau du bas sur téléphone
let menuOuvert = null;
function fermerMenu() {
  if (menuOuvert) { menuOuvert.remove(); menuOuvert = null; }
}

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
  const largeur = menu.offsetWidth;
  const hauteur = menu.offsetHeight;
  const bas = r.bottom + 6 + hauteur > window.innerHeight;
  menu.style.top = (bas ? r.top - hauteur - 6 : r.bottom + 6) + "px";
  menu.style.left = Math.max(8, r.right - largeur) + "px";
  menuOuvert = menu;
  bMod.focus();
}
document.addEventListener("click", (e) => { if (menuOuvert && !menuOuvert.contains(e.target)) fermerMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fermerMenu(); });
window.addEventListener("resize", fermerMenu);
window.addEventListener("scroll", fermerMenu, true);

$("da-modifier").addEventListener("click", () => { fermerDlg($("dlg-actions")); ouvrirFormProduit(etat.produitMenu); });
$("da-supprimer").addEventListener("click", () => { fermerDlg($("dlg-actions")); supprimerProduit(etat.produitMenu); });
$("da-fermer").addEventListener("click", () => fermerDlg($("dlg-actions")));

// ---------- Ajouter / modifier un produit ----------
function ouvrirFormProduit(p) {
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
    const r = modif
      ? await sb.from("produits").update(donnees).eq("id", etat.enEdition)
      : await sb.from("produits").insert(donnees);
    if (r.error) throw r.error;
    fermerDlg($("dlg-produit"));
    toast(modif ? "Produit modifié." : "Produit ajouté.", "ok");
    await chargerProduits();
    rendreTableau(); rendreProduits(); rendreResultatsVente();
  } catch (err) {
    message("dp-msg", traduireErreur(err), "error");
  } finally {
    occupe(btn, false);
  }
});

async function supprimerProduit(p) {
  const ok = await confirmer(
    "Supprimer ce produit ?",
    "« " + p.nom + " » sera supprimé définitivement. L'historique de vos ventes est conservé.",
    "Supprimer"
  );
  if (!ok) return;
  const { error } = await sb.from("produits").delete().eq("id", p.id);
  if (error) {
    message("p-list-msg", traduireErreur(error), "error");
    return;
  }
  // Le produit ne doit plus rester dans un panier en cours
  etat.panier = etat.panier.filter((l) => l.id !== p.id);
  toast("Produit supprimé.", "ok");
  try {
    await chargerProduits();
    rendreTableau(); rendreProduits(); rendrePanier(); rendreResultatsVente();
  } catch (err) {
    message("p-list-msg", traduireErreur(err), "error");
  }
}

// ---------- Ventes ----------
function rendreVentes() {
  const t = etat.totaux;
  $("tot-jour").textContent = fcfa(t.jour[0]);
  $("tot-jour-label").textContent = "Aujourd'hui · " + t.jour[1] + (t.jour[1] > 1 ? " ventes" : " vente");
  $("tot-semaine").textContent = fcfa(t.semaine[0]);
  $("tot-semaine-label").textContent = "Cette semaine · " + t.semaine[1] + (t.semaine[1] > 1 ? " ventes" : " vente");
  $("tot-mois").textContent = fcfa(t.mois[0]);
  $("tot-mois-label").textContent = "Ce mois · " + t.mois[1] + (t.mois[1] > 1 ? " ventes" : " vente");

  const liste = $("v-historique");
  vider(liste);
  if (etat.ventes.length === 0) liste.appendChild(creer("li", "vide", "Aucune vente enregistrée pour l'instant."));
  etat.ventes.forEach((v) => liste.appendChild(creerLigneVente(v)));
  $("v-plus").hidden = !etat.ventesPlus;
}

$("v-plus").addEventListener("click", async () => {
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

// Recherche de produits pour le panier
function rendreResultatsVente() {
  const zone = $("v-results");
  vider(zone);
  const terme = $("v-search").value.trim().toLowerCase();
  if (!terme) return;
  const trouves = etat.produits
    .filter((p) => p.quantite > 0 && p.nom.toLowerCase().includes(terme))
    .slice(0, 6);
  if (trouves.length === 0) {
    zone.appendChild(creer("li", "vide vide-petit", "Aucun produit disponible ne correspond."));
    return;
  }
  trouves.forEach((p) => {
    const li = creer("li");
    const b = creer("button", "resultat");
    b.type = "button";
    const gauche = creer("span");
    gauche.appendChild(document.createTextNode(p.nom));
    gauche.appendChild(creer("small", "", "En stock : " + formatNombre.format(p.quantite)));
    const droite = creer("span", "resultat-prix", p.prix > 0 ? fcfa(p.prix) : "Prix à définir");
    b.append(gauche, droite);
    if (p.prix <= 0) {
      b.disabled = true;
      b.title = "Définissez d'abord le prix de ce produit dans Produits.";
    } else {
      b.addEventListener("click", () => ajouterAuPanier(p));
    }
    li.appendChild(b);
    zone.appendChild(li);
  });
}
$("v-search").addEventListener("input", rendreResultatsVente);

function ajouterAuPanier(p) {
  message("v-msg", "");
  const ligne = etat.panier.find((l) => l.id === p.id);
  if (ligne) {
    if (ligne.quantite >= p.quantite) {
      message("v-msg", "Stock maximum atteint pour « " + p.nom + " » (" + p.quantite + ").", "error");
      return;
    }
    ligne.quantite += 1;
  } else {
    etat.panier.push({ id: p.id, nom: p.nom, prix: p.prix, stock: p.quantite, quantite: 1 });
  }
  $("v-search").value = "";
  rendreResultatsVente();
  rendrePanier();
}

function totalPanier() {
  return etat.panier.reduce((s, l) => s + l.quantite * l.prix, 0);
}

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
}

$("form-vente").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (etat.panier.length === 0) return message("v-msg", "Ajoutez au moins un produit au panier.", "error");

  const btn = $("v-submit");
  occupe(btn, true, "Enregistrement…");
  message("v-msg", "");
  try {
    const lignes = etat.panier.map((l) => ({ produit_id: l.id, quantite: l.quantite }));
    const { data: venteId, error } = await sb.rpc("enregistrer_vente", {
      p_client_nom: $("v-nom").value.trim() || null,
      p_client_prenom: $("v-prenom").value.trim() || null,
      p_lignes: lignes,
    });
    if (error) throw error;

    etat.panier = [];
    $("form-vente").reset();
    rendrePanier();
    rendreResultatsVente();
    toast("Vente enregistrée.", "ok");

    // Le stock a changé : on recharge tout ce qui en dépend
    await Promise.all([chargerProduits(), chargerVentes()]);
    rendreTableau(); rendreProduits(); rendreVentes(); rendreResultatsVente();

    const vente = etat.ventes.find((v) => v.id === venteId);
    if (vente) ouvrirFacture(vente);
  } catch (err) {
    message("v-msg", traduireErreur(err), "error");
    // En cas de stock insuffisant, on remet les chiffres à jour
    try { await chargerProduits(); rendreProduits(); rendreResultatsVente(); } catch (e2) { /* ignoré */ }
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

  const { data, error } = await sb
    .from("lignes_vente")
    .select("nom_produit, quantite, prix_unitaire, sous_total")
    .eq("vente_id", vente.id)
    .order("nom_produit", { ascending: true });
  vider(zone);
  if (error) {
    zone.appendChild(creer("p", "", traduireErreur(error)));
    return;
  }

  const ent = creer("div", "fa-entete");
  const gauche = creer("div");
  gauche.appendChild(creer("h2", "", etat.pharmacie.nom));
  if (etat.pharmacie.ville) gauche.appendChild(creer("p", "", etat.pharmacie.ville));
  const droite = creer("div");
  const titre = creer("p", "fa-titre", "Facture");
  titre.id = "fa-titre";
  droite.appendChild(titre);
  droite.appendChild(creer("p", "", "N° " + String(vente.id).slice(0, 8).toUpperCase()));
  ent.append(gauche, droite);
  zone.appendChild(ent);

  const info = creer("div", "fa-info");
  info.appendChild(creer("div", "", "Date : " + dateHeure(vente.created_at)));
  info.appendChild(creer("div", "", "Client : " + nomClient(vente)));
  zone.appendChild(info);

  const table = creer("table", "fa-table");
  const thead = creer("thead");
  const trh = creer("tr");
  [["Produit", ""], ["Qté", "num"], ["Prix", "num"], ["Total", "num"]].forEach(([t, c]) => {
    const th = creer("th", c, t); th.scope = "col"; trh.appendChild(th);
  });
  thead.appendChild(trh);
  table.appendChild(thead);
  const tbody = creer("tbody");
  (data || []).forEach((l) => {
    const tr = creer("tr");
    tr.appendChild(creer("td", "", l.nom_produit));
    tr.appendChild(creer("td", "num", String(l.quantite)));
    tr.appendChild(creer("td", "num", fcfa(l.prix_unitaire)));
    tr.appendChild(creer("td", "num", fcfa(l.sous_total)));
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  zone.appendChild(table);

  const total = creer("div", "fa-total");
  total.append(creer("span", "", "Total"), creer("span", "", fcfa(vente.total)));
  zone.appendChild(total);
  zone.appendChild(creer("p", "fa-merci", "Merci de votre visite."));
}
$("fa-close").addEventListener("click", () => fermerDlg($("dlg-facture")));
$("fa-print").addEventListener("click", () => window.print());

// ---------- Paramètres ----------
function rendreParametres() {
  $("set-nom").value = etat.pharmacie.nom === NOM_PAR_DEFAUT ? "" : etat.pharmacie.nom;
  $("set-ville").value = etat.pharmacie.ville;
  $("set-email").value = etat.email;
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

// ============================================================
//  Administrateur : liste des pharmacies
// ============================================================
async function chargerAdmin() {
  const { data, error } = await sb.rpc("admin_lister_pharmacies");
  if (error) throw error;
  etat.pharmacies = data || [];
  rendreAdmin();
}

function rendreAdmin() {
  const terme = $("adm-search").value.trim().toLowerCase();
  const visibles = etat.pharmacies.filter((p) =>
    !terme || [p.nom, p.ville, p.email].some((x) => (x || "").toLowerCase().includes(terme)));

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
    td.appendChild(boutonSupprimerPharmacie(p));
    tr.appendChild(td);
    corps.appendChild(tr);

    const li = creer("li", "item");
    const main = creer("div", "item-main");
    main.appendChild(creer("div", "item-nom", p.nom));
    main.appendChild(creer("div", "item-meta", (p.ville || "—") + " · " + (p.email || "—")));
    main.appendChild(creer("div", "item-meta",
      "Inscrite le " + dateCourte(p.inscrit_le) + " · Connexion : " + derniere + " · " +
      formatNombre.format(p.nb_produits) + (p.nb_produits > 1 ? " produits" : " produit")));
    li.append(main, boutonSupprimerPharmacie(p, true));
    cartes.appendChild(li);
  });
}
$("adm-search").addEventListener("input", rendreAdmin);

function boutonSupprimerPharmacie(p, icone_seule) {
  const b = creer("button", icone_seule ? "icone-btn" : "btn btn-danger btn-small", "");
  b.type = "button";
  b.setAttribute("aria-label", "Supprimer la pharmacie " + p.nom);
  if (icone_seule) {
    b.style.color = "var(--bad)";
    b.appendChild(icone("trash"));
  } else {
    b.textContent = "Supprimer";
  }
  b.addEventListener("click", () => supprimerPharmacie(p));
  return b;
}

async function supprimerPharmacie(p) {
  const ok = await confirmer(
    "Supprimer cette pharmacie ?",
    "« " + p.nom + " » (" + (p.email || "sans e-mail") + ") sera supprimée définitivement avec son compte, ses produits et ses ventes. Cette action est irréversible.",
    "Supprimer définitivement"
  );
  if (!ok) return;
  message("adm-msg", "");
  const { error } = await sb.rpc("admin_supprimer_pharmacie", { p_id: p.id });
  if (error) {
    message("adm-msg", traduireErreur(error), "error");
    return;
  }
  toast("Pharmacie supprimée.", "ok");
  try { await chargerAdmin(); } catch (err) { message("adm-msg", traduireErreur(err), "error"); }
}

// ============================================================
//  Démarrage
// ============================================================
async function demarrer() {
  // Réactions aux changements de session (autre onglet, expiration, lien de récupération)
  sb.auth.onAuthStateChange((evenement, session) => {
    // On sort de la fonction avant tout appel à Supabase (évite un blocage).
    setTimeout(() => {
      if (evenement === "PASSWORD_RECOVERY") {
        modeRecuperation = true;
        afficherVue("recovery");
      } else if (evenement === "SIGNED_OUT") {
        if (etat.uid || etat.pret) { reinitialiser(); afficherVue("auth"); }
      } else if (evenement === "SIGNED_IN" && session && !modeRecuperation) {
        ouvrirSession(session);
      }
    }, 0);
  });

  try {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    if (modeRecuperation && data.session) {
      afficherVue("recovery");
    } else {
      await ouvrirSession(data.session);
    }
  } catch (err) {
    afficherVue("auth");
    message("login-msg", traduireErreur(err), "error");
  }
}

demarrer();
