(() => {
"use strict";
const form=document.getElementById("archive-search"), input=document.getElementById("archive-query"),
browse=document.getElementById("archive-browse"), results=document.getElementById("archive-results"),
status=document.getElementById("archive-search-status");
if(!form||!input||!browse||!results||!status)return;
let pending, sequence=0;
form.hidden=false;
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
   const article=node("article","archive-entry",""), heading=node("h2","archive-transmission-heading","");
   if(r.primary && /^https:\/\//i.test(r.primary)){const a=node("a","archive-transmission-link",r.title);a.href=r.primary;heading.append(a);}
   else heading.textContent=r.title;
   article.append(heading,node("p","archive-story-description",r.teaser),node("p","archive-record-meta",r.date));
   results.append(article);
  }
  browse.hidden=true;results.hidden=false;status.textContent=matches.length+" MATCHING RECORDS";
 }catch(e){if(token===sequence){status.textContent="SEARCH UNAVAILABLE. BROWSE ARCHIVE BELOW.";browse.hidden=false;results.hidden=true;}}
});
})();
