(function(root,factory){
 const api=factory();
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.UniversalBrainBackup=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const TYPES=new Set(["memory","question","reflection","knowledge","skill","experience","prediction","outcome","assessment","conversation","consolidation","benchmark_run"]);
 const MAX_RECORDS=10000,MAX_PASSPHRASE=1024,DEFAULT_ITERATIONS=310000;
 function stable(value){
  if(Array.isArray(value))return value.map(stable);
  if(value&&typeof value==="object"){const out={};for(const key of Object.keys(value).sort())out[key]=stable(value[key]);return out;}
  return value;
 }
 function cryptoFor(options){const api=options&&options.crypto||(typeof globalThis!=="undefined"?globalThis.crypto:null);if(!api||!api.subtle)throw Error("Trình duyệt không hỗ trợ Web Crypto.");return api;}
 async function sha256(value,cryptoApi){
  const api=cryptoApi||(typeof globalThis!=="undefined"?globalThis.crypto:null);
  if(!api||!api.subtle||typeof api.subtle.digest!=="function")throw Error("Trình duyệt không hỗ trợ Web Crypto SHA-256.");
  const bytes=new TextEncoder().encode(JSON.stringify(stable(value))),digest=await api.subtle.digest("SHA-256",bytes);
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
   if(ids.has(id))throw Error("Bản sao lưu có ID trùng: "+id);ids.add(id);
   const type=String(row.type||"memory");if(!TYPES.has(type))throw Error("Loại bản ghi không được hỗ trợ: "+type);
   const raw=row.content??row.text??row.lesson??row.source;
   if(typeof raw!=="string"||!raw.trim())throw Error("Bản ghi "+id+" thiếu nội dung văn bản.");
   if(raw.length>1000000)throw Error("Bản ghi "+id+" vượt giới hạn 1 MB.");
   return {...row,id,type,content:raw};
  });
 }
 async function createBackup(records,options){
  const opts=options||{},rows=normalizeRecords(records);
  return {app:"Universal Brain",edition:"Core",formatVersion:2,schemaVersion:Number(opts.schemaVersion)||1,database:String(opts.database||"universal-brain-v03"),exportedAt:new Date().toISOString(),recordCount:rows.length,integrity:{algorithm:"SHA-256",scope:"records",digest:await sha256(rows,opts.crypto)},records:rows};
 }
 function bytesToBase64(bytes){
  let binary="";for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,Math.min(i+0x8000,bytes.length)));
  if(typeof btoa==="function")return btoa(binary);
  if(typeof Buffer!=="undefined")return Buffer.from(bytes).toString("base64");
  throw Error("Trình duyệt không hỗ trợ mã hóa Base64.");
 }
 function base64ToBytes(value){
  if(typeof value!=="string"||value.length>32*1024*1024)throw Error("Ciphertext không hợp lệ hoặc quá lớn.");
  if(typeof atob==="function"){const binary=atob(value),out=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);return out;}
  if(typeof Buffer!=="undefined")return new Uint8Array(Buffer.from(value,"base64"));
  throw Error("Trình duyệt không hỗ trợ giải mã Base64.");
 }
 function hex(bytes){return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");}
 function fromHex(value,length){
  if(typeof value!=="string"||value.length!==length*2||!/^[0-9a-f]+$/i.test(value))throw Error("Thông số mã hóa backup không hợp lệ.");
  const out=new Uint8Array(length);for(let i=0;i<length;i++)out[i]=parseInt(value.slice(i*2,i*2+2),16);return out;
 }
 async function deriveKey(passphrase,salt,iterations,api){
  const material=await api.subtle.importKey("raw",new TextEncoder().encode(passphrase),"PBKDF2",false,["deriveKey"]);
  return api.subtle.deriveKey({name:"PBKDF2",salt,iterations,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
 }
 async function encryptBackup(payload,passphrase,options){
  const password=String(passphrase||"");if(password.length<10||password.length>MAX_PASSPHRASE)throw Error("Mật khẩu backup phải dài từ 10 đến 1.024 ký tự.");
  const api=cryptoFor(options),salt=api.getRandomValues(new Uint8Array(16)),iv=api.getRandomValues(new Uint8Array(12)),iterations=DEFAULT_ITERATIONS,key=await deriveKey(password,salt,iterations,api);
  const plain=new TextEncoder().encode(JSON.stringify(stable(payload))),cipher=await api.subtle.encrypt({name:"AES-GCM",iv},key,plain);
  return {app:"Universal Brain",edition:"Core",encrypted:true,encryption:{algorithm:"AES-256-GCM",kdf:"PBKDF2-SHA-256",iterations,salt:hex(salt),iv:hex(iv)},ciphertext:bytesToBase64(new Uint8Array(cipher))};
 }
 async function createEncryptedBackup(records,options){
  const opts=options||{};if(!opts.passphrase)throw Error("Cần mật khẩu để mã hóa backup.");
  const payload=await createBackup(records,opts);return encryptBackup(payload,opts.passphrase,opts);
 }
 async function decryptBackup(envelope,passphrase,options){
  if(!envelope||envelope.encrypted!==true||!envelope.encryption)throw Error("Đây không phải backup đã mã hóa của Universal Brain.");
  const password=String(passphrase||"");if(!password||password.length>MAX_PASSPHRASE)throw Error("Cần nhập mật khẩu backup hợp lệ.");
  const meta=envelope.encryption,iterations=Number(meta.iterations);
  if(meta.algorithm!=="AES-256-GCM"||meta.kdf!=="PBKDF2-SHA-256"||!Number.isInteger(iterations)||iterations<100000||iterations>600000)throw Error("Cấu hình mã hóa backup không được hỗ trợ.");
  const api=cryptoFor(options),salt=fromHex(meta.salt,16),iv=fromHex(meta.iv,12),key=await deriveKey(password,salt,iterations,api);
  let plain;try{plain=await api.subtle.decrypt({name:"AES-GCM",iv},key,base64ToBytes(envelope.ciphertext));}
  catch(_){throw Error("Không thể mở backup: mật khẩu sai hoặc file đã bị thay đổi.");}
  try{return JSON.parse(new TextDecoder().decode(plain));}catch(_){throw Error("Nội dung backup đã giải mã không phải JSON hợp lệ.");}
 }
 async function validateBackup(payload,options){
  const opts=options||{};if(payload&&payload.encrypted===true)throw Error("Backup đang được mã hóa; cần giải mã trước khi xác minh.");
  const rows=Array.isArray(payload)?payload:payload&&payload.records,normalized=normalizeRecords(rows);
  if(payload&&!Array.isArray(payload)&&payload.recordCount!==undefined&&Number(payload.recordCount)!==normalized.length)throw Error("Số lượng bản ghi không khớp header.");
  if(payload&&!Array.isArray(payload)&&payload.formatVersion!==undefined&&Number(payload.formatVersion)>2)throw Error("Định dạng backup mới hơn phiên bản ứng dụng.");
  let integrity="legacy-unverified";
  if(payload&&!Array.isArray(payload)&&payload.integrity){
   const meta=payload.integrity;if(meta.algorithm!=="SHA-256"||meta.scope!=="records"||typeof meta.digest!=="string")throw Error("Metadata checksum không được hỗ trợ.");
   const actual=await sha256(normalized,opts.crypto);if(actual!==meta.digest)throw Error("Checksum SHA-256 không khớp; file có thể đã hỏng hoặc bị thay đổi.");integrity="verified";
  }
  return {records:normalized,integrity,formatVersion:payload&&!Array.isArray(payload)?Number(payload.formatVersion)||1:0};
 }
 function planImport(incoming,current,schemaVersion){
  const rows=normalizeRecords(incoming),existing=Array.isArray(current)?current:[],known=new Set(existing.map(x=>x&&x.id).filter(Boolean)),seen=new Set(),added=[];
  for(const row of rows){if(seen.has(row.id))throw Error("Bản sao lưu có ID trùng: "+row.id);seen.add(row.id);if(known.has(row.id))continue;const created=Number(row.createdAt)||Date.now();added.push({...row,confidence:["unverified","partial","verified"].includes(row.confidence)?row.confidence:"unverified",createdAt:created,updatedAt:Number(row.updatedAt)||created,schemaVersion:Number(schemaVersion)||2});}
  return {added,skippedExisting:rows.length-added.length,total:rows.length};
 }
 return {version:"1.1.0",createBackup,encryptBackup,createEncryptedBackup,decryptBackup,validateBackup,planImport,sha256};
});
