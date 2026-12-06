/** Smooth, deterministic day/night atmosphere. Time is the fraction of a day. */
export function atmosphere(time){
  const phase=((time%1)+1)%1*Math.PI*2,altitude=Math.sin(phase);
  const day=Math.min(1,Math.max(.06,(altitude+.12)*1.5));
  const twilight=Math.max(0,1-Math.abs(altitude)/.32)*(altitude>-.22?1:0);
  return {phase,altitude,day,twilight,
    sky:{r:.035+.38*day+.20*twilight,g:.055+.58*day+.06*twilight,b:.12+.72*day-.04*twilight},
    stars:Math.min(1,Math.max(0,(.3-day)*4)),reflection:.06+.24*day};
}

/** Names shown on the minimap for the game's coarse, separate spaces. */
export function locationName(p){
  if(p.x>1150)return 'АВТОБУС';
  if(p.x>1050)return 'КВАРТИРА';
  if(p.x>950)return 'КЛУБ';
  if(p.x>850)return 'ОРУЖЕЙНЫЙ';
  if(p.x>760)return 'ГАЛЕРЕЯ';
  if(p.x>600)return 'ЮВЕЛИРНЫЙ';
  if(p.x>=400)return 'ВОСТОЧНЫЙ РАЙОН';
  if(p.x>235)return Math.abs(p.z)<=7?'МОСТ':'ЗАЛИВ';
  if(p.x>205)return 'ПЛЯЖ';
  if(p.x>=-36&&p.x<=-9&&p.z>=9&&p.z<=36)return 'ПАРК';
  return 'ЦЕНТР';
}
