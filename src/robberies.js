// Replenishment is measured in active play time, not wall clock time or time in menus.
export const RESTOCK_SECONDS = 180;
export const GALLERY_PANEL = Object.freeze({x:812,z:35});
export const PANEL_SECONDS = 6;
export const GALLERY_ALARM_SECONDS = 50;
export const PREPARED_ALARM_SECONDS = 80;

export function restockTimer(value, empty) {
  if(!empty)return 0;
  return Number.isFinite(value) && value>0 ? Math.min(value,RESTOCK_SECONDS) : RESTOCK_SECONDS;
}
export function advanceRestock(seconds, dt, eligible) {
  if(!eligible || !Number.isFinite(dt) || dt<=0)return seconds;
  return Math.max(0,seconds-dt);
}
export function robberyAlarm(prepared){return prepared?PREPARED_ALARM_SECONDS:GALLERY_ALARM_SECONDS;}
