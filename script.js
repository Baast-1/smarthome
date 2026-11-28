// ===== 0. Mode clair / sombre =====
const boutonTheme = document.getElementById("bouton-theme");

function appliquerTheme(theme) {
  document.documentElement.dataset.theme = theme; // <html data-theme="light"> ou "dark"
  boutonTheme.textContent = theme === "dark" ? "Mode clair" : "Mode sombre";
  try { localStorage.setItem("theme", theme); } catch (e) {} // on retient le choix
}

// Au chargement : le choix enregistre, sinon le reglage de l'ordinateur
let themeDepart;
try { themeDepart = localStorage.getItem("theme"); } catch (e) {}
if (!themeDepart) {
  themeDepart = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}
appliquerTheme(themeDepart);

// Au clic : on inverse
boutonTheme.addEventListener("click", () => {
  const actuel = document.documentElement.dataset.theme;
  appliquerTheme(actuel === "dark" ? "light" : "dark");
});

// ===== 1. Les elements de la page (grace aux id) =====
const statut = document.getElementById("statut");
const temp = document.getElementById("temp");
const hum = document.getElementById("hum");
const mouvement = document.getElementById("mouvement");
const bulleMouvement = document.getElementById("bulle-mouvement");
const toggles = document.querySelectorAll(".toggle[data-sujet]");

// Met a jour l'affichage d'un toggle (sans rien envoyer)
function afficherToggle(toggle, allume) {
  const etat = toggle.closest(".controle").querySelector(".controle-etat");
  toggle.checked = allume;
  etat.textContent = allume ? "Allumée" : "Éteinte";
  etat.classList.toggle("allume", allume);
}

// ===== 2. Connexion au broker =====
// Le navigateur ne parle pas MQTT "brut" comme l'ESP32 (port 1883) :
// il passe par une WebSocket securisee (wss, port 8884). Meme broker, autre porte.
const client = mqtt.connect("wss://broker.hivemq.com:8884/mqtt", {
  clientId: "page-bastien-" + Math.floor(Math.random() * 10000),
});

// ===== 3. Quand la connexion reussit =====
client.on("connect", () => {
  statut.textContent = "En ligne";
  statut.classList.add("en-ligne");
  client.subscribe("bastien-smarthome/#"); // on ecoute tous nos sujets
});

// ===== 4. Quand la connexion est perdue =====
client.on("offline", () => {
  statut.textContent = "Hors ligne";
  statut.classList.remove("en-ligne");
});

// ===== 4 bis. Quand on clique sur le toggle : on envoie l'ordre a l'ESP32 =====
// "1" = allumer, "0" = eteindre. retain: true -> le broker garde le dernier etat,
// donc une page ouverte plus tard (ou l'ESP32 qui redemarre) le recoit aussi.
toggles.forEach((toggle) => {
  toggle.addEventListener("change", () => {
    const allume = toggle.checked;
    afficherToggle(toggle, allume);
    client.publish("bastien-smarthome/" + toggle.dataset.sujet, allume ? "1" : "0", { retain: true });
  });
});

// ===== 5. A chaque message recu =====
client.on("message", (sujet, message) => {
  const valeur = message.toString(); // le message arrive en octets -> on le met en texte

  if (sujet === "bastien-smarthome/temp") {
    temp.textContent = parseFloat(valeur).toFixed(1); // 22.50 -> 22.5
  }

  if (sujet === "bastien-smarthome/hum") {
    hum.textContent = Math.round(parseFloat(valeur)); // 46.00 -> 46
  }

  // Synchronise le bon toggle entre plusieurs ecrans
  toggles.forEach((toggle) => {
    if (sujet === "bastien-smarthome/" + toggle.dataset.sujet) {
      afficherToggle(toggle, valeur === "1");
    }
  });

  if (sujet === "bastien-smarthome/mouvement") {
    if (valeur === "1") {
      mouvement.textContent = "Détecté";
      bulleMouvement.classList.add("actif"); // la bulle s'allume en rouge
    } else {
      mouvement.textContent = "Calme";
      bulleMouvement.classList.remove("actif");
    }
  }
});