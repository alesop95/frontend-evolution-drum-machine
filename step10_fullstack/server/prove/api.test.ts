import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, beforeEach, describe, it } from 'node:test';
import { BRANO_INIZIALE } from '../../src/dominio/brano.ts';
import { CORPO_MASSIMO } from '../api.ts';
import { ArchivioRitmi } from '../archivio.ts';
import { leggiConfigurazione } from '../configurazione.ts';
import { creaServer } from '../server.ts';

/* Server vero su una porta libera e database in memoria: si prova il protocollo, non le funzioni. */
const statici = mkdtempSync(join(tmpdir(), 'tappa10-'));
const registrati: unknown[] = [];
let archivio: ArchivioRitmi;
let server: Server;
let base: string;

before(() => {
  mkdirSync(join(statici, 'dist', 'assets'), { recursive: true });
  writeFileSync(join(statici, 'dist', 'index.html'), '<!doctype html><title>prova</title>');
  writeFileSync(join(statici, 'dist', 'assets', 'app-abc123.js'), 'export {};');
  writeFileSync(join(statici, 'segreto.txt'), 'non servire');
  // Una cartella vicina il cui nome comincia come quello pubblico.
  mkdirSync(join(statici, 'dist-vecchia'));
  writeFileSync(join(statici, 'dist-vecchia', 'app.js'), 'non servire');
});
beforeEach(async () => {
  server?.close();
  server?.closeAllConnections();
  archivio = new ArchivioRitmi(':memory:');
  registrati.length = 0;
  server = creaServer(archivio, join(statici, 'dist'), ['localhost', '127.0.0.1'], (e) => registrati.push(e));
  await new Promise<void>((pronto) => server.listen(0, '127.0.0.1', pronto));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server.close();
  server.closeAllConnections();
  rmSync(statici, { recursive: true });
});

const ritmo = { nome: 'Prova', brano: BRANO_INIZIALE };
const scrivi = (metodo: string, percorso: string, dati: unknown, intestazioni: Record<string, string> = {}) =>
  fetch(base + percorso, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...intestazioni },
    body: typeof dati === 'string' ? dati : JSON.stringify(dati),
  });
const crea = async (nome = 'Prova') => (await scrivi('POST', '/api/ritmi', { ...ritmo, nome })).json();

