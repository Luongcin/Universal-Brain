/* Universal Brain Cognitive Core
 * Deterministic, local-first cognitive primitives. No LLM, no claims of consciousness.
 * Version 1.0.0 — pure functions, bounded work for mobile devices.
 */
(function (root) {
  "use strict";
  const VERSION = "1.0.0";
  const STOP = new Set(["va","la","cua","cho","voi","mot","nhung","cac","trong","tren","duoi","khi","thi","ma","da","se","co","khong","toi","ban","nay","do","gi","nao","the","nhu","tu","den","ve","hay","can","duoc","ra","vao","tai","theo","neu","vi","de","hon","rat","nhieu"]);
  function normalize(value) {
    return String(value == null ? "" : value).toLocaleLowerCase("vi")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }
  function tokenize(value) {
    return normalize(value).split(/\s+/).filter(t => t.length > 1 && !STOP.has(t));
  }
  function uniqueTokens(value) { return [...new Set(tokenize(value))]; }
  function recordText(r) {
    return [r.title, r.content, r.evidence, ...(Array.isArray(r.tags) ? r.tags : [])].join(" ");
  }
  function score(query, record, now) {
    const q = uniqueTokens(query);
    if (!q.length) return 0;
    const title = new Set(tokenize(record.title));
    const body = new Set(tokenize(record.content));
    const evidence = new Set(tokenize(record.evidence));
    const tags = new Set((Array.isArray(record.tags) ? record.tags : []).flatMap(tokenize));
    let points = 0, possible = 0, hits = 0;
    for (const term of q) {
      const weight = title.has(term) ? 3.2 : body.has(term) ? 1.5 : evidence.has(term) ? 0.8 : tags.has(term) ? 1.1 : 0;
      possible += 3.2;
      if (weight) { points += weight; hits++; }
    }
    let value = points / possible;
    const phrase = normalize(query);
    const titleText = normalize(record.title);
    if (phrase.length > 5 && titleText.includes(phrase)) value += 0.18;
    const ageDays = Math.max(0, (now - Number(record.updatedAt || record.createdAt || now)) / 86400000);
    const recency = 1 + Math.min(0.08, 0.08 * Math.exp(-ageDays / 45));
    value = Math.min(1, value * recency);
    return { value, hits, terms: q.length };
  }
  function epistemic(record,records){
    if(!record||record.type!=="knowledge")return {epistemicStatus:"not-knowledge",usableAsEvidence:false};
    const gate=root.UniversalBrainQualityGate;
    if(!gate)return {epistemicStatus:"unassessed",usableAsEvidence:false,epistemicWarning:"Quality gate unavailable."};
    const assessment=gate.assess(record,records);
    return {epistemicStatus:assessment.trainingEligible?"verified":"unverified",usableAsEvidence:assessment.trainingEligible,epistemicIssues:assessment.issues.map(x=>x.detail)};
  }
  function retrieve(query, records, options) {
    if (root.UniversalBrainRetrieval) return root.UniversalBrainRetrieval.retrieve(query, records, options);
    const opts = options || {}, now = Number(opts.now) || Date.now();
    const limit = Math.max(1, Math.min(30, Number(opts.limit) || 8));
    const source = Array.isArray(records) ? records : [];
    const ranked = source.filter(r => r && r.type !== "conversation" && String(r.content || "").trim())
      .map(r => { const s = score(query, r, now); return Object.assign({}, r, epistemic(r,source), { relevance: Number(s.value.toFixed(4)), matchedTerms: s.hits, queryTerms: s.terms }); })
      .filter(r => r.relevance >= (opts.threshold == null ? 0.08 : opts.threshold))
      .sort((a,b) => b.relevance-a.relevance || (Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0))
      .slice(0, limit);
    return ranked;
  }
  function expandAssociations(ranked, records, maxExtra) {
    const byId = new Map((Array.isArray(records) ? records : []).map(r => [r.id,r]));
    const seen = new Set(ranked.map(r => r.id)), extra = [], queue = [];
    for (const seed of ranked.slice(0, 5)) queue.push({record:seed, depth:0});
    const limit = Math.max(1, Math.min(12, Number(maxExtra) || 4));
    while (queue.length && extra.length < limit) {
      const current = queue.shift();
      if (current.depth >= 2) continue;
      for (const link of (Array.isArray(current.record.links) ? current.record.links : [])) {
        if (!link || !link.id || seen.has(link.id)) continue;
        const target = byId.get(link.id);
        if (!target || target.type === "conversation") continue;
        seen.add(link.id);
        const depth = current.depth + 1;
        const item = Object.assign({}, target, epistemic(target, records), {
          relevance: Number((Number(current.record.relevance || 0) * Math.pow(0.45, depth)).toFixed(4)),
          association: { from: current.record.id, relation: link.relation || "related", depth }
        });
        extra.push(item);
        queue.push({record:item, depth});
        if (extra.length >= limit) break;
      }
    }
    return extra;
  }
  function detectEvidenceGaps(query, ranked) {
    const gaps = [];
    if (!ranked.length) gaps.push("Chưa tìm thấy ký ức liên quan đủ mạnh.");
    if (ranked.length && ranked.every(r => !String(r.evidence || "").trim())) gaps.push("Các ký ức phù hợp chưa có nguồn hoặc bằng chứng được ghi kèm.");
    if (ranked.some(r => r.type === "knowledge" && (r.epistemicStatus !== "verified" || r.usableAsEvidence !== true))) gaps.push("Có tri thức chưa qua cổng kiểm định nội dung; không được xem là sự thật đã xác nhận.");
    if (ranked.length && ranked[0].relevance < 0.25) gaps.push("Mức liên quan còn thấp; cần làm rõ thuật ngữ hoặc bối cảnh.");
    if (!tokenize(query).length) gaps.push("Đầu vào chưa có đủ từ khóa nội dung để truy xuất.");
    return gaps;
  }
  function inspectLinks(ranked) {
    const warnings = [];
    for (const r of ranked) {
      for (const link of (Array.isArray(r.links) ? r.links : [])) {
        if (link && link.relation === "possible_conflict") warnings.push({ from: r.id, to: link.id, kind: "possible_conflict", note: "Liên kết được ghi là mâu thuẫn tiềm năng; cần đối chiếu nội dung gốc." });
      }
    }
    return warnings;
  }
  function reflect(query, ranked, expanded) {
    const all = ranked.concat(expanded || []);
    const gaps = detectEvidenceGaps(query, ranked);
    const warnings = inspectLinks(all);
    const evidenceCount = ranked.filter(r => String(r.evidence || "").trim()).length;
    const verifiedCount = ranked.filter(r => r.epistemicStatus === "verified" && r.usableAsEvidence === true).length;
    const confidenceLevel = !ranked.length ? "insufficient" : (ranked[0].relevance >= 0.55 && evidenceCount > 0 && verifiedCount > 0 ? "moderate" : "limited");
    return {
      confidence: confidenceLevel,
      evidenceCoverage: ranked.length ? Number((evidenceCount / ranked.length).toFixed(2)) : 0,
      verifiedCoverage: ranked.length ? Number((verifiedCount / ranked.length).toFixed(2)) : 0,
      gaps, warnings,
      conclusion: confidenceLevel === "insufficient" ? "Chưa đủ dữ liệu trong bộ nhớ để kết luận." :
        confidenceLevel === "moderate" ? "Có ký ức liên quan và một phần bằng chứng; vẫn cần kiểm tra phạm vi áp dụng." :
        "Chỉ có căn cứ hạn chế từ bộ nhớ; không nên xem đây là kết luận đã xác minh."
    };
  }
  function generateCuriosity(query, reflection, ranked) {
    const questions = [];
    if (!ranked.length) questions.push("Cần tìm nguồn đáng tin cậy nào để trả lời: " + String(query).slice(0, 180) + "?");
    if (reflection.gaps.some(g => g.includes("nguồn"))) questions.push("Nguồn gốc và bằng chứng trực tiếp của các thông tin liên quan là gì?");
    if (reflection.gaps.some(g => g.includes("chưa kiểm chứng"))) questions.push("Có cách kiểm tra độc lập nào cho các ký ức chưa kiểm chứng?");
    if (reflection.warnings.length) questions.push("Các bản ghi được gắn mâu thuẫn có khác nhau về thời điểm, điều kiện hoặc định nghĩa không?");
    if (ranked.length && ranked[0].relevance < 0.35) questions.push("Có thuật ngữ đồng nghĩa hoặc cách diễn đạt khác giúp tìm đúng ký ức không?");
    return [...new Set(questions)].slice(0, 4);
  }
  function process(query, records, options) {
    const retrieved = retrieve(query, records, options);
    const expanded = expandAssociations(retrieved, records, 4);
    const reflection = reflect(query, retrieved, expanded);
    return { version: VERSION, input: String(query || ""), retrieved, associated: expanded, reflection, epistemicSummary:{retrievedKnowledge:retrieved.filter(r=>r.type==="knowledge").length,verifiedKnowledge:retrieved.filter(r=>r.type==="knowledge"&&r.usableAsEvidence===true).length,unverifiedKnowledge:retrieved.filter(r=>r.type==="knowledge"&&r.usableAsEvidence!==true).length}, curiosity: generateCuriosity(query, reflection, retrieved), mode: "local-symbolic" };
  }
  function selfTest() {
    const sample = [
      {id:"a",type:"knowledge",title:"Bộ nhớ thống nhất",content:"Lưu ký ức và liên kết tri thức",evidence:"Tài liệu thiết kế",confidence:"verified",createdAt:Date.now(),links:[{id:"b",relation:"related"}]},
      {id:"b",type:"knowledge",title:"Đồ thị tri thức",content:"Quan hệ giữa các ký ức",confidence:"unverified",createdAt:Date.now(),links:[{id:"c",relation:"supports"}]},
      {id:"c",type:"knowledge",title:"Bằng chứng",content:"Nguồn và bằng chứng cho ký ức",confidence:"unverified",createdAt:Date.now()}
    ];
    const result = process("bộ nhớ thống nhất", sample);
    return [
      {name:"Chuẩn hóa tiếng Việt",ok:normalize("Đồ thị tri thức") === "do thi tri thuc"},
      {name:"Truy xuất có xếp hạng",ok:result.retrieved.length > 0 && result.retrieved[0].relevance > 0},
      {name:"Mở rộng liên kết nhiều bước",ok:result.associated.some(r=>r.id==="b") && result.associated.some(r=>r.id==="c" && r.association.depth===2)},
      {name:"Không tin nhãn verified nếu cổng chưa xác minh",ok:result.retrieved.filter(r=>r.type==="knowledge").every(r=>r.usableAsEvidence===false&&r.epistemicStatus==="unverified")},
      {name:"Phản tư độ tin cậy",ok:!!result.reflection.confidence&&result.reflection.verifiedCoverage===0},
      {name:"Tạo câu hỏi tò mò",ok:Array.isArray(result.curiosity)}
    ];
  }
  root.UniversalBrainCore = Object.freeze({ VERSION, normalize, tokenize, retrieve, expandAssociations, reflect, generateCuriosity, process, selfTest });
})(window);
