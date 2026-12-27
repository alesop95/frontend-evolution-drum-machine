// Le sedici macchine, in ordine storico: unica fonte per la vetrina e per il server locale.
// cartella: dove sta la versione che funziona, dalla cartella del progetto.
// daFile: la pagina si apre anche con un doppio clic, senza server.
// sorgenti: dove sta il codice, quando la cartella che funziona contiene solo il risultato della build.
// gesto: dove si legge il codice che accende un passo. Il testo viene estratto dal file a ogni costruzione.
export const MACCHINE = [
  {
    id: '0', nome: 'Vanilla', epoca: '2008-2012', cartella: 'step0_vanilla/step0_vanilla', daFile: true, moduli: [1, 2, 3, 4],
    novita: 'HTML, CSS e un solo script. Il gestore cambia una variabile globale e poi ridisegna tutto a mano.',
    gesto: { file: 'step0_vanilla/step0_vanilla/script.js', da: '  // Modify model\n', righe: 11 },
  },
  {
    id: 'A', nome: 'jQuery', ponte: 'a-jquery', epoca: '2006-2012', cartella: 'corso/tappe-ponte/a-jquery', daFile: true, moduli: [23],
    novita: 'Una sola interfaccia per tutti i browser: collezioni, catene, eventi delegati, plugin. Lo stato finisce nel DOM.',
    gesto: { file: 'corso/tappe-ponte/a-jquery/js/jquery.drummachine.js', da: "      $punto = this.$punti.eq(passo).toggleClass('clicked');\n", righe: 5 },
  },
  {
    id: '1', nome: 'Module pattern', epoca: '2010-2013', cartella: 'corso/tappe-riparate/step1_module_pattern', daFile: true, moduli: [5],
    novita: 'Una funzione eseguita subito nasconde lo stato. Fuori si vedono solo le operazioni previste.',
    gesto: { file: 'corso/tappe-riparate/step1_module_pattern/script.js', da: '    toggleStep: function(index) {\n', righe: 3 },
  },
  {
    id: '2', nome: 'AMD con RequireJS', epoca: '2011-2014', cartella: 'step2_amd_requirejs/step2_amd_requirejs', daFile: true, moduli: [6],
    novita: 'Ogni file dichiara da chi dipende, e un caricatore nel browser calcola l\'ordine.',
    gesto: { file: 'step2_amd_requirejs/step2_amd_requirejs/js/modules/model.js', da: '    toggleStep: function(i) {\n', righe: 3 },
  },
  {
    id: '3', nome: 'CommonJS con Browserify', epoca: '2013-2015', cartella: 'corso/tappe-riparate/step3_commonjs_browserify', daFile: true, moduli: [7],
    novita: 'Lo stesso modulo gira in Node e nel browser. Il grafo si risolve prima di pubblicare, in un file solo.',
    gesto: { file: 'corso/tappe-riparate/step3_commonjs_browserify/src/modules/model.js', da: '  toggleStep: function(i) {\n', righe: 3 },
  },
  {
    id: 'B', nome: 'Backbone', ponte: 'b-backbone', epoca: '2010-2014', cartella: 'corso/tappe-ponte/b-backbone', daFile: true, moduli: [24],
    novita: 'I modelli annunciano i propri cambiamenti e ogni vista aggiorna solo sé stessa.',
    gesto: { file: 'corso/tappe-ponte/b-backbone/js/viste.js', da: "    events: { 'click': 'tocca' },\n", righe: 6 },
  },
  {
    id: '4', nome: 'Moduli ES con Webpack', epoca: '2015-2017', cartella: 'corso/tappe-riparate/step4_webpack_es6', daFile: true, moduli: [8],
    novita: 'I moduli e le classi entrano nel linguaggio. Gli errori di importazione si vedono prima di pubblicare.',
    gesto: { file: 'corso/tappe-riparate/step4_webpack_es6/src/modules/model.js', da: '  toggleStep(i) {\n', righe: 3 },
  },
  {
    id: 'C', nome: 'React a classi e Redux', ponte: 'c-redux', epoca: '2015-2018', cartella: 'corso/tappe-ponte/c-redux/dist', daFile: true, moduli: [25],
    novita: 'Un solo stato, cambiato solo da azioni descritte come dati. La vista è una funzione dello stato.',
    gesto: { file: 'corso/tappe-ponte/c-redux/src/riduttori/ritmo.js', da: '    case COMMUTA_PASSO:\n', righe: 5 },
  },
  {
    id: '5', nome: 'React con gli hook', epoca: '2016-2019', cartella: 'corso/vetrina/5', sorgenti: 'step5_react_csr/step5_react_csr', moduli: [9, 10],
    novita: 'Lo stato vive nei componenti e la logica si riusa come funzione. Il browser costruisce tutta la pagina.',
    gesto: { file: 'step5_react_csr/step5_react_csr/src/hooks/useSequencer.js', da: '    setSteps(prev => {\n      const next = [...prev];\n      next[i] = !next[i];', righe: 5 },
  },
  {
    id: '6', nome: 'React sul server', epoca: '2017-2020', cartella: 'corso/vetrina/6', sorgenti: 'corso/tappe-riparate/step6_react_ssr', moduli: [11],
    novita: 'Il server consegna HTML già completo e il browser lo riprende. Il gesto non cambia: cambia dove nasce la pagina.',
    nota: 'La console segnala tre errori di hydration: è un difetto della tappa originale, che il modulo 11 spiega e corregge. Qui l\'HTML è quello di una sola chiamata al server, salvata su file.',
    gesto: { file: 'corso/tappe-riparate/step6_react_ssr/src/hooks/useSequencer.js', da: '  const toggleStep ', righe: 1 },
  },
  {
    id: '7', nome: 'Generazione statica', epoca: '2020-2022', cartella: 'corso/vetrina/7', sorgenti: 'step7_nextjs_ssg/step7_nextjs_ssg', moduli: [12],
    novita: 'La pagina si produce una volta sola, durante la build, e si serve come file.',
    gesto: { file: 'step7_nextjs_ssg/step7_nextjs_ssg/components/DrumMachineClient.jsx', da: '  const toggleStep ', righe: 1 },
  },
  {
    id: '8', nome: 'Componenti server', epoca: '2023-2026', cartella: 'corso/vetrina/8', sorgenti: 'step8_rsc_streaming/step8_rsc_streaming', moduli: [13],
    novita: 'Parte dei componenti gira solo sul server e non invia codice al browser. Il gesto resta nel componente client.',
    nota: 'Questa copia è prerenderizzata: lo streaming si vede solo con il server della tappa.',
    gesto: { file: 'step8_rsc_streaming/step8_rsc_streaming/components/DrumMachineClient.jsx', da: '  const toggleStep=useCallback', righe: 1 },
  },
  {
    id: 'D', nome: 'Segnali con Svelte 5', ponte: 'd-segnali', epoca: '2019-2026', cartella: 'corso/tappe-ponte/d-segnali/dist', daFile: true, moduli: [26],
    novita: 'Lo stato sa chi lo legge: un clic aggiorna solo il nodo interessato, senza confrontare due descrizioni.',
    gesto: { file: 'corso/tappe-ponte/d-segnali/src/macchina.svelte.js', da: '  alternaPasso(indice) {\n', righe: 5 },
  },
  {
    id: '9', nome: 'Client contemporaneo', epoca: '2026', cartella: 'step9_react_vite_ts/dist', moduli: [14, 15, 16, 17], alta: true,
    novita: 'TypeScript, regole pure, motore audio fuori da React, prove e accessibilità. Ogni strumento ha i propri sedici passi.',
    gesto: { file: 'step9_react_vite_ts/src/dominio/riduttore.ts', da: "    case 'passo/cicla':\n", righe: 6 },
  },
  {
    id: '10', nome: 'Client e server', epoca: '2026', esterna: 'http://localhost:3009/', foto: 'tappa-10.png', sorgenti: 'step10_fullstack', moduli: [18, 19, 20, 21],
    novita: 'La regola è quella della tappa 9. Attorno ci sono API, database, conflitti fra versioni ed errori di rete.',
    gesto: { file: 'step10_fullstack/src/dominio/riduttore.ts', da: "    case 'passo/cicla':\n", righe: 6 },
  },
  {
    id: 'E', nome: 'Piattaforma nativa', ponte: 'e-piattaforma', epoca: '2026', cartella: 'corso/tappe-ponte/e-piattaforma', moduli: [27],
    novita: 'Di nuovo HTML, CSS e JavaScript senza build: il linguaggio e il browser hanno assorbito molto di ciò che serviva importare.',
    gesto: { file: 'corso/tappe-ponte/e-piattaforma/js/elemento.js', da: "    this.#trova('#bar', HTMLElement).addEventListener('click'", righe: 6 },
  },
];
