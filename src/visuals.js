import * as THREE from 'three';
/** Stable procedural surface detail: no remote textures or runtime network needed. */
function surface(seed,base,variation){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const ctx=canvas.getContext('2d'),image=ctx.createImageData(256,256);let n=seed;
 for(let i=0;i<image.data.length;i+=4){n=(n*1664525+1013904223)>>>0;const grain=((n>>>24)/255-.5)*variation;image.data[i]=Math.max(0,Math.min(255,base[0]+grain));image.data[i+1]=Math.max(0,Math.min(255,base[1]+grain));image.data[i+2]=Math.max(0,Math.min(255,base[2]+grain));image.data[i+3]=255;}ctx.putImageData(image,0,0);const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
export function improveSurfaces(materials){if(materials.road.userData.surfaceEnhanced)return;materials.road.userData.surfaceEnhanced=true;materials.road.map=surface(44,[210,210,210],52);materials.road.roughness=.92;materials.sidewalk.map=surface(91,[230,226,220],27);materials.grass.map=surface(21,[210,225,205],45);for(const m of [materials.road,materials.sidewalk,materials.grass])m.needsUpdate=true;}
