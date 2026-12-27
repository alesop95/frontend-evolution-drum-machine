# Ponte B - Backbone (2010-2014)

La drum machine della tappa 0 con modelli osservabili e viste che si aggiornano per eventi. Si studia con il modulo `moduli/24-backbone-mvc-eventi.md`.

## Aprire e provare

Apri `index.html` con un doppio clic: non servono né server né build. Le prove di modelli e orologio girano in Node, senza DOM:

```
node --test prova.test.mjs
```

## File

| File | Compito |
|---|---|
| `js/modelli.js` | `Passo`, `Passi`, `Macchina`: stato, regole, `validate` |
| `js/orologio.js` | `setInterval`, regolato dagli eventi del modello |
| `js/suoni.js` | Sintesi della tappa 0 |
| `js/viste.js` | Una vista per passo, canale, trasporto, stato, oscilloscopio; `VistaMacchina` le compone |
| `js/app.js` | Crea gli oggetti e collega il modello al suono |

`style.css` è la copia esatta di quello della tappa 0.

## Librerie

Tutte con licenza MIT, il cui testo è accanto ai file in `librerie/`. Sono versioni mantenute, non quelle del 2012: il codice usa soltanto funzioni che esistevano già in Backbone 1.1.

| Libreria | Versione | File caricato |
|---|---|---|
| Backbone | 1.6.1 | `backbone-min.js` (`backbone.js` è lì per essere letto) |
| Underscore | 1.13.8 | `underscore-min.js` (il file `underscore-umd-min.js` del pacchetto) |
| jQuery | 3.7.1 | `jquery.min.js` |
