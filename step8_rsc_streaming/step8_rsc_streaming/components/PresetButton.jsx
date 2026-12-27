'use client';
/*
 * components/PresetButton.jsx — Client Component minimo
 *
 * Questo è il pattern "foglia client" (client leaf):
 * si spinge la direttiva 'use client' il più in basso possibile
 * nell'albero dei componenti. Solo il bottone ha JavaScript;
 * tutto il contenitore (PresetsPanel) rimane Server Component.
 *
 * Il click usa un Custom Event per comunicare con DrumMachineClient
 * senza prop drilling attraverso il confine server/client.
 * In un'app con state manager (Zustand, Redux) si userebbe il store.
 */
export default function PresetButton({ name, pattern }) {
  const handleClick = () => {
    window.dispatchEvent(new CustomEvent('load-preset', { detail: pattern }));
  };
  return (
    <button className="preset-btn" onClick={handleClick}>
      {name}
    </button>
  );
}