describe('ciclo di vita di un ritmo', () => {
  it('crea, rilegge, aggiorna, elimina', async () => {
    const creato = await scrivi('POST', '/api/ritmi', ritmo);
    assert.equal(creato.status, 201);
    assert.equal(creato.headers.get('etag'), '"v1"');
    assert.equal(creato.headers.get('cache-control'), 'no-store');
    const indirizzo = creato.headers.get('location')!;
    const letto = await fetch(base + indirizzo);
    assert.equal(letto.headers.get('etag'), '"v1"');
    assert.deepEqual((await letto.json()).brano, BRANO_INIZIALE);

    const aggiornato = await scrivi('PUT', indirizzo, { ...ritmo, nome: 'Nuovo' }, { 'If-Match': '"v1"' });
    assert.equal(aggiornato.headers.get('etag'), '"v2"');
    assert.equal((await aggiornato.json()).nome, 'Nuovo');

    assert.equal((await fetch(base + indirizzo, { method: 'DELETE' })).status, 204);
    assert.equal((await fetch(base + indirizzo)).status, 404);
  });

  it('due scritture dalla stessa versione: la seconda riceve 412 e non cancella la prima', async () => {
    const { id } = await crea();
    const [a, b] = await Promise.all(['A', 'B'].map((nome) =>
      scrivi('PUT', `/api/ritmi/${id}`, { ...ritmo, nome }, { 'If-Match': '"v1"' })));
    assert.deepEqual([a!.status, b!.status].sort(), [200, 412]);
    const vincitore = a!.status === 200 ? 'A' : 'B';
    assert.equal(archivio.trova(id)?.nome, vincitore);
    assert.equal(archivio.trova(id)?.versione, 2);
  });

  it('ripetere un salvataggio la cui risposta si è persa non è un conflitto', async () => {
    const { id } = await crea();
    const ripeti = (nome: string) => scrivi('PUT', `/api/ritmi/${id}`, { ...ritmo, nome }, { 'If-Match': '"v1"' });
    assert.equal((await ripeti('Mio')).status, 200);
    const ripetuto = await ripeti('Mio');
    assert.equal(ripetuto.status, 200);
    assert.equal(ripetuto.headers.get('etag'), '"v2"');
    assert.equal(archivio.trova(id)?.versione, 2);
    // Se nel frattempo un altro ha salvato, il conflitto c'è, anche se il contenuto è tornato uguale.
    archivio.aggiorna(id, 2, { ...ritmo, nome: 'Altrui' });
    assert.equal((await ripeti('Mio')).status, 412);
    archivio.aggiorna(id, 3, { ...ritmo, nome: 'Mio' });
    assert.equal((await ripeti('Mio')).status, 412);
  });

  it('senza If-Match rifiuta di sovrascrivere, e una versione mai esistita non vale', async () => {
    const { id } = await crea();
    assert.equal((await scrivi('PUT', `/api/ritmi/${id}`, ritmo)).status, 428);
    for (const condizione of ['*', 'W/"v1"', 'v1', '"v0"', '"v01"']) {
      const esito = await scrivi('PUT', `/api/ritmi/${id}`, ritmo, { 'If-Match': condizione });
      assert.equal(esito.status, 412, condizione);
    }
    assert.equal((await scrivi('PUT', `/api/ritmi/${id}`, ritmo, { 'If-Match': '"v9"' })).status, 412);
  });

  it('l\'elenco comincia dal ritmo modificato per ultimo', () => {
    let ora = 0;
    const ordinato = new ArchivioRitmi(':memory:', () => new Date(ora += 1000));
    const primo = ordinato.crea({ ...ritmo, nome: 'Primo' });
    ordinato.crea({ ...ritmo, nome: 'Secondo' });
    assert.deepEqual(ordinato.elenca().map((v) => v.nome), ['Secondo', 'Primo']);
    ordinato.aggiorna(primo.id, 1, { ...ritmo, nome: 'Primo' });
    assert.deepEqual(ordinato.elenca().map((v) => v.nome), ['Primo', 'Secondo']);
    ordinato.chiudi();
  });

  it('un ETag già noto costa un 304 senza corpo, finché l\'elenco non cambia', async () => {
    await crea();
    const prima = await fetch(`${base}/api/ritmi`);
    const noto = { headers: { 'If-None-Match': prima.headers.get('etag')! } };
    const seconda = await fetch(`${base}/api/ritmi`, noto);
    assert.equal(seconda.status, 304);
    assert.equal(await seconda.text(), '');
    // Un intermediario che comprime può indebolire l'ETag: per una lettura vale lo stesso.
    const debole = { headers: { 'If-None-Match': `"altro", W/${prima.headers.get('etag')}` } };
    assert.equal((await fetch(`${base}/api/ritmi`, debole)).status, 304);
    assert.equal((await fetch(`${base}/api/ritmi`, { headers: { 'If-None-Match': '*' } })).status, 304);
    await crea('Altro');
    assert.equal((await fetch(`${base}/api/ritmi`, noto)).status, 200);
  });
});

