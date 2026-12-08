import fs from 'fs';
globalThis.self=globalThis; globalThis.window=globalThis;
globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){} ,style:{}}),createElement:()=>({getContext:()=>null,style:{}})};
const THREE=await import('three');
const {FBXLoader}=await import('three/examples/jsm/loaders/FBXLoader.js');
export function loadFBX(p){
  const buf=fs.readFileSync(p); const ab=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength);
  const obj=new FBXLoader().parse(ab,''); obj.updateMatrixWorld(true); return {obj,THREE};
}
