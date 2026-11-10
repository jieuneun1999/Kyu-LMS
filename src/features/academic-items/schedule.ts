export function manilaDay(date:Date):string {
  return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Manila",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
}
export function calendarDay(date:Date):string {
  return String(date.getFullYear()).padStart(4,"0")+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
}
export function manilaCalendarDate(now:Date):Date {
  const [year,month,day]=manilaDay(now).split("-").map(Number);
  return new Date(year,month-1,day,12);
}
export function manilaWeek(now:Date):string[] {
  const date=new Date(manilaDay(now)+"T12:00:00Z");
  date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));
  return Array.from({length:7},(_,index)=>{const day=new Date(date);day.setUTCDate(day.getUTCDate()+index);return day.toISOString().slice(0,10);});
}
export function academicDate(date:Date,options:Intl.DateTimeFormatOptions):string {
  return new Intl.DateTimeFormat("en-PH",{...options,timeZone:"Asia/Manila"}).format(date);
}
