import * as THREE from 'three';
import { streetRoute } from './logic.js';

/** An independent, small isometric city model used only while the pause menu is open. */
export class WorldMap3D {
  constructor(canvas,obstacles){
    this.canvas=canvas;this.renderer=new THREE.WebGLRenderer({canvas,antialias:true});this.renderer.setSize(canvas.width,canvas.height,false);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x132333);this.camera=new THREE.OrthographicCamera(-300,300,230,-230,.1,2000);
    this.scene.add(new THREE.HemisphereLight(0xffffff,0x77849d,2));
    const ground=new THREE.Mesh(new THREE.BoxGeometry(410,1,410),new THREE.MeshStandardMaterial({color:0x34544d}));ground.position.y=-1;this.scene.add(ground);
    const beach=new THREE.Mesh(new THREE.BoxGeometry(30,1,410),new THREE.MeshStandardMaterial({color:0xbba983}));beach.position.set(220,-.5,0);this.scene.add(beach);
    const ocean=new THREE.Mesh(new THREE.BoxGeometry(165,1,410),new THREE.MeshStandardMaterial({color:0x397e8d}));ocean.position.set(317,-1,0);
    const island=new THREE.Mesh(new THREE.BoxGeometry(160,1,300),new THREE.MeshStandardMaterial({color:0x34544d}));island.position.set(480,-1,0);this.scene.add(island);const bridge=new THREE.Mesh(new THREE.BoxGeometry(190,1,14),new THREE.MeshStandardMaterial({color:0x667883}));bridge.position.set(320,.1,0);this.scene.add(bridge);this.scene.add(ocean);
    const roadMat=new THREE.MeshStandardMaterial({color:0x667883}),geo=new THREE.BoxGeometry(1,1,1);
    for(let n=-180;n<=180;n+=45){for(const [x,z,w,d] of [[n,0,13,400],[0,n,400,13]]){const r=new THREE.Mesh(geo,roadMat);r.position.set(x,.1,z);r.scale.set(w,.15,d);this.scene.add(r);}}
    const buildings=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color:0xc3aeb3,roughness:1}),obstacles.length),dummy=new THREE.Object3D();
    obstacles.forEach((o,i)=>{const h=o.height||15;dummy.position.set(o.x,h/2,o.z);dummy.scale.set(o.hw*2,h,o.hd*2);dummy.updateMatrix();buildings.setMatrixAt(i,dummy.matrix);});buildings.instanceMatrix.needsUpdate=true;this.scene.add(buildings);
    this.pin=new THREE.Mesh(new THREE.SphereGeometry(3,12,8),new THREE.MeshBasicMaterial({color:0xffffff}));this.scene.add(this.pin);
    this.destination=new THREE.Mesh(new THREE.ConeGeometry(4,10,12),new THREE.MeshBasicMaterial({color:0xffd35c}));this.scene.add(this.destination);
    this.route=null;this.plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);this.raycaster=new THREE.Raycaster();
  }
  render({position,goal,custom,zoom}){
    const range=350/zoom,aspect=this.canvas.width/this.canvas.height;this.camera.left=-range*aspect;this.camera.right=range*aspect;this.camera.top=range;this.camera.bottom=-range;this.camera.position.set(500,520,500);this.camera.lookAt(80,0,0);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
    this.pin.position.set(position.x,6,position.z);this.destination.position.set(goal.x,8,goal.z);this.destination.material.color.set(custom?0xb686ff:0xffd35c);
    if(this.route){this.scene.remove(this.route);this.route.geometry.dispose();this.route.material.dispose();}
    const points=streetRoute(position,goal).map(p=>new THREE.Vector3(p.x,2,p.z));this.route=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:custom?0xb686ff:0xffd35c}));this.scene.add(this.route);
    this.renderer.render(this.scene,this.camera);
  }
  pointAt(clientX,clientY){const rect=this.canvas.getBoundingClientRect();const pointer=new THREE.Vector2((clientX-rect.left)/rect.width*2-1,-((clientY-rect.top)/rect.height*2-1));this.raycaster.setFromCamera(pointer,this.camera);const p=new THREE.Vector3();return this.raycaster.ray.intersectPlane(this.plane,p)?{x:p.x,z:p.z}:null;}
}
