---
titolo: TypeScript, dominio e riduttore
parte: IV Progetto contemporaneo
tappa: 9
durata: 130
prerequisiti: [5, 8, 9, 10]
covers-paths:
  - step9_react_vite_ts/src/dominio/tipi.ts
  - step9_react_vite_ts/src/dominio/brano.ts
  - step9_react_vite_ts/src/dominio/riduttore.ts
  - step9_react_vite_ts/src/dominio/storia.ts
  - step9_react_vite_ts/src/dominio/archivio.ts
  - step9_react_vite_ts/tsconfig.json
---

# 14. TypeScript, dominio e riduttore

Se lo stato di un'applicazione fosse soltanto un dato, senza metodi né timer, quante cose diventerebbero semplici? Annulla e ripeti, il salvataggio, le prove e una parte dei render: questo modulo mostra da dove arriva ciascuna.

## Che cosa saprai fare

- Descrivere un dominio con tipi che rendono impossibile scrivere gli stati senza senso.
- Usare un'unione discriminata e `never` perché sia il compilatore a trovare i casi dimenticati.
- Scegliere fra annotazione, `as const` e `satisfies` sapendo che cosa si perde con ciascuna.
- Trattare come `unknown` ciò che entra dall'esterno, e convalidarlo una volta sola.
- Scrivere un riduttore che condivide le parti non toccate, e costruirci sopra una storia.

## Il problema

La tappa 4 ha uno stato mutabile, chiuso in una classe. Il silenziamento funziona così:

```js title="step4_webpack_es6/step4_webpack_es6/src/modules/model.js"
  toggleMute() {
    if (!this._mute) {
      this._backup = [...this._steps];
      this._steps  = Array(STEP_COUNT).fill(false);
    } else {
      this._steps  = [...this._backup];
      this._backup = Array(STEP_COUNT).fill(false);
    }
    this._mute = !this._mute;
  }
```

Silenziare cancella il ritmo e lo mette da parte. Prova a seguire questa sequenza: silenzia, accendi il passo 5, riattiva. Il passo 5 è sparito, perché il ripristino sovrascrive ciò che hai fatto nel frattempo. La tappa 5 ha tradotto la stessa logica in React con `stepsBackup`, un ref, e ne ha conservato il difetto.

La causa è nella forma dei dati. "Il ritmo" e "si sente o no" sono due fatti indipendenti, ma vengono tenuti nella stessa variabile, più una copia di riserva. Con un campo `muta` accanto ai passi non c'è niente da salvare e niente da ripristinare: è chi suona a guardare il campo e a tacere. Prima di chiederci come aggiornare lo stato, dunque, conviene chiederci come descriverlo.

## Il dominio come dati

La cartella `src/dominio/` della tappa 9 non importa né React né Web Audio. Il suo vocabolario sta in un file solo:

```ts title="step9_react_vite_ts/src/dominio/tipi.ts"
/* L'elenco è un valore e il tipo si ricava da lì: aggiunta una voce, la build indica dove completarla. */
export const VOCI = ['kick', 'snare', 'hat', 'clap', 'tom', 'perc'] as const;
export type Voce = (typeof VOCI)[number];

/* 0 spento, 1 normale, 2 accentato. Un'unione di letterali rende impossibile scrivere 3. */
export type Intensita = 0 | 1 | 2;

export interface Traccia {
  readonly voce: Voce;
  readonly passi: readonly Intensita[];
  readonly volume: number;
  readonly muta: boolean;
}
```

Senza `as const` il tipo di `VOCI` sarebbe `string[]`. Con `as const` diventa una *tupla*, un array di lunghezza nota con un tipo per ogni posizione, qui sei letterali, e `(typeof VOCI)[number]` ne ricava l'unione `'kick' | 'snare' | ...`. L'elenco esiste a runtime, dove serve per ciclare, e il tipo lo segue. Scritti a mano tutti e due, prima o poi divergerebbero.

L'unione si riprende altrove. `Record<Voce, string>` è un oggetto che deve avere una proprietà per ogni voce, e il progetto lo usa per i nomi, i volumi e le funzioni di sintesi. Se si aggiunge `'ride'` a `VOCI`, `tsc` indica tre punti: `sintesi.ts`, `brano.ts` e `nomi.ts`. È l'elenco completo delle cose da fare, e nessuno ha dovuto ricordarselo.

`readonly` merita una precisazione. Il compilatore rifiuta `brano.bpm = 3`, ma il JavaScript prodotto non contiene traccia del divieto: i tipi spariscono nella build. È una garanzia sul codice scritto in TypeScript senza scappatoie, non un congelamento. Le prove, che devono scoprire anche le scritture passate da un `as`, congelano davvero con `Object.freeze`.

