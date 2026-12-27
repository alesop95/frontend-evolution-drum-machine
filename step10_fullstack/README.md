# Drum Machine - Tappa 10: client, API e database (2026)

## Come avviare

Serve Node 24 o successivo: il server è scritto in TypeScript e Node lo esegue togliendo i tipi, senza compilazione.

```powershell
npm install
```

In sviluppo servono due terminali, uno per il server e uno per il client:

```powershell
npm run dev:server
```

```powershell
npm run dev:client
```

Poi si apre `http://localhost:5180`. In produzione basta un processo solo, che serve API e pagina su `http://127.0.0.1:3009`:

```powershell
npm run build
```

```powershell
npm run avvia
```

Se `npm run build` si ferma con `EPERM` su `dist/assets`, un server avviato in precedenza tiene aperta la cartella: fermalo e riprova.

Le prove sono in due gruppi, `npm run prove:server` e `npm run prove:client`; `npm run prove` li esegue entrambi.

## Struttura

```
condiviso/schema.ts   schemi Zod usati da server e client
server/
  configurazione.ts   variabili d'ambiente validate all'avvio
  archivio.ts         SQLite, migrazioni, scritture con versione
  api.ts              protocollo HTTP di /api/ritmi
  statici.ts          file della build e ripiego per le rotte del client
  server.ts           composizione e intestazioni di sicurezza
  avvio.ts            processo: avvio e arresto ordinato
src/
  rete/               richieste, cache e modifiche con TanStack Query
  rotte/              indirizzo come stato, collegamenti
  audio/ dominio/ ganci/ ui/ stile/   come nella tappa 9
```

## Variabili d'ambiente

| Nome | Predefinito | Significato |
|---|---|---|
| `PORTA` | `3009` | Porta di ascolto |
| `INDIRIZZO` | `127.0.0.1` | Interfaccia di rete; il predefinito accetta solo la macchina locale |
| `NOMI` | `localhost,127.0.0.1,[::1]` | Nomi con cui si raggiunge il server, separati da virgole, senza porta; agli altri risponde 421 |
| `PERCORSO_DATI` | `dati/ritmi.sqlite` | File del database |

## Che cosa cambia rispetto alla tappa 9

| Aspetto | Tappa 9 | Tappa 10 |
|---|---|---|
| Dove vive un brano | Nel browser | Nel browser la bozza, sul server i ritmi salvati |
| Validazione | Funzione scritta a mano | Uno schema per server, client e archivio locale |
| Indirizzi | Uno | `/` e `/ritmi/:id` |
| Modifiche concorrenti | Impossibili | Riconosciute con `If-Match`, mai sovrascritte in silenzio |
| Stato remoto | Assente | Cache con chiavi, scadenza e invalidazione |

## Limiti

Non ci sono utenti: chi raggiunge il server può leggere, modificare ed eliminare ogni ritmo. Per questo ascolta solo sulla macchina locale. Prima di esporlo servono autenticazione, autorizzazione, limiti di frequenza e HTTPS davanti al processo. SQLite accetta uno scrittore alla volta e vive su un disco solo: più istanze del server richiedono un altro database.

Resta un altro limite noto: se si perde la risposta alla creazione di un ritmo, riprovare ne crea un secondo. Il salvataggio di un ritmo esistente invece si può ripetere, finché non lo si modifica ancora: dopo, l'avviso di conflitto compare lo stesso.
