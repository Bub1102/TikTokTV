/* Run with Node and Playwright installed. All TikTok responses are simulated. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname,'../app');
const server = http.createServer((req,res)=>{
  const file=path.join(root,req.url==='/'?'index.html':req.url.replace(/^\//,''));
  if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) { res.writeHead(404);res.end();return; }
  const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mp4':'video/mp4'};
  const data=fs.readFileSync(file);
  res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Content-Length':data.length});res.end(data);
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.route('https://www.tiktok.com/player/v1/**',route=>route.fulfill({contentType:'text/html',body:`<body style="background:#14343c;color:white">Mock player<script>function send(type,value){parent.postMessage({'x-tiktok-player':true,type:type,value:value},'*')}send('onPlayerReady');window.addEventListener('message',function(e){if(e.data.type==='play')send('onStateChange',1);if(e.data.type==='pause')send('onStateChange',2)});</script></body>`}));
    await page.goto('http://127.0.0.1:'+server.address().port);
    assert.equal(await page.locator('#position').innerText(),'Clip 1 / 1');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'play');
    await page.screenshot({path:'/tmp/tiktoktv-start.png'});
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Player bereit'));
    assert.match(await page.locator('iframe').getAttribute('src'),/6718335390845095173/);
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Wiedergabe läuft.');
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Pausiert.');
    await page.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{origin:'https://evil.example',data:{'x-tiktok-player':true,type:'onStateChange',value:1}})));
    assert.equal(await page.locator('#status').innerText(),'Pausiert.');
    await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');
    assert.equal(await page.locator('#modal').isVisible(),true);
    await page.locator('#link').fill('https://evil.example/@a/video/1234567890123456789');
    await page.locator('#save').click();
    assert.match(await page.locator('#validation').innerText(),/Ungültiger/);
    await page.locator('#link').fill('https://www.tiktok.com/@demo/video/1234567890123456789?is_from_webapp=1');
    await page.locator('#save').click();
    assert.equal(await page.locator('#position').innerText(),'Clip 2 / 2');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('#position').innerText(),'Clip 1 / 2');
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.locator('#position').innerText(),'Clip 2 / 2');
    await page.reload();
    assert.equal(await page.locator('#position').innerText(),'Clip 1 / 2');
    await page.locator('#add').click();await page.keyboard.press('Escape');
    assert.equal(await page.locator('#modal').isVisible(),false);
    await page.locator('#diagnostic').click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('MP4 läuft'),{},{timeout:10000});
    assert.ok(await page.locator('video').evaluate(v=>v.videoWidth===360 && v.videoHeight===640));
    await page.screenshot({path:'/tmp/tiktoktv-mp4.png'});
    await page.locator('#play').click();await page.waitForFunction(()=>document.querySelector('#status').textContent==='MP4 pausiert.');
    await page.locator('#remove').click();assert.equal(await page.locator('#position').innerText(),'Clip 1 / 1');
    await page.locator('#remove').click();assert.equal(await page.locator('#position').innerText(),'Keine Clips');
    await page.reload();assert.equal(await page.locator('#position').innerText(),'Keine Clips');
    assert.deepEqual(errors,[]);
    console.log('PASS: module UI, remote navigation, mocked TikTok protocol, origin rejection, URL validation, storage, modal, H.264 playback/pause, removal, no JS errors.');
  } finally { if(browser) await browser.close();server.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