### Unioni discriminate

Tutto ciò che può succedere al brano è un'*unione discriminata*: più forme di oggetto con un campo in comune, il cui valore letterale dice di quale forma si tratta.

```ts title="step9_react_vite_ts/src/dominio/tipi.ts"
export type Azione =
  | { readonly tipo: 'passo/cicla'; readonly voce: Voce; readonly passo: number }
  | { readonly tipo: 'traccia/muta'; readonly voce: Voce }
  | { readonly tipo: 'traccia/volume'; readonly voce: Voce; readonly volume: number }
```

Dentro `case 'traccia/volume'` il compilatore sa che `azione.volume` esiste. Negli altri rami no, e leggerlo è un errore. L'alternativa ingenua, un oggetto solo con `voce?`, `passo?` e `volume?` facoltativi, ammette un'azione di volume senza volume e costringe a controllare ovunque.

### `never`, il ramo che non deve esistere

Dopo aver gestito tutte le forme, che cosa resta? Un tipo senza valori, che TypeScript chiama `never`. Il riduttore ne fa un controllo:

```ts title="step9_react_vite_ts/src/dominio/riduttore.ts"
    default:
      return maiRaggiunto(azione);
  }
}
// ...
/* Se un'azione nuova non viene gestita sopra, qui il tipo non è più `never` e la build si ferma. */
function maiRaggiunto(azione: never): never {
  throw new Error(`Azione non gestita: ${JSON.stringify(azione)}`);
}
```

Aggiungendo `traccia/inverti` ad `Azione` e niente altro, il compilatore 7.1.2 risponde così:

```text title="esempio"
src/dominio/riduttore.ts(37,27): error TS2345: Argument of type '{ readonly tipo:
"traccia/inverti"; readonly voce: "clap" | "hat" | ... }' is not assignable to
parameter of type 'never'.
```

Il messaggio nomina il caso dimenticato. Il `throw` serve invece per ciò che il compilatore non vede, come un'azione arrivata dalla rete.

Il controllo non è automatico. In `storia.ts` la funzione `gestoDi` termina con `default: return null`, quindi un'azione continua nuova, per esempio un filtro regolato da un cursore, non produrrebbe errori: ogni movimento diventerebbe una voce da annullare. Un `default` generico è una scelta, e va fatta sapendo che spegne l'avviso.

## Annotare, restringere, verificare

I ritmi predefiniti sono dichiarati in un modo che a prima vista sembra ridondante:

```ts title="step9_react_vite_ts/src/dominio/brano.ts"
export const MODELLI = [
  {
    nome: 'Quattro quarti',
    brano: componi(120, 0, {
// ...
] as const satisfies readonly { nome: string; brano: Brano }[];

export const BRANO_INIZIALE: Brano = MODELLI[0].brano;
```

Le strade possibili differiscono in ciò che il compilatore ricorda dopo.

| Scrittura | Controlla la forma | Tipo di `MODELLI[0].nome` | `MODELLI[3]` |
|---|---|---|---|
| `const M: readonly {...}[] = [...]` | sì | `string` | forse `undefined` |
| `[...] satisfies readonly {...}[]` | sì | `string` | forse `undefined` |
| `[...] as const` | no | `'Quattro quarti'` | errore: la tupla ha tre elementi |
| `[...] as const satisfies readonly {...}[]` | sì | `'Quattro quarti'` | errore: la tupla ha tre elementi |

L'annotazione sostituisce il tipo dedotto con quello dichiarato. `satisfies` verifica e poi lascia il tipo dedotto; `as const` restringe quella deduzione ai letterali e alle tuple. Qui la differenza si tocca nella riga successiva: con `noUncheckedIndexedAccess` attivo, `MODELLI[0]` di un array qualsiasi può essere `undefined`, e togliendo `as const` la compilazione fallisce proprio su `BRANO_INIZIALE`.

`as const` e `as Brano` si somigliano solo nella grafia. Il primo aggiunge precisione. Il secondo è un'*asserzione*: chiede al compilatore di fidarsi, anche quando ha torto.

### `unknown` al confine

`JSON.parse` restituisce `any`, un tipo che si lascia assegnare a tutto e spegne ogni controllo a valle. Il brano salvato potrebbe però averlo scritto una versione vecchia, un'altra pagina della stessa origine o l'utente dagli strumenti di sviluppo. `leggiBrano` riceve quindi `unknown`, su cui non si può fare nulla prima di aver controllato.

