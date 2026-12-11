/* Browser-side image optimization. No external services or dependencies. */
(()=>{
'use strict';
const MAX_INPUT=25*1024*1024,MAX_OUTPUT=5*1024*1024,MAX_EDGE=1920;
const types={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp'};
function extension(f){return String(f.name||'').trim().split('.').pop().toLowerCase();}
function isImage(f){return Object.prototype.hasOwnProperty.call(types,extension(f));}
async function format(f){
 const ext=extension(f),type=types[ext];if(!type)throw Error('지원하지 않는 이미지 형식입니다.');
 const a=new Uint8Array(await f.slice(0,16).arrayBuffer()),match=(i,b)=>b.every((v,k)=>a[i+k]===v);
 const valid=ext==='png'?match(0,[137,80,78,71,13,10,26,10]):ext==='jpg'||ext==='jpeg'?match(0,[255,216,255]):ext==='gif'?(match(0,[71,73,70,56,55,97])||match(0,[71,73,70,56,57,97])):match(0,[82,73,70,70])&&match(8,[87,69,66,80]);
 if(!valid)throw Error('이미지 파일의 실제 형식이 확장자와 일치하지 않습니다.');
 return {ext,type};
}
async function animated(f,ext){
 if(ext==='gif')return true;
 if(ext==='webp'){const b=new Uint8Array(await f.slice(0,32).arrayBuffer());return b[12]===86&&b[13]===80&&b[14]===56&&b[15]===88&&(b[20]&2)!==0;}
 if(ext==='png'){const b=new Uint8Array(await f.arrayBuffer()),v=new DataView(b.buffer);let i=8;while(i+12<=b.length){const len=v.getUint32(i),tag=String.fromCharCode(...b.subarray(i+4,i+8));if(tag==='acTL')return true;if(tag==='IDAT'||tag==='IEND')return false;if(len>b.length-i-12)break;i+=len+12;}}
 return false;
}
function decode(f){
 return new Promise((resolve,reject)=>{const u=URL.createObjectURL(f),img=new Image();img.onload=()=>{URL.revokeObjectURL(u);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(u);reject(Error('이미지를 읽을 수 없습니다.'));};img.src=u;});
}
function encode(canvas,type,q){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('이미지 변환에 실패했습니다.')),type,q));}
function output(f,b,ext){return new File([b],f.name.replace(/\.[^.]+$/,'')+'.'+ext,{type:b.type,lastModified:f.lastModified});}
async function prepare(f,{keepOriginal=false,hero=false}={}){
 if(!f||f.size<1||f.size>MAX_INPUT)throw Error('원본 이미지는 25MB 이하만 선택할 수 있습니다.');
 const {ext,type}=await format(f);if(hero&&ext==='gif')throw Error('메인 이미지는 JPG, PNG, WEBP만 지원합니다.');
 const source=f.type===type?f:new File([f],f.name,{type,lastModified:f.lastModified});
 const isAnimated=await animated(source,ext);
 if(keepOriginal||isAnimated){if(source.size>MAX_OUTPUT)throw Error(isAnimated?'애니메이션은 원본을 보존하므로 5MB 이하만 등록할 수 있습니다.':'원본 유지 옵션은 5MB 이하만 가능합니다. 자동 압축을 선택하세요.');await decode(source);return {file:source,changed:false};}
 const img=await decode(source),w=img.naturalWidth,h=img.naturalHeight;if(!w||!h)throw Error('이미지 해상도를 확인할 수 없습니다.');
 if(Math.max(w,h)<=MAX_EDGE&&source.size<=MAX_OUTPUT)return {file:source,changed:false};
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('이 브라우저는 이미지 변환을 지원하지 않습니다.');
 try{
 let scale=Math.min(1,MAX_EDGE/Math.max(w,h));
 for(let pass=0;pass<7;pass++){
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));ctx.drawImage(img,0,0,canvas.width,canvas.height);
  for(const q of [.85,.75,.65,.55]){
   const blob=await encode(canvas,'image/webp',q);
   if(blob.type==='image/webp'&&blob.size<=MAX_OUTPUT)return {file:output(source,blob,'webp'),changed:true,width:canvas.width,height:canvas.height};
   if(blob.type!=='image/webp'){if(blob.type==='image/png'&&blob.size<=MAX_OUTPUT)return {file:output(source,blob,'png'),changed:true,width:canvas.width,height:canvas.height};break;}
  }
  scale*=.8;
 }
 throw Error('이미지를 5MB 이하로 변환하지 못했습니다. 더 작은 이미지를 선택하세요.');
 }finally{canvas.width=canvas.height=1;}
}
window.unionImage={prepare,isImage,MAX_INPUT,MAX_OUTPUT};
})();
