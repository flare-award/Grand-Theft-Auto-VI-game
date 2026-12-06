/** Four short shots per mission: two speakers, a location, and the plan. */
export const SHOT_DURATION = 4;
export const CINEMATIC_DURATION = 4 * SHOT_DURATION;
const player=(subtitle,from,to)=>({anchor:'player',subtitle,from,to,look:[0,1.3,0]});
const partner=(subtitle,from,to)=>({anchor:'partner',subtitle,from,to,look:[0,1.2,0]});
const city=(subtitle,anchor,from,to,look=[0,1,0])=>({anchor,subtitle,from,to,look});
export const CUTSCENES=[
  [player('ТЫ: Ты сказала, что это всего лишь поездка.',[4,2.8,7],[2,2.4,5]),
   partner('ЛЕЯ: Для начала. Марку нужна записка, а мне — надёжный водитель.',[-4,2.7,6],[-2,2.4,5]),
   city('ЛЕЯ: Встретимся у набережной, потом езжай к северной площади.',[135,0,0],[22,25,35],[-12,17,22]),
   player('ТЫ: Хорошо. Покажи мне маршрут.',[3,2.8,7],[-1,2.4,6])],
  [partner('ЛЕЯ: Марк нашёл накладную из порта. Её спрятали в витрине.',[-4,2.7,7],[-1,2.4,5]),
   player('ТЫ: Почему не попросить её у владельца?',[4,2.8,7],[2,2.4,5]),
   city('ЛЕЯ: Он продаёт берег по поддельным документам. Сам не отдаст.',[22.5,0,9.5],[0,8,-18],[-12,6,-16],[0,3,7]),
   partner('ЛЕЯ: Забери две порции из витрины и уходи до приезда полиции.',[3,2.8,7],[-2,2.4,6])],
  [partner('МАРК: Накладная настоящая. Но оригинал слишком опасно держать здесь.',[-4,2.7,6],[-2,2.4,5]),
   player('ТЫ: Кому можно доверить копию?',[5,3,7],[2,2.4,5]),
   city('МАРК: Артём ждёт за мостом. Он сверит портовую печать.',[320,0,0],[-48,28,28],[28,22,24]),
   partner('МАРК: Забери пакет на бульваре и возвращайся к парку.',[3,2.8,7],[-2,2.4,6])],
  [partner('ИВО: Артём нашёл антенну на крыше старого склада.',[-4,2.8,7],[-1,2.4,5]),
   player('ТЫ: Нам нужен снимок, чтобы доказать маршрут груза.',[4,2.8,7],[2,2.4,5]),
   city('ИВО: Вертолёт на площадке. Снимай над площадью и возвращайся.',[-135,0,-135],[18,15,22],[-16,10,18],[0,2,0]),
   partner('ИВО: Посадишь машину — передай мне снимок. Остальное сделает Лея.',[3,2.8,7],[-2,2.4,6])]
];
const interpolate=(a,b,t)=>a+(b-a)*t;
export function cutsceneFrame(missionIndex,elapsed,playerPosition,partnerPosition={x:playerPosition.x+2.7,y:playerPosition.y,z:playerPosition.z+1}){
  const sequence=CUTSCENES[missionIndex];if(!sequence)return null;
  const bounded=Math.max(0,Math.min(CINEMATIC_DURATION-1e-6,elapsed));
  const index=Math.floor(bounded/SHOT_DURATION),shot=sequence[index],progress=(bounded-index*SHOT_DURATION)/SHOT_DURATION;
  const smooth=progress*progress*(3-2*progress),anchor=shot.anchor==='player'?[playerPosition.x,playerPosition.y,playerPosition.z]:shot.anchor==='partner'?[partnerPosition.x,partnerPosition.y,partnerPosition.z]:shot.anchor;
  const camera=anchor.map((value,i)=>value+interpolate(shot.from[i],shot.to[i],smooth));
  const target=anchor.map((value,i)=>value+shot.look[i]);
  const fade=Math.max(0,1-progress/.08,1-(1-progress)/.08);
  return {index,camera,target,subtitle:shot.subtitle,fade};
}
