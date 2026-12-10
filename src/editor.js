import * as THREE from 'three';
import { makePerson, applyAppearance } from './world.js';
export class CharacterPreview {
  constructor(canvas){
    this.canvas=canvas;this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(320,420,false);
    this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(35,320/420,.1,100);this.camera.position.set(0,1.4,5.1);this.camera.lookAt(0,1.1,0);this.scene.add(new THREE.HemisphereLight(0xffffff,0x666682,2));
    const light=new THREE.DirectionalLight(0xffdcbe,2);light.position.set(4,8,5);this.scene.add(light);this.person=makePerson();this.person.rotation.y=Math.PI;this.scene.add(this.person);
    let down=false,last=0;canvas.addEventListener('pointerdown',e=>{down=true;last=e.clientX;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointerup',()=>down=false);canvas.addEventListener('pointermove',e=>{if(down){this.person.rotation.y+=(e.clientX-last)*.02;last=e.clientX;this.render();}});
  }
  update(appearance){applyAppearance(this.person,appearance);this.render();}
  render(){this.renderer.render(this.scene,this.camera);}
}
