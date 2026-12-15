export function nextCronTime(expression:string,timeZone:string,afterMs:number):number;
export function nextScheduleTime(schedule:{kind:"cron"|"interval";expression:string;timeZone:string},afterMs:number):number;
