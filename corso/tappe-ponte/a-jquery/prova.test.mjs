// Prove senza browser: le funzioni pure, il protocollo del plugin e i file della consegna.
// Il protocollo gira con un jQuery finto di poche righe; il comportamento nella pagina no.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const leggi = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function jQueryFinto() {
  const dati = new WeakMap();
  const $ = (elementi) => Object.assign(Object.create($.fn), { elementi });
  $.fn = {
    each(f) {
      for (const e of this.elementi) if (f.call(e) === false) break;
      return this;
    },
  };
  $.extend = Object.assign;
  $.inArray = (v, a) => a.indexOf(v);
  $.error = (m) => { throw new Error(m); };
  $.data = (e, nome, valore) => {
    if (!dati.has(e)) dati.set(e, {});
    if (valore !== undefined) dati.get(e)[nome] = valore;
    return dati.get(e)[nome];
  };
  return $;
}

/** Carica il plugin con `$` globale occupato da qualcun altro, come dopo noConflict. */
function carica() {
  const jQuery = jQueryFinto();
  const window = {};
  vm.runInNewContext(leggi('js/jquery.drummachine.js'), {
    jQuery, window, document: {}, $: () => { throw new Error('il plugin ha usato il $ globale'); },
  });
  return jQuery;
}

/** Elementi con una macchina finta già installata, che registra le chiamate. */
function conMacchine($, ...tempi) {
  const chiamate = [];
  const elementi = tempi.map((bpm) => {
    const e = {};
    $.data(e, 'drumMachine', {
      avvia: (...a) => { chiamate.push([bpm, 'avvia', a]); },
      tempo: (v) => { chiamate.push([bpm, 'tempo', v]); return v === undefined ? bpm : undefined; },
      batti() { chiamate.push([bpm, 'batti']); },
    });
    return e;
  });
  return { collezione: $(elementi), chiamate, elementi };
}

test('intervallo: stessi valori della tappa 0', () => {
  const { intervallo } = carica().fn.drumMachine.utili;
  assert.deepEqual([60, 120, 200, 113].map(intervallo), [1000, 500, 300, 531]);
});

test('etichetta: due cifre, contando da uno', () => {
  const { etichetta } = carica().fn.drumMachine.utili;
  assert.deepEqual([0, 8, 9, 15].map(etichetta), ['STEP 01', 'STEP 09', 'STEP 10', 'STEP 16']);
});

test('valori predefiniti: sedici canali, quattro colori, motivo della tappa 0', () => {
  const { bpm, ritmo, strumenti, colori } = carica().fn.drumMachine.defaults;
  assert.equal(bpm, 120);
  assert.equal(ritmo.join(), '0,2,4,6,8,10,12,14');
  assert.equal(strumenti.length, 16);
  assert.equal(colori.length, 4);
});

test('un solo nome aggiunto a $.fn', () => {
  assert.deepEqual(Object.keys(carica().fn), ['each', 'drumMachine']);
});

test('un comando raggiunge tutti gli elementi e resta concatenabile', () => {
  const $ = carica();
  const { collezione, chiamate } = conMacchine($, 90, 140);
  assert.equal(collezione.drumMachine('avvia', 'x'), collezione);
  assert.deepEqual(chiamate.map((c) => c[0]), [90, 140]);
  assert.equal(chiamate[0][2][0], 'x');
});

test('una lettura risponde con il primo elemento e si ferma; una scrittura li tocca tutti', () => {
  const $ = carica();
  const { collezione, chiamate } = conMacchine($, 90, 140);
  assert.equal(collezione.drumMachine('tempo'), 90);
  assert.equal(chiamate.length, 1);
  assert.equal(collezione.drumMachine('tempo', 100), collezione);
  assert.equal(chiamate.length, 3);
});

test('comandi interni, inventati o ereditati da Object sono rifiutati', () => {
  const $ = carica();
  const { collezione, chiamate } = conMacchine($, 90);
  for (const nome of ['batti', 'suonaForte', 'toString']) {
    assert.throws(() => collezione.drumMachine(nome), new RegExp(nome));
  }
  assert.equal(chiamate.length, 0);
});

test('un comando prima della creazione dà un errore che lo dice', () => {
  const $ = carica();
  assert.throws(() => $([{}]).drumMachine('avvia'), /prima di creare/);
});

test('chiamare due volte il plugin non crea una seconda macchina', () => {
  const $ = carica();
  const { collezione, elementi } = conMacchine($, 90);
  const prima = $.data(elementi[0], 'drumMachine');
  assert.equal(collezione.drumMachine({ bpm: 200 }), collezione);
  assert.equal($.data(elementi[0], 'drumMachine'), prima);
});

test('style.css è quello della tappa 0, byte per byte', () => {
  assert.equal(leggi('style.css'), leggi('../../../step0_vanilla/step0_vanilla/style.css'));
});

test('nessuna risorsa dalla rete, e gli id non si ripetono', () => {
  for (const pagina of ['index.html', 'due-macchine.html']) {
    const html = leggi(pagina);
    for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      assert.doesNotMatch(url, /^(https?:)?\/\//);
      assert.ok(leggi(url).length > 0, url);
    }
    const id = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(id).size, id.length);
  }
});
