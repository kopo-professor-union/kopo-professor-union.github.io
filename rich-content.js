/* CMS allowlist: reconstruct nodes; never inject stored HTML into the live DOM. */
(()=>{
'use strict';
const tags=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','H2','H3','H4','UL','OL','LI','BLOCKQUOTE','A','SPAN','TABLE','TBODY','THEAD','TR','TD','TH']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const colors=new Set(['#183b36','#ba4532','#202e2a','#000000','#0055aa','rgb(24, 59, 54)','rgb(186, 69, 50)','rgb(32, 46, 42)','rgb(0, 0, 0)','rgb(0, 85, 170)']);
function safeLink(s){try{const u=new URL(s);return ['https:','http:','mailto:'].includes(u.protocol)?u.href:null;}catch{return null;}}
function clean(input){
 const template=document.createElement('template');template.innerHTML=String(input||'');
 const fragment=document.createDocumentFragment();
 function walk(node,parent,depth){
  if(depth>60)return;
  if(node.nodeType===3){parent.append(document.createTextNode(node.data));return;}
  if(node.nodeType!==1)return;
  const tag=node.tagName;
  if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','IMG','VIDEO','AUDIO','LINK','META','FORM','INPUT','BUTTON'].includes(tag))return;
  if(!tags.has(tag)&&tag!=='FONT'){for(const child of node.childNodes)walk(child,parent,depth+1);return;}
  const out=document.createElement(tag==='FONT'?'span':tag.toLowerCase());
  if(tag==='A'){const href=safeLink(node.getAttribute('href'));if(href){out.href=href;out.target='_blank';out.rel='noopener noreferrer';}}
  if(tag==='SPAN'&&uuid.test(node.getAttribute('data-file-id')||'')){out.dataset.fileId=node.dataset.fileId;if(['25','50','75','100'].includes(node.dataset.width))out.dataset.width=node.dataset.width;out.textContent=node.textContent.slice(0,300)||'첨부 이미지';parent.append(out);return;}
  const align=node.style.textAlign||node.getAttribute('align');if(['left','center','right','justify'].includes(align))out.style.textAlign=align;
  const color=node.style.color||node.getAttribute('color');if(colors.has(color))out.style.color=color;
  const size=node.style.fontSize||({'2':'14px','3':'16px','4':'20px','5':'24px','6':'28px'}[node.getAttribute('size')]);if(['14px','16px','20px','24px','28px'].includes(size))out.style.fontSize=size;
  if(tag==='TD'||tag==='TH'){for(const attr of ['colspan','rowspan']){const n=Number(node.getAttribute(attr));if(Number.isInteger(n)&&n>1&&n<=10)out.setAttribute(attr,String(n));}}
  for(const child of node.childNodes)walk(child,out,depth+1);parent.append(out);
 }
 for(const child of template.content.childNodes)walk(child,fragment,0);return fragment;
}
function serialize(input){const wrapper=document.createElement('div');wrapper.append(clean(input));return wrapper.innerHTML;}
function plain(text){const f=document.createDocumentFragment();for(const t of String(text||'').replace(/\r\n?/g,'\n').split('\n')){const p=document.createElement('p');p.textContent=t;if(!t)p.append(document.createElement('br'));f.append(p);}return f;}
window.unionRich={clean,serialize,plain,safeLink,uuid};
})();
