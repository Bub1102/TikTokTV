/* ES5 / Node 4-compatible. Runs in TizenBrew's module VM.
 * Only one explicit public watch-page request per action; no cookies,
 * authentication, signatures, challenge solving, redirects or media proxy. */
(function () {
  'use strict';
  var http = require('http'), fetch = require('node-fetch'), url = require('url');
  var PORT = 8098, busy = false;
  function usableMedia(value) {
    if (typeof value !== 'string' || value.length > 12000 || !/^https:\/\//i.test(value)) { return null; }
    var parsed = url.parse(value);
    if (parsed.auth || parsed.port || !/(^|\.)(tiktokcdn(?:-us|-eu)?\.com|tiktokv\.com|tiktok\.com)$/i.test(parsed.hostname || '')) { return null; }
    return value;
  }
  function parsePage(html, id) {
    var m = /<script\b[^>]*\bid=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script\s*>/i.exec(html);
    if (!m) { return {error:'Keine öffentlichen Videodaten empfangen.'}; }
    var data;
    try { data = JSON.parse(m[1]); } catch (e) { return {error:'Videodaten nicht lesbar.'}; }
    var scope = data.__DEFAULT_SCOPE__ || {};
    var detail = scope['webapp.video-detail'] || {};
    var item = (detail.itemInfo || {}).itemStruct;
    if (detail.statusCode && detail.statusCode !== 0) { return {error:'TikTok meldet Video nicht verfügbar.'}; }
    if (!item || String(item.id) !== id || item.privateItem === true || !item.video) { return {error:'Kein öffentliches Video mit dieser ID gefunden.'}; }
    var media = usableMedia(item.video.playAddr);
    return media ? {url:media} : {error:'Keine nutzbare öffentliche Wiedergabeadresse.'};
  }
  function handler(req,res) {
    var origin = req.headers.origin;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    function end(code,data) { res.statusCode=code;res.end(JSON.stringify(data)); }
    if (origin && !/^http:\/\/(localhost|127\.0\.0\.1):8081$/.test(origin)) { return end(403,{error:'Unzulässige Herkunft.'}); }
    if (origin) { res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin'); }
    if (req.method !== 'GET') { return end(405,{error:'Nur GET.'}); }
    var parsed=url.parse(req.url,true), id=parsed.query.id, handle=parsed.query.handle;
    if (parsed.pathname === '/health') { return end(200,{version:'0.2.0'}); }
    if (parsed.pathname !== '/resolve' || typeof id !== 'string' || !/^[0-9]{15,22}$/.test(id) || typeof handle !== 'string' || !/^[A-Za-z0-9_.]{1,40}$/.test(handle)) { return end(400,{error:'Vollständiger TikTok-Videolink benötigt.'}); }
    if (busy) { return end(429,{error:'Eine Anfrage läuft bereits.'}); }
    busy=true;
    fetch('https://www.tiktok.com/@'+handle+'/video/'+id,{redirect:'manual',timeout:12000,size:3000000,headers:{'Accept':'text/html'}})
      .then(function (response) {
        if (response.status !== 200) { return {error:'TikTok HTTP '+response.status+'. Keine Umgehung versucht.'}; }
        return response.text().then(function (html) { return parsePage(html,id); });
      })
      .then(function (data) { busy=false;end(data.url?200:422,data); },function () { busy=false;end(502,{error:'TikTok-Verbindung fehlgeschlagen (Netzwerk/TLS).'}); });
  }
  var server=http.createServer(handler);
  server.on('error',function (error) { console.log('TikTokTV service: '+error.code); });
  server.listen(PORT,'127.0.0.1');
  module.exports={parsePage:parsePage,server:server};
}());