```ts title="step9_react_vite_ts/src/dominio/brano.ts"
export function leggiBrano(dato: unknown): Brano | null {
  if (!eOggetto(dato) || !eNumero(dato['bpm']) || !eNumero(dato['swing'])) return null;
  const grezze = dato['tracce'];
  if (!Array.isArray(grezze)) return null;
// ...
const eOggetto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const eNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const eIntensita = (v: unknown): v is Intensita => v === 0 || v === 1 || v === 2;
```

`v is number` è un *predicato di tipo*: se la funzione restituisce vero, nel ramo corrispondente il tipo si restringe. Il compilatore controlla poco del suo corpo, perciò un predicato sbagliato mente quanto un `as`. Conviene tenerli brevi e provarli.

La politica è doppia, ed è voluta. Ciò che ha la forma sbagliata fa rifiutare tutto; ciò che ha la forma giusta ma esce dai limiti, come un bpm di 500, viene riportato nell'intervallo. Il risultato è un oggetto nuovo che contiene solo i campi noti. Da lì in poi nessun altro file ricontrolla.

Il tipo di ritorno `Brano | null` obbliga chi chiama a decidere che cosa fare del rifiuto. In `main.tsx` è una riga: `caricaBrano() ?? BRANO_INIZIALE`.

## Il riduttore e la condivisione strutturale

Un *riduttore* è una funzione che dallo stato e da un'azione calcola lo stato seguente. Dev'essere *pura*: stesso ingresso, stessa uscita, nessun effetto. Il [modulo 10](10-hook-effetti-chiusure.md) ha mostrato che cosa accade quando non lo è: nella tappa 5 il suono parte dentro la funzione passata a `setActiveIndex`, e in sviluppo `StrictMode` chiama due volte quelle funzioni proprio per far emergere l'impurità.

```ts title="step9_react_vite_ts/src/dominio/riduttore.ts"
    case 'passo/cicla':
      if (azione.passo < 0 || azione.passo >= PASSI) return brano;
      return suTraccia(brano, azione.voce, (t) => ({
        ...t,
        passi: t.passi.map((v, i) => (i === azione.passo ? SUCCESSIVA[v] : v)),
      }));
// ...
function suTraccia(brano: Brano, voce: Voce, cambia: (t: Traccia) => Traccia): Brano {
  return { ...brano, tracce: brano.tracce.map((t) => (t.voce === voce ? cambia(t) : t)) };
}
```

Quando cambia un passo della cassa vengono creati quattro oggetti: il brano, l'elenco delle tracce, la traccia della cassa e i suoi passi. Le altre cinque tracce sono le stesse di prima, non copie uguali. Si chiama *condivisione strutturale*.

```text title="esempio"
prima   brano  -> tracce  -> [ kick,  snare, hat, clap, tom, perc ]
                                x      |      |    |     |    |      stessi oggetti
dopo    brano' -> tracce' -> [ kick', snare, hat, clap, tom, perc ]
```

Ne discende una proprietà preziosa: se due riferimenti sono uguali, il contenuto è uguale. Per sapere se una riga va ridisegnata basta `===`, senza visitare sedici passi. È il confronto che esegue `memo`, e il [modulo 17](17-prove-misure-prestazioni.md) ne conta gli effetti.

L'implicazione inversa non vale: due oggetti diversi possono avere lo stesso contenuto. `brano/bpm` crea un brano nuovo anche se il valore è identico. `brano/svuota`, invece, controlla prima se c'è qualcosa da svuotare e in caso contrario restituisce il brano ricevuto. La differenza sembra pignoleria finché non si arriva alla storia, fra poco. Il laboratorio chiede la regola severa per tutte le azioni.

## Annulla, ripeti e la fusione dei gesti

Se gli stati passati non vengono mai modificati, conservarli significa tenerne il riferimento. La storia è un dato che ne contiene altri:

```ts title="step9_react_vite_ts/src/dominio/storia.ts"
export interface Storia {
  readonly passato: readonly Brano[];
  readonly presente: Brano;
  readonly futuro: readonly Brano[];
  /* Chiave dell'ultima modifica continua, per esempio il trascinamento di un cursore. */
  readonly gesto: string | null;
}
```

Annulla sposta il presente in testa al futuro e recupera l'ultimo elemento del passato. Ripeti fa il contrario. Una modifica nuova svuota il futuro, perché quel futuro partiva da uno stato che non è più il presente. Cento stati non occupano cento volte un brano: fra uno e il successivo, di solito, cambia una traccia sola.

