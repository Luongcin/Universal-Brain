"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const handler=require("../api/sync.js");
function response(){const state={code:200,headers:{},body:null,ended:false};return {state,setHeader(k,v){state.headers[k]=v;},status(code){state.code=code;return this;},json(body){state.body=body;return this;},end(){state.ended=true;return this;}};}
async function invoke(req){const res=response();await handler({headers:{},...req},res);return res.state;}
test("encrypted sync API authenticates, reads, writes with CAS and refuses conflicts",async()=>{
 const keys=["UB_ACCESS_TOKEN","UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN","UB_SYNC_RATE_LIMIT_MAX"];
 const env=Object.fromEntries(keys.map(k=>[k,process.env[k]])),oldFetch=global.fetch;
 try{
  for(const key of keys)delete process.env[key];
  let r=await invoke({method:"POST",body:{action:"get"}});assert.equal(r.code,503);
  process.env.UB_ACCESS_TOKEN="sync-test-token";
  r=await invoke({method:"POST",headers:{authorization:"Bearer wrong"},body:{action:"get"}});assert.equal(r.code,401);
  r=await invoke({method:"POST",headers:{origin:"https://evil.example",authorization:"Bearer sync-test-token"},body:{action:"get"}});assert.equal(r.code,403);
  process.env.UPSTASH_REDIS_REST_URL="https://redis.example";
  process.env.UPSTASH_REDIS_REST_TOKEN="redis-test-token";
  const syncId="a".repeat(64);
  let mode="get-empty";
  global.fetch=async(url,options)=>{
   assert.match(String(url),/\/pipeline$/);
   const commands=JSON.parse(options.body);
   if(commands[0][0]==="INCR")return {ok:true,json:async()=>[{result:1},{result:1}]};
   if(commands[0][0]==="GET")return {ok:true,json:async()=>[{result:null}]};
   if(commands[0][0]==="EVAL")return {ok:true,json:async()=>[{result:mode==="put-ok"?1:-4}]};
   throw Error("Unexpected Redis command");
  };
  r=await invoke({method:"POST",headers:{origin:"https://luongcin.github.io",authorization:"Bearer sync-test-token"},body:{action:"get",syncId}});
  assert.equal(r.code,200);assert.equal(r.body.version,0);assert.equal(r.body.payload,null);
  const payload={encrypted:true,encryption:{algorithm:"AES-256-GCM",kdf:"PBKDF2-SHA-256",iterations:310000,salt:"a".repeat(32),iv:"b".repeat(24)},ciphertext:Buffer.from("x".repeat(48)).toString("base64")};
  mode="put-ok";
  r=await invoke({method:"POST",headers:{origin:"https://luongcin.github.io",authorization:"Bearer sync-test-token"},body:{action:"put",syncId,expectedVersion:0,payload}});
  assert.equal(r.code,200);assert.equal(r.body.version,1);
  mode="conflict";
  r=await invoke({method:"POST",headers:{origin:"https://luongcin.github.io",authorization:"Bearer sync-test-token"},body:{action:"put",syncId,expectedVersion:0,payload}});
  assert.equal(r.code,409);assert.equal(r.body.currentVersion,3);
  r=await invoke({method:"POST",headers:{origin:"https://luongcin.github.io",authorization:"Bearer sync-test-token"},body:{action:"put",syncId,expectedVersion:0,payload:{encrypted:false}}});
  assert.equal(r.code,400);
 }finally{
  global.fetch=oldFetch;
  for(const [key,value] of Object.entries(env)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
 }
});
