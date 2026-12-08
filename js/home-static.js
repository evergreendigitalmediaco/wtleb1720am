(() => {
  "use strict";
  const img = document.querySelector(".home-latest-artwork img");
  if (!img) return;
  const fallback = "/images/wtleb-broadcast-signal.svg";
  function recover() {
    if (img.getAttribute("src") !== fallback) {
      img.src = fallback;
      img.alt = "";
    }
  }
  img.addEventListener("error", recover);
  if (img.complete && !img.naturalWidth) recover();
})();
