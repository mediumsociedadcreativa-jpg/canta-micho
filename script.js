
/* =====================================================================
   LISTA DE CANCIONES  — edita aquí los nombres
   archivo = lo que va después del guión.   Ejemplo: 1-gato.mp3 → "gato"
   Audio:   audios/<n>-<archivo>.mp3
   Escena:  imagenes/<n>-<archivo>.png  (o .jpg / .jpeg / .webp)
   ===================================================================== */
const CANCIONES = [
  { n: 1, archivo: "fantasma", titulo: "Con mi hueso no"      },
  { n: 2, archivo: "tedigo",    titulo: "¿Quién llegó?"     },
  { n: 3, archivo: "calzonapestoso", titulo: "Apestoso" },
  { n: 4, archivo: "nonono", titulo: "¡Ño, Ño!..." },
  { n: 5, archivo: "gotaslluvia", titulo: "Gotas de caramelo" },
  { n: 6, archivo: "quesiqueno", titulo: "Duelo" },
];
const PORTADA = "imagenes/portada.webp";
const EXTENSIONES_IMAGEN = ["png", "jpg", "jpeg", "webp"];
/* ===================================================================== */

const $ = id => document.getElementById(id);
const audio = $("audio"), radio = $("radio"), escenario = $("escenario"),
      botonera = $("botonera"), btnInicio = $("inicio"), aviso = $("aviso");
const capas = [$("capaA"), $("capaB")];
let capaActual = 0, actual = null, timerNotas = null, timerAviso = null;
const cacheImagenes = new Map();

/* ---- Botones ---- */
CANCIONES.forEach(c => {
  const b = document.createElement("button");
  b.className = "cancion";
  b.dataset.n = c.n;
  b.setAttribute("aria-label", `Canción ${c.n}: ${c.titulo}`);
  b.innerHTML = `<span class="ecualizador" aria-hidden="true"><i></i><i></i><i></i></span>
                 <span class="num">${c.n}</span><span class="nombre">${c.titulo}</span>
                 <span class="barra"></span>`;
  b.addEventListener("click", () => tocar(c));
  botonera.appendChild(b);
});

/* ---- Imágenes de escena (prueba varias extensiones) ---- */
function probar(url){
  return new Promise(res => { const i = new Image(); i.onload = () => res(url); i.onerror = () => res(null); i.src = url; });
}
async function buscarEscena(c){
  const clave = `${c.n}-${c.archivo}`;
  if (cacheImagenes.has(clave)) return cacheImagenes.get(clave);
  let hallada = null;
  for (const ext of EXTENSIONES_IMAGEN){
    hallada = await probar(`imagenes/${clave}.${ext}`);
    if (hallada) break;
  }
  cacheImagenes.set(clave, hallada);
  return hallada;
}
function mostrarFondo(url, n){
  const siguiente = 1 - capaActual, capa = capas[siguiente];
  if (url){ capa.classList.remove("sin-imagen"); capa.style.backgroundImage = `url("${url}")`; }
  else { capa.style.backgroundImage = ""; capa.style.setProperty("--h", (n * 57) % 360); capa.classList.add("sin-imagen"); }
  capa.classList.add("visible");
  capas[capaActual].classList.remove("visible");
  capaActual = siguiente;
}
capas[0].style.backgroundImage = `url("${PORTADA}")`;

/* ---- Notas musicales que salen de la radio ---- */
const COLORES_NOTA = ["#ff8a1f","#1fb5d9","#8b4fd8","#ff5fa2","#ffd23a","#3fb64f"];
function lanzarNota(){
  const r = radio.getBoundingClientRect(), e = escenario.getBoundingClientRect();
  const n = document.createElement("span");
  n.className = "nota";
  n.textContent = Math.random() < .5 ? "♪" : "♫";
  n.style.color = COLORES_NOTA[Math.floor(Math.random() * COLORES_NOTA.length)];
  n.style.left = ((r.left - e.left) + r.width * (.15 + Math.random() * .6)) + "px";
  n.style.top  = ((r.top  - e.top)  - r.height * .05) + "px";
  n.style.setProperty("--dx",  (Math.random() * 14 - 12) + "cqw");
  n.style.setProperty("--rot", (Math.random() * 50 - 25) + "deg");
  escenario.appendChild(n);
  n.addEventListener("animationend", () => n.remove());
  setTimeout(() => n.remove(), 2200);
}

/* ---- Estado de baile ---- */
function bailar(si){
  radio.classList.toggle("baila", si);
  clearInterval(timerNotas);
  if (si){ lanzarNota(); timerNotas = setInterval(lanzarNota, 520); }
}
function marcarBoton(n, sonando){
  botonera.querySelectorAll(".cancion").forEach(b => {
    const es = Number(b.dataset.n) === n;
    b.classList.toggle("sonando", es && sonando);
    if (!es) b.style.removeProperty("--p");
  });
}
function decir(texto){
  aviso.textContent = texto; aviso.classList.add("visible");
  clearTimeout(timerAviso); timerAviso = setTimeout(() => aviso.classList.remove("visible"), 4200);
}

/* ---- Reproducir ---- */
async function tocar(c){
  // Mismo botón: pausa / continúa
  if (actual && actual.n === c.n){
    if (audio.paused) audio.play(); else audio.pause();
    return;
  }
  actual = c;
  audio.pause();
  audio.src = `audios/${c.n}-${c.archivo}.mp3`;
  marcarBoton(c.n, false);
  radio.classList.add("activa");
  btnInicio.classList.add("visible");
  const url = await buscarEscena(c);
  if (actual !== c) return;          // el niño tocó otro botón mientras cargaba
  mostrarFondo(url, c.n);
  try { await audio.play(); }
  catch(e){ /* los eventos 'error' del audio avisan si falta el archivo */ }
}
audio.addEventListener("play",  () => { if(actual){ bailar(true);  marcarBoton(actual.n, true);  }});
audio.addEventListener("pause", () => { bailar(false); if(actual) marcarBoton(actual.n, false); });
audio.addEventListener("ended", () => { bailar(false); if(actual){ marcarBoton(actual.n, false); } });
audio.addEventListener("timeupdate", () => {
  if (!actual || !audio.duration) return;
  const b = botonera.querySelector(`[data-n="${actual.n}"]`);
  if (b) b.style.setProperty("--p", (audio.currentTime / audio.duration * 100) + "%");
});
audio.addEventListener("error", () => {
  if (!actual) return;
  decir(`No encuentro audios/${actual.n}-${actual.archivo}.mp3`);
  bailar(false); marcarBoton(actual.n, false);
});

/* ---- Volver a la portada ---- */
btnInicio.addEventListener("click", () => {
  audio.pause(); audio.removeAttribute("src"); audio.load();
  actual = null;
  bailar(false); marcarBoton(-1, false);
  radio.classList.remove("activa");
  btnInicio.classList.remove("visible");
  const siguiente = 1 - capaActual;
  capas[siguiente].classList.remove("sin-imagen");
  capas[siguiente].style.backgroundImage = `url("${PORTADA}")`;
  capas[siguiente].classList.add("visible");
  capas[capaActual].classList.remove("visible");
  capaActual = siguiente;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js");
  });
}
