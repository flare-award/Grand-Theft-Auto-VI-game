import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTACTS,TOPICS,ACTIVITIES,socialPlace,topicLine,socialAction,saveContacts,readContactSave} from '../src/social.js';

test('five acquaintances have distinct responses to all three topics',()=>{
  assert.equal(CONTACTS.length,5);for(const topic of TOPICS)assert.equal(new Set(CONTACTS.map(c=>c[topic])).size,5);
  const person={contactId:1,alive:true,known:false,bond:0,topics:0};assert.equal(topicLine(person,'city'),CONTACTS[1].city);assert.equal(person.known,true);assert.equal(person.bond,8);assert.match(topicLine(person,'city'),/уже говорили/);assert.equal(person.bond,8);topicLine(person,'plans');assert.equal(person.bond,16);assert.equal(topicLine(person,'unknown'),null);
});
test('activities are gated by acquaintance and location; unique activities deepen bond only once',()=>{
  const person={alive:true,known:false,visits:0,bond:0,activities:0};assert.equal(socialAction(person,'coffee','apartment'),null);assert.equal(socialAction(person,'follow','club'),'follow');
  assert.equal(socialAction(person,'coffee','club'),null);assert.equal(socialAction(person,'coffee','apartment'),'coffee');assert.equal(person.visits,1);assert.equal(person.bond,10);
  socialAction(person,'coffee','apartment');assert.equal(person.visits,2);assert.equal(person.bond,10);assert.equal(socialAction(person,'dance','club'),'dance');assert.equal(person.bond,20);assert.equal(socialAction(person,'stay','apartment'),'stay');person.alive=false;assert.equal(socialAction(person,'meal','apartment'),null);
  assert.equal(Object.keys(ACTIVITIES).length,6);
});
test('park and beach locations require the correct part of the world',()=>{
  assert.equal(socialPlace('outside',{x:-20,z:20}),'park');assert.equal(socialPlace('outside',{x:220,z:35}),'beach');assert.equal(socialPlace('outside',{x:220,z:0}),'outside');assert.equal(socialPlace('outside',{x:300,z:35}),'outside');assert.equal(socialPlace('apartment',{x:1100,z:0}),'apartment');
});
test('contact snapshots are bounded, validated, deduplicated and compatible with old saves',()=>{
  const guest={contactId:1,alive:true,known:true,visits:2,bond:24,topics:3,activities:5,mesh:{position:{x:1100,z:4}}};
  const snapshot=saveContacts([guest],guest,true);assert.deepEqual(snapshot,[{id:1,known:true,visits:2,bond:24,topics:3,activities:5,apartment:true,following:true}]);
  const parsed=readContactSave([...snapshot,{id:1,known:false},{id:-1},{id:999},{id:2,known:'yes',visits:99999,apartment:true}]);
  assert.deepEqual(parsed,[...snapshot,{id:2,known:false,visits:999,bond:0,topics:0,activities:0,apartment:true,following:false}]);assert.equal(guest.visits,2);
});
