# Ponte A - jQuery e i plugin

La drum machine della tappa 0 riscritta come plugin jQuery, nello stile del 2006-2012. Sta fra la tappa 0 e la tappa 1. La spiegazione è nel [modulo 23](../../moduli/23-jquery-e-i-plugin.md).

Si apre con un doppio clic, senza build e senza server:

- `index.html`: una macchina, uguale alla tappa 0.
- `due-macchine.html`: due macchine nella stessa pagina, con tempi e ritmi diversi.

| File | Contenuto |
|---|---|
| `js/jquery.drummachine.js` | Il plugin `$.fn.drumMachine`: suoni, interfaccia, comandi |
| `js/avvio.js`, `js/due-macchine.js` | Le chiamate al plugin delle due pagine |
| `style.css` | Copia esatta del foglio della tappa 0 |
| `aggiunte.css` | Le stesse regole per classe invece che per id, usate solo da `due-macchine.html` |
| `librerie/` | jQuery 4.1.0 (17 novembre 2026), licenza MIT in `jquery-LICENSE.txt`, dal pacchetto npm `jquery` |

Comandi: `avvia`, `ferma`, `commuta` (passo), `muto`, `tempo` e `ritmo` (leggono senza argomento, scrivono con), `distruggi`. Opzioni: `bpm`, `ritmo`, `strumenti`, `colori`, con i valori iniziali in `$.fn.drumMachine.defaults`.

Prove senza browser, da `corso/`: `node --test tappe-ponte/a-jquery/prova.test.mjs`.
