/* Un contesto i cui nodi accettano qualunque chiamata: serve a chi prova il tempo e non il suono. */
export function contestoMuto() {
  const nodo = (): object => new Proxy({}, {
    get: (_, nome) => (nome === 'gain' || nome === 'frequency' ? nodo() : nome === 'connect' ? (altro: object) => altro : () => {}),
    set: () => true,
  });
  return {
    currentTime: 0, sampleRate: 100, state: 'running', outputLatency: 0, destination: {},
    createGain: nodo, createDynamicsCompressor: nodo, createAnalyser: nodo, createOscillator: nodo,
    createBufferSource: nodo, createBiquadFilter: nodo,
    createBuffer: () => ({ getChannelData: () => new Float32Array(100) }),
  };
}