describe('ingressi ostili o sbagliati', () => {
  it('dice quale campo è sbagliato', async () => {
    const esito = await scrivi('POST', '/api/ritmi', { nome: '  ', brano: { ...BRANO_INIZIALE, bpm: 999 } });
    assert.equal(esito.status, 422);
    const percorsi = (await esito.json()).problemi.map((p: { percorso: string }) => p.percorso);
    assert.deepEqual(percorsi.sort(), ['brano.bpm', 'nome']);
    const quattro = { ...BRANO_INIZIALE, tracce: BRANO_INIZIALE.tracce.slice(0, 4) };
    assert.equal((await scrivi('POST', '/api/ritmi', { nome: 'Corto', brano: quattro })).status, 422);
    assert.equal((await scrivi('POST', '/api/ritmi', { ...ritmo, nome: 'x'.repeat(61) })).status, 422);
  });

  it('rifiuta campi in più, JSON rotto e tipo di contenuto diverso', async () => {
    assert.equal((await scrivi('POST', '/api/ritmi', { ...ritmo, ruolo: 'admin' })).status, 422);
    assert.equal((await scrivi('POST', '/api/ritmi', '{')).status, 400);
    assert.equal((await scrivi('POST', '/api/ritmi', ritmo, { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal(archivio.elenca().length, 0);
    // I tipi di contenuto non distinguono maiuscole e minuscole.
    assert.equal((await scrivi('POST', '/api/ritmi', ritmo, { 'Content-Type': 'Application/JSON; charset=UTF-8' })).status, 201);
  });

  it('interrompe un corpo troppo grande, e il client riceve la risposta anche se sta ancora inviando', async () => {
    assert.equal((await scrivi('POST', '/api/ritmi', { ...ritmo, nome: 'x'.repeat(CORPO_MASSIMO) })).status, 413);
    assert.equal((await scrivi('POST', '/api/ritmi', 'x'.repeat(5_000_000))).status, 413);
    // Un flusso parte a blocchi, senza Content-Length.
    const flusso = new Blob(['x'.repeat(5_000_000)]).stream();
    const aBlocchi: RequestInit & { duplex: 'half' } = {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: flusso, duplex: 'half',
    };
    assert.equal((await fetch(`${base}/api/ritmi`, aBlocchi)).status, 413);
  });

  it('ricompone una lettera accentata divisa fra due pezzi del corpo', async () => {
    const corpo = Buffer.from(JSON.stringify({ ...ritmo, nome: 'Perché' }));
    const taglio = corpo.indexOf(Buffer.from('é')) + 1;
    const stato = await new Promise<number>((risolvi, rifiuta) => {
      const r = request(`${base}/api/ritmi`, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => {
        res.resume();
        risolvi(res.statusCode!);
      }).on('error', rifiuta);
      r.write(corpo.subarray(0, taglio));
      setTimeout(() => r.end(corpo.subarray(taglio)), 50);
    });
    assert.equal(stato, 201);
    assert.equal(archivio.elenca()[0]?.nome, 'Perché');
  });

  it('un client che se ne va a metà invio non finisce nel registro dei difetti', async () => {
    const chiusa = new Promise<void>((risolvi) => {
      server.once('request', (req) => req.once('close', () => setImmediate(risolvi)));
    });
    const r = request(`${base}/api/ritmi`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': 500 },
    }).on('error', () => {});
    r.write('{');
    server.once('request', () => setTimeout(() => r.destroy(), 20));
    await chiusa;
    assert.deepEqual(registrati, []);
  });

  it('rifiuta una scrittura che arriva da un\'altra origine', async () => {
    assert.equal((await scrivi('POST', '/api/ritmi', ritmo, { Origin: 'https://altro.example' })).status, 403);
    assert.equal((await scrivi('POST', '/api/ritmi', ritmo, { Origin: 'null' })).status, 403);
    assert.equal((await scrivi('POST', '/api/ritmi', ritmo, { Origin: base })).status, 201);
    const { id } = await crea();
    const estranea = { method: 'DELETE', headers: { Origin: 'https://altro.example' } };
    assert.equal((await fetch(`${base}/api/ritmi/${id}`, estranea)).status, 403);
    assert.ok(archivio.trova(id));
  });

  it('non risponde a un nome che non è il suo, nemmeno in lettura', async () => {
    const chiedi = (host: string, percorso: string) => new Promise<number>((fatto, fallito) => {
      request(base + percorso, { headers: { Host: host } }, (r) => { r.resume(); fatto(r.statusCode!); }).on('error', fallito).end();
    });
    const { port } = new URL(base);
    // Con il DNS rebinding il dominio ostile punta qui e la pagina è della stessa origine: resta diverso solo Host.
    for (const percorso of ['/api/ritmi', '/']) {
      assert.equal(await chiedi(`ostile.example:${port}`, percorso), 421);
      assert.equal(await chiedi(`localhost.ostile.example:${port}`, percorso), 421);
      assert.equal(await chiedi(`LocalHost:${port}`, percorso), 200);
      assert.equal(await chiedi('127.0.0.1', percorso), 200);
    }
  });

  it('un nome che somiglia a SQL o a HTML resta un testo', async () => {
    const nome = `'); DROP TABLE ritmi; -- <script>`;
    const { id } = await crea(nome);
    assert.equal(archivio.trova(id)?.nome, nome);
  });

  it('un guasto interno non racconta nulla al client e finisce nel registro', async () => {
    assert.equal((await fetch(`${base}/api/salute`)).status, 200);
    archivio.chiudi();
    const esito = await fetch(`${base}/api/ritmi`);
    assert.equal(esito.status, 500);
    assert.deepEqual(await esito.json(), { titolo: 'Errore interno', problemi: [] });
    assert.equal(registrati.length, 1);
    assert.equal((await fetch(`${base}/api/salute`)).status, 500);
  });

  it('un metodo non previsto dichiara quelli ammessi', async () => {
    const esito = await fetch(`${base}/api/ritmi`, { method: 'DELETE' });
    assert.equal(esito.status, 405);
    assert.equal(esito.headers.get('allow'), 'GET, HEAD, POST');
  });

  it('HEAD risponde come GET, senza corpo', async () => {
    const { id } = await crea();
    for (const percorso of ['/api/salute', '/api/ritmi', `/api/ritmi/${id}`]) {
      const [get, head] = await Promise.all(['GET', 'HEAD'].map((method) => fetch(base + percorso, { method })));
      assert.equal(head!.status, 200);
      assert.equal(head!.headers.get('etag'), get!.headers.get('etag'));
      assert.equal(await head!.text(), '');
    }
  });
});

describe('file statici', () => {
  it('una rotta del client riceve la pagina, un file mancante un 404', async () => {
    const rotta = await fetch(`${base}/ritmi/qualunque`);
    assert.equal(rotta.status, 200);
    assert.match(rotta.headers.get('content-type')!, /html/);
    assert.equal(rotta.headers.get('cache-control'), 'no-cache');
    assert.equal((await fetch(`${base}/assets/vecchio.js`)).status, 404);
    assert.equal((await fetch(`${base}/api`)).status, 404);
    assert.equal((await fetch(`${base}/apice`)).status, 200);
    const asset = await fetch(`${base}/assets/app-abc123.js`);
    assert.match(asset.headers.get('cache-control')!, /immutable/);
    assert.match(asset.headers.get('content-security-policy')!, /script-src 'self';/);
    assert.equal(asset.headers.get('x-content-type-options'), 'nosniff');
  });

  it('non esce dalla cartella pubblica', async () => {
    // fetch normalizza i `..` prima di spedire: serve la richiesta grezza.
    const stato = (path: string) => new Promise<number>((risolvi, rifiuta) => {
      request({ port: (server.address() as AddressInfo).port, host: '127.0.0.1', path }, (r) => {
        r.resume();
        risolvi(r.statusCode!);
      }).on('error', rifiuta).end();
    });
    for (const percorso of ['/../segreto.txt', '/%2e%2e/segreto.txt', '/..%5csegreto.txt', '/assets/../../segreto.txt', '/../dist-vecchia/app.js']) {
      assert.equal(await stato(percorso), 404, percorso);
    }
    assert.equal(await stato('/%E0%A4%A'), 400);
  });
});

describe('archivio e configurazione', () => {
  it('riaprendo il file le migrazioni non si ripetono e i dati restano', () => {
    const file = join(statici, 'dati.sqlite');
    const primo = new ArchivioRitmi(file);
    const { id } = primo.crea(ritmo);
    primo.chiudi();
    const secondo = new ArchivioRitmi(file);
    assert.equal(secondo.trova(id)?.nome, 'Prova');
    secondo.chiudi();
  });

  it('una migrazione interrotta non lascia tracce e si può ripetere', () => {
    const file = join(statici, 'interrotta.sqlite');
    // Una tabella che occupa il nome dell'indice fa fallire la seconda migrazione, non la prima.
    const estraneo = new DatabaseSync(file);
    estraneo.exec('CREATE TABLE ritmi_aggiornato (a TEXT)');
    assert.throws(() => new ArchivioRitmi(file), /ritmi_aggiornato/);
    assert.equal(estraneo.prepare('PRAGMA user_version').get()?.['user_version'], 1);
    estraneo.exec('DROP TABLE ritmi_aggiornato');
    estraneo.close();
    const ripreso = new ArchivioRitmi(file);
    ripreso.crea(ritmo);
    assert.equal(ripreso.elenca().length, 1);
    ripreso.chiudi();
  });

  it('un ambiente sbagliato ferma l\'avvio nominando la variabile ma non il valore', () => {
    assert.throws(() => leggiConfigurazione({ PORTA: 'segretissimo' }), (e: Error) =>
      e.message.includes('PORTA') && !e.message.includes('segretissimo'));
    for (const PORTA of ['', ' ', '0x10', '65536']) assert.throws(() => leggiConfigurazione({ PORTA }), /PORTA/);
    assert.equal(leggiConfigurazione({ PORTA: '8080' }).porta, 8080);
    assert.equal(leggiConfigurazione({}).porta, 3009);
    assert.equal(leggiConfigurazione({}).indirizzo, '127.0.0.1');
    assert.deepEqual(leggiConfigurazione({}).nomi, ['localhost', '127.0.0.1', '[::1]']);
    assert.deepEqual(leggiConfigurazione({ NOMI: 'Ritmi.Example, localhost' }).nomi, ['ritmi.example', 'localhost']);
    for (const NOMI of ['', ' , ', 'a.example,', 'https://a.example', 'a.example:3009']) {
      assert.throws(() => leggiConfigurazione({ NOMI }), /NOMI/);
    }
  });
});
