const DB_NAME = "universal-brain-local";
const STORE = "records";
let db;

function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:"id"});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
function allRecords(){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,"readonly"), req=tx.objectStore(STORE).getAll();
    req.onsuccess=()=>resolve(req.result.sort((a,b)=>b.created-a.created));
    req.onerror=()=>reject(req.error);
  });
}
function put(record){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,"readwrite");
    tx.objectStore(STORE).put(record);
    tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error);
  });
}
function remove(id){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,"readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error);
  });
}
const $=id=>document.getElementById(id);
const types={semantic:"Kiến thức",episodic:"Trải nghiệm",procedural:"Kỹ năng / Quy trình",question:"Câu hỏi"};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function stamp(t){return new Date(t).toLocaleString("vi-VN",{dateStyle:"short",timeStyle:"short"});}
function id(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();}
async function render(){
  const records=await allRecords();
  const memories=records.filter(r=>r.kind==="memory");
  const questions=records.filter(r=>r.kind==="question");
  const reflections=records.filter(r=>r.kind==="reflection");
  $("memoryCount").textContent=`${memories.length} ký ức`;
  $("statMemories").textContent=memories.length;
  $("statQuestions").textContent=questions.length;
  $("statReflections").textContent=reflections.length;
  const q=$("searchMemory").value.trim().toLocaleLowerCase("vi");
  const shown=memories.filter(r=>!q||r.text.toLocaleLowerCase("vi").includes(q));
  list("memoryList",shown,r=>`<span class="meta">${types[r.type]||"Ký ức"} · ${stamp(r.created)}</span><p>${esc(r.text)}</p>`,true);
  list("questionList",questions,r=>`<span class="meta">Câu hỏi nghiên cứu · ${stamp(r.created)}</span><p>${esc(r.text)}</p>`,true);
  list("reflectionList",reflections,r=>`<span class="meta">Bài học · ${stamp(r.created)}</span><p>${esc(r.text)}</p>`,true);
}
function list(target,records,body,canDelete){
  const el=$(target);
  if(!records.length){el.className="items empty";el.textContent="Chưa có dữ liệu phù hợp.";return;}
  el.className="items";
  el.innerHTML=records.map(r=>`<article class="item">${body(r)}${canDelete?`<div class="item-actions"><button data-delete="${esc(r.id)}">Xóa</button></div>`:""}</article>`).join("");
  el.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",async()=>{await remove(b.dataset.delete);render();}));
}
$("saveMemory").addEventListener("click",async()=>{
  const text=$("memoryText").value.trim();if(!text)return alert("Hãy nhập nội dung trước.");
  await put({id:id(),kind:"memory",type:$("memoryType").value,text,created:Date.now()});
  $("memoryText").value="";render();
});
$("addQuestion").addEventListener("click",async()=>{
  const text=$("questionText").value.trim();if(!text)return alert("Hãy nhập câu hỏi.");
  await put({id:id(),kind:"question",text,created:Date.now(),status:"open"});
  $("questionText").value="";render();
});
$("saveReflection").addEventListener("click",async()=>{
  const text=$("reflectionText").value.trim();if(!text)return alert("Hãy nhập bài học.");
  await put({id:id(),kind:"reflection",text,created:Date.now()});
  $("reflectionText").value="";render();
});
$("searchMemory").addEventListener("input",render);
$("exportData").addEventListener("click",async()=>{
  const data={app:"Universal Brain",version:"0.1",exportedAt:new Date().toISOString(),records:await allRecords()};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="universal-brain-memory.json";a.click();URL.revokeObjectURL(url);
});
(async()=>{
  try{db=await openDB();await render();if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});}
  catch(e){$("status").textContent="Không mở được bộ nhớ trên trình duyệt này: "+e.message;}
})();