/*
 * webpack.config.js
 *
 * Webpack legge questo file come specifica del processo di build.
 * Confronto con Browserify (Step 3):
 *
 *   Browserify: uno strumento da riga di comando, nessun file di config.
 *               Produce un solo bundle, senza ottimizzazioni.
 *
 *   Webpack:    un sistema di build configurabile. Ogni tipo di file
 *               passa attraverso un "loader" che lo trasforma.
 *               babel-loader compila ES6+ → ES5 e permette a Webpack
 *               di processare la sintassi import/export nativa.
 *
 * Il campo "entry" indica il punto di partenza del grafo dei moduli.
 * Il campo "output" indica dove scrivere il bundle risultante.
 * Il campo "module.rules" definisce i loader per tipo di file.
 *
 * In modalità development (npm run dev) Webpack avvia un server locale
 * con Hot Module Replacement: le modifiche al sorgente si riflettono
 * nel browser senza ricaricare la pagina — il limite principale di
 * Browserify + watchify era esattamente questo.
 */
const path = require('path');

module.exports = {
  entry: './src/index.js',

  output: {
    filename: 'bundle.js',
    path:     path.resolve(__dirname, 'dist'),
    clean:    true
  },

  module: {
    rules: [
      {
        test:    /\.js$/,
        exclude: /node_modules/,
        use: {
          loader:  'babel-loader',
          options: {
            presets: [
              ['@babel/preset-env', {
                /*
                 * targets definisce i browser da supportare.
                 * Babel compila solo le feature ES6+ non supportate
                 * da quei browser — nessuna trasformazione inutile.
                 */
                targets: '> 0.5%, last 2 versions, not dead'
              }]
            ]
          }
        }
      }
    ]
  },

  devServer: {
    /* Riparazione: i sorgenti non sono osservati come file statici e il bundle
     * in memoria sta all'indirizzo che index.html richiede. */
    static: { directory: './', watch: false },
    devMiddleware: { publicPath: '/dist/' },
    port:    8080,
    hot:     true   /* Hot Module Replacement abilitato */
  }
};
