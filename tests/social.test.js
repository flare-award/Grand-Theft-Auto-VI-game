import test from 'node:test';
import assert from 'node:assert/strict';
import { socialAction,saveContacts,readContactSave } from '../src/social.js';
test('meeting, following and apartment coffee are gated on acquaintance state',()=>{
  const contact={alive:true,known:false,visits:0};assert.equal(socialAction(contact,'coffee','apartment'),null);assert.equal(socialAction(contact,'stay','club'),null);
  assert.equal(socialAction(contact,'follow','club'),'follow');assert.equal(contact.known,true);
  assert.equal(socialAction(contact,'coffee','club'),null);assert.equal(socialAction(contact,'coffee','apartment'),'coffee');assert.equal(contact.visits,1);
  assert.equal(socialAction(contact,'stay','apartment'),'stay');contact.alive=false;assert.equal(socialAction(contact,'follow','club'),null);
});
test('contact snapshots are bounded, validated and do not mutate guests',()=>{
  const guest={contactId:1,alive:true,known:true,visits:2,mesh:{position:{x:1100,z:4}}};
  const snapshot=saveContacts([guest],guest,true);assert.deepEqual(snapshot,[{id:1,known:true,visits:2,apartment:true,following:true}]);
  const parsed=readContactSave([...snapshot,{id:-1},{id:999},{id:2,known:'yes',visits:99999,apartment:true}]);
  assert.deepEqual(parsed,[...snapshot,{id:2,known:false,visits:999,apartment:true,following:false}]);assert.equal(guest.visits,2);
});
