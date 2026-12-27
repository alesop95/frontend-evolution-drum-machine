# Ponte D: segnali e compilatore

La drum machine della tappa 0 scritta con Svelte 5, fra la tappa 8 e la tappa 9. Il modulo che la spiega è `corso/moduli/26-segnali-compilatori.md`.

Per usarla basta un doppio clic su `dist/index.html`: lo script è classico, quindi funziona anche da `file://`.

| File | Che cosa contiene |
|---|---|
| `src/regole.js` | Costanti e funzioni pure |
| `src/macchina.svelte.js` | Lo stato: segnali e derivati, fuori dai componenti |
| `src/App.svelte`, `Canale.svelte`, `Passo.svelte` | La vista e l'orologio, un `setInterval` dentro un effetto |
| `src/audio.js`, `src/oscilloscopio.js` | Web Audio e canvas, senza segnali |
| `prove/osserva.svelte.js` | Sedici effetti di prova, per contare i risvegli |

Per modificarla:

```
npm install
npm run dev
npm run prove
npm run build
```

`node --test prova.test.mjs` funziona anche senza installare niente, ma esegue solo le due prove sulle regole pure e segna le altre cinque come saltate: lo stato contiene rune, e per leggerle serve il compilatore.

Librerie: Svelte 5.63.0 (licenza MIT), inclusa nel file di `dist/assets`; i testi delle licenze sono in `LICENZE-librerie.txt`. Per costruire: Vite 8.4.6 e `@sveltejs/vite-plugin-svelte` 7.4.0, entrambi MIT.

Differenze volute dalla tappa 0: la manopola parte da 0 gradi, dove il foglio di stile la disegna, e non salta di 30 gradi al primo trascinamento; l'ultima scritta della barra di stato nomina la tecnica.
