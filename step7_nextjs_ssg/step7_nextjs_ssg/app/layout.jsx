/*
 * app/layout.jsx — Root Layout (Next.js App Router)
 *
 * Next.js App Router (introdotto in Next 13, stabile in Next 14)
 * usa una struttura di cartelle per definire routing e layout.
 * Questo file è il layout radice: wrappa ogni pagina dell'applicazione.
 *
 * RootLayout è un SERVER COMPONENT per default:
 * viene eseguito sul server, non include JavaScript nel bundle client,
 * e non può usare useState/useEffect/browser API.
 * Il suo scopo è definire la struttura HTML globale (<html>, <head>, <body>).
 *
 * I metadati (title, description) sono esportati come oggetto `metadata`
 * e Next.js li inietta nell'<head> al momento del build.
 */

import './globals.css';

export const metadata = {
  title:       'Drum Machine — Next.js SSG',
  description: 'Step 7: Static Site Generation e ISR con Next.js',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
