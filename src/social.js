const bound=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;
export const CONTACTS=[
  {name:'Лена',intro:'Я фотографирую старые вывески. Рада знакомству!',city:'В парке мне нравится смотреть, как город просыпается.',interests:'Ищу на плёнке цвета, которые не замечают прохожие.',plans:'Хочу собрать альбом о набережной до её перестройки.'},
  {name:'Майя',intro:'Привет! Я Майя, работаю со звуком и люблю этот клуб.',city:'У каждой улицы свой ритм: мост звучит совсем иначе, чем пляж.',interests:'Записываю городские шумы и собираю из них музыку.',plans:'Когда-нибудь устрою маленький концерт для друзей.'},
  {name:'Саша',intro:'Привет! Я Саша. Увлекаюсь городскими маршрутами.',city:'В восточном районе есть тихие дороги с видом на залив.',interests:'Мне нравится чинить велосипеды и изучать карты.',plans:'Хочу однажды объехать всё побережье без спешки.'},
  {name:'Алекс',intro:'Я Алекс. Зашёл сюда отдохнуть после работы.',city:'Вечером возле воды легче всего забыть о делах.',interests:'Люблю готовить простые блюда и искать новые рецепты.',plans:'Мечтаю открыть небольшое кафе рядом с парком.'},
  {name:'Ника',intro:'Я Ника. Здесь отличная музыка, правда?',city:'В клубе интересно, но после него люблю тишину пляжа.',interests:'Я рисую город и придумываю истории о его жителях.',plans:'Хочу нарисовать карту воспоминаний о городе.'}
];
export const TOPICS=['city','interests','plans'];
export const ACTIVITIES={
  coffee:{label:'Кофе и разговор',room:'apartment',duration:6,cost:0},
  meal:{label:'Приготовить ужин',room:'apartment',duration:8,cost:40},
  music:{label:'Послушать музыку',room:'apartment',duration:7,cost:0},
  dance:{label:'Потанцевать',room:'club',duration:7,cost:0},
  park:{label:'Отдохнуть в парке',room:'park',duration:7,cost:0},
  beach:{label:'Посмотреть на море',room:'beach',duration:7,cost:0}
};
const activityKeys=Object.keys(ACTIVITIES);
export function socialPlace(room,p){
  if(room==='club'||room==='apartment')return room;
  if(room==='outside'&&p.x>=-36&&p.x<=-9&&p.z>=9&&p.z<=36)return 'park';
  if(room==='outside'&&p.x>=205&&p.x<=235&&Math.abs(p.z)>10&&Math.abs(p.z)<190)return 'beach';
  return room;
}
export function topicLine(contact,topic){
  const profile=CONTACTS[contact?.contactId];if(!profile||!TOPICS.includes(topic))return null;
  const bit=1<<TOPICS.indexOf(topic),repeated=!!(bound(contact.topics,7)&bit);
  contact.known=true;contact.topics=bound(contact.topics,7)|bit;
  if(!repeated)contact.bond=Math.min(100,bound(contact.bond,100)+8);
  return repeated?`Мы уже говорили об этом. ${profile[topic]}`:profile[topic];
}
/** Completion is applied only after the shared activity finishes. */
export function socialAction(contact,action,room){
  if(!contact?.alive)return null;
  if(action==='follow'){contact.known=true;return 'follow';}
  if(action==='stay'){if(!contact.known)return null;return 'stay';}
  if(action==='goodbye'){if(!contact.known)return null;return 'goodbye';}
  const activity=ACTIVITIES[action];if(!activity||!contact.known||activity.room!==room)return null;
  const bit=1<<activityKeys.indexOf(action),seen=bound(contact.activities,63);
  contact.activities=seen|bit;if(!(seen&bit))contact.bond=Math.min(100,bound(contact.bond,100)+10);
  if(room==='apartment')contact.visits=Math.min(999,bound(contact.visits,999)+1);
  return action;
}
export function saveContacts(guests,companion,following){
  return guests.map(guest=>({id:guest.contactId,known:!!guest.known,visits:bound(guest.visits,999),bond:bound(guest.bond,100),topics:bound(guest.topics,7),activities:bound(guest.activities,63),
    apartment:!!guest.alive&&guest.known&&guest.mesh.position.x>1050&&guest.mesh.position.x<=1150,
    following:guest===companion&&!!following}));
}
export function readContactSave(value){
  if(!Array.isArray(value))return [];
  const seen=new Set();return value.filter(item=>item&&Number.isInteger(item.id)&&item.id>=0&&item.id<CONTACTS.length&&!seen.has(item.id)&&seen.add(item.id)).map(item=>({
    id:item.id,known:item.known===true,visits:bound(item.visits,999),bond:bound(item.bond,100),topics:bound(item.topics,7),activities:bound(item.activities,63),
    apartment:item.apartment===true,following:item.following===true
  }));
}
