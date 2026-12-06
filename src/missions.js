import { distance } from './logic.js';
import { CINEMATIC_DURATION } from './cutscenes.js';

export const MISSION_START = Object.freeze({ x: 0, z: -45 });
// All meeting points are on sidewalks; the scripted people are non-combat actors.
export const MISSIONS = [
  { title:'ПЕРВАЯ ПОЕЗДКА', subtitle:'Лея ищет человека, которому можно доверить маршрут.', limit:360, reward:800, contact:'ЛЕЯ',
    introLine:'ЛЕЯ: Без шума. Сначала просто познакомимся с городом.',
    stages:[
      {kind:'enterCar',text:'Сядь в любую легковую машину',point:{x:-5,z:-40}, dialogue:'ЛЕЯ: Возьми машину. Марк проверит, насколько хорошо ты водишь.'},
      {kind:'park',text:'Остановись у набережной',point:{x:135,z:0},dialogue:'ЛЕЯ: Встретимся у набережной. Там нас не услышат.'},
      {kind:'action',actor:'ЛЕЯ',text:'Выйди и поговори с Леей у набережной',point:{x:143,z:0},dialogue:'ЛЕЯ: В витрине лежит не только камень. Марку нужен номер поставки.'},
      {kind:'park',carry:true,text:'Отвези записку к северной площади',point:{x:135,z:-90},dialogue:'ЛЕЯ: Передай записку Марку. Он знает, когда магазин остаётся без охраны.'},
      {kind:'action',actor:'МАРК',carry:true,text:'Выйди и передай записку Марку',point:{x:143,z:-90},dialogue:'МАРК: Получил. На накладной стоит печать порта. Это наш первый след.'}
    ],endLine:'МАРК: Хорошая поездка. Передай Лее: витрина готова к проверке.'},
  { title:'БЛЕСК ВИТРИН', subtitle:'За дорогой витриной спрятана накладная из порта.', limit:360, reward:1200, contact:'ЛЕЯ',
    introLine:'ЛЕЯ: Марк нашёл накладную в ювелирном. Нам нужны доказательства.',
    stages:[
      {kind:'inside',text:'Войди в ювелирный магазин',point:{x:22.5,z:9.5},dialogue:'ЛЕЯ: Зайди спокойно. Как только начнёшь, сработает таймер охраны.'},
      {kind:'loot',text:'Забери две порции из витрины',point:{x:22.5,z:9.5},interiorPoint:{x:700,z:-5},dialogue:'ЛЕЯ: Среди камней конверт. Забери хотя бы две порции — потом уходи.'},
      {kind:'outside',carry:true,text:'Покинь ювелирный магазин',point:{x:22.5,z:9.5},dialogue:'ЛЕЯ: Есть. Не задерживайся у двери: полиция уже может быть в пути.'},
      {kind:'action',actor:'ЛЕЯ',carry:true,text:'Передай добычу Лее у бульвара',point:{x:-37,z:-45},dialogue:'ЛЕЯ: В накладной указан восточный район. Похоже, груз ещё в городе.'}
    ],endLine:'ЛЕЯ: Доказательство у нас. Теперь нужно найти того, кто примет копию.'},
  { title:'НОЧНОЙ МАРШРУТ', subtitle:'Копию накладной нужно доставить через мост.', limit:480, reward:1500, contact:'МАРК',
    introLine:'МАРК: У меня есть копия. Уведём её из центра, пока нас ищут.',
    stages:[
      {kind:'action',actor:'МАРК',text:'Забери пакет у Марка на бульваре',point:{x:-82,z:0},dialogue:'МАРК: Держи копию. Не обязательно ехать быстро — главное, довезти.'},
      {kind:'enterCar',carry:true,text:'Сядь в любую легковую машину',point:{x:-90,z:0},dialogue:'МАРК: Через мост проще всего на машине. На другом берегу тебя ждут.'},
      {kind:'drive',carry:true,text:'Проедь по мосту в восточный район',point:{x:320,z:0},dialogue:'ЛЕЯ: Вижу тебя на мосту. Продолжай к южному перекрёстку.'},
      {kind:'park',carry:true,text:'Остановись у встречи в восточном районе',point:{x:450,z:90},dialogue:'ЛЕЯ: Получатель уже рядом. Оставь машину и передай пакет.'},
      {kind:'action',actor:'АРТЁМ',carry:true,text:'Передай пакет Артёму',point:{x:458,z:90},dialogue:'АРТЁМ: Печать совпадает. На крыше старого склада есть антенна передачи.'},
      {kind:'park',text:'Вернись на машине к парку',point:{x:0,z:45},dialogue:'АРТЁМ: Сообщи Лее. Ей понадобится пилот и снимок этой крыши.'},
      {kind:'action',actor:'ЛЕЯ',text:'Выйди и расскажи Лее о находке',point:{x:8,z:45},dialogue:'ЛЕЯ: Копия в безопасности. Осталось доказать, откуда её отправили.'}
    ],endLine:'ЛЕЯ: Иво поднимет нас над городом. Встречаемся на площадке.'},
  { title:'ВЫШЕ НЕОНА', subtitle:'Последний след виден только с воздуха.', limit:480, reward:2500, contact:'ИВО',
    introLine:'ИВО: Крыша склада и антенна должны попасть в один кадр.',
    stages:[
      {kind:'takeoff',text:'Сядь в вертолёт и поднимись выше крыш',point:{x:-135,z:-135},dialogue:'ИВО: Площадка отмечена. Взлети выше восьми метров.'},
      {kind:'fly',text:'Пролети над западным кварталом',point:{x:0,z:-135},dialogue:'ИВО: Держи высоту. Сначала обойдём квартал и найдём крышу.'},
      {kind:'fly',text:'Пролети над площадью для снимка',point:{x:90,z:90},dialogue:'ЛЕЯ: Вижу антенну на снимке. Возвращайся на площадку.'},
      {kind:'land',text:'Вернись и приземлись на площадке',point:{x:-135,z:-135},dialogue:'ИВО: Снимок готов. Снижайся аккуратно и посади машину.'},
      {kind:'action',actor:'ИВО',text:'Выйди из вертолёта и передай снимок Иво',point:{x:-127,z:-135},dialogue:'ИВО: Накладная и снимок вместе подтверждают маршрут груза.'}
    ],endLine:'ЛЕЯ: Отправляю материалы журналистам. Мы сделали это. Город теперь твой.'}
];

