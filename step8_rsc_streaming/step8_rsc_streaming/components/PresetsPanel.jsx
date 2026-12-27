/*
 * components/PresetsPanel.jsx — Server Component
 *
 * NON ha 'use client'. È un Server Component per default.
 * Il suo codice non è mai inviato al browser.
 * Riceve i preset già fetchati da page.jsx e li renderizza in HTML.
 *
 * Ma come fa il click sul preset a funzionare se questo componente
 * non ha JavaScript? La risposta è nella prop onSelectPreset:
 * i Server Components non possono registrare event listener propri,
 * ma possono passare elementi JSX come figli ('children') al Client
 * Component che li riceve. DrumMachineClient avvolge i pulsanti
 * in un contesto dove conosce la callback.
 *
 * In alternativa, per pulsanti con azioni, si usa un piccolo
 * Client Component wrapper attorno al pulsante stesso.
 */

import PresetButton from './PresetButton.jsx';

export default function PresetsPanel({ presets }) {
  return (
    <div className="preset-bar">
      <span className="ctrl-label">Preset:</span>
      {presets.map(p => (
        /*
         * PresetButton è un Client Component ('use client') per gestire onClick.
         * È piccolo: solo il bottone + il suo handler.
         * PresetsPanel (Server) non sa nulla di onClick — delega al Client.
         */
        <PresetButton key={p.name} name={p.name} pattern={p.pattern}/>
      ))}
    </div>
  );
}
