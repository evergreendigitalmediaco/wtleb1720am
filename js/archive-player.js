/* WTLEB on-demand archive audio — native HTMLMediaElement. */
(() => {
  "use strict";
  const root = document.getElementById("archive-player");
  if (!root) return;
  const q = s => root.querySelector(s);
  const audio = q("audio"), controls = q(".ap-controls"), play = q(".ap-play"),
    stop = q(".ap-stop"), mute = q(".ap-mute"), volume = q(".ap-volume"),
    seek = q(".ap-seek"), elapsed = q(".ap-elapsed"), duration = q(".ap-duration"),
    status = q(".ap-status"), feedback = q(".ap-feedback");
  if (![audio, controls, play, stop, mute, volume, seek, elapsed, duration, status, feedback].every(Boolean)) return;
  const prefix = "wtleb.archive.";
  const positionKey = prefix + "position:" + root.dataset.episode;
  const read = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, String(value)); } catch (_) {} };
  const remove = key => { try { localStorage.removeItem(key); } catch (_) {} };
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const time = n => {
    const s = Math.floor(Math.max(0, Number.isFinite(n) ? n : 0));
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ":" : "") + String(m).padStart(2,"0") + ":" + String(s % 60).padStart(2,"0");
  };
  const knownDuration = Number(root.dataset.duration) || 0;
  let saved = Math.max(0, Number(read(positionKey)) || 0);
  if (knownDuration && saved >= knownDuration - 2) saved = 0;
  let pendingResume = saved, active = false, generation = 0, lastSaved = -1, reset = true;
  let state = "standby";
  const mediaSession = navigator.mediaSession;
  function setState(next, label, message = "") {
    state = next;
    root.dataset.state = next;
    status.textContent = "● " + label;
    feedback.textContent = message;
    feedback.hidden = !message;
    const running = next === "playing" || next === "buffering";
    play.dataset.pause = String(running);
    play.setAttribute("aria-label", running ? "Pause" : "Play");
    play.title = running ? "Pause" : "Play";
    stop.disabled = next === "standby" && !pendingResume && !audio.currentTime;
    if (mediaSession) {
      try { mediaSession.playbackState = running ? "playing" : next === "paused" ? "paused" : "none"; } catch (_) {}
    }
  }
  function updateTime() {
    const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : knownDuration;
    const position = pendingResume || audio.currentTime || 0;
    elapsed.textContent = time(position);
    duration.textContent = total > 0 ? time(total) : "—:—";
    seek.max = String(total || 1);
    seek.value = String(Math.min(position, total || 1));
    seek.disabled = !(Number.isFinite(audio.duration) && audio.duration > 0 && audio.seekable.length);
    if (mediaSession && Number.isFinite(audio.duration) && audio.duration > 0 && mediaSession.setPositionState) {
      try { mediaSession.setPositionState({duration:audio.duration, playbackRate:audio.playbackRate, position:clamp(audio.currentTime,0,audio.duration)}); } catch (_) {}
    }
  }
  function save(force = false) {
    if (reset || pendingResume || !active || !Number.isFinite(audio.currentTime)) return;
    const pos = Math.floor(audio.currentTime);
    if (force || Math.abs(pos - lastSaved) >= 5) { write(positionKey, pos); lastSaved = pos; }
  }
  function applyResume() {
    if (!pendingResume || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    if (pendingResume >= audio.duration - 2) { pendingResume = 0; remove(positionKey); return; }
    if (!audio.seekable.length) return;
    const target = pendingResume;
    for (let i = 0; i < audio.seekable.length; i++) {
      if (target >= audio.seekable.start(i) && target <= audio.seekable.end(i)) {
        try { audio.currentTime = target; pendingResume = 0; } catch (_) {}
        break;
      }
    }
  }
  function setMediaSession() {
    if (!mediaSession) return;
    try {
      if (typeof MediaMetadata === "function") {
        const image = document.querySelector(".episode-artwork img");
        mediaSession.metadata = new MediaMetadata({title:root.dataset.title, artist:"The Last Emergency Broadcast", artwork:image ? [{src:image.src}] : []});
      }
      for (const [action, handler] of [["play", start],["pause", pause],["stop", resetPlayback],["seekto", e => seekTo(e.seekTime)],["seekbackward", e => seekTo(audio.currentTime-(e.seekOffset||10))],["seekforward", e => seekTo(audio.currentTime+(e.seekOffset||10))]]) {
        try { mediaSession.setActionHandler(action, handler); } catch (_) {}
      }
    } catch (_) {}
  }
  function seekTo(value) {
    if (!Number.isFinite(value) || !Number.isFinite(audio.duration) || !audio.seekable.length) return;
    pendingResume = 0;
    try { audio.currentTime = clamp(value, 0, audio.duration); reset = false; save(true); updateTime(); } catch (_) {}
  }
  function start() {
    if (state === "playing" || state === "buffering") return;
    const attempt = ++generation;
    active = true;
    reset = false;
    if (audio.error) { pendingResume = Math.max(pendingResume, audio.currentTime || 0); audio.load(); }
    applyResume();
    setMediaSession();
    setState("buffering", "BUFFERING");
    let promise;
    try { promise = audio.play(); } catch (_) { fail(); return; }
    if (promise && promise.catch) promise.catch(() => { if (attempt === generation && active) fail(); });
  }
  function pause() {
    ++generation;
    audio.pause();
    save(true);
    setState("paused", "PAUSED");
  }
  function resetPlayback() {
    ++generation;
    active = false;
    reset = true;
    pendingResume = 0;
    lastSaved = -1;
    remove(positionKey);
    audio.pause();
    try { audio.currentTime = 0; } catch (_) {}
    // Cancel pending network activity and discard buffered data.
    audio.load();
    updateTime();
    setState("standby", "STANDBY");
  }
  function fail() {
    save(true);
    active = false;
    setState("error", "UNAVAILABLE", "AUDIO CURRENTLY UNAVAILABLE. RETRY OR SELECT AN AVAILABLE SOURCE.");
  }
  function updateVolume() {
    volume.value = String(Math.round(audio.volume * 100));
    mute.setAttribute("aria-pressed", String(audio.muted || audio.volume === 0));
    mute.setAttribute("aria-label", audio.muted || audio.volume === 0 ? "Unmute" : "Mute");
    mute.title = mute.getAttribute("aria-label");
  }
  const rememberedVolume = read(prefix + "volume");
  try { audio.volume = rememberedVolume === null ? .5 : clamp(Number(rememberedVolume) || 0,0,1); } catch (_) {}
  audio.muted = read(prefix + "muted") === "true";
  updateVolume();
  volume.addEventListener("input", () => {
    try { audio.volume = Number(volume.value)/100; audio.muted = false; } catch (_) {}
    updateVolume();
  });
  mute.addEventListener("click", () => {
    if (audio.volume === 0) { try { audio.volume = .5; } catch (_) {} audio.muted = false; }
    else audio.muted = !audio.muted;
    updateVolume();
  });
  audio.addEventListener("volumechange", () => { updateVolume(); write(prefix+"volume",audio.volume); write(prefix+"muted",audio.muted); });
  play.addEventListener("click", () => state === "playing" || state === "buffering" ? pause() : start());
  stop.addEventListener("click", resetPlayback);
  seek.addEventListener("input", () => seekTo(Number(seek.value)));
  for (const event of ["loadedmetadata","durationchange","progress","canplay"]) audio.addEventListener(event, () => { if (active) applyResume(); updateTime(); });
  audio.addEventListener("playing", () => { if (active && !audio.paused) { applyResume(); setState("playing","PLAYING"); updateTime(); } });
  audio.addEventListener("waiting", () => { if (active && !audio.paused) setState("buffering","BUFFERING"); });
  audio.addEventListener("stalled", () => { if (active && !audio.paused) setState("buffering","BUFFERING"); });
  audio.addEventListener("pause", () => { if (active && audio.paused && !audio.ended && state !== "error") { save(true); setState("paused","PAUSED"); } });
  audio.addEventListener("timeupdate", () => { if (active) applyResume(); updateTime(); save(); });
  audio.addEventListener("seeked", () => { updateTime(); save(true); });
  audio.addEventListener("ended", resetPlayback);
  audio.addEventListener("error", () => { if (active) fail(); });
  window.addEventListener("pagehide", () => save(true));
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(true); });
  updateTime();
  setState("standby", "STANDBY");
  audio.controls = false;
  audio.hidden = true;
  controls.hidden = false;
})();
