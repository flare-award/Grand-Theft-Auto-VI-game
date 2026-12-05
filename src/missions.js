import { distance } from './logic.js';
import { CINEMATIC_DURATION } from './cutscenes.js';
export const MISSION_START = { x: 0, z: -45 };
export const MISSIONS = [
  { title:'ПЕРВАЯ ПОЕЗДКА', subtitle:'Город просыпается. Пора узнать его улицы.', limit:180, reward:800,
    stages:[{text:'Сядь в машину и доезжай до набережной', point:{x:135,z:0}, vehicle:'car'}, {text:'Остановись у северной площади',point:{x:135,z:-90},vehicle:'car'}]},
  { title:'БЛЕСК ВИТРИН', subtitle:'Самые дорогие камни всегда под охраной.', limit:240, reward:1200,
    stages:[{text:'Войди в ювелирный магазин',point:{x:22.5,z:9.5}, kind:'inside'}, {text:'Забери драгоценности у витрины',point:{x:22.5,z:9.5},kind:'loot'}, {text:'Покинь магазин',point:{x:22.5,z:9.5},kind:'outside'}]},
  { title:'НОЧНОЙ МАРШРУТ', subtitle:'Быстрый водитель нужен каждой команде.', limit:150, reward:1500,
    stages:[{text:'На машине доберись через мост в новый район',point:{x:450,z:90},vehicle:'car'}, {text:'Доставь машину к парку',point:{x:0,z:45},vehicle:'car'}]},
  { title:'ВЫШЕ НЕОНА', subtitle:'Последняя точка маршрута — над городом.', limit:240, reward:2500,
    stages:[{text:'Сядь в вертолёт и взлети',point:{x:-135,z:-135},kind:'takeoff'}, {text:'Долетай до площади',point:{x:90,z:90},kind:'fly'}, {text:'Вернись и приземлись на площадке',point:{x:-135,z:-135},kind:'land'}]}
];
export class MissionManager {
  constructor(){this.index=0;this.state='idle';this.stage=0;this.elapsed=0;this.skip=0;this.time=0;this.initialLoot=0;}
  get mission(){return MISSIONS[this.index]||null;}
  get goal(){return this.mission?.stages[this.stage]||null;}
  start(loot){if(this.state!=='idle'||!this.mission)return false;this.state='intro';this.stage=0;this.elapsed=0;this.skip=0;this.time=this.mission.limit;this.initialLoot=loot;return true;}
  cancel(){if(this.state==='idle')return false;this.state='idle';this.stage=0;this.skip=0;return true;}
  update(dt,skip,context){
    if(this.state==='intro'){this.elapsed+=dt;this.skip=skip?Math.min(5,this.skip+dt):0;if(this.skip>=5||this.elapsed>=CINEMATIC_DURATION){this.state='active';return 'started';}return null;}
    if(this.state!=='active')return null;
    this.time=Math.max(0,this.time-dt);if(this.time===0){this.cancel();return 'failed';}
    const goal=this.goal,near=distance(context.position,goal.point)<9;let done=false;
    if(goal.kind==='inside')done=context.room==='shop';
    else if(goal.kind==='outside')done=!context.inside;
    else if(goal.kind==='loot')done=context.loot<this.initialLoot;
    else if(goal.kind==='takeoff')done=context.heli&&context.altitude>8;
    else if(goal.kind==='fly')done=context.heli&&near&&context.altitude>8;
    else if(goal.kind==='land')done=context.heli&&near&&context.altitude<2;
    else done=near&&(!goal.vehicle||context.car);
    if(!done)return null;this.stage++;
    if(this.stage>=this.mission.stages.length){const reward=this.mission.reward;this.index++;this.state='idle';return {complete:true,reward,finished:this.index>=MISSIONS.length};}
    return 'stage';
  }
}
