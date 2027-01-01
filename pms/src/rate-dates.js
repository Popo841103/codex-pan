// Date.parse alone rolls e.g. February 30 into March. Check the source day
// before converting an operation instant to the hotel's local day.
export function validRateDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000'))return false;
 const time=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value;
}
function validRateInstant(value){
 // A zone-free time would depend on the workstation's timezone.
 return typeof value==='string'&&validRateDate(value.slice(0,10))&&
   /^T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)$/i.test(value.slice(10))&&
   Number.isFinite(Date.parse(value));
}

// The grouped log, recent changes, table and CSV all use the same clock.
// Reuse the formatter even when exporting thousands of individual nights.
const operationClock=new Intl.DateTimeFormat('en-CA',{
 timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit',
 hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
});
const unknownStamp=Object.freeze({day:'',ms:-Infinity,text:'—'});
export function rateOperationStamp(at){
 if(!validRateInstant(at))return unknownStamp;
 const ms=Date.parse(at);
 const parts=Object.fromEntries(operationClock.formatToParts(ms).map(p=>[p.type,p.value]));
 const day=parts.year.padStart(4,'0')+'-'+parts.month+'-'+parts.day;
 if(!validRateDate(day))return unknownStamp;
 return {day,ms,text:day+' '+parts.hour+':'+parts.minute+':'+parts.second};
}

// Inclusive pricing dates; ISO weekday Monday=1, Sunday=7. No inventory mutation.
export function rateDates(ranges,weekdays){
 const fail=()=>{throw new Error('rate_dates');};
 const parse=s=>{if(!validRateDate(s))fail();return Date.parse(s+'T00:00:00Z');};
 if(!Array.isArray(ranges)||!ranges.length||ranges.length>20||!Array.isArray(weekdays)||!weekdays.length||weekdays.some(n=>!Number.isInteger(n)||n<1||n>7))fail();
 const days=new Set(),selected=new Set(weekdays);let scanned=0;
 for(const r of ranges){if(!r)fail();const from=parse(r.from),to=parse(r.to);if(to<from||(to-from)/86400000>=730)fail();for(let n=from;n<=to;n+=86400000){if(++scanned>14600)fail();const date=new Date(n);if(selected.has(date.getUTCDay()||7))days.add(date.toISOString().slice(0,10));}}
 if(days.size>730)fail();return [...days].sort();
}
