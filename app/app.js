/* ES5 syntax and Chromium 47-compatible web APIs. No SDK or login. Public page metadata is handled by the local service. */
(function () {
  'use strict';
  var example = '6718335390845095173';
  var origin = 'https://www.tiktok.com';
  var key = 'tiktoktv-0.1-clips';
  var handles = {}; handles[example] = 'scout2015';
  var requestSerial = 0;
  var clips = [example], index = 0, mode = 'idle', frame = null, video = null;
  var playing = false, ready = false, timer = null, playerState = 'idle';
  var byId = function (id) { return document.getElementById(id); };
  var status = byId('status'), screen = byId('screen'), modal = byId('modal');
  var buttons = ['play','prev','next','add','reload','direct','diagnostic','remove'];
  function parseId(value) {
    var match, clean = String(value || '').trim();
    if (/^[0-9]{15,22}$/.test(clean)) { return clean; }
    match = /^https:\/\/(?:www\.|m\.)?tiktok\.com\/@[^\/\s?#]+\/video\/([0-9]{15,22})(?:[/?#][^\s]*)?$/i.exec(clean);
    return match ? match[1] : null;
  }
  function restore() {
    try {
      var saved = JSON.parse(localStorage.getItem(key));
      var savedHandles = JSON.parse(localStorage.getItem(key+'-handles'));
      if (savedHandles && typeof savedHandles === 'object') { Object.keys(savedHandles).forEach(function (id) { if (/^[0-9]{15,22}$/.test(id) && /^[A-Za-z0-9_.]{1,40}$/.test(savedHandles[id])) { handles[id]=savedHandles[id]; } }); }
      if (Array.isArray(saved)) {
        clips = saved.filter(function (id) { return typeof id === 'string' && /^[0-9]{15,22}$/.test(id); }).slice(0,100);
      }
    } catch (err) { /* storage optional */ }
  }
  function persist() { try { localStorage.setItem(key,JSON.stringify(clips)); localStorage.setItem(key+'-handles',JSON.stringify(handles)); } catch (err) {} }
  function message(value) { status.textContent = value; }
  function progress(value) { byId('bar').style.width = Math.max(0,Math.min(100,value || 0)) + '%'; }
  function update() {
    byId('position').textContent = mode === 'diagnostic' ? 'Lokaler H.264-Test' :
       clips.length ? 'Clip ' + (index + 1) + ' / ' + clips.length : 'Keine Clips';
    byId('play').textContent = playing ? 'Ⅱ Pause' : ready ? '▶ Fortsetzen' : '▶ Starten';
  }
  function stopTimer() { if (timer !== null) { clearTimeout(timer); timer = null; } }
  function clearPlayer() {
    requestSerial++; stopTimer(); playing = false; ready = false; playerState = 'idle';
    if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    frame = null; video = null; screen.innerHTML = ''; progress(0);
  }
  function placeholder() {
    clearPlayer(); mode = 'idle';
    screen.innerHTML = '<div class="placeholder"><span>▸</span><p>Wiedergabe starten</p></div>';
    update();
  }
  function send(type) {
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage({'x-tiktok-player':true,type:type},origin);
    }
  }
  function loadClip() {
    if (!clips.length) { placeholder(); message('Füge zuerst einen öffentlichen Videolink hinzu.'); openModal(); return; }
    clearPlayer(); mode = 'clip'; playerState = 'loading';
    frame = document.createElement('iframe');
    frame.title = 'Offizieller TikTok-Videoplayer';
    frame.setAttribute('allow','autoplay; fullscreen');
    frame.setAttribute('allowfullscreen','');
    frame.setAttribute('tabindex','-1');
    frame.src = origin + '/player/v1/' + clips[index] + '?autoplay=1&loop=1&controls=1&description=1&music_info=1';
    screen.appendChild(frame);
    message('TikTok-Player wird geladen …'); update();
    timer = setTimeout(function () {
      if (!ready && mode === 'clip') {
        message('Keine Antwort von TikTok. Erneut laden oder MP4-Gerätetest wählen. Der alte Browser könnte inkompatibel sein.');
        playerState = 'timeout';
      }
    },18000);
  }
  window.addEventListener('message',function (event) {
    if (event.origin !== origin || !frame || event.source !== frame.contentWindow) { return; }
    var data = event.data;
    if (!data || data['x-tiktok-player'] !== true) { return; }
    if (data.type === 'onPlayerReady') {
      stopTimer(); ready = true; playerState = 'ready';
      message('Player bereit. OK startet oder pausiert.');
      update();
    } else if (data.type === 'onStateChange') {
      if (data.value === 1 || data.value === 2 || data.value === 0 || data.value === 3) {
        stopTimer(); ready = true; playing = data.value === 1;
        playerState = String(data.value);
        message(data.value === 1 ? 'Wiedergabe läuft.' : data.value === 2 ? 'Pausiert.' : data.value === 3 ? 'Puffert …' : 'Clip beendet.');
        update();
      }
    } else if (data.type === 'onCurrentTime' && data.value && data.value.duration > 0) {
      progress(data.value.currentTime / data.value.duration * 100);
    } else if (data.type === 'onPlayerError' || data.type === 'onError') {
      stopTimer(); playing = false; playerState = 'error';
      var code = data.value && typeof data.value.errorCode === 'number' ? data.value.errorCode : typeof data.value === 'number' ? data.value : '';
      message('TikTok-Fehler' + (code ? ' ' + code : '') + '. OK zum erneuten Versuch oder MP4-Gerätetest.');
      update();
    }
  });
  function toggle() {
    if ((mode === 'diagnostic' || mode === 'direct') && video) {
      if (video.paused) { playLocal(); } else { video.pause(); }
    } else if (mode === 'direct') { direct(); } else if (mode !== 'clip' || playerState === 'timeout' || playerState === 'error') { loadClip(); }
    else if (!ready) { send('play'); message('Warte auf TikTok-Player …'); }
    else { send(playing ? 'pause' : 'play'); }
  }
  function move(delta) {
    if (!clips.length) { openModal(); return; }
    index = (index + delta + clips.length) % clips.length; if(mode==='direct'){direct();}else{loadClip();}
  }
  function playLocal() {
    try {
      var response = video.play();
      if (response && typeof response.catch === 'function') { response.catch(function () { if (mode === 'diagnostic' || mode === 'direct') { message('MP4 konnte nicht gestartet werden.'); } }); }
    } catch (err) { message('MP4 konnte nicht gestartet werden.'); }
  }
  function direct() {
    if (!clips.length || !handles[clips[index]]) { message('Für den Direkt-Test bitte einen vollständigen TikTok-Link hinzufügen.'); openModal(); return; }
    clearPlayer(); mode='direct'; update();
    var serial=requestSerial, xhr=new XMLHttpRequest();
    message('Lokaler Dienst fragt TikTok an …');
    function fail(text) { if (serial===requestSerial) { message(text); } }
    xhr.onload=function () {
      if (serial!==requestSerial) { return; }
      var data;
      try { data=JSON.parse(xhr.responseText); } catch (e) { fail('Antwort des TV-Dienstes ungültig.');return; }
      if (!data || !data.url || xhr.status!==200) { fail(data && data.error || 'Direkt-Test fehlgeschlagen (HTTP '+xhr.status+').');return; }
      video=document.createElement('video');video.loop=true;video.preload='auto';video.src=data.url;
      video.setAttribute('playsinline','');
      var current=video;
      video.addEventListener('playing',function () { if(video!==current){return;} stopTimer();ready=true;playing=true;message('TikTok-Direktwiedergabe läuft.');update(); });
      video.addEventListener('pause',function () { if(video!==current){return;} playing=false;message('Pausiert.');update(); });
      video.addEventListener('timeupdate',function () { if(video===current && video.duration){progress(video.currentTime/video.duration*100);} });
      video.addEventListener('error',function () { if(video!==current){return;} stopTimer();playing=false;message('Direkte Videoquelle nicht abspielbar (MP4 '+(video.error?video.error.code:'?')+').');update(); });
      screen.appendChild(video);message('Öffentliche Videoquelle gefunden. Lade MP4 …');
      timer=setTimeout(function () { if(serial===requestSerial && !ready){message('Videoquelle antwortet nicht. OK zum erneuten Start.');} },18000);
      playLocal();
    };
    xhr.onerror=function () { fail('Lokaler TV-Dienst nicht erreichbar. Starte TizenBrew neu.'); };
    xhr.ontimeout=function () { fail('Zeitüberschreitung beim lokalen TV-Dienst.'); };
    try { xhr.open('GET','http://127.0.0.1:8098/resolve?id='+clips[index]+'&handle='+encodeURIComponent(handles[clips[index]]),true);xhr.timeout=16000;xhr.send(); }
    catch (e) { fail('Lokaler TV-Dienst konnte nicht angesprochen werden.'); }
  }
  function diagnostic() {
    clearPlayer(); mode = 'diagnostic';
    video = document.createElement('video'); video.loop = true; video.preload = 'auto'; video.src = 'test.mp4';
    video.setAttribute('playsinline','');
    video.addEventListener('playing',function () { if (mode !== 'diagnostic') { return; } ready=true;playing=true;message('MP4 läuft. Damit ist der lokale Video-Decoder funktionsfähig.');update(); });
    video.addEventListener('pause',function () { if (mode !== 'diagnostic') { return; } playing=false;message('MP4 pausiert.');update(); });
    video.addEventListener('timeupdate',function () { if (video && video.duration) { progress(video.currentTime/video.duration*100); } });
    video.addEventListener('error',function () { if (mode !== 'diagnostic') { return; } playing=false;message('MP4-Fehler: ' + (video && video.error ? video.error.code : '?'));update(); });
    screen.appendChild(video); message('Lokales Testvideo wird geladen …'); update(); playLocal();
  }
  function openModal() {
    modal.hidden = false; byId('link').value = ''; byId('validation').textContent=''; byId('link').focus();
  }
  function closeModal() { modal.hidden=true; byId('add').focus(); }
  byId('linkform').addEventListener('submit',function (event) {
    event.preventDefault();
    var input=byId('link').value;
    var id = parseId(input);
    if (!id) { byId('validation').textContent='Ungültiger Link. Bitte vollständigen TikTok-Videolink oder Video-ID eingeben.'; byId('link').focus(); return; }
    var existing = clips.indexOf(id);
    if (existing < 0) {
      if (clips.length >= 100) { byId('validation').textContent='Maximal 100 Clips. Entferne zuerst einen Clip.'; return; }
      clips.push(id); index=clips.length-1; persist();
    } else { index=existing; }
    var handle=/^https:\/\/(?:www\.|m\.)?tiktok\.com\/@([A-Za-z0-9_.]{1,40})\/video\//i.exec(input.trim());
    if(handle){handles[id]=handle[1];persist();}
    closeModal(); loadClip(); byId('play').focus();
  });
  byId('play').onclick=toggle;
  byId('prev').onclick=function () { move(-1); };
  byId('next').onclick=function () { move(1); };
  byId('add').onclick=openModal;
  byId('cancel').onclick=closeModal;
  byId('reload').onclick=function () { if (mode === 'diagnostic') { diagnostic(); } else if (mode === 'direct') { direct(); } else { loadClip(); } };
  byId('direct').onclick=direct;
  byId('diagnostic').onclick=diagnostic;
  byId('remove').onclick=function () {
    if (!clips.length) { message('Keine Clips zum Entfernen.'); return; }
    delete handles[clips[index]]; clips.splice(index,1); index=Math.max(0,Math.min(index,clips.length-1)); persist(); placeholder(); message('Clip entfernt.');
  };
  document.addEventListener('keydown',function (event) {
    var code=event.keyCode || event.which, active=document.activeElement, current, order;
    function consume() { event.preventDefault(); event.stopPropagation(); }
    if (!modal.hidden) {
      if (code === 10009 || code === 27) { consume(); closeModal(); }
      else if (code === 40 || (code === 39 && active !== byId('link'))) {
        consume(); order=['link','save','cancel']; current=order.indexOf(active.id); byId(order[(current+1)%3]).focus();
      } else if (code === 38 || (code === 37 && active !== byId('link'))) {
        consume(); order=['link','save','cancel']; current=order.indexOf(active.id); byId(order[(current+2)%3]).focus();
      }
      return;
    }
    if (code === 38 || code === 40) { consume(); move(code === 38 ? -1 : 1); }
    else if (code === 37 || code === 39) {
      consume(); current=buttons.indexOf(active.id); if (current < 0) { current=0; } else { current=(current+(code===37?-1:1)+buttons.length)%buttons.length; } byId(buttons[current]).focus();
    } else if (code === 13 && active.tagName === 'BUTTON') { consume(); active.click(); }
    // Back on the main screen is left to TizenBrew; no OS exit is forced.
  },true);
  restore(); update(); byId('play').focus();
  var engine=/Chrome\/([0-9]+)/.exec(navigator.userAgent);
  byId('engine').textContent=engine ? 'Chromium ' + engine[1] : 'Web-Engine unbekannt';
}());