export class MissionManager {
  constructor(){this.index=0;this.state='idle';this.stage=0;this.elapsed=0;this.skip=0;this.time=0;this.initialLoot=0;}
  get mission(){return MISSIONS[this.index]||null;}
  get goal(){return this.mission?.stages[this.stage]||null;}
  start(loot){if(this.state!=='idle'||!this.mission)return false;this.state='intro';this.stage=0;this.elapsed=0;this.skip=0;this.time=this.mission.limit;this.initialLoot=loot;return true;}
  cancel(){if(this.state==='idle')return false;this.state='idle';this.stage=0;this.skip=0;return true;}
  advance(){
    const completed=this.goal,mission=this.mission;this.stage++;
    if(this.stage>=mission.stages.length){this.index++;this.state='idle';return {complete:true,reward:mission.reward,finished:this.index>=MISSIONS.length,line:completed.kind==='action'?completed.dialogue:null,endLine:mission.endLine};}
    return {stage:true,line:completed.kind==='action'?completed.dialogue:null};
  }
  interact(context){
    const goal=this.goal;if(this.state!=='active'||goal?.kind!=='action'||context.car||context.heli||context.inside||!context.position||distance(context.position,goal.point)>=4||context.blocked)return null;
    return this.advance();
  }
  update(dt,skip,context){
    if(this.state==='intro'){this.elapsed+=dt;this.skip=skip?Math.min(5,this.skip+dt):0;if(this.skip>=5||this.elapsed>=CINEMATIC_DURATION){this.state='active';return 'started';}return null;}
    if(this.state!=='active')return null;
    this.time=Math.max(0,this.time-Math.max(0,dt));if(this.time===0){this.cancel();return 'failed';}
    const goal=this.goal,near=distance(context.position,goal.point)<9;let done=false;
    if(goal.kind==='inside')done=context.room==='shop';
    else if(goal.kind==='outside')done=!context.inside;
    else if(goal.kind==='loot')done=context.room==='shop'&&context.loot<=this.initialLoot-1000;
    else if(goal.kind==='takeoff')done=context.heli&&context.altitude>8;
    else if(goal.kind==='fly')done=context.heli&&near&&context.altitude>8;
    else if(goal.kind==='land')done=context.heli&&near&&context.altitude<2&&Math.abs(context.speed||0)<3;
    else if(goal.kind==='enterCar')done=!!context.car&&context.carKind!=='bus'&&context.carKind!=='scooter';
    else if(goal.kind==='drive')done=context.car&&near;
    else if(goal.kind==='park')done=context.car&&near&&Math.abs(context.speed||0)<3;
    if(!done)return null;return this.advance();
  }
}
