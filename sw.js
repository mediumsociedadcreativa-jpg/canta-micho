/* =====================================================================
   Service worker — Canta Micho
   - Guarda todo en el celular la primera vez que se abre con internet.
   - Después funciona sin conexión.
   - Cuando cambies cualquier archivo, SUBE el número de VERSION.
   ===================================================================== */
const VERSION = "v1";
const CACHE = `canta-micho-${VERSION}`;

/* Todo va con rutas relativas para que funcione también en GitHub Pages
   (https://usuario.github.io/nombre-del-repo/).
   Los nombres deben coincidir EXACTO (minúsculas) con tus archivos.   */
const ARCHIVOS = [
  "./",
  "./index.html",
  "./style.css",
  "./script.js",            // ← cámbialo si tu archivo JS se llama distinto
  "./manifest.json",

  "./iconos/icon-192.png",
  "./iconos/icon-512.png",
  "./iconos/icon-maskable-512.png",
  "./iconos/apple-touch-icon.png",

  "./imagenes/portada.webp",
  "./imagenes/radio.webp",
  "./imagenes/boton-casita.webp",

  /* Escenas: una por canción (mismo número-nombre que el audio) */
  "./imagenes/1-gato.webp",
  "./imagenes/2-duelo.webp",
  "./imagenes/3-cancion3.webp",
  "./imagenes/4-cancion4.webp",
  "./imagenes/5-cancion5.webp",
  "./imagenes/6-cancion6.webp",

  /* Audios */
  "./audios/1-gato.mp3",
  "./audios/2-duelo.mp3",
  "./audios/3-cancion3.mp3",
  "./audios/4-cancion4.mp3",
  "./audios/5-cancion5.mp3",
  "./audios/6-cancion6.mp3"
];

/* ---- Instalación: descarga y guarda cada archivo.
        Si uno falta (por ejemplo una escena que aún no terminas),
        se salta y no se cae toda la instalación. ---- */
self.addEventListener("install", evento => {
  evento.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.all(
        ARCHIVOS.map(url =>
          cache.add(new Request(url, { cache: "reload" }))
               .catch(() => console.warn("No se pudo guardar:", url))
        )
      )
    ).then(() => self.skipWaiting())
  );
});

/* ---- Activación: borra cachés de versiones anteriores ---- */
self.addEventListener("activate", evento => {
  evento.waitUntil(
    caches.keys()
      .then(nombres => Promise.all(
        nombres.filter(n => n.startsWith("canta-gatito-") && n !== CACHE)
               .map(n => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

/* ---- Audio por rangos: Safari/iPhone pide el mp3 "por pedazos"
        (cabecera Range) y necesita respuesta 206. Sin esto el audio
        guardado no suena sin conexión en iPhone. ---- */
async function responderRango(peticion) {
  const cache = await caches.open(CACHE);
  const guardada = await cache.match(peticion.url, { ignoreSearch: true });
  if (!guardada) return fetch(peticion);

  const buffer = await guardada.arrayBuffer();
  const total = buffer.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(peticion.headers.get("range") || "");
  let inicio = m && m[1] !== "" ? parseInt(m[1], 10) : 0;
  let fin = m && m[2] !== "" ? parseInt(m[2], 10) : total - 1;
  if (m && m[1] === "" && m[2] !== "") {          // formato "bytes=-N" (últimos N bytes)
    inicio = Math.max(0, total - parseInt(m[2], 10));
    fin = total - 1;
  }
  fin = Math.min(fin, total - 1);

  if (inicio >= total || inicio > fin) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${total}` }
    });
  }
  return new Response(buffer.slice(inicio, fin + 1), {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": guardada.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${inicio}-${fin}/${total}`,
      "Content-Length": String(fin - inicio + 1),
      "Accept-Ranges": "bytes"
    }
  });
}

/* ---- Peticiones: primero la caché, si no está, internet ---- */
self.addEventListener("fetch", evento => {
  const peticion = evento.request;
  if (peticion.method !== "GET") return;

  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) return;   // fuentes de Google, etc.: que las maneje el navegador

  if (peticion.headers.has("range")) {
    evento.respondWith(responderRango(peticion));
    return;
  }

  evento.respondWith(
    caches.match(peticion, { ignoreSearch: true }).then(guardada => {
      if (guardada) return guardada;
      return fetch(peticion).then(respuesta => {
        if (respuesta && respuesta.ok) {
          const copia = respuesta.clone();
          caches.open(CACHE).then(c => c.put(peticion, copia));
        }
        return respuesta;
      }).catch(() => {
        // Sin internet y sin caché: al abrir la app, muestra el inicio
        if (peticion.mode === "navigate") return caches.match("./index.html");
      });
    })
  );
});
