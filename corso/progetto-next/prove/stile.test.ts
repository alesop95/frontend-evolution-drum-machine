// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import app from '../src/stile/app.css?raw';
import token from '../src/stile/macchina.css?raw';

/* Il contrasto si calcola, non si stima: luminanza relativa e rapporto come li definiscono le WCAG. */
function luminanza(rgb: string): number {
  const [r = 0, g = 0, b = 0] = (rgb.match(/\d+/g) ?? []).map((n) => {
    const c = Number(n) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrasto(a: string, b: string): number {
  const [x, y] = [luminanza(a), luminanza(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/* jsdom non ha un puntatore: :hover diventa la classe .sopra, che ha la stessa specificità. */
function stileDi(html: string, selettore: string, pseudo?: string): CSSStyleDeclaration {
  document.head.innerHTML = `<style>${(token + app).replaceAll(':hover', '.sopra')}</style>`;
  document.body.innerHTML = html;
  return getComputedStyle(document.querySelector(selettore)!, pseudo);
}
const pannello = 'rgb(58, 58, 58)';

describe('fogli di stile', () => {
  it('il bottone Silenzia premuto resta leggibile sotto il puntatore', () => {
    const s = stileDi('<button class="muto sopra" aria-pressed="true">M</button>', '.muto');
    expect(contrasto(s.color, s.backgroundColor)).toBeGreaterThanOrEqual(4.5);
  });

  it('il bordo dei comandi ha contrasto 3:1 sul pannello', () => {
    expect(contrasto(stileDi('<button>Annulla</button>', 'button').borderTopColor, pannello)).toBeGreaterThanOrEqual(3);
  });

  it('i collegamenti fra i ritmi si leggono sullo sfondo della pagina', () => {
    const sfondo = stileDi('<a href="/">Boom bap</a>', 'body').backgroundColor;
    expect(contrasto(stileDi('<a href="/">Boom bap</a>', 'a').color, sfondo)).toBeGreaterThanOrEqual(4.5);
  });

  it('il punto di un passo si distingue dal tasto, e acceso si distingue da spento', () => {
    const punto = (passo: number, intensita: number) =>
      stileDi(`<button class="passo" data-passo="${passo}" data-intensita="${intensita}"></button>`, '.passo', '::after');
    for (const passo of [0, 4, 8, 12]) {
      const tasto = stileDi(`<button class="passo" data-passo="${passo}"></button>`, '.passo').backgroundColor;
      // Il bordo del punto resta scuro anche da acceso: è ciò che lo stacca dal tasto rosso.
      expect(contrasto(punto(passo, 0).borderTopColor, tasto)).toBeGreaterThanOrEqual(3);
      expect(contrasto(punto(passo, 1).borderTopColor, tasto)).toBeGreaterThanOrEqual(3);
    }
    expect(contrasto(punto(0, 0).backgroundColor, punto(0, 1).backgroundColor)).toBeGreaterThanOrEqual(3);
  });

  it('lo scorrimento lascia libera la colonna fissa, che altrimenti copre il passo col focus', () => {
    const misure = (regola: RegExp) => [...app.matchAll(regola)].map((m) => Number(m[1]));
    const colonne = misure(/grid-template-columns: ([\d.]+)rem repeat\(16/g);
    const margini = misure(/scroll-padding-left: ([\d.]+)rem/g);
    expect(margini).toHaveLength(2);
    margini.forEach((m, i) => expect(m).toBeGreaterThan(colonne[i]!));
  });
});
