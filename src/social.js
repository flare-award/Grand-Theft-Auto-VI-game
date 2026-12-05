/** Actions available when talking to a club acquaintance. */
export function socialAction(contact,action,room){
  if(!contact?.alive)return null;
  if(action==='follow'){contact.known=true;return 'follow';}
  if(action==='stay'){if(!contact.known)return null;return 'stay';}
  if(action==='coffee'){
    if(!contact.known||room!=='apartment')return null;
    contact.visits=Math.min(999,(contact.visits||0)+1);return 'coffee';
  }
  if(action==='goodbye'){if(!contact.known)return null;return 'goodbye';}
  return null;
}
/** Persist only stable contact state, not arbitrary live NPC simulation. */
export function saveContacts(guests,companion,following){
  return guests.map(guest=>({id:guest.contactId,known:!!guest.known,visits:Math.max(0,Math.min(999,Math.floor(guest.visits||0))),
    apartment:!!guest.alive&&guest.known&&guest.mesh.position.x>1050&&guest.mesh.position.x<=1150,
    following:guest===companion&&!!following}));
}
export function readContactSave(value){
  if(!Array.isArray(value))return [];
  return value.filter(item=>item&&Number.isInteger(item.id)&&item.id>=0&&item.id<5).map(item=>({
    id:item.id,known:item.known===true,visits:Number.isFinite(item.visits)?Math.max(0,Math.min(999,Math.floor(item.visits))):0,
    apartment:item.apartment===true,following:item.following===true
  }));
}
