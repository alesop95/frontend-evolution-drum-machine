# Ponte C - React con classi e Redux (2015-2018)

La drum machine della tappa 0 scritta con componenti React a classe, un negozio Redux e `connect`. Si colloca fra la tappa 4 e la 5, che usa già gli hook. La spiega il modulo `corso/moduli/25-react-classi-redux.md`.

## Aprirla

Doppio clic su `dist/index.html`. Lo script è classico, quindi funziona da `file://`, senza server.

Per lavorare sui sorgenti copia la cartella altrove, poi `npm install` e `npm run dev`. `npm run build` rigenera `dist/`. Con il server acceso, `http://localhost:5313/misura.html` conta i render.

## Dove stanno le cose

- `src/azioni/`: le costanti dei tipi e i creatori.
- `src/riduttori/`: le tre fette dello stato, funzioni pure.
- `src/middleware/`: orologio e suono, cioè tutti gli effetti.
- `src/componenti/`: classi, collegate al negozio con `connect`.
- `src/negozio.js`: l'unico punto che monta Redux.
- `cronologia.mjs`: il ritorno indietro nel tempo, da eseguire con `node cronologia.mjs`.
- `prova.test.mjs`: `node --test`. Usa Redux se è installato, altrimenti il mini-Redux del laboratorio 25.

`window.macchina` espone negozio e classi per gli esperimenti del modulo dalla console.

## Versioni

React e React DOM 19.3.1, Redux 5.0.1, React Redux 9.3.2, tutti con licenza MIT, inclusi in `dist/assets/macchina.js`; i testi sono in `LICENZE-librerie.txt`. La build usa Vite 8.4.6, che è posteriore all'epoca: allora si usava Webpack con Babel.

## Differenze dalla tappa 0

L'ultima scritta della barra di stato nomina React e Redux. L'oscilloscopio comincia a ridisegnarsi quando nasce il contesto audio, invece che dal caricamento: la linea ferma è la stessa.
