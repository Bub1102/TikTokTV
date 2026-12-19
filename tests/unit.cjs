const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app/app.js'),'utf8');
const packageJson=require('../package.json');
assert.equal(packageJson.packageType,'app');
assert.ok(fs.existsSync(path.join(__dirname,'..',packageJson.appPath)));
const nodes={}, docHandlers={}, winHandlers={}, messages=[], timers={}, storage={};
let nextTimer=0, lastXhr;
function FakeXHR(){lastXhr=this;this.open=(method,url)=>{this.url=url;};this.send=()=>{};}
function element(id,tagName='BUTTON') {
  const handlers={};
  return {id,tagName,hidden:id==='modal',textContent:'',value:'',style:{},children:[],
    contentWindow:{postMessage:(data,origin)=>messages.push({data,origin})},
    setAttribute(){},removeAttribute(){},appendChild(n){this.children.push(n);},
    focus(){document.activeElement=this;},click(){if(this.onclick)this.onclick();},
    addEventListener(name,fn){handlers[name]=fn;},emit(name,arg={}){if(handlers[name])handlers[name](arg);},
    play(){this.paused=false; this.emit('playing');},pause(){this.paused=true;this.emit('pause');},load(){},
    set innerHTML(v){this.children=[];this.html=v;},get innerHTML(){return this.html;}
  };
}
const document={
  activeElement:null,
  getElementById(id){return nodes[id]||(nodes[id]=element(id,id==='link'?'INPUT':'BUTTON'));},
  createElement(tag){return element('',tag.toUpperCase());},
  addEventListener(type,fn){docHandlers[type]=fn;}
};
function run(){
  vm.runInNewContext(src,{XMLHttpRequest:FakeXHR,document,window:{addEventListener:(type,fn)=>winHandlers[type]=fn},navigator:{userAgent:'Chrome/47.0'},localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},setTimeout:fn=>{timers[++nextTimer]=fn;return nextTimer;},clearTimeout:id=>delete timers[id]});
}
const get=id=>document.getElementById(id), txt=id=>get(id).textContent, last=()=>get('screen').children[0];
function key(code){docHandlers.keydown({keyCode:code,preventDefault(){},stopPropagation(){}});}
function emit(type,value,origin='https://www.tiktok.com',source=last().contentWindow){winHandlers.message({origin,source,data:{'x-tiktok-player':true,type,value}});}
function add(value){get('add').click();get('link').value=value;get('linkform').emit('submit',{preventDefault(){}});}
run();
assert.equal(txt('engine'),'Chromium 47');
assert.equal(txt('position'),'Clip 1 / 1');
assert.equal(document.activeElement.id,'play');
key(13);
assert.match(last().src,/6718335390845095173/);
emit('onPlayerReady');assert.match(txt('status'),/Player bereit/);
key(13);assert.equal(messages.at(-1).data.type,'play');assert.equal(messages.at(-1).origin,'https://www.tiktok.com');
emit('onStateChange',1);assert.equal(txt('status'),'Wiedergabe läuft.');
key(13);assert.equal(messages.at(-1).data.type,'pause');
emit('onStateChange',2);assert.equal(txt('status'),'Pausiert.');
emit('onStateChange',1,'https://evil.example');assert.equal(txt('status'),'Pausiert.');
emit('onStateChange',1,'https://www.tiktok.com',{});assert.equal(txt('status'),'Pausiert.');
emit('onCurrentTime',{currentTime:3,duration:6});assert.equal(get('bar').style.width,'50%');
add('https://evil.example/@a/video/1234567890123456789');assert.match(txt('validation'),/Ungültiger/);
add('https://www.tiktok.com/@demo/video/1234567890123456789?foo=1');
assert.equal(txt('position'),'Clip 2 / 2');assert.equal(get('modal').hidden,true);
key(40);assert.equal(txt('position'),'Clip 1 / 2');
key(38);assert.equal(txt('position'),'Clip 2 / 2');
add('1234567890123456789');assert.equal(txt('position'),'Clip 2 / 2');
emit('onPlayerError',{errorCode:3002});assert.match(txt('status'),/3002/);
key(13);assert.match(txt('status'),/geladen/);
Object.values(timers).forEach(fn=>fn());assert.match(txt('status'),/Keine Antwort/);
get('add').click();key(10009);assert.equal(get('modal').hidden,true);
get('direct').click();assert.match(lastXhr.url,/127\.0\.0\.1:8098\/resolve/);
lastXhr.status=200;lastXhr.responseText=JSON.stringify({url:'https://v1.tiktokcdn.com/example.mp4'});lastXhr.onload();
assert.equal(last().src,'https://v1.tiktokcdn.com/example.mp4');assert.match(txt('status'),/TikTok-Direktwiedergabe läuft/);
get('direct').click();lastXhr.status=422;lastXhr.responseText=JSON.stringify({error:'Keine öffentlichen Videodaten empfangen.'});lastXhr.onload();
assert.match(txt('status'),/Keine öffentlichen Videodaten/);
get('diagnostic').click();assert.equal(last().src,'test.mp4');assert.match(txt('status'),/MP4 läuft/);
get('play').click();assert.equal(txt('status'),'MP4 pausiert.');
get('remove').click();assert.equal(txt('position'),'Clip 1 / 1');
run();assert.equal(txt('position'),'Clip 1 / 1');
get('remove').click();assert.equal(txt('position'),'Keine Clips');run();assert.equal(txt('position'),'Keine Clips');
console.log('PASS: manifest, navigation, validation, duplicate handling, persistence, secure origin/source checks, simulated player protocol, timeout, simulated local video and back key.');
