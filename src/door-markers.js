import * as THREE from 'three';
import { APARTMENT_DOORS } from '../server/housing.js';
import { EXTRA_ROOMS, STORE_DOOR, INSIDE_EXIT, VAULT_DOOR, VAULT_EXIT } from './world.js';

// A soft additive column and concentric rings: deliberately unlit so entrances
// stay legible in daylight, at night, and on low graphics settings.
export function createDoorMarkers(scene){
 const group=new THREE.Group(), markers=[];
 const beamGeometry=new THREE.CylinderGeometry(1.05,1.05,3.4,32,1,true);
 const beamMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{color:{value:new THREE.Color(0x6fffe0)}},vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'uniform vec3 color; varying vec2 vUv; void main(){float alpha=0.30*pow(1.0-vUv.y,1.8); gl_FragColor=vec4(color,alpha);}'});
 const ringGeometry=new THREE.RingGeometry(.92,1.12,48);
 const ringMaterial=new THREE.MeshBasicMaterial({color:0x91ffe7,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});
 const points=[...APARTMENT_DOORS.slice(1),STORE_DOOR,INSIDE_EXIT,VAULT_DOOR,VAULT_EXIT,...EXTRA_ROOMS.flatMap(room=>[room.door,{x:room.center,z:12}])];
 for(const p of points){const marker=new THREE.Group(),beam=new THREE.Mesh(beamGeometry,beamMaterial),ring=new THREE.Mesh(ringGeometry,ringMaterial);beam.position.y=1.72;ring.rotation.x=-Math.PI/2;ring.position.y=.05;marker.position.set(p.x,0,p.z);marker.add(beam,ring);group.add(marker);markers.push(marker);}
 scene.add(group);
 const setApartmentSlots=slots=>{for(let i=1;i<APARTMENT_DOORS.length;i++)markers[i-1].visible=slots.includes(i);markers[11].visible=slots.includes(0);};setApartmentSlots([0]);
 return {group,markers,setApartmentSlots,update(time){const pulse=1+Math.sin(time*2.4)*.05;for(const marker of markers)marker.children[1].scale.setScalar(pulse);}};
}
