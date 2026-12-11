(async()=>{
 const client=window.unionClient,id=new URLSearchParams(location.search).get('id'),status=document.querySelector('#article-status');
 try{if(!id||!/^[0-9a-f-]{36}$/i.test(id))throw Error('올바르지 않은 게시글 주소입니다.');const {data:p,error}=await client.from('union_posts').select('*').eq('id',id).is('deleted_at',null).maybeSingle();if(error)throw error;if(!p)throw Error('게시글이 없거나 열람 권한이 없습니다. 조합원 글은 로그인 및 관리자 승인이 필요합니다.');document.title=p.title+' | 한국폴리텍대학지회';document.querySelector('#article-title').textContent=p.title;document.querySelector('#article-date').textContent=p.created_at.slice(0,10);const body=document.querySelector('#article-body');body.replaceChildren();for(const text of String(p.body||'').replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n(?:[ \t]*\n)*/)){if(!text.trim())continue;const paragraph=document.createElement('p');paragraph.textContent=text;body.append(paragraph)}if(p.body_html!==null&&p.body_html!==undefined)body.replaceChildren(window.unionRich.clean(p.body_html));document.querySelector('#article-visibility').textContent=p.visibility==='public'?'공개 글':'조합원 전용';document.querySelector('#article-back').href=p.board+'.html';status.textContent='';const {data:files,error:fileError}=await client.from('union_files').select('*').eq('post_id',id).is('deleted_at',null).eq('is_pending',false).order('created_at');if(fileError)throw Error('첨부파일 목록을 읽을 수 없습니다.');const list=document.querySelector('#article-files');
 const bucket=client.storage.from('union-files');
 const imageTypes={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp'};
 const objectUrls=new Set();
 const inlineTokens=[...body.querySelectorAll('[data-file-id]')];
 let imageCount=0;
 async function rasterMatches(blob,ext){
  const a=new Uint8Array(await blob.slice(0,16).arrayBuffer()),match=(offset,bytes)=>bytes.every((v,i)=>a[offset+i]===v);
  if(ext==='png')return match(0,[137,80,78,71,13,10,26,10]);
  if(ext==='jpg'||ext==='jpeg')return match(0,[255,216,255]);
  if(ext==='gif')return match(0,[71,73,70,56,55,97])||match(0,[71,73,70,56,57,97]);
  if(ext==='webp')return match(0,[82,73,70,70])&&match(8,[87,69,66,80]);
  return false;
 }
 window.addEventListener('pagehide',event=>{if(!event.persisted){for(const url of objectUrls)URL.revokeObjectURL(url);objectUrls.clear();}});
 const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);entry.target.loadPreview();}
 },{rootMargin:'300px'}):null;
 for(const file of files||[]){
  const li=document.createElement('li'),button=document.createElement('button');
  button.type='button';button.className='file-button';
  button.textContent=file.name+' · '+(file.size/1024/1024).toFixed(1)+' MB';
  let previewUrl=null,request=null;
  async function download(){
   if(!request){request=bucket.download(file.path).then(({data,error})=>{if(error||!data)throw Error('파일을 내려받지 못했습니다. 로그인 상태와 접근 권한을 확인해 주세요.');return data;}).finally(()=>{request=null;});}
   return request;
  }
  button.addEventListener('click',async()=>{
   button.disabled=true;
   try{
    const url=previewUrl||URL.createObjectURL(await download()),a=document.createElement('a');
    a.href=url;a.download=file.name;a.click();if(!previewUrl)setTimeout(()=>URL.revokeObjectURL(url),30000);
   }catch(e){status.textContent=e.message;}finally{button.disabled=false;}
  });
  const ext=String(file.name||'').trim().split('.').pop().toLowerCase();
  if(Object.prototype.hasOwnProperty.call(imageTypes,ext)){
   const immediate=imageCount++===0;
   const figure=document.createElement('figure');figure.className='article-attachment-image';
   const token=inlineTokens.find(n=>n.dataset.fileId===file.id);
   if(token&&['25','50','75','100'].includes(token.dataset.width)){figure.style.width=token.dataset.width+'%';figure.style.marginInline='auto';}
   const note=document.createElement('p');note.className='article-image-status';note.textContent='이미지를 불러오는 중입니다.';
   note.setAttribute('role','status');
   const link=document.createElement('a');link.className='article-image-link';link.target='_blank';link.rel='noopener noreferrer';link.hidden=true;
   link.setAttribute('aria-label',file.name+' 원본 이미지 새 창에서 열기');
   const img=document.createElement('img');img.alt=file.name;img.decoding='async';img.loading='eager';
   link.append(img);figure.append(note,link);if(token)token.replaceWith(figure);else li.append(figure);
   const fail=()=>{link.hidden=true;link.removeAttribute('href');if(previewUrl){URL.revokeObjectURL(previewUrl);objectUrls.delete(previewUrl);previewUrl=null;}note.hidden=false;note.textContent='이미지를 표시할 수 없습니다. 아래 첨부파일 버튼으로 내려받으세요.';};
   figure.loadPreview=async()=>{
    try{
     const blob=await download();
     // Do not render active formats, even when the filename has a raster extension.
     if(blob.type!==imageTypes[ext]&&blob.type!=='application/octet-stream'&&blob.type!=='')throw Error('Unsupported image type');
     if(!await rasterMatches(blob,ext))throw Error('Invalid raster signature');
     previewUrl=URL.createObjectURL(new Blob([blob],{type:imageTypes[ext]}));objectUrls.add(previewUrl);
     img.addEventListener('error',fail,{once:true});
     img.addEventListener('load',()=>{note.hidden=true;},{once:true});
     link.href=previewUrl;link.hidden=false;img.src=previewUrl;
    }catch{fail();}
   };
   // Observe only after the attachment has been inserted into the live DOM.
   li.append(button);list.append(li);
   if(immediate||!observer)figure.loadPreview();else observer.observe(figure);
   continue;
  }
  li.append(button);list.append(li);
 }
 for(const token of inlineTokens)if(token.isConnected)token.remove();
}catch(e){status.textContent=e.message;document.querySelector('#article-login').hidden=false}
})();
