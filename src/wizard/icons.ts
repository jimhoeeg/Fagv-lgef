/* Streg-ikoner i samme enkle stil som vucv.dk's ikoner (24×24, stregfarve = tekstfarve).
   Egne tegninger – ingen eksterne ikonpakker. */
const P: Record<string, string> = {
  arrow: 'M3 12h17M14 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  lock: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  chat: 'M4 5h16v11H9l-5 4z',
  paedagog: 'M4 14h7v7H4zM13 14h7v7h-7zM8.5 4h7v7h-7z',
  sygeplejerske: 'M12 20s-8-4.5-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.5 12 20 12 20zM7 12h3l1.2-2.5 2 5 1.3-2.5H17',
  socialraadgiver: 'M3 4h12v9H8l-3 3v-3H3zM17 8h4v9h-2v3l-3-3h-5v-2',
  bioanalytiker: 'M9 3h6M10 3v14a2 2 0 0 0 4 0V3M10 11h4',
  radiograf: 'M4 4h16v16H4zM12 7v10M8.5 9.5h7M8 12.5h8M8.5 15.5h7',
  ergoterapeut: 'M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5.5a1.5 1.5 0 0 1 3 0V13c0 4.5-2.5 8-6.5 8-2.5 0-4-1.5-5.5-4l-2-3.5a1.5 1.5 0 0 1 2.6-1.5L8 14',
  laerer: 'M3 4h18v12H3zM8 21l4-5 4 5M7 8h6M7 11h9',
  politi: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  faengselsbetjent: 'M8 17a4 4 0 1 1 0-8 4 4 0 0 1 0 8zM12 13h9M18 13v3M21 13v3',
  universitet: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6',
  erhvervsakademi: 'M3 8h18v12H3zM9 8V5h6v3M3 13h18',
  eux_erhvervsuddannelse: 'M14.5 4a4.5 4.5 0 0 0 5.5 5.5L10 19.5a2.1 2.1 0 0 1-3-3L17 6.5A4.5 4.5 0 0 0 14.5 4z',
  hf_eksamen: 'M3 13c0-3.5 4-5.5 9-5.5s9 2 9 5.5v1.5H3zM3 14.5c3 2.5 15 2.5 18 0M12 7.5V6',
  faa_9_10_klasse: 'M5 3h10l4 4v14H5zM8 9h8M8 12.5h8M8 16h4',
  et_fag: 'M4 19V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14M8 7h8',
  forbedre_basis: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM14 7l3.5 3.5',
  ved_ikke: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
};

const NS = 'http://www.w3.org/2000/svg';

export function icon(name: string): SVGSVGElement | null {
  const d = P[name];
  if (!d) return null;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'i');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  svg.appendChild(path);
  return svg;
}
