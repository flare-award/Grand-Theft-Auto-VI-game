/** Three short shots per mission: character, destination, and a final instruction. */
export const SHOT_DURATION = 4;
export const CINEMATIC_DURATION = 3 * SHOT_DURATION;
const player=(subtitle,from,to)=>({anchor:'player',subtitle,from,to,look:[0,1.3,0]});
const city=(subtitle,anchor,from,to,look=[0,1,0])=>({anchor,subtitle,from,to,look});
export const CUTSCENES=[
  [player('СВЯЗНОЙ: Садись за руль. Проверим, как ты знаешь город.',[5,2.8,8],[2,2.4,6]),
   city('СВЯЗНОЙ: Сначала доедь до набережной.',[135,0,0],[22,25,35],[-12,17,22]),
   city('СВЯЗНОЙ: Потом остановись у северной площади.',[135,0,-90],[-26,24,20],[4,16,15])],
  [player('СВЯЗНАЯ: У меня есть работа. Нужна ювелирная витрина.',[-4,2.7,8],[1,2.5,6]),
   city('СВЯЗНАЯ: Магазин на углу. Забери драгоценности.',[22.5,0,9.5],[0,8,-18],[-12,6,-16],[0,3,7]),
   player('СВЯЗНАЯ: Заберёшь добычу — выходи, пока не приехала полиция.',[3,2.8,7],[-2,2.4,6])],
  [player('СВЯЗНОЙ: Нужно проехать через мост в новый район.',[5,3,7],[-2,2.4,6]),
   city('СВЯЗНОЙ: Держись дороги над водой.',[320,0,0],[-48,28,28],[28,22,24]),
   city('СВЯЗНОЙ: Развернись в районе и возвращайся к парку.',[450,0,90],[15,35,28],[-20,22,18])],
  [player('ПИЛОТ: В этот раз дорога будет в небе.',[-4,2.8,7],[2,2.4,6]),
   city('ПИЛОТ: Вертолёт ждёт на площадке. Поднимись над городом.',[-135,0,-135],[18,15,22],[-16,10,18],[0,2,0]),
   city('ПИЛОТ: Пролети над площадью и вернись на посадку.',[90,0,90],[-25,45,34],[25,30,15],[0,0,0])]
];
const interpolate=(a,b,t)=>a+(b-a)*t;
export function cutsceneFrame(missionIndex,elapsed,playerPosition){
  const sequence=CUTSCENES[missionIndex];if(!sequence)return null;
  const bounded=Math.max(0,Math.min(CINEMATIC_DURATION-1e-6,elapsed));
  const index=Math.floor(bounded/SHOT_DURATION),shot=sequence[index],progress=(bounded-index*SHOT_DURATION)/SHOT_DURATION;
  const smooth=progress*progress*(3-2*progress),anchor=shot.anchor==='player'?[playerPosition.x,playerPosition.y,playerPosition.z]:shot.anchor;
  const camera=anchor.map((value,i)=>value+interpolate(shot.from[i],shot.to[i],smooth));
  const target=anchor.map((value,i)=>value+shot.look[i]);
  const fade=Math.max(0,1-progress/.08,1-(1-progress)/.08);
  return {index,camera,target,subtitle:shot.subtitle,fade};
}
