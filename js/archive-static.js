(() => {
"use strict";
const form=document.getElementById("archive-search"), input=document.getElementById("archive-query"),
browse=document.getElementById("archive-browse"), results=document.getElementById("archive-results"),
status=document.getElementById("archive-search-status");
if(!form||!input||!browse||!results||!status)return;
let pending, sequence=0;
form.hidden=false;
// Failed external artwork should never leave a broken image in the archive.
document.addEventListener("error",event=>{const img=event.target;if(img instanceof HTMLImageElement && img.closest(".archive-artwork") && img.getAttribute("src")!=="/images/wtleb-broadcast-signal.svg"){img.src="/images/wtleb-broadcast-signal.svg";img.alt="";}},true);
for(const img of document.querySelectorAll(".archive-artwork img")){if(img.complete && !img.naturalWidth && img.getAttribute("src")!=="/images/wtleb-broadcast-signal.svg"){img.src="/images/wtleb-broadcast-signal.svg";img.alt="";}}
const fallback="/images/wtleb-broadcast-signal.svg";
function imageFor(r){const frame=node("div","archive-artwork",""), img=document.createElement("img");img.src=typeof r.image_url==="string" && /^https:\/\//i.test(r.image_url)?r.image_url:fallback;img.alt=img.getAttribute("src")===fallback?"":"Artwork for "+r.title;img.width=320;img.height=180;img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";const link=document.createElement("a");link.href=r.episode_url;link.setAttribute("aria-label","View episode: "+r.title);link.append(img);frame.append(link);return frame;}
function node(tag,cls,text){const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;}
input.addEventListener("input",async()=>{
 const token=++sequence, q=input.value.trim().toLowerCase();
 if(!q){browse.hidden=false;results.hidden=true;status.textContent="";return;}
 status.textContent="SEARCHING ARCHIVE...";
 try{
  pending ||= fetch("/data/episode-index.json").then(r=>{if(!r.ok)throw Error("Index unavailable");return r.json();}).catch(e=>{pending=null;throw e;});
  const records=await pending;
  if(token!==sequence)return;
  const matches=records.filter(r=>[r.title,r.description,r.date,r.reference].join(" ").toLowerCase().includes(q));
  results.replaceChildren();
  for(const r of matches){
   if(typeof r.episode_url!=="string" || !/^\/episodes\/[a-z0-9-]+\.html$/.test(r.episode_url)) continue;
   const article=node("article","archive-entry archive-entry-with-art",""), content=node("div","archive-entry-content",""), heading=node("h2","archive-transmission-heading","");
   if(typeof r.episode_url==="string" && /^\/episodes\/[a-z0-9-]+\.html$/.test(r.episode_url)){const a=node("a","archive-transmission-link",r.title);a.href=r.episode_url;heading.append(a);}
   else heading.textContent=r.title;
   content.append(heading,node("p","archive-story-description",r.teaser),node("p","archive-record-meta",r.date));
   article.append(imageFor(r),content);
   results.append(article);
  }
  browse.hidden=true;results.hidden=false;status.textContent=matches.length+" MATCHING RECORDS";
 }catch(e){if(token===sequence){status.textContent="SEARCH UNAVAILABLE. BROWSE ARCHIVE BELOW.";browse.hidden=false;results.hidden=true;}}
});
})();
