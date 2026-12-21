/* Universal Brain Platform Adapter.
 * Detects coarse capabilities only; no unique device fingerprint or cross-device tracking.
 */
(function(root){
 "use strict";
 function number(v){const n=Number(v);return Number.isFinite(n)&&n>0?n:null;}
 function profile(environment){
  const env=environment||{},nav=env.navigator||{},memory=number(nav.deviceMemory),cores=number(nav.hardwareConcurrency)||2,touch=Number(nav.maxTouchPoints)||0,saveData=!!(nav.connection&&nav.connection.saveData),mobile=touch>0||/iphone|ipad|ipod|android/i.test(String(nav.userAgent||""));
  let tier="balanced";
  if((memory&&memory<=4)||cores<=4||(mobile&&cores<=6)||(saveData&&mobile))tier="conservative";
  else if(memory>=8&&cores>=8)tier="high";
  const budgets={
   conservative:{retrievalLimit:5,maxCandidates:1200,maxGraphNodes:80,maxReasoningNodes:24,maxConsolidationDocuments:250,maxCandidatePairs:3500},
   balanced:{retrievalLimit:8,maxCandidates:3500,maxGraphNodes:150,maxReasoningNodes:48,maxConsolidationDocuments:550,maxCandidatePairs:9000},
   high:{retrievalLimit:12,maxCandidates:8000,maxGraphNodes:250,maxReasoningNodes:96,maxConsolidationDocuments:1000,maxCandidatePairs:18000}
  };
  const limits=Object.assign({},budgets[tier]);
  if(saveData){limits.retrievalLimit=Math.min(4,limits.retrievalLimit);limits.maxCandidates=Math.min(800,limits.maxCandidates);limits.maxGraphNodes=Math.min(60,limits.maxGraphNodes);}
  return {tier,mobile,memoryGiB:memory,logicalCores:cores,touchInput:touch>0,saveData,limits,profileReason:tier==="conservative"&&mobile?"mobile-device-conservative-budget":tier==="conservative"?"limited-or-unknown-device-budget":"reported-hardware-budget",deviceIdentity:"not-collected",storageMode:"local-first-indexeddb",crossDeviceSync:"not-configured",warning:"Năng lực phần cứng có thể bị trình duyệt ẩn hoặc báo không chính xác; ngân sách là giới hạn an toàn, không phải phép đo hiệu năng."};
 }
 async function storageHealth(environment){
  const nav=(environment||{}).navigator||(typeof navigator!=="undefined"?navigator:{}),storage=nav.storage;
  if(!storage)return {supported:false,persistent:null,usage:null,quota:null,usageRatio:null,warning:"Trình duyệt không cung cấp Storage Manager; cần sao lưu ngoài thiết bị."};
  let persistent=null,usage=null,quota=null;
  try{if(typeof storage.persisted==="function")persistent=!!(await storage.persisted());}catch(_){}
  try{if(typeof storage.estimate==="function"){const estimate=await storage.estimate();usage=number(estimate.usage)||0;quota=number(estimate.quota);}}catch(_){}
  return {supported:true,persistent,usage,quota,usageRatio:quota&&usage!==null?Number((usage/quota).toFixed(4)):null,warning:"Persistent storage không thay thế sao lưu ngoài thiết bị. IndexedDB vẫn thuộc phạm vi lưu trữ của trình duyệt và từng thiết bị."};
 }
 async function requestPersistence(environment){
  const nav=(environment||{}).navigator||(typeof navigator!=="undefined"?navigator:{}),storage=nav.storage;
  if(!storage||typeof storage.persist!=="function")return {supported:false,granted:false};
  try{return {supported:true,granted:!!(await storage.persist())};}catch(error){return {supported:true,granted:false,error:String(error&&error.message||error)};}
 }
 function selfTest(){
  const low=profile({navigator:{deviceMemory:2,hardwareConcurrency:2,maxTouchPoints:5}}),high=profile({navigator:{deviceMemory:16,hardwareConcurrency:12,maxTouchPoints:0}});
  return [
   {name:"Chọn ngân sách thận trọng cho thiết bị yếu",ok:low.tier==="conservative"&&low.limits.maxCandidates<high.limits.maxCandidates},
   {name:"Tăng ngân sách khi phần cứng tốt hơn",ok:high.tier==="high"&&high.limits.maxGraphNodes>low.limits.maxGraphNodes},
   {name:"Áp dụng ngân sách thận trọng cho iPhone-class mobile",ok:profile({navigator:{hardwareConcurrency:6,maxTouchPoints:5,userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"}}).tier==="conservative"},
   {name:"Không thu thập định danh thiết bị",ok:low.deviceIdentity==="not-collected"},
   {name:"Không giả vờ có đồng bộ nhiều thiết bị",ok:low.crossDeviceSync==="not-configured"&&low.storageMode==="local-first-indexeddb"},
   {name:"Bảo vệ chế độ tiết kiệm dữ liệu",ok:profile({navigator:{hardwareConcurrency:8,maxTouchPoints:2,connection:{saveData:true}}}).limits.retrievalLimit<=4}
  ];
 }
 root.UniversalBrainPlatform=Object.freeze({VERSION:"1.0.0",profile,storageHealth,requestPersistence,selfTest});
})(typeof window!=="undefined"?window:globalThis);
