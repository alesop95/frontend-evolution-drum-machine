# Drum Machine - Tappa 9: React, TypeScript e motore audio separato (2026)

## Come avviare

```powershell
npm install
npm run dev      # http://localhost:5179
npm run prove    # prove con Vitest, senza browser
npm run build    # controllo dei tipi e cartella dist
```

`npm run dev` apre un server locale; `npm run preview` serve la build. Aprire `dist/index.html` con un doppio clic non funziona, perché il browser non carica moduli ES da `file://`. Le licenze delle librerie incluse in `dist/` sono in `LICENZE-librerie.txt`.

## Struttura

```
src/
  dominio/   dati e regole: tipi, riduttore, storia, validazione, archivio
  audio/     pianificatore (puro), sintesi, motore con clock audio
  ganci/     ponte fra motore e React con useSyncExternalStore
  ui/        componenti
  stile/     colori e forme della tappa 0, con nomi al posto dei valori sparsi
prove/       dominio, pianificatore, motore con contesto finto, interfaccia, stile
```

Le dipendenze vanno in una direzione sola: `ui` conosce `ganci`, `audio` e `dominio`; `audio` conosce `dominio`; `dominio` non conosce nessuno.

## Che cosa cambia rispetto alla tappa 5

| Aspetto | Tappa 5 | Tappa 9 |
|---|---|---|
| Griglia | Un passo, uno strumento | Sei voci per sedici passi, tre intensità |
| Tempo | `setInterval`, un passo ogni `60000 / bpm` ms | Clock audio con pianificazione anticipata, sedicesimi |
| Suono | Dentro l'aggiornatore di stato | Nel motore e nei gestori degli eventi |
| Stato | Sei `useState` collegati a mano | Un riduttore puro con annulla e ripeti |
| Avanzamento | Ridisegna tutta l'applicazione | Ridisegna solo la testina |
| Accesso da tastiera | Assente sui passi | Frecce, Invio, una sola fermata di Tab per tutti i passi |
| Memoria | Nessuna | `localStorage` con validazione |

## Perché una tappa client dopo i componenti server

La tappa 8 mostra dove conviene togliere JavaScript dal browser. Una drum machine è il caso opposto: quasi tutto ciò che fa richiede audio, eventi e tempo reale, quindi il guadagno di un server sarebbe la sola cornice della pagina. La scelta del rendering dipende da che cosa fa la pagina e non dall'anno della tecnologia.

## Limite

I pattern sono lunghi una battuta e uno alla volta, e un brano resta nel browser in cui è nato. La tappa 10 aggiunge la libreria sul server; i pattern più lunghi sono materia del progetto finale, nel modulo 22 del corso.