`riduciStoria` avvolge `riduci` senza che questo ne sappia niente. L'azione della storia è `Azione | { tipo: 'annulla' } | { tipo: 'ripeti' }`; gestite le ultime due, TypeScript restringe il resto ad `Azione` e accetta la chiamata al riduttore interno.

Trascinare un cursore da 120 a 140 produce fino a venti azioni. Senza accorgimenti servirebbero altrettanti Annulla per tornare indietro.

```ts title="step9_react_vite_ts/src/dominio/storia.ts"
  // Trascinare un cursore produce decine di azioni: contano come una sola voce da annullare.
  const gesto = gestoDi(azione);
  if (gesto !== null && gesto === storia.gesto) return { ...storia, presente: nuovo, futuro: [] };
  return { passato: [...passato, presente].slice(-PROFONDITA), presente: nuovo, futuro: [], gesto };
```

La chiave contiene la voce, `traccia/volume:kick`, così due volumi diversi restano due voci. Se la chiave è uguale alla precedente cambia il presente e il passato resta fermo: Annulla torna a prima del trascinamento.

La regola ha un limite reale. Il riduttore non sa quando il dito si alza. Se porti il tempo da 120 a 130, rilasci, ascolti, e poi lo porti a 150, le chiavi sono uguali e i due gesti diventano uno: Annulla torna a 120, saltando 130. L'ho verificato sul codice. Per distinguerli occorre un'azione che chiuda il gesto, inviata alla fine del trascinamento, ed è il terzo esercizio del laboratorio. Una scadenza a tempo dentro il riduttore sarebbe la strada sbagliata: leggere l'orologio lo renderebbe impuro.

Resta la questione delle azioni senza effetto. `if (nuovo === presente) return storia` evita le voci inutili soltanto se il riduttore restituisce lo stesso riferimento, e per Svuota tutto il riduttore deve accorgersene da solo:

```ts title="step9_react_vite_ts/src/dominio/riduttore.ts"
    case 'brano/svuota':
      // Già vuoto: lo stesso riferimento dice alla storia che non c'è nulla da annullare.
      if (brano.tracce.every(vuota)) return brano;
      return { ...brano, tracce: brano.tracce.map(svuota) };
```

Nella prima stesura della tappa 9 quel controllo non c'era. Due clic su Svuota tutto creavano due voci, e il primo Annulla sembrava non fare niente.

## Esperimento guidato

Lavora su una copia della cartella `step9_react_vite_ts/`, con le dipendenze installate da `npm install`.

1. Aggiungi `| { readonly tipo: 'traccia/inverti'; readonly voce: Voce }` in fondo ad `Azione` ed esegui `npm run tipi`. L'errore è uno, in `riduttore.ts`. Implementa il caso, scambiando 0 con 1 e portando 2 a 0, e ricontrolla. Nota che la storia funziona già per la nuova azione.
2. Torna indietro e aggiungi `'ride'` a `VOCI`. Conta gli errori: devono essere tre, ciascuno in un `Record`. Osserva anche ciò che il compilatore non dice: `leggiBrano` pretende tutte le voci, quindi i brani salvati prima della modifica verrebbero rifiutati e l'utente ritroverebbe il ritmo iniziale. I tipi descrivono il codice di oggi, non i dati di ieri. La chiave di archivio finisce con `v1` per poter distinguere i formati, ma la conversione va scritta.
3. Sostituisci `as const satisfies` con il solo `satisfies` ed esegui di nuovo `npm run tipi`. L'errore cade su `MODELLI[0].brano`, lontano dalla riga cambiata: è lì che serviva sapere che l'array ha almeno un elemento.
4. Avvia l'applicazione, apri gli strumenti di sviluppo e scrivi nella console `localStorage.setItem('drum-machine/brano/v1', '{"bpm":"veloce"}')`, poi ricarica. La pagina parte col ritmo iniziale e nessun errore. Ripeti dopo aver sostituito, nella copia, `leggiBrano(JSON.parse(testo))` con `JSON.parse(testo) as Brano` e tolto l'`import` di `leggiBrano`, che `noUnusedLocals` segnalerebbe: il compilatore accetta e la pagina resta bianca, perché il guasto esplode nel primo render, dove `tracce` non esiste.
5. Porta il tempo a 130 con il mouse, rilascia, portalo a 150 e premi Annulla una volta. Guarda dove arriva.

## Errori frequenti

Scrivere nel riduttore ciò che non si può ripetere: suonare, salvare, generare un identificatore casuale. Se l'azione ha bisogno di un valore del genere lo si calcola nel gestore dell'evento e lo si mette nell'azione.

