"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const handler=require("../api/health.js");
function response(){const state={code:200,headers:{},body:null,ended:false};return {state,setHeader(k,v){state.headers[k]=v;},status(code){state.code=code;return this;},json(body){state.body=body;return this;},end(){state.ended=true;return this;}};}
async function invoke(req){const res=response();await handler({headers:{},...req},res);return res.state;}
test("backend health check reports only readiness booleans and verifies Redis/provider connectivity",async()=>{
 const keys=["UB_ACCESS_TOKEN","OPENAI_API_KEY","OPENAI_MODEL","OPENAI_BASE_URL","UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN"];
 const env=Object.fromEntries(keys.map(k=>[k,process.env[k]])),oldFetch=global.fetch;
 try{
  for(const key of keys)delete process.env[key];
  let r=await invoke({method:"POST"});assert.equal(r.code,503);assert.equal(r.body.ready,false);
  process.env.UB_ACCESS_TOKEN="health-test-token";
  process.env.OPENAI_API_KEY="provider-secret-test";
  process.env.OPENAI_MODEL="test-model";
  process.env.UPSTASH_REDIS_REST_URL="https://redis.example";
  process.env.UPSTASH_REDIS_REST_TOKEN="redis-secret-test";
  r=await invoke({method:"POST",headers:{authorization:"Bearer bad"}});assert.equal(r.code,401);
  r=await invoke({method:"POST",headers:{origin:"https://attacker.example",authorization:"Bearer health-test-token"}});assert.equal(r.code,403);
  let pings=0,models=0;
  global.fetch=async(url,options)=>{
   if(String(url).endsWith("/pipeline")){pings++;const commands=JSON.parse(options.body);assert.equal(commands[0][0],"PING");return {ok:true,json:async()=>[{result:"PONG"}]};}
   models++;const body=JSON.parse(options.body);assert.equal(body.model,"test-model");assert.equal(body.messages[0].content,"Reply with OK only.");return {ok:true,json:async()=>({choices:[{message:{content:"OK"}}]})};
  };
  r=await invoke({method:"POST",headers:{origin:"https://luongcin.github.io",authorization:"Bearer health-test-token"}});
  assert.equal(r.code,200);assert.equal(r.body.ready,true);assert.equal(r.body.checks.redisReachable,true);assert.equal(r.body.checks.modelReachable,true);
  assert.equal(pings,1);assert.equal(models,1);
  const serialized=JSON.stringify(r.body);assert.ok(!serialized.includes("provider-secret-test"));assert.ok(!serialized.includes("redis-secret-test"));
 }finally{
  global.fetch=oldFetch;
  for(const [key,value] of Object.entries(env)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
 }
});
