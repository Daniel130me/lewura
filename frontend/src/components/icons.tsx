// Icon set — inner SVG markup extracted byte-identical from the
// prototype's icon map (I). Rendered like the prototype's ic() helper.
const ICONS: Record<string, string> = {
  home: "<path d='M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'/>",
  car: "<path d='M5 17H3v-5l2-5h14l2 5v5h-2M3 12h18'/><circle cx='7.5' cy='17' r='1.8'/><circle cx='16.5' cy='17' r='1.8'/>",
  shield: "<path d='M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4'/>",
  utensils: "<path d='M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2 1-3.5 4-3.5 8H17'/>",
  sparkles: "<path d='M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z'/>",
  plane: "<path d='M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z'/>",
  key: "<circle cx='7.5' cy='15.5' r='4'/><path d='M10.5 12.5 21 2m-4 4 3 3m-6-1 2 2'/>",
  waves: "<path d='M2 8c2 0 2-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2M2 14c2 0 2-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2M2 20c2 0 2-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2'/>",
  heart: "<path d='M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z'/>",
  search: "<circle cx='11' cy='11' r='7'/><path d='m20 20-3.5-3.5'/>",
  bed: "<path d='M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5'/><circle cx='7' cy='11' r='1.5'/>",
  bath: "<path d='M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM6 12V6a2 2 0 0 1 3.5-1.3M7 19l-1 2M17 19l1 2'/>",
  users: "<circle cx='9' cy='8' r='3.5'/><path d='M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.2.6 3.5 2.6 3.5 6'/>",
  pin: "<path d='M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z'/><circle cx='12' cy='9.5' r='2.5'/>",
  star: "<path d='m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'/>",
  globe: "<circle cx='12' cy='12' r='9'/><path d='M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'/>",
  card: "<rect x='3' y='5' width='18' height='14' rx='2'/><path d='M3 10h18'/>",
  chat: "<path d='M21 12a8 8 0 0 1-11.7 7L4 20l1-4.5A8 8 0 1 1 21 12z'/>",
  check: "<path d='m5 12 5 5 9-10'/>",
  cal: "<rect x='4' y='5' width='16' height='15' rx='2'/><path d='M4 10h16M9 3v4M15 3v4'/>",
  user: "<circle cx='12' cy='8' r='4'/><path d='M4 21c0-4 4-6 8-6s8 2 8 6'/>",
  pause: "<path d='M8 5v14M16 5v14'/>",
  play: "<path d='M7 5v14l11-7z'/>",
  wifi: "<path d='M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0M12 20h.01'/>",
  zap: "<path d='M13 3 5 14h6l-1 7 8-11h-6z'/>",
  share: "<path d='M12 15V3M7 8l5-5 5 5M5 13v7h14v-7'/>",
  snow: "<path d='M12 2v20M4.9 7l14.2 10M19.1 7 4.9 17M9 4l3 2 3-2M9 20l3-2 3 2'/>",
  flame: "<path d='M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z'/>",
  tv: "<rect x='3' y='5' width='18' height='12' rx='2'/><path d='M8 21h8M12 17v4'/>",
  laptop: "<rect x='5' y='5' width='14' height='10' rx='1.5'/><path d='M3 19h18'/>",
  sun: "<circle cx='12' cy='12' r='4'/><path d='M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'/>",
  lift: "<rect x='5' y='3' width='14' height='18' rx='2'/><path d='m9 10 3-3 3 3M9 14l3 3 3-3'/>",
  fridge: "<rect x='6' y='2' width='12' height='20' rx='2'/><path d='M6 10h12M9 6v2M9 13v3'/>",
  drop: "<path d='M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z'/>",
  sofa: "<path d='M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM6 18v2M18 18v2'/>",
  speaker: "<path d='M11 5 6 9H3v6h3l5 4zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12'/>",
  wardrobe: "<rect x='4' y='3' width='16' height='18' rx='1.5'/><path d='M12 3v18M9 12v2M15 12v2'/>",
  nhome: "<path d='M5 10.5 12 4l7 6.5V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z'/><circle cx='12' cy='14.5' r='.8'/>",
  nlist: "<path d='M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z'/><path d='M9 8h6M9 12h6M9 16h4'/>",
  nroad: "<path d='M7 21l3-13M17 21l-3-13M12 12v2M12 17v2'/><path d='M15 3a3 3 0 0 0-3 3c0 2.5 3 5 3 5s3-2.5 3-5a3 3 0 0 0-3-3z'/>",
  nchat: "<path d='M6 5h12a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-6l-4 3v-3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z'/><path d='M8 10h8M8 13h5'/>",
  nuser: "<circle cx='12' cy='8' r='3.5'/><path d='M5 20c0-3 3-5 7-5s7 2 7 5z'/>",
  lock: "<rect x='5' y='11' width='14' height='9' rx='2'/><path d='M8 11V8a4 4 0 0 1 8 0v3'/>",
  bank: "<path d='M3 10 12 4l9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18'/>",
  send: "<path d='M21 3 10 14M21 3l-7 18-4-7-7-4z'/>",
  help: "<circle cx='12' cy='12' r='9'/><path d='M9.5 9.5a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5M12 17h.01'/>",
  filt: "<path d='M4 6h16M7 12h10M10 18h4'/>",
  x: "<path d='M6 6l12 12M18 6 6 18'/>",
  dash: "<rect x='3' y='3' width='7' height='7' rx='1.5'/><rect x='14' y='3' width='7' height='7' rx='1.5'/><rect x='3' y='14' width='7' height='7' rx='1.5'/><rect x='14' y='14' width='7' height='7' rx='1.5'/>",
  plus: "<rect x='4' y='4' width='16' height='16' rx='3'/><path d='M12 8v8M8 12h8'/>",
  eye: "<path d='M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z'/><circle cx='12' cy='12' r='3'/>",
  eyeoff: "<path d='M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6A17 17 0 0 0 2 12s4 7 10 7a10 10 0 0 0 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2'/>",
  bell: "<path d='M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6zM10 19a2 2 0 0 0 4 0'/>",
  trend: "<path d='M3 17l6-6 4 4 8-8M15 7h6v6'/>",
  cal2: "<rect x='3' y='5' width='18' height='16' rx='2'/><path d='M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2'/>",
  out: "<path d='M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9'/>",
  pad: "<rect x='2.5' y='7.5' width='19' height='9.5' rx='4.75'/><path d='M7 10.5v3.5M5.2 12.2h3.6M15.5 11h.01M18 13.5h.01'/>",
  wash: "<rect x='4' y='3' width='16' height='18' rx='2'/><circle cx='12' cy='13.5' r='4'/><path d='M7 6.5h3'/>",
  camera: "<path d='M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z'/><circle cx='12' cy='13' r='3.5'/>",
  file: "<path d='M6 3h8l4 4v14H6z'/><path d='M14 3v4h4M9 13h6M9 16.5h6'/>",
  bulb: "<path d='M9 18h6M10 21h4M12 3a6 6 0 0 1 3.5 10.9c-.6.5-.9 1.2-1 1.9h-5c-.1-.7-.4-1.4-1-1.9A6 6 0 0 1 12 3z'/>",
  apple: "<path d='M16.6 12.7c0-2 1.6-3 1.7-3.1-.9-1.3-2.3-1.5-2.8-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.3 0-2.6.8-3.3 2-1.4 2.4-.4 6 1 8 .7 1 1.5 2.1 2.5 2 1 0 1.4-.6 2.6-.6s1.6.6 2.6.6c1.1 0 1.8-1 2.4-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-2.2-.8-2.2-3zM14.4 6.6c.5-.7.9-1.6.8-2.6-.8 0-1.8.6-2.3 1.3-.5.6-1 1.6-.8 2.5.9.1 1.8-.5 2.3-1.2z'/>",
  // Not in the prototype's map (it rendered these inline) — added for the
  // account dropdown and mobile menu, same stroke style.
  chev: "<path d='M6 9l6 6 6-6'/>",
  menu: "<path d='M4 7h16M4 12h16M4 17h16'/>",
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      className="i"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: ICONS[name] ?? '' }}
      aria-hidden
    />
  );
}
