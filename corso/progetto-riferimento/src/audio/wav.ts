const INTESTAZIONE = 44;
const BYTE_PER_CAMPIONE = 2;

/* WAV mono a 16 bit: 44 byte di intestazione, poi i campioni. Tutti i numeri sono little-endian. */
export function scriviWav(campioni: Float32Array, frequenza: number): ArrayBuffer {
  const dati = campioni.length * BYTE_PER_CAMPIONE;
  const file = new ArrayBuffer(INTESTAZIONE + dati);
  const vista = new DataView(file);
  const testo = (posizione: number, sigla: string) =>
    [...sigla].forEach((c, i) => vista.setUint8(posizione + i, c.charCodeAt(0)));

  testo(0, 'RIFF');
  vista.setUint32(4, INTESTAZIONE - 8 + dati, true); // quanto segue questo campo
  testo(8, 'WAVE');
  testo(12, 'fmt ');
  vista.setUint32(16, 16, true); // lunghezza del blocco fmt
  vista.setUint16(20, 1, true); // PCM, cioè campioni interi non compressi
  vista.setUint16(22, 1, true); // un canale
  vista.setUint32(24, frequenza, true);
  vista.setUint32(28, frequenza * BYTE_PER_CAMPIONE, true); // byte al secondo
  vista.setUint16(32, BYTE_PER_CAMPIONE, true); // byte per istante, tutti i canali
  vista.setUint16(34, 8 * BYTE_PER_CAMPIONE, true);
  testo(36, 'data');
  vista.setUint32(40, dati, true);

  campioni.forEach((valore, i) => {
    // setInt16 tiene i 16 bit bassi: senza limite 1,01 diventerebbe un valore molto negativo, uno schiocco.
    const limitato = Math.max(-1, Math.min(1, valore));
    vista.setInt16(INTESTAZIONE + i * BYTE_PER_CAMPIONE, Math.round(limitato * 32767), true);
  });
  return file;
}
