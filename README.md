# Frontend Evolution

La stessa drum machine scritta sedici volte, dal singolo script del browser alla piattaforma del 2026, per capire quale problema ha reso necessaria ogni tecnologia. L'aspetto non cambia mai: cambia ciò che sta dietro.

![Le sedici macchine a confronto](corso/misure/confronto-tappe.png)

## Avvio

Serve Node 22 o successivo.

```shell
cd corso
npm install
npm run avvia
```

Poi apri `http://localhost:5200`. Il primo avvio costruisce le pagine. La vetrina, `macchine.html`, fa suonare ogni macchina e mostra sotto tutti i file che la generano.

La tappa 10 ha un server proprio e chiede Node 24: da `step10_fullstack`, `npm install`, `npm run build` e `npm run avvia`.

## Le macchine

| Macchina | Tecnologia | Codice |
|---|---|---|
| Tappa 0 | HTML, CSS, un solo script | [step0_vanilla](step0_vanilla/step0_vanilla) |
| Ponte A | jQuery | [a-jquery](corso/tappe-ponte/a-jquery) |
| Tappa 1 | Module pattern | [step1](corso/tappe-riparate/step1_module_pattern), [originale](step1_module_pattern/step1_module_pattern) |
| Tappa 2 | AMD con RequireJS | [step2_amd_requirejs](step2_amd_requirejs/step2_amd_requirejs) |
| Tappa 3 | CommonJS con Browserify | [step3](corso/tappe-riparate/step3_commonjs_browserify), [originale](step3_commonjs_browserify/step3_commonjs_browserify) |
| Ponte B | Backbone | [b-backbone](corso/tappe-ponte/b-backbone) |
| Tappa 4 | Moduli ES con Webpack | [step4](corso/tappe-riparate/step4_webpack_es6), [originale](step4_webpack_es6/step4_webpack_es6) |
| Ponte C | React a classi e Redux | [c-redux](corso/tappe-ponte/c-redux) |
| Tappa 5 | React con gli hook, nel browser | [step5_react_csr](step5_react_csr/step5_react_csr) |
| Tappa 6 | React sul server | [step6](corso/tappe-riparate/step6_react_ssr), [originale](step6_react_ssr/step6_react_ssr) |
| Tappa 7 | Next.js, generazione statica | [step7_nextjs_ssg](step7_nextjs_ssg/step7_nextjs_ssg) |
| Tappa 8 | Componenti server | [step8_rsc_streaming](step8_rsc_streaming/step8_rsc_streaming) |
| Ponte D | Segnali con Svelte 5 | [d-segnali](corso/tappe-ponte/d-segnali) |
| Tappa 9 | React, TypeScript, motore audio separato | [step9_react_vite_ts](step9_react_vite_ts) |
| Tappa 10 | Client, API e database | [step10_fullstack](step10_fullstack) |
| Ponte E | Piattaforma nativa, senza build | [e-piattaforma](corso/tappe-ponte/e-piattaforma) |

Le tappe 1, 3, 4 e 6 originali hanno difetti lasciati apposta come materiale di studio: la vetrina usa le copie riparate.

Le tappe 5-8 hanno dipendenze con vulnerabilità note, discusse nel modulo 20: servono allo studio in locale, non alla pubblicazione.

## Il corso

- [Il tracciato dell'evoluzione](corso/EVOLUZIONE.md): epoche, limiti superati, costi, pesi misurati.
- [I 27 moduli](corso/moduli) e i [26 laboratori](corso/laboratori), con prove automatiche.
- [La guida al corso](corso/README.md): da dove cominciare, comandi, cartelle.

Le stesse prove girano su GitHub a ogni push, con [questo flusso](.github/workflows/prove.yml).

Le librerie di terze parti incluse mantengono le proprie licenze: accanto a ogni cartella già costruita c'è un file `LICENZE-librerie.txt`.
