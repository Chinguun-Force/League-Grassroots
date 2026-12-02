// Date/time formatting. `mn-MN` in Intl prints months as Roman numerals (XII/02), so build "12/02 22:30" ourselves.
const TZ = 'Asia/Ulaanbaatar';
const parts = (d: Date | string, tz = TZ) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz })
      .formatToParts(new Date(d)).map((x) => [x.type, x.value]),
  );
  return { y: p.year, m: p.month, d: p.day, hh: p.hour === '24' ? '00' : p.hour, mm: p.minute };
};
export const fmtDay = (d: Date | string) => { const p = parts(d); return `${p.m}/${p.d}`; };
export const fmtTime = (d: Date | string) => { const p = parts(d); return `${p.hh}:${p.mm}`; };
export const fmtDayTime = (d: Date | string) => `${fmtDay(d)} ${fmtTime(d)}`;
export const fmtDateTime = (d: Date | string) => { const p = parts(d); return `${p.y}-${p.m}-${p.d} ${p.hh}:${p.mm}`; };
