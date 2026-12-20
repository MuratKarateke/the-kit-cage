export function isValidDate(value: unknown): value is string {
  if(typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  const [,y,m,d,h,min,s] = match;
  const year=Number(y), month=Number(m), day=Number(d);
  const leap=year%4===0 && (year%100!==0 || year%400===0);
  const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  return year>=1900 && month>=1 && month<=12 && day>=1 && day<=days[month-1] && Number(h)<24 && Number(min)<60 && Number(s??0)<60;
}
