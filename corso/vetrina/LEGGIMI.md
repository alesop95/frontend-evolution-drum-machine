# Vetrina

Copie già costruite delle tappe 5-8, servite da `strumenti/avvia.mjs` nella pagina `macchine.html` del sito. Il codice è quello delle tappe; cambiano solo gli indirizzi, perché ogni copia vive sotto `/macchine/N/`.

| Cartella | Come nasce | Che cosa non mostra |
|---|---|---|
| `5` | `vite build --base ./` | Niente: è un client puro |
| `6` | Build client e server con base `/macchine/6/`, poi una sola chiamata a `render('/')` salvata in `index.html` | Il render a ogni richiesta: qui l'HTML è fermo a quello della build. I tre errori di hydration in console sono della tappa originale, vedi modulo 11 |
| `7` | `next build` con `basePath: '/macchine/7'` ed esportazione statica | Niente: è già statica |
| `8` | `next build` con `basePath: '/macchine/8'`, HTML prerenderizzato e `_next/static` | Lo streaming, che richiede `next start` |

Per vedere il comportamento vero delle tappe 6 e 8 serve il loro server: i moduli 11 e 13 spiegano come avviarle. Prodotte il 24 dicembre 2026 con le versioni dei file `package-lock.json` usati per le misure. Le licenze delle librerie incluse sono in `LICENZE-librerie.txt`.
