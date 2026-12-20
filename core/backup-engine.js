(function(root,factory){
 const api=factory();
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.UniversalBrainBackup=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const TYPES=new Set(["memory","question","reflection","knowledge","skill","experience","prediction","outcome","assessment","conversation","consolidation","benchmark_run"]);
 const MAX_RECORDS=10000;
 function stable(value){
  if(Array.isArray(value))return value.map(stable);
  if(value&&typeof value==="object"){
   const out={};
   for(const key of Object.keys(value).sort())out[key]=stable(value[key]);
   return out;
  }
  return value;
 }
 async function sha256(value,cryptoApi){
  const api=cryptoApi||(typeof globalThis!=="undefined"?globalThis.crypto:null);
  if(!api||!api.subtle||typeof api.subtle.digest!=="function")throw Error("Trình duyệt không hỗ trợ Web Crypto SHA-256.");
  const bytes=new TextEncoder().encode(JSON.stringify(stable(value)));
  const digest=await api.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 }
 function normalizeRecords(rows){
  if(!Array.isArray(rows))throw Error("Bản sao lưu không có mảng records.");
  if(rows.length>MAX_RECORDS)throw Error("Bản sao lưu vượt giới hạn 10.000 bản ghi.");
  const ids=new Set();
  return rows.map((row,index)=>{
   if(!row||typeof row!=="object"||Array.isArray(row))throw Error("Bản ghi số "+(index+1)+" không hợp lệ.");
   const id=typeof row.id==="string"?row.id.trim():"";
   if(!id||id.length>300)throw Error("Bản ghi số "+(index+1)+" thiếu ID hợp lệ.");
   if(ids.has(id))throw Error("Bản sao lưu có ID trùng: "+id);
   ids.add(id);
   const type=String(row.type||"memory");
   if(!TYPES.has(type))throw Error("Loại bản ghi không được hỗ trợ: "+type);
   const raw=row.content??row.text??row.lesson??row.source;
   if(typeof raw!=="string"||!raw.trim())throw Error("Bản ghi "+id+" thiếu nội dung văn bản.");
   if(raw.length>1000000)throw Error("Bản ghi "+id+" vượt giới hạn 1 MB.");
   return {...row,id,type,content:raw};
  });
 }
 async function createBackup(records,options){
  const opts=options||{},rows=normalizeRecords(records);
  return {
   app:"Universal Brain",edition:"Core",formatVersion:2,
   schemaVersion:Number(opts.schemaVersion)||1,database:String(opts.database||"universal-brain-v03"),
   exportedAt:new Date().toISOString(),recordCount:rows.length,
   integrity:{algorithm:"SHA-256",scope:"records",digest:await sha256(rows,opts.crypto)},
   records:rows
  };
 }
 async function validateBackup(payload,options){
  const opts=options||{};
  const rows=Array.isArray(payload)?payload:payload&&payload.records;
  const normalized=normalizeRecords(rows);
  if(payload&&!Array.isArray(payload)&&payload.recordCount!==undefined&&Number(payload.recordCount)!==normalized.length)
   throw Error("Số lượng bản ghi không khớp header.");
  if(payload&&!Array.isArray(payload)&&payload.formatVersion!==undefined&&Number(payload.formatVersion)>2)
   throw Error("Định dạng backup mới hơn phiên bản ứng dụng.");
  let integrity="legacy-unverified";
  if(payload&&!Array.isArray(payload)&&payload.integrity){
   const meta=payload.integrity;
   if(meta.algorithm!=="SHA-256"||meta.scope!=="records"||typeof meta.digest!=="string")
    throw Error("Metadata checksum không được hỗ trợ.");
   const actual=await sha256(normalized,opts.crypto);
   if(actual!==meta.digest)throw Error("Checksum SHA-256 không khớp; file có thể đã hỏng hoặc bị thay đổi.");
   integrity="verified";
  }
  return {records:normalized,integrity,formatVersion:payload&&!Array.isArray(payload)?Number(payload.formatVersion)||1:0};
 }
 function planImport(incoming,current,schemaVersion){
  const rows=normalizeRecords(incoming),existing=Array.isArray(current)?current:[],known=new Set(existing.map(x=>x&&x.id).filter(Boolean)),seen=new Set(),added=[];
  for(const row of rows){
   if(seen.has(row.id))throw Error("Bản sao lưu có ID trùng: "+row.id);
   seen.add(row.id);
   if(known.has(row.id))continue;
   const created=Number(row.createdAt)||Date.now();
   added.push({...row,confidence:["unverified","partial","verified"].includes(row.confidence)?row.confidence:"unverified",createdAt:created,updatedAt:Number(row.updatedAt)||created,schemaVersion:Number(schemaVersion)||2});
  }
  return {added,skippedExisting:rows.length-added.length,total:rows.length};
 }
 return {version:"1.0.0",createBackup,validateBackup,planImport,sha256};
});
