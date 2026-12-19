const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const url=require('node:url');
let requestHandler,listenArgs,fetchCalls=0,reply={status:200,text:()=>Promise.resolve('')};
const id='6718335390845095173', media='https://v1.tiktokcdn.com/path/video.mp4?token=example';
const html=(item,statusCode=0)=>'<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">'+JSON.stringify({__DEFAULT_SCOPE__:{'webapp.video-detail':{statusCode,itemInfo:{itemStruct:item}}}})+'</script>';
const sandbox={module:{exports:{}},console,require(name){
  if(name==='url')return url;
  if(name==='http')return {createServer(fn){requestHandler=fn;return {on(){},listen(...args){listenArgs=args;}};}};
  if(name==='node-fetch')return (target,options)=>{fetchCalls++;assert.equal(target,'https://www.tiktok.com/@scout2015/video/'+id);assert.equal(options.redirect,'manual');return Promise.resolve(reply);};
  throw Error(name);
}};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../service/index.js'),'utf8'),sandbox);
assert.deepEqual(listenArgs,[8098,'127.0.0.1']);
const parse=sandbox.module.exports.parsePage;
assert.equal(parse(html({id,video:{playAddr:media}}),id).url,media);
assert.ok(parse(html({id,privateItem:true,video:{playAddr:media}}),id).error);
assert.ok(parse(html({id:'1',video:{playAddr:media}}),id).error);
assert.ok(parse(html({id,video:{playAddr:'https://tiktokcdn.com.evil.test/vid.mp4'}}),id).error);
assert.ok(parse(html({id,video:{playAddr:'http://tiktokcdn.com/vid.mp4'}}),id).error);
assert.ok(parse(html({id,video:{playAddr:media}},10204),id).error);
assert.ok(parse('<html>no data</html>',id).error);
function request(path,origin='http://localhost:8081') {
  return new Promise(resolve=>{
    const headers={};
    const res={setHeader(k,v){headers[k]=v;},end(v){resolve({status:this.statusCode,data:JSON.parse(v),headers});}};
    requestHandler({method:'GET',url:path,headers:{origin}},res);
  });
}
(async()=>{
  assert.equal((await request('/health')).data.version,'0.2.0');
  assert.equal((await request('/resolve?id=1&handle=x')).status,400);
  const target='/resolve?id='+id+'&handle=scout2015';
  assert.equal((await request(target,'https://evil.test')).status,403);
  assert.equal(fetchCalls,0);
  reply={status:200,text:()=>Promise.resolve(html({id,video:{playAddr:media}}))};
  const positive=await request(target);
  assert.equal(positive.status,200);assert.equal(positive.data.url,media);
  reply={status:403};
  assert.match((await request(target)).data.error,/HTTP 403/);
  assert.equal(fetchCalls,2);
  console.log('PASS: service loopback, public metadata, restricted host/origin, invalid input, no redirects, 403 handling.');
})().catch(err=>{console.error(err);process.exitCode=1;});
