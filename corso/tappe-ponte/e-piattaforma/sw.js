// @ts-check
const sw = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));

/*
 * Impronta del contenuto dei FILE. Il browser installa una versione nuova solo se questo file cambia:
 * modificare js/ e dimenticare questa riga lascerebbe gli utenti sul codice vecchio, senza errori.
 * prova.test.mjs la ricalcola e, se non torna, stampa il valore da scrivere.
 */
const VERSIONE = '9eb9f8af54cf';
const PREFISSO = 'drum-machine-';
const CACHE = PREFISSO + VERSIONE;

const FILE = [
  './',
  'index.html', // la stessa pagina a un altro indirizzo: senza, da lì non si apre senza rete
  'style.css',
  'aggiunte.css',
  'icona.svg',
  'manifest.webmanifest',
  'js/avvio.js',
  'js/elemento.js',
  'js/stato.js',
  'js/motore.js',
  'js/oscilloscopio.js',
  'js/pianificatore.js',
  'js/sintesi.js',
];

/* addAll è tutto o niente: se un file manca l'installazione fallisce e resta la versione di prima. */
sw.addEventListener('install', (evento) => {
  // 'reload' salta la cache HTTP, che potrebbe consegnare un file della versione precedente.
  const richieste = FILE.map((url) => new Request(url, { cache: 'reload' }));
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(richieste)));
  // Niente skipWaiting: la versione nuova aspetta che si chiudano le pagine aperte con la vecchia.
});

/* Scatta quando nessuna pagina usa più la versione precedente: solo ora si può cancellare. */
sw.addEventListener('activate', (evento) => {
  evento.waitUntil(caches.keys().then((nomi) => Promise.all(
    nomi.filter((nome) => nome.startsWith(PREFISSO) && nome !== CACHE).map((nome) => caches.delete(nome)),
  )));
});

/* Prima la cache, e solo quella di questa versione: file di versioni diverse non si mescolano. */
sw.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  evento.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(evento.request, { ignoreSearch: evento.request.mode === 'navigate' }))
      .then((risposta) => risposta ?? fetch(evento.request)),
  );
});