Copiare in profondità per sicurezza. `structuredClone` a ogni azione dà uno stato nuovo e corretto, ma cambia l'identità di tutto: `memo` non salta più niente e la storia smette di condividere.

Fermarsi al primo livello. `{ ...brano }` copia i riferimenti; `nuovo.tracce[0].passi[3] = 1` modifica anche il brano di partenza, e quindi il passato.

Modellare con booleani che si escludono. `caricato`, `inErrore` e `inCorso` ammettono otto combinazioni, quasi tutte assurde. Un'unione discriminata elenca quelle vere.

Usare `any` "per adesso" su un dato esterno. Il problema non resta lì: ogni valore che ne deriva è a sua volta `any`, e il compilatore tace fino all'errore a runtime.

## Laboratorio

`laboratori/14-riduttore-storia/` riscrive riduttore e storia in JavaScript, dove nessun compilatore aiuta, con due regole più severe di quelle della tappa 9: un'azione senza effetto restituisce lo stesso riferimento, e un'azione `gesto/fine` separa due trascinamenti dello stesso cursore. Le prove congelano ogni stato intermedio. Dalla cartella `corso/`, in PowerShell:

```powershell
node --test laboratori/14-riduttore-storia/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/14-riduttore-storia/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Comincia dall'azione senza effetto. Se il riduttore la gestisce bene, metà della storia viene da sé.

## Domande di verifica

1. Perché `VOCI` è un valore da cui si ricava il tipo, e non il contrario?

<details><summary>Risposta</summary>

Perché i tipi non esistono a runtime: da `type Voce = 'kick' | ...` non si può ottenere un elenco da ciclare. Dal valore, invece, `typeof` ricava il tipo. Una sola fonte serve entrambi i mondi.

</details>

2. In un `switch` esaustivo, a che cosa serve ancora il `throw` di `maiRaggiunto`?

<details><summary>Risposta</summary>

A segnalare i valori che aggirano il compilatore: un'azione letta dalla rete, un `as`, un chiamante in JavaScript. Senza, la funzione restituirebbe `undefined` e l'errore comparirebbe più lontano.

</details>

3. Che cosa perderesti annotando `MODELLI: readonly { nome: string; brano: Brano }[]`?

<details><summary>Risposta</summary>

I nomi come letterali e la lunghezza della tupla. `MODELLI[0]` diventerebbe possibilmente `undefined` e `BRANO_INIZIALE` non compilerebbe senza un controllo o un'asserzione.

</details>

4. Dopo dieci clic su passi della cassa, quante tracce del rullante diverse esistono fra passato e presente?

<details><summary>Risposta</summary>

Una sola. Ogni stato contiene un riferimento allo stesso oggetto, perché nessuna azione lo ha toccato.

</details>

5. Perché il silenziamento della tappa 9 non può perdere passi?

<details><summary>Risposta</summary>

Perché non tocca i passi. `muta` è un campo a parte, e il pianificatore lo consulta quando produce i colpi. Non esiste una copia di riserva che possa invecchiare.

</details>

6. Togli da `brano/svuota` il controllo sul brano già vuoto. Che cosa vede l'utente se preme due volte Svuota tutto e poi Annulla?

<details><summary>Risposta</summary>

Nessun cambiamento. Il secondo Svuota crea tracce nuove ma uguali, `nuovo === presente` è falso e la storia registra una voce. Il primo Annulla torna a un brano già vuoto, il secondo al ritmo.

</details>

## Limite e passo successivo

Abbiamo un dominio che si può provare, salvare e annullare, e che non sa suonare. Un riduttore non può farlo: il suono è un effetto, dipende da un orologio e dura nel tempo. Lo stesso vale per il passo corrente, che a 120 BPM cambia otto volte al secondo senza che l'utente tocchi niente. Il [modulo 15](15-motore-audio-store-esterno.md) mette tutto questo fuori da React e costruisce il ponte per leggerlo.

## Fonti

- [TypeScript Handbook, Narrowing e unioni discriminate](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
- [TypeScript 4.9, operatore satisfies](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html)
- [TypeScript 3.4, asserzioni const](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-4.html)
- [TSConfig, noUncheckedIndexedAccess](https://www.typescriptlang.org/tsconfig/#noUncheckedIndexedAccess)
- [React, estrarre la logica di stato in un riduttore](https://react.dev/learn/extracting-state-logic-into-a-reducer)
- [React, useReducer](https://react.dev/reference/react/useReducer)
