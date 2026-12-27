/*
 * components/BuildInfo.jsx — Server Component
 * Visualizza informazioni sul build. Zero JavaScript nel bundle client.
 * Questo è l'esempio più chiaro del vantaggio RSC:
 * un componente che mostra solo dati statici non ha MOTIVO di
 * avere JavaScript nel browser — con RSC non lo ha.
 */
export default function BuildInfo({ info }) {
  return (
    <div className="build-badge">
      RSC Streaming · v{info.version} · {info.timestamp.slice(0,19).replace('T',' ')} UTC
    </div>
  );
}
