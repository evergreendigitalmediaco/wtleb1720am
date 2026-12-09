(() => {
"use strict";
const img=document.querySelector(".episode-artwork img");
if(!img)return;
const fallback="/images/wtleb-broadcast-signal.svg";
function recover(){
  const content=img.closest(".episode-content");
  const alternate=img.dataset.fallbackSrc;
  if(content && content.classList.contains("episode-content--podcast")){
    content.classList.remove("episode-content--podcast");
    img.width=1280;
    img.height=720;
    if(alternate && alternate!==img.getAttribute("src") && alternate!==fallback){
      img.src=alternate;
      return;
    }
  }
  if(img.getAttribute("src")!==fallback){img.src=fallback;img.alt="";}
}
img.addEventListener("error",recover);
if(img.complete&&!img.naturalWidth)recover();
})();
