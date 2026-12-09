export function localTimestamp(date:Date) {
  const offset=-date.getTimezoneOffset()
  const local=new Date(date.getTime()+offset*60_000).toISOString().slice(0,-1)
  const hours=String(Math.floor(Math.abs(offset)/60)).padStart(2,'0')
  const minutes=String(Math.abs(offset)%60).padStart(2,'0')
  return `${local}${offset>=0?'+':'-'}${hours}:${minutes}`
}
