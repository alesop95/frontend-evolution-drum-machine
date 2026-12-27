# Drum Machine — Step 2: AMD + RequireJS (2011–2014)

## Come aprire

Aprire `index.html` direttamente nel browser. RequireJS è caricato da CDN,
quindi serve una connessione internet attiva.

In alternativa, scaricare require.js da https://requirejs.org e servirla localmente.

## Struttura

```
index.html           — un solo <script src="require.js" data-main="js/main">
js/main.js           — entry point: requirejs.config() + require(['ui'], ...)
js/modules/
  config.js          — define([], function() { return {...}; })
  model.js           — define(['config'], function(Config) {...})
  audio.js           — define(['config'], function(Config) {...})
  ui.js              — define(['config','model','audio'], function(...) {...})
```

## Architettura

Ogni modulo dichiara le proprie dipendenze nell'array di `define([...])`.
RequireJS costruisce il grafo ricorsivamente e inietta i moduli come parametri
della factory function. L'HTML contiene un solo tag `<script>`.

Non esistono variabili globali: `Config`, `Model`, `Audio` sono parametri
locali alla factory, non proprietà di `window`.

## Differenza da Step 1

Le dipendenze sono **dichiarate** nel codice, non **implicite** nell'ordine
dei tag script. `ui.js` dichiara `['config','model','audio']` e RequireJS
garantisce che tutti e tre siano caricati prima di eseguire la factory.

## Limite

Sintassi `define([...], function(...))` verbosa rispetto a CommonJS.
Caricamento asincrono: decine di richieste HTTP separate in sviluppo.
