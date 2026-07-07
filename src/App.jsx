import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import JSZip from "jszip";
import {
  Play, Plus, Save, Download, Upload, Video, GitBranch, Star, Type, Flag,
  Package, Trash2, X, Settings, Map as MapIcon, Briefcase, MessageSquare,
  Trophy, ChevronDown, AlertTriangle, Globe, Eye, RotateCcw, Home,
  FileJson, Undo2, Redo2, Filter, Check, Clock, Menu as MenuIcon
} from "lucide-react";

/* ================================================================
   FMV Player — 노코드 FMV 인터랙티브 게임엔진 (시제품 v1.0)
   NOVASCOPE · 개발지침 v1.0 확정안 반영
   - 노드 에디터(8종) / 플레이어 런타임(미리보기=배포본) / 웹 패키지 내보내기
   - 다국어: ko/en/ja/zh — 자막·음성 업로드 시 자동 활성화
   ================================================================ */

const LANGS = [
  { code: "ko-KR", label: "한국어", short: "KO" },
  { code: "en-US", label: "English", short: "EN" },
  { code: "ja-JP", label: "日本語", short: "JA" },
  { code: "zh-CN", label: "中文", short: "ZH" },
];

const NODE_W = 190;

const NODE_TYPES = {
  start:     { label: "START",  color: "#22c55e", icon: Play,          desc: "게임 시작 지점" },
  video:     { label: "비디오",   color: "#3b82f6", icon: Video,         desc: "영상 클립을 추가합니다" },
  choice:    { label: "선택지",   color: "#a855f7", icon: GitBranch,     desc: "사용자 선택지를 만듭니다" },
  condition: { label: "조건",    color: "#10b981", icon: Filter,        desc: "조건에 따라 분기합니다" },
  score:     { label: "점수",    color: "#06b6d4", icon: Star,          desc: "점수/변수 값을 변경합니다" },
  text:      { label: "텍스트",   color: "#f97316", icon: Type,          desc: "텍스트를 표시합니다" },
  item:      { label: "아이템",   color: "#ef4444", icon: Package,       desc: "아이템을 획득/제거합니다" },
  ending:    { label: "엔딩",    color: "#eab308", icon: Flag,          desc: "게임의 엔딩을 설정합니다" },
};

const ICONS = ["🏛️","🎨","🍜","☕","🗺️","⛰️","🌊","🏮","🏯","🚡","🚂","🎡","🛍️","📸","🌅","🍲","🏖️","⛩️","🚴","🎣"];
const CHOICE_COLORS = ["#3b82f6", "#a855f7", "#f59e0b", "#10b981"];
const BG_GRADS = [
  "linear-gradient(135deg,#1e3a5f,#0f2027)", "linear-gradient(135deg,#3a2c5f,#1a1030)",
  "linear-gradient(135deg,#5f3a2c,#2a1508)", "linear-gradient(135deg,#2c5f4a,#0d2a1e)",
];

const DEFAULT_THEME = {
  choice: { shape: "rounded", layout: "row", showLabels: true, animation: "slide" },
  subtitle: { size: "M", color: "#ffffff", speakerColor: "#93c5fd", background: "bubble", position: "bottom", font: "sans" },
  hud: { playerName: "Traveler", avatar: "🧳" },
};

const uid = () => Math.random().toString(36).slice(2, 8);
const tt = (map, lang, fb = "ko-KR") => {
  if (!map) return "";
  if (typeof map === "string") return map;
  return map[lang] || map[fb] || Object.values(map).find((v) => v) || "";
};
const mkText = (ko, en, ja, zh) => {
  const m = { "ko-KR": ko };
  if (en) m["en-US"] = en; if (ja) m["ja-JP"] = ja; if (zh) m["zh-CN"] = zh;
  return m;
};
const fmtDur = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const OPS = [">=", "<=", "=", "!=", ">", "<"];
const evalOp = (a, op, b) => op === ">=" ? a >= b : op === "<=" ? a <= b : op === "=" ? a === b : op === "!=" ? a !== b : op === ">" ? a > b : a < b;

const storageSafe = {
  async get(k) { try { const r = await window.storage.get(k); return r ? r.value : null; } catch { return null; } },
  async set(k, v) { try { await window.storage.set(k, v); return true; } catch { return false; } },
};

/* ---------------- 데모 프로젝트: 여행하기 좋은 한국 — 강원편 ---------------- */
function makeDemoProject() {
  const N = (id, type, x, y, data) => ({ id, type, x, y, data });
  const E = (from, port, to) => ({ id: uid(), from, port: String(port), to });
  const nodes = [
    N("start", "start", 40, 330, {}),
    N("n1", "video", 260, 300, {
      title: mkText("강원도 여행의 시작", "Journey Begins in Gangwon", "江原道の旅の始まり", "江原道之旅的开始"),
      videoFile: null, duration: 6, thumb: null, score: 0, bg: 0,
      speaker: mkText("가이드 지혜", "Guide Jihye", "ガイドのジヘ", "导游智慧"),
      subtitle: mkText(
        "여행하기 좋은 한국 — 이번 편은 강원도입니다. 어디부터 가볼까요?",
        "Korea, Perfect for Travel — this episode: Gangwon-do. Where shall we go first?",
        "旅に最適な韓国 — 今回は江原道です。どこから行きましょうか？",
        "适合旅行的韩国 — 本期是江原道。我们先去哪里呢？"
      ),
      audio: {}, trimStart: 0, trimEnd: null,
    }),
    N("n2", "choice", 520, 280, {
      question: mkText("어디로 떠날까요?", "Where shall we head?", "どこへ行きましょうか？", "我们去哪里？"),
      speaker: mkText("지혜", "Jihye", "ジヘ", "智慧"), timer: 0, defaultChoice: 0,
      options: [
        { id: "o1", text: mkText("설악산 케이블카", "Seoraksan Cable Car", "雪岳山ケーブルカー", "雪岳山缆车"), icon: "⛰️", color: CHOICE_COLORS[0], score: 30 },
        { id: "o2", text: mkText("강릉 커피거리", "Gangneung Coffee Street", "江陵コーヒー通り", "江陵咖啡街"), icon: "☕", color: CHOICE_COLORS[1], score: 20 },
        { id: "o3", text: mkText("춘천 닭갈비 골목", "Chuncheon Dakgalbi Alley", "春川タッカルビ横丁", "春川鸡排一条街"), icon: "🍜", color: CHOICE_COLORS[2], score: 20 },
      ],
    }),
    N("n3", "video", 800, 90, {
      title: mkText("설악산 케이블카"), videoFile: null, duration: 7, thumb: null, score: 30, bg: 3,
      speaker: mkText("지혜"), subtitle: mkText("권금성까지 단 5분 — 발 아래로 단풍 바다가 펼쳐집니다.", "Just 5 minutes to Gwongeumseong — a sea of autumn leaves below."),
      audio: {}, trimStart: 0, trimEnd: null,
    }),
    N("n4", "item", 1060, 90, { itemId: "badge", name: mkText("설악산 기념 배지", "Seoraksan Badge"), icon: "⛰️", action: "add" }),
    N("n5", "video", 800, 300, {
      title: mkText("강릉 안목해변 카페"), videoFile: null, duration: 7, thumb: null, score: 20, bg: 1,
      speaker: mkText("지혜"), subtitle: mkText("바다를 마주한 커피 한 잔 — 강릉의 아침은 여기서 시작됩니다.", "A coffee facing the sea — mornings in Gangneung start here."),
      audio: {}, trimStart: 0, trimEnd: null,
    }),
    N("n6", "video", 800, 510, {
      title: mkText("춘천 닭갈비 골목"), videoFile: null, duration: 6, thumb: null, score: 20, bg: 2,
      speaker: mkText("지혜"), subtitle: mkText("50년 전통의 골목 — 매콤한 향이 발길을 붙잡습니다.", "A 50-year-old alley — the spicy aroma stops you in your tracks."),
      audio: {}, trimStart: 0, trimEnd: null,
    }),
    N("n7", "choice", 1300, 300, {
      question: mkText("해질녘, 마지막 일정은?", "As the sun sets, one last stop?"),
      speaker: mkText("지혜"), timer: 0, defaultChoice: 0,
      options: [
        { id: "o1", text: mkText("주문진 바다", "Jumunjin Sea"), icon: "🌊", color: CHOICE_COLORS[0], score: 20 },
        { id: "o2", text: mkText("강릉 전통시장", "Gangneung Market"), icon: "🏮", color: CHOICE_COLORS[2], score: 15 },
      ],
    }),
    N("n8", "condition", 1560, 180, { varKey: "score", op: ">=", value: 80 }),
    N("n9", "video", 1820, 60, {
      title: mkText("히든 — 정동진 일출", "Hidden — Jeongdongjin Sunrise"), videoFile: null, duration: 7, thumb: null, score: 50, bg: 3,
      speaker: mkText("지혜"), subtitle: mkText("높은 점수의 여행자에게만 — 정동진의 일출을 선물합니다.", "Only for high-scoring travelers — the sunrise of Jeongdongjin."),
      audio: {}, trimStart: 0, trimEnd: null,
    }),
    N("n10", "video", 1820, 300, {
      title: mkText("바닷가의 저녁"), videoFile: null, duration: 6, thumb: null, score: 10, bg: 0,
      speaker: mkText("지혜"), subtitle: mkText("파도 소리와 함께 하루를 마무리합니다.", "The day ends with the sound of waves."),
      audio: {}, trimStart: 0, trimEnd: null,
    }),
    N("n11", "video", 1560, 480, {
      title: mkText("시장의 밤"), videoFile: null, duration: 6, thumb: null, score: 15, bg: 2,
      speaker: mkText("지혜"), subtitle: mkText("닭강정과 메밀전 — 시장의 밤은 언제나 옳습니다.", "Dakgangjeong and buckwheat pancakes — market nights never disappoint."),
      audio: {}, trimStart: 0, trimEnd: null,
    }),
    N("n12", "ending", 2080, 300, {
      title: mkText("강원도의 추억", "Memories of Gangwon"),
      summary: mkText("당신의 선택이 만든 단 하나의 강원도 여행이 완성되었습니다.", "Your choices have created a one-of-a-kind Gangwon journey."),
      reward: mkText("리워드 — 강원 지역 소비 쿠폰 (시범사업 정책 확정 후 발급)", "Reward — Gangwon local coupon (issued after pilot policy confirmation)"),
    }),
  ];
  const edges = [
    E("start", "out", "n1"), E("n1", "out", "n2"),
    E("n2", 0, "n3"), E("n2", 1, "n5"), E("n2", 2, "n6"),
    E("n3", "out", "n4"), E("n4", "out", "n7"), E("n5", "out", "n7"), E("n6", "out", "n7"),
    E("n7", 0, "n8"), E("n7", 1, "n11"),
    E("n8", "yes", "n9"), E("n8", "no", "n10"),
    E("n9", "out", "n12"), E("n10", "out", "n12"), E("n11", "out", "n12"),
  ];
  return {
    meta: { title: mkText("여행하기 좋은 한국 — 강원편", "Korea, Perfect for Travel — Gangwon", "旅に最適な韓国 — 江原道編", "适合旅行的韩国 — 江原道篇"), resolution: "1920x1080", fps: 30, defaultLanguage: "ko-KR" },
    theme: JSON.parse(JSON.stringify(DEFAULT_THEME)),
    variables: [{ key: "score", initial: 0 }],
    nodes, edges,
    missions: [
      { id: "m1", name: mkText("커피거리 방문하기", "Visit Coffee Street"), trigger: "n5" },
      { id: "m2", name: mkText("히든 장면 발견하기", "Find the hidden scene"), trigger: "n9" },
    ],
  };
}

/* ---------------- 배포 전 검증기 ---------------- */
function validateProject(p) {
  const errors = [], warns = [];
  const byId = Object.fromEntries(p.nodes.map((n) => [n.id, n]));
  const start = p.nodes.find((n) => n.type === "start");
  if (!start) errors.push("START 노드가 없습니다.");
  const outEdges = (id) => p.edges.filter((e) => e.from === id);
  // 도달성 검사
  const reach = new Set();
  if (start) {
    const q = [start.id];
    while (q.length) {
      const id = q.shift();
      if (reach.has(id)) continue;
      reach.add(id);
      outEdges(id).forEach((e) => byId[e.to] && q.push(e.to));
    }
  }
  p.nodes.forEach((n) => {
    const T = NODE_TYPES[n.type].label;
    if (!reach.has(n.id) && n.type !== "start") warns.push(`[${T} ${n.id}] START에서 도달할 수 없는 노드`);
    if (n.type === "video" && !n.data.videoFile) warns.push(`[비디오 ${n.id}] 영상 미연결 — 시뮬레이션 배경으로 재생됩니다`);
    if (n.type === "choice") {
      n.data.options.forEach((o, i) => {
        if (!p.edges.find((e) => e.from === n.id && e.port === String(i)))
          errors.push(`[선택지 ${n.id}] 옵션 ${String.fromCharCode(65 + i)}의 다음 노드가 연결되지 않음`);
      });
    } else if (n.type === "condition") {
      if (!p.edges.find((e) => e.from === n.id && e.port === "yes")) errors.push(`[조건 ${n.id}] YES 출력이 연결되지 않음`);
      if (!p.edges.find((e) => e.from === n.id && e.port === "no")) errors.push(`[조건 ${n.id}] NO 출력이 연결되지 않음`);
      const vars = ["score", ...p.variables.map((v) => v.key)];
      if (!vars.includes(n.data.varKey)) errors.push(`[조건 ${n.id}] 정의되지 않은 변수 참조: ${n.data.varKey}`);
    } else if (n.type !== "ending" && n.type !== "choice") {
      if (!p.edges.find((e) => e.from === n.id && e.port === "out"))
        (n.type === "start" ? errors : warns).push(`[${T} ${n.id}] 다음 노드가 연결되지 않음`);
    }
  });
  const endings = p.nodes.filter((n) => n.type === "ending");
  if (!endings.length) errors.push("엔딩 노드가 최소 1개 필요합니다.");
  else if (!endings.some((n) => reach.has(n.id))) errors.push("도달 가능한 엔딩이 없습니다.");
  return { errors, warns, ok: errors.length === 0 };
}

/* ---------------- 활성 언어 자동 계산 (자막/음성 업로드 시 자동 활성화) ---------------- */
function enabledLanguages(p) {
  const on = new Set([p.meta.defaultLanguage]);
  p.nodes.forEach((n) => {
    LANGS.forEach(({ code }) => {
      const d = n.data || {};
      const has = (m) => m && typeof m === "object" && m[code] && String(m[code]).trim();
      if (has(d.subtitle) || has(d.question) || has(d.text) || has(d.title) || (d.audio && d.audio[code])) on.add(code);
      (d.options || []).forEach((o) => { if (has(o.text)) on.add(code); });
    });
  });
  return LANGS.filter((l) => on.has(l.code)).map((l) => l.code);
}

/* ---------------- 웹 패키지 내보내기 (독립 실행형 HTML) ---------------- */
function buildWebPackage(project) {
  const data = JSON.stringify(project).replace(/<\//g, "<\\/");
  const title = tt(project.meta.title, project.meta.defaultLanguage) || "FMV Player";
  const css = [
    "*{margin:0;padding:0;box-sizing:border-box}body{background:#000;font-family:system-ui,sans-serif;overflow:hidden}",
    "#stage{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}",
    "video{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}",
    ".sim{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:28px;font-weight:700}",
    "#hud{position:absolute;top:16px;left:16px;color:#fff;background:rgba(0,0,0,.55);padding:8px 16px;border-radius:12px;font-size:14px;z-index:5}",
    "#langs{position:absolute;top:16px;right:16px;z-index:5}#langs button{margin-left:6px;padding:6px 10px;border-radius:8px;border:1px solid #555;background:rgba(0,0,0,.55);color:#fff;cursor:pointer}",
    "#langs button.on{background:#4f46e5;border-color:#4f46e5}",
    "#sub{position:absolute;left:50%;transform:translateX(-50%);bottom:170px;max-width:70%;color:#fff;background:rgba(0,0,0,.6);padding:12px 20px;border-radius:14px;text-align:center;z-index:5}",
    "#sub .spk{color:#93c5fd;font-weight:700;font-size:13px;margin-bottom:4px}",
    "#choices{position:absolute;left:50%;transform:translateX(-50%);bottom:70px;display:flex;gap:14px;z-index:6}",
    ".ch{display:flex;align-items:center;gap:10px;padding:14px 22px;border-radius:14px;background:rgba(10,12,20,.85);color:#fff;border:2px solid var(--c);cursor:pointer;font-size:15px;font-weight:600}",
    ".ch:hover{background:var(--c)}",
    "#endscr{position:absolute;inset:0;background:rgba(0,0,0,.85);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;z-index:9;text-align:center;padding:24px}",
    "#endscr h1{font-size:34px;margin-bottom:12px}#endscr p{color:#cbd5e1;margin-bottom:8px;max-width:600px}",
    "#endscr button{margin-top:18px;padding:12px 28px;border-radius:12px;border:0;background:#4f46e5;color:#fff;font-size:16px;cursor:pointer}",
    "#gate{position:absolute;inset:0;background:#05060c;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;z-index:10;cursor:pointer}",
    "#gate h1{font-size:36px;margin-bottom:10px}#gate p{color:#94a3b8}",
  ].join("");
  const js = [
    "var P=PROJECT,byId={},lang=P.meta.defaultLanguage,vars={},score=0,cur=null,bg=null;",
    "P.nodes.forEach(function(n){byId[n.id]=n});(P.variables||[]).forEach(function(v){vars[v.key]=v.initial});",
    "function T(m){if(!m)return'';if(typeof m==='string')return m;return m[lang]||m[P.meta.defaultLanguage]||''}",
    "function edge(id,port){for(var i=0;i<P.edges.length;i++){var e=P.edges[i];if(e.from===id&&String(e.port)===String(port))return e}return null}",
    "function av(k,op,v){var c=vars[k]||0;vars[k]=op==='+'?c+v:op==='-'?c-v:v;renderHud()}",
    "function ev(a,op,b){return op==='>='?a>=b:op==='<='?a<=b:op==='='?a===b:op==='!='?a!==b:op==='>'?a>b:a<b}",
    "var stage=document.getElementById('stage'),hud=document.getElementById('hud'),sub=document.getElementById('sub'),chs=document.getElementById('choices'),end=document.getElementById('endscr');",
    "function renderHud(){hud.innerHTML='★ '+(vars.score||0)}",
    "function clearUi(){sub.style.display='none';chs.innerHTML='';end.style.display='none'}",
    "function go(id){var g=0;while(id&&g++<200){var n=byId[id];if(!n)break;",
    "if(n.type==='start'){var e=edge(id,'out');id=e?e.to:null;continue}",
    "if(n.type==='score'){av(n.data.varKey,n.data.op,Number(n.data.value));var e=edge(id,'out');id=e?e.to:null;continue}",
    "if(n.type==='item'){var e=edge(id,'out');id=e?e.to:null;continue}",
    "if(n.type==='condition'){var ok=ev(vars[n.data.varKey]||0,n.data.op,Number(n.data.value));var e=edge(id,ok?'yes':'no');id=e?e.to:null;continue}",
    "break}",
    "if(!id){showEnd({data:{title:{'ko-KR':'끝'},summary:{'ko-KR':''}}});return}",
    "cur=id;var n=byId[id];clearUi();",
    "if(n.type==='video'){if(n.data.score)av('score','+',n.data.score);playVideo(n)}",
    "else if(n.type==='choice'){showChoice(n)}",
    "else if(n.type==='text'){showText(n)}",
    "else if(n.type==='ending'){showEnd(n)}}",
    "function playVideo(n){bg=n;var old=stage.querySelector('video,.sim');if(old)old.remove();",
    "if(n.data.videoFile){var v=document.createElement('video');v.src='./videos/'+n.data.videoFile;v.autoplay=true;v.playsInline=true;",
    "v.onended=function(){var e=edge(n.id,'out');go(e?e.to:null)};stage.insertBefore(v,hud)}",
    "else{var d=document.createElement('div');d.className='sim';d.style.background=['linear-gradient(135deg,#1e3a5f,#0f2027)','linear-gradient(135deg,#3a2c5f,#1a1030)','linear-gradient(135deg,#5f3a2c,#2a1508)','linear-gradient(135deg,#2c5f4a,#0d2a1e)'][n.data.bg||0];",
    "d.textContent=T(n.data.title);stage.insertBefore(d,hud);setTimeout(function(){var e=edge(n.id,'out');go(e?e.to:null)},(n.data.duration||6)*1000)}",
    "if(T(n.data.subtitle)){sub.style.display='block';sub.innerHTML=(T(n.data.speaker)?'<div class=spk>'+T(n.data.speaker)+'</div>':'')+T(n.data.subtitle)}}",
    "function showChoice(n){if(T(n.data.question)){sub.style.display='block';sub.innerHTML=(T(n.data.speaker)?'<div class=spk>'+T(n.data.speaker)+'</div>':'')+T(n.data.question)}",
    "n.data.options.forEach(function(o,i){var b=document.createElement('button');b.className='ch';b.style.setProperty('--c',o.color);",
    "b.innerHTML='<span>'+(o.icon||'')+'</span><span>'+String.fromCharCode(65+i)+'. '+T(o.text)+'</span>';",
    "b.onclick=function(){if(o.score)av('score','+',o.score);var e=edge(n.id,String(i));go(e?e.to:null)};chs.appendChild(b)});",
    "if(n.data.timer>0){setTimeout(function(){if(cur===n.id&&chs.children.length){chs.children[n.data.defaultChoice||0].click()}},n.data.timer*1000)}}",
    "function showText(n){sub.style.display='block';sub.innerHTML=T(n.data.text);setTimeout(function(){var e=edge(n.id,'out');go(e?e.to:null)},(n.data.duration||4)*1000)}",
    "function showEnd(n){end.style.display='flex';end.innerHTML='<h1>'+T(n.data.title)+'</h1><p>'+T(n.data.summary||'')+'</p><p>★ '+(vars.score||0)+'</p>'+(T(n.data.reward)?'<p>'+T(n.data.reward)+'</p>':'')+'<button onclick=\"location.reload()\">처음부터</button>'}",
    "var langsEl=document.getElementById('langs');",
    "(function(){var codes={};P.nodes.forEach(function(n){['ko-KR','en-US','ja-JP','zh-CN'].forEach(function(c){var d=n.data||{};function h(m){return m&&m[c]&&String(m[c]).trim()}",
    "if(h(d.subtitle)||h(d.question)||h(d.text)||h(d.title)||(d.audio&&d.audio[c]))codes[c]=1;(d.options||[]).forEach(function(o){if(h(o.text))codes[c]=1})})});codes[P.meta.defaultLanguage]=1;",
    "Object.keys(codes).forEach(function(c){var b=document.createElement('button');b.textContent=c.split('-')[0].toUpperCase();if(c===lang)b.className='on';",
    "b.onclick=function(){lang=c;Array.prototype.forEach.call(langsEl.children,function(x){x.className=''});b.className='on';if(cur)go(cur)};langsEl.appendChild(b)})})();",
    "renderHud();",
    "document.getElementById('gate').onclick=function(){this.style.display='none';var s=P.nodes.filter(function(n){return n.type==='start'})[0];if(s)go(s.id)};",
  ].join("\n");
  return [
    '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>',
    "<title>" + title + "</title><style>" + css + "</style></head><body>",
    '<div id="stage"><div id="hud">★ 0</div><div id="langs"></div><div id="sub" style="display:none"></div><div id="choices"></div><div id="endscr" style="display:none"></div>',
    '<div id="gate"><h1>' + title + '</h1><p>화면을 클릭하면 시작합니다 · Click to start</p><p style="margin-top:8px;font-size:12px;color:#475569">FMV Player · NOVASCOPE — 영상 파일은 ./videos/ 폴더에 배치하세요</p></div></div>',
    "<scr" + "ipt>var PROJECT=" + data + ";\n" + js + "</scr" + "ipt></body></html>",
  ].join("\n");
}

function downloadFile(name, content, type = "text/html") {
  const blob = new Blob([content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ================================================================
   플레이어 런타임 — 미리보기와 배포본이 동일한 엔진 사용
   ================================================================ */
function PlayerRuntime({ project, videoUrls, audioUrls, onExit, isPreview }) {
  const theme = project.theme || DEFAULT_THEME;
  const nodesById = useMemo(() => Object.fromEntries(project.nodes.map((n) => [n.id, n])), [project]);
  const enabled = useMemo(() => enabledLanguages(project), [project]);
  const totalEndings = project.nodes.filter((n) => n.type === "ending").length;
  const missions = project.missions || [];

  const [lang, setLang] = useState(project.meta.defaultLanguage);
  const [phase, setPhase] = useState("gate"); // gate | playing | ending
  const [cur, setCur] = useState(null);
  const [bgNode, setBgNode] = useState(null);
  const [vars, setVars] = useState({});
  const varsRef = useRef({});
  const [inventory, setInventory] = useState([]);
  const invRef = useRef([]);
  const [visited, setVisited] = useState([]);
  const visitedRef = useRef([]);
  const [log, setLog] = useState([]);
  const [endingsHit, setEndingsHit] = useState([]);
  const [choiceUI, setChoiceUI] = useState(null);
  const [textUI, setTextUI] = useState(null);
  const [endingUI, setEndingUI] = useState(null);
  const [toast, setToast] = useState(null);
  const [autoProgress, setAutoProgress] = useState(false);
  const [modal, setModal] = useState(null);
  const [subSize, setSubSize] = useState(theme.subtitle.size);
  const [timerLeft, setTimerLeft] = useState(null);
  const [simPct, setSimPct] = useState(0);
  const rewindRef = useRef([]);
  const timersRef = useRef([]);
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const toastT = useRef(null);

  const score = vars.score || 0;
  const level = 1 + Math.floor(score / 300);
  const toNext = 300 - (score % 300);

  const clearTimers = () => { timersRef.current.forEach(clearInterval); timersRef.current.forEach(clearTimeout); timersRef.current = []; };
  useEffect(() => () => clearTimers(), []);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(null), 2200);
  };
  const pushLog = (speaker, text) => text && setLog((l) => [...l, { speaker, text }]);
  const applyVar = (k, op, v) => {
    const c = varsRef.current[k] || 0;
    const nv = op === "+" ? c + v : op === "-" ? c - v : v;
    varsRef.current = { ...varsRef.current, [k]: nv };
    setVars(varsRef.current);
    if (k === "score" && op === "+" && v) showToast(`★ +${v}`);
  };
  const edgeFrom = (id, port) => project.edges.find((e) => e.from === id && String(e.port) === String(port));
  const markVisited = (id) => {
    if (!visitedRef.current.includes(id)) {
      visitedRef.current = [...visitedRef.current, id];
      setVisited(visitedRef.current);
      missions.forEach((m) => {
        if (m.trigger === id) showToast(`✔ 미션 완료 — ${tt(m.name, lang)}`);
      });
    }
  };

  const goto = useCallback((id) => {
    clearTimers();
    setTimerLeft(null);
    let nid = id, guard = 0;
    while (nid && guard++ < 200) {
      const n = nodesById[nid];
      if (!n) { nid = null; break; }
      markVisited(nid);
      if (n.type === "start") { nid = edgeFrom(nid, "out")?.to; continue; }
      if (n.type === "score") { applyVar(n.data.varKey, n.data.op, Number(n.data.value)); nid = edgeFrom(nid, "out")?.to; continue; }
      if (n.type === "item") {
        if (n.data.action === "add") {
          if (!invRef.current.find((i) => i.itemId === n.data.itemId)) {
            invRef.current = [...invRef.current, { itemId: n.data.itemId, name: n.data.name, icon: n.data.icon }];
            setInventory(invRef.current);
            showToast(`${n.data.icon || "🎁"} 아이템 획득 — ${tt(n.data.name, lang)}`);
          }
        } else {
          invRef.current = invRef.current.filter((i) => i.itemId !== n.data.itemId);
          setInventory(invRef.current);
        }
        varsRef.current = { ...varsRef.current, ["item_" + n.data.itemId]: n.data.action === "add" ? 1 : 0 };
        setVars(varsRef.current);
        nid = edgeFrom(nid, "out")?.to; continue;
      }
      if (n.type === "condition") {
        const ok = evalOp(varsRef.current[n.data.varKey] || 0, n.data.op, Number(n.data.value));
        nid = edgeFrom(nid, ok ? "yes" : "no")?.to; continue;
      }
      break;
    }
    setChoiceUI(null); setTextUI(null);
    if (!nid) {
      setEndingUI({ id: "_fallback", data: { title: mkText("여정의 끝"), summary: mkText("연결된 다음 장면이 없습니다. 에디터에서 경로를 확인하세요.") } });
      setPhase("ending");
      return;
    }
    const n = nodesById[nid];
    setCur(nid);
    if (n.type === "video") {
      if (n.data.score) applyVar("score", "+", Number(n.data.score));
      setBgNode(n);
      setSimPct(0);
      pushLog(tt(n.data.speaker, lang), tt(n.data.subtitle, lang));
      const url = n.data.videoFile && videoUrls[n.data.videoFile];
      if (!url) {
        const dur = (n.data.duration || 6) * 1000;
        const t0 = Date.now();
        const iv = setInterval(() => setSimPct(Math.min(100, ((Date.now() - t0) / dur) * 100)), 100);
        const to = setTimeout(() => { clearInterval(iv); goto(edgeFrom(nid, "out")?.to || null); }, dur);
        timersRef.current.push(iv, to);
      }
    } else if (n.type === "choice") {
      setChoiceUI(n);
      pushLog(tt(n.data.speaker, lang), tt(n.data.question, lang));
      const limit = Number(n.data.timer) > 0 ? Number(n.data.timer) : autoProgress ? 8 : 0;
      if (limit > 0) {
        setTimerLeft(limit);
        const iv = setInterval(() => setTimerLeft((t) => {
          if (t <= 1) { clearInterval(iv); pickChoice(n, n.data.defaultChoice || 0); return null; }
          return t - 1;
        }), 1000);
        timersRef.current.push(iv);
      }
    } else if (n.type === "text") {
      setTextUI(n);
      pushLog("", tt(n.data.text, lang));
      const to = setTimeout(() => goto(edgeFrom(nid, "out")?.to || null), (n.data.duration || 4) * 1000);
      timersRef.current.push(to);
    } else if (n.type === "ending") {
      setEndingUI(n);
      setEndingsHit((e) => (e.includes(nid) ? e : [...e, nid]));
      setPhase("ending");
    }
  }, [nodesById, lang, autoProgress, videoUrls]); // eslint-disable-line

  const pickChoice = (n, idx) => {
    clearTimers();
    setTimerLeft(null);
    const o = n.data.options[idx];
    if (!o) return;
    rewindRef.current.push({ node: n.id, vars: { ...varsRef.current }, inv: [...invRef.current] });
    if (o.score) applyVar("score", "+", Number(o.score));
    pushLog("나", `${String.fromCharCode(65 + idx)}. ${tt(o.text, lang)}`);
    goto(edgeFrom(n.id, String(idx))?.to || null);
  };

  const start = () => {
    varsRef.current = {};
    (project.variables || []).forEach((v) => { varsRef.current[v.key] = v.initial; });
    setVars(varsRef.current);
    invRef.current = []; setInventory([]);
    visitedRef.current = []; setVisited([]);
    setLog([]); rewindRef.current = [];
    setEndingUI(null); setPhase("playing");
    const s = project.nodes.find((n) => n.type === "start");
    goto(s ? s.id : null);
  };

  const rewind = () => {
    const s = rewindRef.current.pop();
    if (!s) { start(); return; }
    varsRef.current = s.vars; setVars(s.vars);
    invRef.current = s.inv; setInventory(s.inv);
    setEndingUI(null); setPhase("playing");
    clearTimers(); setTimerLeft(null); setTextUI(null);
    const n = nodesById[s.node];
    setCur(s.node); setChoiceUI(n);
  };

  // 비디오 재생 (실제 파일)
  useEffect(() => {
    const n = bgNode;
    if (!n) return;
    const url = n.data.videoFile && videoUrls[n.data.videoFile];
    const v = videoRef.current;
    if (url && v) {
      v.currentTime = n.data.trimStart || 0;
      v.muted = !!(n.data.audio && n.data.audio[lang] && audioUrls[n.data.audio[lang]]);
      v.play().catch(() => {});
      const aFile = n.data.audio && n.data.audio[lang];
      if (aFile && audioUrls[aFile] && audioRef.current) {
        audioRef.current.src = audioUrls[aFile];
        audioRef.current.play().catch(() => {});
      }
    }
  }, [bgNode, lang]); // eslint-disable-line

  const onVideoEnd = () => {
    if (audioRef.current) audioRef.current.pause();
    if (cur === bgNode?.id) goto(edgeFrom(cur, "out")?.to || null);
  };
  const onVideoTime = (e) => {
    const n = bgNode;
    if (n?.data.trimEnd && e.target.currentTime >= n.data.trimEnd) { e.target.pause(); onVideoEnd(); }
  };

  const subSizeCls = { S: "text-sm", M: "text-base", L: "text-xl", XL: "text-2xl" }[subSize] || "text-base";
  const subFont = theme.subtitle.font === "serif" ? "serif" : theme.subtitle.font === "round" ? "'Trebuchet MS',sans-serif" : "system-ui,sans-serif";
  const subPos = theme.subtitle.position === "center" ? "top-1/2 -translate-y-1/2" : "bottom-44";
  const subAlign = theme.subtitle.position === "bottom-left" ? "left-8" : "left-1/2 -translate-x-1/2";
  const chShape = theme.choice.shape === "pill" ? "rounded-full" : theme.choice.shape === "square" ? "rounded-none" : "rounded-xl";
  const chAnim = theme.choice.animation === "fade" ? "anim-fade" : theme.choice.animation === "slide" ? "anim-slide" : "";

  const bgUrl = bgNode?.data.videoFile && videoUrls[bgNode.data.videoFile];
  const curNode = cur && nodesById[cur];
  const activeMission = missions.find((m) => !visited.includes(m.trigger));

  const Btn = ({ children, onClick, className = "" }) => (
    <button onClick={onClick} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/50 hover:bg-black/70 text-white text-xs border border-white/10 ${className}`}>{children}</button>
  );

  return (
    <div className="fixed inset-0 bg-black z-50 select-none" style={{ fontFamily: "system-ui,sans-serif" }}>
      <style>{`@keyframes fadein{from{opacity:0}to{opacity:1}}@keyframes slideup{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}.anim-fade{animation:fadein .4s ease}.anim-slide{animation:slideup .35s ease}`}</style>
      {/* 배경: 영상 또는 시뮬레이션 */}
      {bgNode && (bgUrl ? (
        <video key={bgNode.id} ref={videoRef} src={bgUrl} className="absolute inset-0 w-full h-full object-cover" playsInline onEnded={onVideoEnd} onError={onVideoEnd} onTimeUpdate={onVideoTime} />
      ) : (
        <div key={bgNode.id} className="absolute inset-0 flex flex-col items-center justify-center" style={{ background: BG_GRADS[bgNode.data.bg || 0] }}>
          <div className="text-6xl mb-4 opacity-60">🎬</div>
          <div className="text-white/90 text-2xl font-bold">{tt(bgNode.data.title, lang)}</div>
          <div className="text-white/40 text-xs mt-2">영상 미연결 — 시뮬레이션 재생 중 ({bgNode.data.duration || 6}s)</div>
          {cur === bgNode.id && (
            <div className="w-64 h-1 bg-white/15 rounded-full mt-5 overflow-hidden">
              <div className="h-full bg-indigo-400 transition-all" style={{ width: simPct + "%" }} />
            </div>
          )}
        </div>
      ))}
      <audio ref={audioRef} />

      {phase !== "gate" && (
        <>
          {/* 상단 HUD */}
          <div className="absolute top-4 left-4 flex items-center gap-3 bg-black/55 backdrop-blur rounded-2xl px-4 py-2.5 border border-white/10">
            <div className="w-10 h-10 rounded-full bg-indigo-600/60 flex items-center justify-center text-xl border border-white/20">{theme.hud.avatar || "🧳"}</div>
            <div>
              <div className="text-white font-bold text-sm leading-tight">{theme.hud.playerName || "Traveler"} <span className="text-white/50 text-xs font-normal ml-1">Lv.{level}</span></div>
              <div className="flex items-center gap-3 mt-0.5">
                <span className="text-yellow-400 text-xs font-bold flex items-center gap-1"><Star size={11} fill="currentColor" /> {score}</span>
                <span className="text-sky-300 text-xs font-bold">🎒 {inventory.length}</span>
              </div>
            </div>
          </div>
          <div className="absolute top-4 right-4 flex gap-2">
            <Btn onClick={() => setModal("bag")}><Briefcase size={13} /> 가방</Btn>
            <Btn onClick={() => setModal("map")}><MapIcon size={13} /> 지도</Btn>
            <Btn onClick={() => setModal("menu")}><MenuIcon size={13} /></Btn>
          </div>

          {/* 자막 / 대사 */}
          {(() => {
            const spk = choiceUI ? tt(choiceUI.data.speaker, lang) : textUI ? "" : bgNode ? tt(bgNode.data.speaker, lang) : "";
            const txt = choiceUI ? tt(choiceUI.data.question, lang) : textUI ? tt(textUI.data.text, lang) : (bgNode && cur === bgNode.id) ? tt(bgNode.data.subtitle, lang) : "";
            if (!txt || phase === "ending") return null;
            const bgCls = theme.subtitle.background === "band" ? "left-0 right-0 rounded-none max-w-none text-center px-8" : theme.subtitle.background === "outline" ? "bg-transparent" : "bg-black/60 backdrop-blur rounded-2xl";
            return (
              <div className={`absolute ${subPos} ${theme.subtitle.background === "band" ? "left-0" : subAlign} max-w-2xl px-6 py-3.5 ${bgCls} ${theme.subtitle.background === "band" ? "bg-black/60" : ""}`}
                style={{ fontFamily: subFont, textShadow: theme.subtitle.background === "outline" ? "0 0 6px #000,0 2px 4px #000" : "none" }}>
                {spk && <div className="text-xs font-bold mb-1" style={{ color: theme.subtitle.speakerColor }}>{spk}</div>}
                <div className={`${subSizeCls} leading-relaxed`} style={{ color: theme.subtitle.color }}>{txt}</div>
              </div>
            );
          })()}

          {/* 선택지 */}
          {choiceUI && phase === "playing" && (
            <div className={`absolute bottom-24 left-1/2 -translate-x-1/2 flex gap-3.5 ${theme.choice.layout === "column" ? "flex-col" : "flex-row"} ${chAnim}`}>
              {choiceUI.data.options.map((o, i) => (
                <button key={o.id} onClick={() => pickChoice(choiceUI, i)}
                  className={`group flex items-center gap-3 px-5 py-3.5 ${chShape} bg-slate-950/85 backdrop-blur hover:scale-105 transition-all text-left`}
                  style={{ border: `2px solid ${o.color}`, boxShadow: `0 4px 24px ${o.color}33` }}>
                  <span className="w-9 h-9 rounded-full flex items-center justify-center text-lg shrink-0" style={{ background: o.color }}>{o.icon}</span>
                  <span className="text-white font-semibold text-sm">
                    {theme.choice.showLabels && <span className="mr-1.5" style={{ color: o.color }}>{String.fromCharCode(65 + i)}</span>}
                    {tt(o.text, lang)}
                  </span>
                </button>
              ))}
              {timerLeft !== null && (
                <div className="absolute -top-9 left-1/2 -translate-x-1/2 text-white text-xs bg-red-500/80 px-3 py-1 rounded-full flex items-center gap-1"><Clock size={11} /> {timerLeft}s</div>
              )}
            </div>
          )}

          {/* 하단 상태바 */}
          {phase === "playing" && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-11/12 max-w-4xl">
              <div className="flex items-stretch gap-2 bg-black/55 backdrop-blur rounded-2xl px-4 py-2.5 border border-white/10">
                <div className="flex flex-col justify-center pr-4 border-r border-white/10 w-24">
                  <div className="text-white/50 text-xs">현재 점수</div>
                  <div className="text-white font-black text-lg leading-tight">{score} <span className="text-xs font-bold text-white/60">P</span></div>
                </div>
                <div className="flex items-center gap-2 flex-1 px-2">
                  <Star size={14} className="text-yellow-400 shrink-0" fill="currentColor" />
                  <div className="min-w-0">
                    <div className="text-white/50 text-xs">미션</div>
                    <div className="text-white text-xs font-semibold truncate">
                      {activeMission ? tt(activeMission.name, lang) : "모든 미션 완료!"}
                      <span className="text-white/40 ml-2">{missions.filter((m) => visited.includes(m.trigger)).length}/{missions.length}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col justify-center pl-4 border-l border-white/10 w-40">
                  <div className="flex justify-between text-xs mb-1"><span className="text-white/50">다음 레벨까지</span><span className="text-yellow-400 font-bold">{toNext} P</span></div>
                  <div className="h-1.5 bg-white/15 rounded-full overflow-hidden"><div className="h-full bg-yellow-400 transition-all" style={{ width: ((score % 300) / 300) * 100 + "%" }} /></div>
                </div>
              </div>
              <div className="flex justify-between mt-2 px-1">
                <div className="flex gap-2">
                  <Btn onClick={() => setAutoProgress((a) => !a)} className={autoProgress ? "!bg-indigo-600/70" : ""}>🎞 자동 진행 <b>{autoProgress ? "ON" : "OFF"}</b></Btn>
                  <Btn onClick={() => setModal("log")}><MessageSquare size={12} /> 대사 기록</Btn>
                  <Btn onClick={() => setModal("settings")}><Settings size={12} /> 설정</Btn>
                </div>
                <Btn onClick={() => setModal("achieve")}><Trophy size={12} className="text-yellow-400" /> 나의 업적 <b>{endingsHit.length + missions.filter((m) => visited.includes(m.trigger)).length}/{totalEndings + missions.length}</b></Btn>
              </div>
            </div>
          )}
        </>
      )}

      {/* 토스트 */}
      {toast && <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-indigo-600/90 text-white text-sm font-bold px-5 py-2 rounded-full shadow-xl anim-slide z-30">{toast}</div>}

      {/* 시작 게이트 */}
      {phase === "gate" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 z-20">
          <div className="text-5xl mb-5">🇰🇷</div>
          <h1 className="text-white text-3xl font-black mb-2">{tt(project.meta.title, lang)}</h1>
          <p className="text-slate-400 text-sm mb-8">FHD 인터랙티브 게임 · FMV Player로 제작됨</p>
          <button onClick={start} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-10 py-3.5 rounded-xl text-lg transition-colors"><Play size={20} fill="currentColor" /> 시작하기</button>
          <div className="flex gap-2 mt-6">
            {enabled.map((c) => {
              const L = LANGS.find((l) => l.code === c);
              return <button key={c} onClick={() => setLang(c)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${lang === c ? "bg-indigo-600 border-indigo-500 text-white" : "border-slate-700 text-slate-400 hover:text-white"}`}>{L.short} · {L.label}</button>;
            })}
          </div>
          {onExit && <button onClick={onExit} className="mt-8 text-slate-500 hover:text-slate-300 text-xs">{isPreview ? "← 에디터로 돌아가기" : "닫기"}</button>}
        </div>
      )}

      {/* 엔딩 화면 */}
      {phase === "ending" && endingUI && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 backdrop-blur z-20 text-center px-6">
          <Flag size={40} className="text-yellow-400 mb-4" />
          <div className="text-yellow-400 text-xs font-bold tracking-widest mb-2">ENDING</div>
          <h1 className="text-white text-3xl font-black mb-3">{tt(endingUI.data.title, lang)}</h1>
          <p className="text-slate-300 max-w-lg mb-2">{tt(endingUI.data.summary, lang)}</p>
          {tt(endingUI.data.reward, lang) && <p className="text-emerald-400 text-sm mt-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-2">🎫 {tt(endingUI.data.reward, lang)}</p>}
          <div className="flex items-center gap-6 mt-6 text-white">
            <div><div className="text-2xl font-black text-yellow-400">{score} P</div><div className="text-xs text-white/50">최종 점수</div></div>
            <div><div className="text-2xl font-black">{endingsHit.length}/{totalEndings}</div><div className="text-xs text-white/50">발견한 엔딩</div></div>
            <div><div className="text-2xl font-black">{inventory.length}</div><div className="text-xs text-white/50">아이템</div></div>
          </div>
          <div className="flex gap-3 mt-8">
            <button onClick={rewind} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-6 py-3 rounded-xl"><RotateCcw size={16} /> 다른 선택 해보기</button>
            <button onClick={start} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-bold px-6 py-3 rounded-xl"><Play size={16} /> 처음부터</button>
            {onExit && <button onClick={onExit} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-bold px-6 py-3 rounded-xl"><Home size={16} /> {isPreview ? "에디터로" : "닫기"}</button>}
          </div>
        </div>
      )}

      {/* 모달 */}
      {modal && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-40" onClick={() => setModal(null)}>
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-[420px] max-h-[70vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <div className="text-white font-bold text-sm">
                {modal === "bag" && "🎒 가방 (인벤토리)"}{modal === "map" && "🗺️ 여정 지도"}{modal === "log" && "💬 대사 기록"}
                {modal === "settings" && "⚙️ 설정"}{modal === "menu" && "메뉴"}{modal === "achieve" && "🏆 나의 업적"}
              </div>
              <button onClick={() => setModal(null)} className="text-slate-400 hover:text-white"><X size={16} /></button>
            </div>
            <div className="p-5 overflow-y-auto text-sm">
              {modal === "bag" && (inventory.length ? inventory.map((i) => (
                <div key={i.itemId} className="flex items-center gap-3 bg-slate-800/60 rounded-xl px-4 py-3 mb-2"><span className="text-2xl">{i.icon}</span><span className="text-white font-semibold">{tt(i.name, lang)}</span></div>
              )) : <div className="text-slate-500 text-center py-6">아직 획득한 아이템이 없습니다. 여정을 계속해 보세요.</div>)}
              {modal === "map" && (visited.filter((v) => nodesById[v]?.type === "video").length ? visited.filter((v) => nodesById[v]?.type === "video").map((v, i) => (
                <div key={v} className="flex items-center gap-3 mb-2 text-white"><span className="w-6 h-6 rounded-full bg-indigo-600 text-xs flex items-center justify-center font-bold shrink-0">{i + 1}</span>{tt(nodesById[v].data.title, lang)}</div>
              )) : <div className="text-slate-500 text-center py-6">방문한 장소가 여기에 기록됩니다.</div>)}
              {modal === "log" && (log.length ? log.map((l, i) => (
                <div key={i} className="mb-3"><span className="text-sky-300 font-bold text-xs">{l.speaker || "내레이션"}</span><div className="text-slate-200">{l.text}</div></div>
              )) : <div className="text-slate-500 text-center py-6">대사가 여기에 기록됩니다.</div>)}
              {modal === "settings" && (
                <div className="space-y-5">
                  <div>
                    <div className="text-slate-400 text-xs font-bold mb-2">언어 · 자막/음성이 준비된 언어만 표시됩니다</div>
                    <div className="flex gap-2 flex-wrap">{enabled.map((c) => { const L = LANGS.find((l) => l.code === c); return <button key={c} onClick={() => { setLang(c); if (cur) goto(cur); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${lang === c ? "bg-indigo-600 border-indigo-500 text-white" : "border-slate-700 text-slate-400"}`}>{L.label}</button>; })}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-xs font-bold mb-2">자막 크기</div>
                    <div className="flex gap-2">{["S", "M", "L", "XL"].map((s) => <button key={s} onClick={() => setSubSize(s)} className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border ${subSize === s ? "bg-indigo-600 border-indigo-500 text-white" : "border-slate-700 text-slate-400"}`}>{s}</button>)}</div>
                  </div>
                </div>
              )}
              {modal === "menu" && (
                <div className="space-y-2">
                  <button onClick={() => setModal(null)} className="w-full bg-slate-800 hover:bg-slate-700 text-white rounded-xl py-3 font-semibold">이어서 진행</button>
                  <button onClick={() => { setModal(null); start(); }} className="w-full bg-slate-800 hover:bg-slate-700 text-white rounded-xl py-3 font-semibold">처음부터 다시</button>
                  {onExit && <button onClick={onExit} className="w-full bg-red-900/40 hover:bg-red-900/60 text-red-300 rounded-xl py-3 font-semibold">{isPreview ? "에디터로 돌아가기" : "게임 종료"}</button>}
                </div>
              )}
              {modal === "achieve" && (
                <div className="space-y-2">
                  <div className="text-slate-400 text-xs font-bold">엔딩</div>
                  {project.nodes.filter((n) => n.type === "ending").map((n) => (
                    <div key={n.id} className={`flex items-center gap-2 rounded-xl px-4 py-2.5 ${endingsHit.includes(n.id) ? "bg-yellow-500/10 text-yellow-300" : "bg-slate-800/60 text-slate-500"}`}>
                      {endingsHit.includes(n.id) ? <Check size={14} /> : <span className="w-3.5 text-center">?</span>}
                      {endingsHit.includes(n.id) ? tt(n.data.title, lang) : "미발견 엔딩"}
                    </div>
                  ))}
                  <div className="text-slate-400 text-xs font-bold pt-2">미션</div>
                  {missions.map((m) => (
                    <div key={m.id} className={`flex items-center gap-2 rounded-xl px-4 py-2.5 ${visited.includes(m.trigger) ? "bg-emerald-500/10 text-emerald-300" : "bg-slate-800/60 text-slate-500"}`}>
                      {visited.includes(m.trigger) ? <Check size={14} /> : <Clock size={14} />}{tt(m.name, lang)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---- 공통 입력 컴포넌트 (모듈 레벨 — 리렌더 시 포커스 유지) ---- */
const Field = ({ label, children }) => (
  <div className="mb-3"><div className="text-xs font-bold text-slate-400 mb-1.5">{label}</div>{children}</div>
);
const TInput = (props) => <input {...props} className={"w-full bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 outline-none " + (props.className || "")} />;
const TArea = (props) => <textarea {...props} rows={props.rows || 2} className={"w-full bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 outline-none resize-none " + (props.className || "")} />;
const Sel = (props) => <select {...props} className={"bg-slate-800/80 border border-slate-700 rounded-lg px-2.5 py-2 text-sm text-white focus:border-indigo-500 outline-none " + (props.className || "")} />;

/* ================================================================
   에디터 — GUI 노드 기반 FMV 게임 개발 (시안 1 준수)
   ================================================================ */
export default function App() {
  const [project, _setProject] = useState(makeDemoProject);
  const projectRef = useRef(project);
  const setProject = (p) => { projectRef.current = p; _setProject(p); };
  const update = (fn, snap = true) => {
    if (snap) { setHistory((h) => [...h.slice(-49), JSON.stringify(projectRef.current)]); setFuture([]); }
    setProject(typeof fn === "function" ? fn(projectRef.current) : fn);
  };
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [videoUrls, setVideoUrls] = useState({});
  const [audioUrls, setAudioUrls] = useState({});
  const [selected, setSelected] = useState(null); // {type:'node'|'edge', id}
  const [mode, setMode] = useState("editor");
  const [pan, setPan] = useState({ x: 30, y: 10 });
  const [zoom, setZoom] = useState(0.72);
  const [connecting, setConnecting] = useState(null); // {from, port, x, y}
  const [editLang, setEditLang] = useState("ko-KR");
  const [savedAt, setSavedAt] = useState(null);
  const [toast, setToast] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [valResult, setValResult] = useState(null); // {result, pendingAction}
  const [themeTab, setThemeTab] = useState("choice");
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const blobsRef = useRef({}); // 업로드 원본 파일 보관 — 배포 패키지(zip) 생성용
  const toastT = useRef(null);
  const fileRefs = { bulk: useRef(null), relink: useRef(null), json: useRef(null) };

  const showToast = (m) => { setToast(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(null), 2600); };

  /* ---- 저장 / 복원 ---- */
  const saveNow = async (silent) => {
    const ok = await storageSafe.set("fmv-editor-project", JSON.stringify(projectRef.current));
    setSavedAt(new Date());
    if (!silent) showToast(ok ? "프로젝트가 저장되었습니다" : "저장됨 (세션 내) — 브라우저 저장소를 사용할 수 없습니다");
  };
  useEffect(() => {
    (async () => {
      const raw = await storageSafe.get("fmv-editor-project");
      if (raw) {
        try {
          const p = JSON.parse(raw);
          if (p && p.nodes && p.edges) { setProject(p); showToast("이전 작업이 복원되었습니다 — 영상은 좌측 [영상 재연결]로 다시 연결하세요"); }
        } catch { /* ignore */ }
      }
    })();
    const iv = setInterval(() => saveNow(true), 30000);
    return () => clearInterval(iv);
  }, []); // eslint-disable-line

  /* ---- Undo / Redo / Delete 키 ---- */
  const undo = () => setHistory((h) => {
    if (!h.length) return h;
    setFuture((f) => [...f, JSON.stringify(projectRef.current)]);
    setProject(JSON.parse(h[h.length - 1]));
    return h.slice(0, -1);
  });
  const redo = () => setFuture((f) => {
    if (!f.length) return f;
    setHistory((h) => [...h, JSON.stringify(projectRef.current)]);
    setProject(JSON.parse(f[f.length - 1]));
    return f.slice(0, -1);
  });
  const deleteSelected = () => {
    if (!selected) return;
    if (selected.type === "node") {
      const n = projectRef.current.nodes.find((x) => x.id === selected.id);
      if (!n || n.type === "start") { showToast("START 노드는 삭제할 수 없습니다"); return; }
      update((p) => ({ ...p, nodes: p.nodes.filter((x) => x.id !== selected.id), edges: p.edges.filter((e) => e.from !== selected.id && e.to !== selected.id) }));
    } else {
      update((p) => ({ ...p, edges: p.edges.filter((e) => e.id !== selected.id) }));
    }
    setSelected(null);
  };
  useEffect(() => {
    const h = (e) => {
      if (mode !== "editor") return;
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "Escape") setConnecting(null);
      if (e.key === "Delete" || e.key === "Backspace") deleteSelected();
      if ((e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key === "y") { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }); // eslint-disable-line

  /* ---- 좌표 변환 / 캔버스 인터랙션 ---- */
  const toCanvas = (cx, cy) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: (cx - r.left - pan.x) / zoom, y: (cy - r.top - pan.y) / zoom };
  };
  const onBgDown = (e) => {
    if (connecting) { setConnecting(null); return; }
    setSelected(null);
    dragRef.current = { mode: "pan", sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
  };
  const onNodeDown = (e, n) => {
    e.stopPropagation();
    if (connecting) { completeEdge(n.id); return; }
    setSelected({ type: "node", id: n.id });
    setHistory((h) => [...h.slice(-49), JSON.stringify(projectRef.current)]); setFuture([]);
    const c = toCanvas(e.clientX, e.clientY);
    dragRef.current = { mode: "node", id: n.id, dx: c.x - n.x, dy: c.y - n.y };
  };
  const onMove = (e) => {
    const d = dragRef.current;
    if (connecting) { const c = toCanvas(e.clientX, e.clientY); setConnecting((k) => k && { ...k, x: c.x, y: c.y }); }
    if (!d) return;
    if (d.mode === "pan") setPan({ x: d.px + (e.clientX - d.sx), y: d.py + (e.clientY - d.sy) });
    else if (d.mode === "node") {
      const c = toCanvas(e.clientX, e.clientY);
      update((p) => ({ ...p, nodes: p.nodes.map((n) => (n.id === d.id ? { ...n, x: Math.round((c.x - d.dx) / 10) * 10, y: Math.round((c.y - d.dy) / 10) * 10 } : n)) }), false);
    }
  };
  const onUp = (e, n) => {
    if (n && connecting) { e.stopPropagation(); completeEdge(n.id); }
    dragRef.current = null;
  };
  const onWheel = (e) => setZoom((z) => Math.min(1.6, Math.max(0.3, z - e.deltaY * 0.0012)));
  const fitView = () => {
    const ns = projectRef.current.nodes;
    if (!ns.length) return;
    const minX = Math.min(...ns.map((n) => n.x)) - 60, maxX = Math.max(...ns.map((n) => n.x)) + NODE_W + 60;
    const minY = Math.min(...ns.map((n) => n.y)) - 60, maxY = Math.max(...ns.map((n) => n.y)) + 160;
    const r = canvasRef.current.getBoundingClientRect();
    const z = Math.min(1.2, Math.max(0.3, Math.min(r.width / (maxX - minX), r.height / (maxY - minY))));
    setZoom(z); setPan({ x: -minX * z + (r.width - (maxX - minX) * z) / 2, y: -minY * z + (r.height - (maxY - minY) * z) / 2 });
  };

  /* ---- 포트 / 엣지 ---- */
  const OUT_Y = (n, port) => n.type === "choice" ? 69 + Number(port) * 30 : n.type === "condition" ? (port === "yes" ? 52 : 82) : n.type === "video" ? 72 : 46;
  const outPorts = (n) => n.type === "choice" ? n.data.options.map((_, i) => String(i)) : n.type === "condition" ? ["yes", "no"] : n.type === "ending" ? [] : ["out"];
  const startConnect = (e, n, port) => {
    e.stopPropagation();
    const c = toCanvas(e.clientX, e.clientY);
    setConnecting({ from: n.id, port, x: c.x, y: c.y });
  };
  const completeEdge = (toId) => {
    const k = connecting;
    if (!k) return;
    if (k.from === toId) return; // 소스 노드 클릭 — 연결 모드 유지 (클릭-클릭 방식 지원)
    setConnecting(null);
    const target = projectRef.current.nodes.find((n) => n.id === toId);
    if (!target || target.type === "start") { showToast("START 노드로는 연결할 수 없습니다"); return; }
    update((p) => ({ ...p, edges: [...p.edges.filter((e) => !(e.from === k.from && e.port === String(k.port))), { id: uid(), from: k.from, port: String(k.port), to: toId }] }));
  };

  /* ---- 노드 추가 / 데이터 수정 ---- */
  const defaultData = (type) => ({
    video: { title: mkText("새 장면"), videoFile: null, duration: 6, thumb: null, score: 0, bg: Math.floor(Math.random() * 4), speaker: mkText(""), subtitle: mkText(""), audio: {}, trimStart: 0, trimEnd: null },
    choice: { question: mkText("어디로 이동할까요?"), speaker: mkText(""), timer: 0, defaultChoice: 0, options: [
      { id: uid(), text: mkText("선택지 A"), icon: ICONS[0], color: CHOICE_COLORS[0], score: 0 },
      { id: uid(), text: mkText("선택지 B"), icon: ICONS[1], color: CHOICE_COLORS[1], score: 0 },
    ] },
    condition: { varKey: "score", op: ">=", value: 100 },
    score: { varKey: "score", op: "+", value: 10 },
    text: { text: mkText("표시할 텍스트"), duration: 4 },
    item: { itemId: "item_" + uid(), name: mkText("새 아이템"), icon: "🎁", action: "add" },
    ending: { title: mkText("새 엔딩"), summary: mkText(""), reward: mkText("") },
  }[type]);
  const addNode = (type) => {
    const r = canvasRef.current.getBoundingClientRect();
    const c = { x: (r.width / 2 - pan.x) / zoom - NODE_W / 2 + (Math.random() * 60 - 30), y: (r.height / 2 - pan.y) / zoom - 60 + (Math.random() * 60 - 30) };
    const id = "n" + uid();
    update((p) => ({ ...p, nodes: [...p.nodes, { id, type, x: Math.round(c.x), y: Math.round(c.y), data: defaultData(type) }] }));
    setSelected({ type: "node", id });
  };
  const setNodeData = (id, patch, snap = true) => update((p) => ({ ...p, nodes: p.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)) }), snap);
  const setTextMap = (id, field, val) => {
    const n = projectRef.current.nodes.find((x) => x.id === id);
    setNodeData(id, { [field]: { ...(typeof n.data[field] === "object" ? n.data[field] : {}), [editLang]: val } }, false);
  };
  const setOption = (id, oi, patch) => {
    const n = projectRef.current.nodes.find((x) => x.id === id);
    setNodeData(id, { options: n.data.options.map((o, i) => (i === oi ? { ...o, ...patch } : o)) }, false);
  };

  /* ---- 영상 / 음성 업로드 ---- */
  const registerVideo = (file) => new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata"; v.muted = true; v.src = url;
    let dur = 6;
    v.onloadedmetadata = () => { dur = v.duration || 6; try { v.currentTime = Math.min(0.5, dur / 2); } catch { resolve({ url, duration: dur, thumb: null }); } };
    v.onseeked = () => {
      try {
        const c = document.createElement("canvas"); c.width = 160; c.height = 90;
        c.getContext("2d").drawImage(v, 0, 0, 160, 90);
        resolve({ url, duration: dur, thumb: c.toDataURL("image/jpeg", 0.55) });
      } catch { resolve({ url, duration: dur, thumb: null }); }
    };
    v.onerror = () => resolve({ url, duration: 6, thumb: null });
  });
  const attachVideo = async (nodeId, file) => {
    blobsRef.current[file.name] = file;
    const { url, duration, thumb } = await registerVideo(file);
    setVideoUrls((m) => ({ ...m, [file.name]: url }));
    setNodeData(nodeId, { videoFile: file.name, duration: Math.round(duration * 10) / 10, thumb, trimEnd: null });
    showToast(`영상 연결됨 — ${file.name} (${fmtDur(duration)})`);
  };
  const bulkUpload = async (files) => {
    let i = 0;
    for (const f of files) {
      blobsRef.current[f.name] = f;
      const { url, duration, thumb } = await registerVideo(f);
      setVideoUrls((m) => ({ ...m, [f.name]: url }));
      const id = "n" + uid();
      update((p) => ({ ...p, nodes: [...p.nodes, { id, type: "video", x: 260 + (i % 4) * 230, y: 700 + Math.floor(i / 4) * 190, data: { ...defaultData("video"), title: mkText(f.name.replace(/\.[^.]+$/, "")), videoFile: f.name, duration: Math.round(duration * 10) / 10, thumb } }] }), i === 0);
      i++;
    }
    showToast(`영상 ${files.length}개 → 비디오 노드 일괄 생성됨`);
  };
  const relinkVideos = async (files) => {
    let hit = 0;
    for (const f of files) {
      blobsRef.current[f.name] = f;
      const need = projectRef.current.nodes.some((n) => n.data?.videoFile === f.name);
      const { url, duration, thumb } = await registerVideo(f);
      setVideoUrls((m) => ({ ...m, [f.name]: url }));
      if (need) {
        hit++;
        projectRef.current.nodes.filter((n) => n.data?.videoFile === f.name).forEach((n) => setNodeData(n.id, { duration: Math.round(duration * 10) / 10, thumb }, false));
      }
    }
    showToast(`파일명 매칭으로 영상 ${hit}개 재연결됨`);
  };
  const attachAudio = (nodeId, langCode, file) => {
    const url = URL.createObjectURL(file);
    setAudioUrls((m) => ({ ...m, [file.name]: url }));
    const n = projectRef.current.nodes.find((x) => x.id === nodeId);
    setNodeData(nodeId, { audio: { ...(n.data.audio || {}), [langCode]: file.name } });
    showToast(`${LANGS.find((l) => l.code === langCode).label} 음성 연결 — 해당 언어 모드가 자동 활성화되었습니다`);
  };

  /* ---- 내보내기 ---- */
  const runExport = (kind) => {
    setExportOpen(false);
    const result = validateProject(projectRef.current);
    const doIt = async () => {
      const name = (tt(projectRef.current.meta.title, "ko-KR") || "fmv_project").replace(/[\\/:*?"<>|]/g, "_");
      if (kind === "zip") {
        const files = [...new Set(projectRef.current.nodes.filter((n) => n.data?.videoFile).map((n) => n.data.videoFile))];
        const missing = files.filter((f) => !blobsRef.current[f]);
        if (missing.length) { showToast(`영상 원본 ${missing.length}개가 세션에 없습니다 — [영상 재연결] 후 다시 내보내세요 (${missing[0]} 외)`); return; }
        showToast("배포 패키지 생성 중… 영상 용량에 따라 시간이 걸릴 수 있습니다");
        const zip = new JSZip();
        zip.file("index.html", buildWebPackage(projectRef.current));
        const vf = zip.folder("videos");
        files.forEach((f) => vf.file(f, blobsRef.current[f]));
        zip.file("배포방법.txt", "FMV Player 배포 패키지\n\n1. 이 압축을 그대로 풉니다 (index.html + videos 폴더 구조 유지)\n2. 호스팅(Netlify Drop 등)에 폴더째 드래그하거나, NAS/웹서버의 공개 폴더에 업로드합니다\n3. 생성된 링크(URL)를 사용자에게 공유하면, 사용자는 링크만 눌러 바로 플레이할 수 있습니다\n\n※ 로컬에서 확인하려면 index.html을 더블클릭하세요 (같은 폴더에 videos가 있으므로 즉시 재생됩니다)");
        const blob = await zip.generateAsync({ type: "blob" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = name + "_배포패키지.zip"; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        showToast("배포 패키지 완료 — 압축 해제 후 호스팅에 올리고 링크만 공유하세요");
      } else if (kind === "web") {
        downloadFile(name + ".html", buildWebPackage(projectRef.current));
        showToast("웹 패키지(HTML만) 생성 — 영상까지 포함하려면 [배포 패키지(.zip)]를 사용하세요");
      } else {
        downloadFile(name + ".json", JSON.stringify(projectRef.current, null, 2), "application/json");
        showToast("프로젝트 JSON 내보내기 완료 — 팀 공유·백업 및 외부 엔진 연동용");
      }
    };
    if (!result.ok || result.warns.length) setValResult({ result, pendingAction: result.ok ? doIt : null, doAnyway: doIt });
    else doIt();
  };
  const importJson = (file) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const p = JSON.parse(r.result);
        if (!p.nodes || !p.edges || !p.meta) throw new Error();
        update(() => p); setSelected(null); fitView();
        showToast("프로젝트를 불러왔습니다 — 영상은 [영상 재연결]로 다시 연결하세요");
      } catch { showToast("올바른 FMV Player 프로젝트 파일이 아닙니다"); }
    };
    r.readAsText(file);
  };

  const enabled = useMemo(() => enabledLanguages(project), [project]);
  const selNode = selected?.type === "node" ? project.nodes.find((n) => n.id === selected.id) : null;
  const totalPlaytime = project.nodes.filter((n) => n.type === "video").reduce((s, n) => s + (Number(n.data.duration) || 0), 0);
  const nodesById = useMemo(() => Object.fromEntries(project.nodes.map((n) => [n.id, n])), [project]);

  const langBadge = (m) => LANGS.filter((l) => m && typeof m === "object" && m[l.code] && String(m[l.code]).trim()).map((l) => l.short).join("·");

  if (mode === "player") {
    return <PlayerRuntime project={project} videoUrls={videoUrls} audioUrls={audioUrls} isPreview onExit={() => setMode("editor")} />;
  }

  /* ================================ 렌더 ================================ */
  return (
    <div className="fixed inset-0 flex flex-col text-white" style={{ background: "#0a0d16", fontFamily: "system-ui,-apple-system,sans-serif" }}>
      {/* ─── 상단 바 ─── */}
      <div className="h-14 shrink-0 flex items-center gap-3 px-4 border-b border-slate-800/80" style={{ background: "#0d1020" }}>
        <div className="flex items-center gap-2 pr-3 border-r border-slate-800">
          <div className="flex gap-0.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /><span className="w-2.5 h-2.5 rounded-full bg-violet-400" /></div>
          <div><div className="font-black text-sm leading-none">FMV <span className="text-indigo-400">Player</span></div><div className="text-xs text-slate-500 leading-none mt-0.5">Interactive FMV Creator</div></div>
        </div>
        <input value={tt(project.meta.title, editLang) || ""} onChange={(e) => update((p) => ({ ...p, meta: { ...p.meta, title: { ...(typeof p.meta.title === "object" ? p.meta.title : {}), [editLang]: e.target.value } } }), false)}
          className="bg-transparent font-bold text-sm outline-none border-b border-transparent focus:border-indigo-500 w-64" />
        <span className="text-xs text-slate-500 flex items-center gap-1">● {savedAt ? `자동 저장됨 ${savedAt.toTimeString().slice(0, 5)}` : "저장 전"}</span>
        <div className="flex items-center gap-1 ml-2">
          <button onClick={undo} disabled={!history.length} className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-30" title="실행 취소 (Ctrl+Z)"><Undo2 size={15} /></button>
          <button onClick={redo} disabled={!future.length} className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-30" title="다시 실행 (Ctrl+Y)"><Redo2 size={15} /></button>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-1.5 text-xs text-slate-400"><Globe size={13} /> 편집 언어
          <Sel value={editLang} onChange={(e) => setEditLang(e.target.value)} className="!py-1 !text-xs">{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</Sel>
        </div>
        <button onClick={() => { saveNow(true); setMode("player"); }} className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded-lg text-sm font-bold"><Play size={14} fill="currentColor" /> 미리보기</button>
        <button onClick={() => saveNow()} className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 rounded-lg text-sm font-semibold"><Save size={14} /> 저장</button>
        <div className="relative">
          <button onClick={() => setExportOpen((o) => !o)} className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-500 px-3.5 py-2 rounded-lg text-sm font-bold">내보내기 <ChevronDown size={13} /></button>
          {exportOpen && (
            <div className="absolute right-0 top-11 w-64 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-30">
              <button onClick={() => runExport("zip")} className="w-full flex items-center gap-2.5 px-4 py-3 hover:bg-slate-800 text-left text-sm"><Package size={15} className="text-yellow-400" /><span><b>배포 패키지 (.zip) — 권장</b><span className="block text-xs text-slate-500">HTML + 영상 원본 포함 · 호스팅에 올리고 링크만 공유</span></span></button>
              <button onClick={() => runExport("web")} className="w-full flex items-center gap-2.5 px-4 py-3 hover:bg-slate-800 text-left text-sm"><Download size={15} className="text-indigo-400" /><span><b>웹 패키지 (.html만)</b><span className="block text-xs text-slate-500">영상은 서버의 ./videos/ 폴더에 별도 배치</span></span></button>
              <button onClick={() => runExport("json")} className="w-full flex items-center gap-2.5 px-4 py-3 hover:bg-slate-800 text-left text-sm"><FileJson size={15} className="text-emerald-400" /><span><b>프로젝트 JSON</b><span className="block text-xs text-slate-500">백업·공유·외부 엔진(스팀/앱) 연동용</span></span></button>
              <button onClick={() => { setExportOpen(false); fileRefs.json.current.click(); }} className="w-full flex items-center gap-2.5 px-4 py-3 hover:bg-slate-800 text-left text-sm border-t border-slate-800"><Upload size={15} className="text-slate-400" /> 프로젝트 JSON 불러오기</button>
              <button onClick={() => { setExportOpen(false); update(() => makeDemoProject()); setSelected(null); showToast("데모 프로젝트(강원편)를 열었습니다"); }} className="w-full flex items-center gap-2.5 px-4 py-3 hover:bg-slate-800 text-left text-sm"><Eye size={15} className="text-slate-400" /> 데모 프로젝트 열기 (강원편)</button>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
        {/* ─── 좌측 패널 ─── */}
        <div className="w-60 shrink-0 border-r border-slate-800/80 overflow-y-auto" style={{ background: "#0d1020" }}>
          <div className="p-3.5">
            <div className="flex items-center justify-between mb-2.5"><span className="text-xs font-bold text-slate-300">노드 추가</span><Plus size={14} className="text-slate-500" /></div>
            {["video", "choice", "condition", "score", "text", "item", "ending"].map((t) => {
              const T = NODE_TYPES[t], Icon = T.icon;
              return (
                <button key={t} onClick={() => addNode(t)} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-800/70 text-left mb-1 group">
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform" style={{ background: T.color + "22", border: `1px solid ${T.color}55` }}><Icon size={15} style={{ color: T.color }} /></span>
                  <span><span className="block text-sm font-bold leading-tight">{T.label} 노드</span><span className="block text-xs text-slate-500 leading-tight">{T.desc}</span></span>
                </button>
              );
            })}
            <button onClick={() => fileRefs.bulk.current.click()} className="w-full flex items-center gap-2 justify-center border border-dashed border-slate-700 hover:border-indigo-500 rounded-xl py-2.5 mt-2 text-xs text-slate-400 hover:text-indigo-300"><Upload size={13} /> 영상 일괄 업로드 → 노드 생성</button>
            <button onClick={() => fileRefs.relink.current.click()} className="w-full flex items-center gap-2 justify-center border border-dashed border-slate-700 hover:border-emerald-500 rounded-xl py-2 mt-1.5 text-xs text-slate-500 hover:text-emerald-300">🔗 영상 재연결 (파일명 매칭)</button>
          </div>
          <div className="px-3.5 py-3 border-t border-slate-800/80">
            <div className="text-xs font-bold text-slate-300 mb-2.5">프로젝트 정보</div>
            {[["해상도", "1920 × 1080 (FHD)"], ["프레임율", project.meta.fps + " fps"], ["활성 언어", enabled.map((c) => LANGS.find((l) => l.code === c).short).join(" · ")], ["총 노드 수", project.nodes.length], ["예상 재생 시간", fmtDur(totalPlaytime)]].map(([k, v]) => (
              <div key={k} className="flex justify-between text-xs py-1 border-b border-slate-800/50"><span className="text-slate-500">{k}</span><span className="font-semibold text-slate-200">{v}</span></div>
            ))}
          </div>
          <div className="px-3.5 py-3 border-t border-slate-800/80">
            <div className="flex items-center justify-between mb-2"><span className="text-xs font-bold text-slate-300">변수/점수</span>
              <button onClick={() => { const k = prompt("변수 이름 (영문)"); if (k && !project.variables.find((v) => v.key === k)) update((p) => ({ ...p, variables: [...p.variables, { key: k, initial: 0 }] })); }} className="text-slate-500 hover:text-white"><Plus size={13} /></button>
            </div>
            {project.variables.map((v) => (
              <div key={v.key} className="flex items-center justify-between text-xs py-1"><span className="text-slate-300 font-mono">{v.key}</span>
                <span className="flex items-center gap-1.5"><span className="text-slate-500">초기값 {v.initial}</span>
                  {v.key !== "score" && <button onClick={() => update((p) => ({ ...p, variables: p.variables.filter((x) => x.key !== v.key) }))} className="text-slate-600 hover:text-red-400"><X size={11} /></button>}
                </span>
              </div>
            ))}
          </div>
          <div className="px-3.5 py-3 border-t border-slate-800/80">
            <div className="flex items-center justify-between mb-2"><span className="text-xs font-bold text-slate-300">미션</span>
              <button onClick={() => update((p) => ({ ...p, missions: [...(p.missions || []), { id: "m" + uid(), name: mkText("새 미션"), trigger: p.nodes.find((n) => n.type === "video")?.id || "" }] }))} className="text-slate-500 hover:text-white"><Plus size={13} /></button>
            </div>
            {(project.missions || []).map((m, mi) => (
              <div key={m.id} className="bg-slate-800/50 rounded-lg p-2 mb-1.5">
                <div className="flex items-center gap-1">
                  <input value={tt(m.name, editLang) || ""} onChange={(e) => update((p) => ({ ...p, missions: p.missions.map((x, i) => (i === mi ? { ...x, name: { ...(typeof x.name === "object" ? x.name : {}), [editLang]: e.target.value } } : x)) }), false)} className="flex-1 bg-transparent text-xs font-semibold outline-none min-w-0" />
                  <button onClick={() => update((p) => ({ ...p, missions: p.missions.filter((_, i) => i !== mi) }))} className="text-slate-600 hover:text-red-400"><X size={11} /></button>
                </div>
                <select value={m.trigger} onChange={(e) => update((p) => ({ ...p, missions: p.missions.map((x, i) => (i === mi ? { ...x, trigger: e.target.value } : x)) }))} className="w-full bg-slate-900 text-xs text-slate-400 rounded mt-1 px-1 py-0.5 outline-none">
                  <option value="">달성 조건 노드 선택…</option>
                  {project.nodes.filter((n) => n.type !== "start").map((n) => <option key={n.id} value={n.id}>{NODE_TYPES[n.type].label} · {tt(n.data.title || n.data.question || n.data.name, editLang) || n.id}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* ─── 캔버스 ─── */}
        <div ref={canvasRef} className="flex-1 relative overflow-hidden cursor-grab active:cursor-grabbing"
          style={{ background: "radial-gradient(circle at 50% 30%,#11152a 0%,#0a0d16 70%)", backgroundImage: "radial-gradient(#1e2440 1px, transparent 1px)", backgroundSize: "26px 26px" }}
          onMouseDown={onBgDown} onMouseMove={onMove} onMouseUp={() => onUp()} onWheel={onWheel}>
          <div style={{ transform: `translate(${pan.x}px,${pan.y}px) scale(${zoom})`, transformOrigin: "0 0", position: "absolute", inset: 0 }}>
            {/* 엣지 */}
            <svg className="absolute overflow-visible pointer-events-none" style={{ left: 0, top: 0, width: 1, height: 1 }}>
              {project.edges.map((e) => {
                const a = nodesById[e.from], b = nodesById[e.to];
                if (!a || !b) return null;
                const x1 = a.x + NODE_W, y1 = a.y + OUT_Y(a, e.port), x2 = b.x, y2 = b.y + 46;
                const sel = selected?.type === "edge" && selected.id === e.id;
                const col = a.type === "condition" ? (e.port === "yes" ? "#facc15" : "#f87171") : NODE_TYPES[a.type].color;
                return (
                  <g key={e.id} className="pointer-events-auto cursor-pointer" onMouseDown={(ev) => { ev.stopPropagation(); setSelected({ type: "edge", id: e.id }); }}>
                    <path d={`M${x1},${y1} C${x1 + 70},${y1} ${x2 - 70},${y2} ${x2},${y2}`} fill="none" stroke="transparent" strokeWidth="14" />
                    <path d={`M${x1},${y1} C${x1 + 70},${y1} ${x2 - 70},${y2} ${x2},${y2}`} fill="none" stroke={sel ? "#fff" : col} strokeWidth={sel ? 3 : 2} strokeOpacity={sel ? 1 : 0.75} />
                    {a.type === "condition" && (
                      <g><rect x={(x1 + x2) / 2 - 18} y={(y1 + y2) / 2 - 9} width="36" height="18" rx="9" fill={e.port === "yes" ? "#854d0e" : "#7f1d1d"} />
                        <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{e.port === "yes" ? "YES" : "NO"}</text></g>
                    )}
                  </g>
                );
              })}
              {connecting && (() => {
                const a = nodesById[connecting.from];
                if (!a) return null;
                const x1 = a.x + NODE_W, y1 = a.y + OUT_Y(a, connecting.port);
                return <path d={`M${x1},${y1} C${x1 + 70},${y1} ${connecting.x - 70},${connecting.y} ${connecting.x},${connecting.y}`} fill="none" stroke="#818cf8" strokeWidth="2" strokeDasharray="6 4" />;
              })()}
            </svg>
            {/* 노드 */}
            {project.nodes.map((n) => {
              const T = NODE_TYPES[n.type], Icon = T.icon;
              const isSel = selected?.type === "node" && selected.id === n.id;
              const missing = n.type === "video" && n.data.videoFile && !videoUrls[n.data.videoFile];
              const noVideo = n.type === "video" && !n.data.videoFile;
              return (
                <div key={n.id} onMouseDown={(e) => onNodeDown(e, n)} onMouseUp={(e) => onUp(e, n)}
                  className={`absolute rounded-2xl select-none cursor-move ${connecting ? "cursor-crosshair" : ""}`}
                  style={{ left: n.x, top: n.y, width: NODE_W, background: "#141830f2", border: `1.5px solid ${isSel ? "#818cf8" : T.color + "66"}`, boxShadow: isSel ? "0 0 0 3px #6366f133, 0 10px 30px #0009" : "0 6px 20px #0007" }}>
                  {/* 헤더 */}
                  <div className="flex items-center gap-1.5 px-2.5 pt-2 pb-1.5">
                    <span className="w-5 h-5 rounded flex items-center justify-center shrink-0" style={{ background: T.color }}><Icon size={11} color="#fff" /></span>
                    <span className="text-xs font-bold text-slate-300 truncate">{n.type === "start" ? "START" : `#${n.id.replace(/^n/, "")} ${tt(n.data.title || n.data.question || n.data.name, editLang) || T.label}`}</span>
                    {(missing || noVideo) && <span title={missing ? "재연결 필요" : "영상 미연결"} className="ml-auto"><AlertTriangle size={12} className={missing ? "text-red-400" : "text-amber-400"} /></span>}
                  </div>
                  {/* 본문 */}
                  {n.type === "video" && (
                    <div className="px-2.5 pb-2">
                      <div className="h-16 rounded-lg overflow-hidden flex items-center justify-center text-2xl" style={{ background: n.data.thumb ? "none" : BG_GRADS[n.data.bg || 0] }}>
                        {n.data.thumb ? <img src={n.data.thumb} className="w-full h-full object-cover" alt="" draggable={false} /> : "🎬"}
                      </div>
                      <div className="flex justify-between mt-1.5 text-xs"><span className="text-slate-400">{fmtDur(n.data.duration || 0)}</span>{Number(n.data.score) > 0 && <span className="font-bold text-cyan-300">+{n.data.score}</span>}</div>
                    </div>
                  )}
                  {n.type === "choice" && (
                    <div className="px-2.5 pb-2">
                      <div className="text-xs text-slate-400 truncate" style={{ height: 20 }}>{tt(n.data.question, editLang)}</div>
                      {n.data.options.map((o, i) => (
                        <div key={o.id} className="flex items-center gap-1.5 text-xs" style={{ height: 30 }}>
                          <span className="w-4 h-4 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style={{ background: o.color }}>{String.fromCharCode(65 + i)}</span>
                          <span className="truncate text-slate-200">{tt(o.text, editLang)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {n.type === "condition" && (
                    <div className="px-2.5 pb-2">
                      <div className="text-xs font-mono bg-slate-900/70 rounded px-2 py-1 text-emerald-300">{n.data.varKey} {n.data.op} {n.data.value}</div>
                      <div className="flex justify-between text-xs font-bold mt-1.5"><span className="text-yellow-400">YES →</span><span className="text-red-400">NO →</span></div>
                    </div>
                  )}
                  {n.type === "score" && <div className="px-2.5 pb-2.5 text-xs font-mono text-cyan-300">{n.data.varKey} {n.data.op} {n.data.value}</div>}
                  {n.type === "text" && <div className="px-2.5 pb-2.5 text-xs text-slate-300 line-clamp-2">{tt(n.data.text, editLang)}</div>}
                  {n.type === "item" && <div className="px-2.5 pb-2.5 text-xs flex items-center gap-1.5"><span className="text-base">{n.data.icon}</span><span className="text-slate-200 truncate">{n.data.action === "add" ? "획득" : "제거"} · {tt(n.data.name, editLang)}</span></div>}
                  {n.type === "ending" && <div className="px-2.5 pb-2.5 text-xs text-yellow-300 flex items-center gap-1.5">🏁 {tt(n.data.title, editLang)}</div>}
                  {n.type === "start" && <div className="px-2.5 pb-2.5 text-xs text-green-400 font-bold">게임 시작 지점</div>}
                  {/* 포트 */}
                  {n.type !== "start" && <span onMouseUp={(e) => onUp(e, n)} className="absolute w-3 h-3 rounded-full border-2 border-slate-500 bg-slate-900" style={{ left: -7, top: 46 - 6 }} />}
                  {outPorts(n).map((port) => (
                    <span key={port} onMouseDown={(e) => startConnect(e, n, port)} title="드래그 또는 클릭 후 대상 노드 클릭으로 연결"
                      className="absolute w-3.5 h-3.5 rounded-full cursor-crosshair hover:scale-125 transition-transform"
                      style={{ right: -8, top: OUT_Y(n, port) - 7, background: n.type === "condition" ? (port === "yes" ? "#facc15" : "#f87171") : T.color, border: "2px solid #0a0d16" }} />
                  ))}
                </div>
              );
            })}
          </div>
          {/* 줌 컨트롤 + 미니맵 */}
          <div className="absolute left-4 bottom-4 flex flex-col gap-2">
            <div className="bg-slate-900/90 border border-slate-700 rounded-xl p-2 w-40 h-24 relative overflow-hidden">
              {(() => {
                const ns = project.nodes;
                if (!ns.length) return null;
                const minX = Math.min(...ns.map((n) => n.x)), maxX = Math.max(...ns.map((n) => n.x)) + NODE_W;
                const minY = Math.min(...ns.map((n) => n.y)), maxY = Math.max(...ns.map((n) => n.y)) + 110;
                const s = Math.min(144 / (maxX - minX), 80 / (maxY - minY));
                return ns.map((n) => <span key={n.id} className="absolute rounded-sm" style={{ left: (n.x - minX) * s + 4, top: (n.y - minY) * s + 4, width: Math.max(4, NODE_W * s), height: Math.max(3, 90 * s), background: NODE_TYPES[n.type].color, opacity: 0.85 }} />);
              })()}
            </div>
            <div className="flex gap-1.5">
              <button onClick={() => setZoom((z) => Math.min(1.6, z + 0.12))} className="w-8 h-8 bg-slate-900/90 border border-slate-700 rounded-lg hover:bg-slate-800 font-bold">＋</button>
              <button onClick={() => setZoom((z) => Math.max(0.3, z - 0.12))} className="w-8 h-8 bg-slate-900/90 border border-slate-700 rounded-lg hover:bg-slate-800 font-bold">－</button>
              <button onClick={fitView} className="w-8 h-8 bg-slate-900/90 border border-slate-700 rounded-lg hover:bg-slate-800 text-xs font-bold">Fit</button>
              <span className="h-8 flex items-center px-2 text-xs text-slate-500 bg-slate-900/90 border border-slate-700 rounded-lg">{Math.round(zoom * 100)}%</span>
            </div>
          </div>
          {connecting && <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-indigo-600/90 text-xs font-bold px-4 py-1.5 rounded-full">연결할 대상 노드를 클릭하세요 (Esc 취소)</div>}
        </div>

        {/* ─── 우측 패널: 노드 설정 / 테마 설정 ─── */}
        <div className="w-72 shrink-0 border-l border-slate-800/80 overflow-y-auto" style={{ background: "#0d1020" }}>
          {selNode ? (
            <div className="p-4">
              <div className="flex items-center justify-between mb-1">
                <div className="text-sm font-black">노드 설정</div>
                {selNode.type !== "start" && <button onClick={deleteSelected} className="text-slate-500 hover:text-red-400" title="노드 삭제 (Delete)"><Trash2 size={14} /></button>}
              </div>
              <span className="inline-block text-xs font-bold px-2 py-0.5 rounded mb-4" style={{ background: NODE_TYPES[selNode.type].color + "33", color: NODE_TYPES[selNode.type].color }}>#{selNode.id.replace(/^n/, "")} {NODE_TYPES[selNode.type].label} 노드</span>

              {selNode.type === "video" && (
                <>
                  <div className="text-xs font-bold text-indigo-400 mb-2">기본 설정</div>
                  <Field label={`장면 제목 (${LANGS.find((l) => l.code === editLang).short}) · 입력된 언어: ${langBadge(selNode.data.title) || "없음"}`}>
                    <TInput value={selNode.data.title?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "title", e.target.value)} />
                  </Field>
                  <Field label="영상 파일 (mp4 / webm / mov · FHD 권장)">
                    <label className="flex items-center gap-2 bg-slate-800/80 border border-dashed border-slate-600 hover:border-indigo-500 rounded-lg px-3 py-2.5 cursor-pointer text-xs">
                      <Upload size={13} className="text-indigo-400 shrink-0" />
                      <span className="truncate">{selNode.data.videoFile || "영상 업로드 (클릭 또는 드래그)"}</span>
                      <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => e.target.files[0] && attachVideo(selNode.id, e.target.files[0])} />
                    </label>
                    {selNode.data.videoFile && !videoUrls[selNode.data.videoFile] && <div className="text-xs text-red-400 mt-1 flex items-center gap-1"><AlertTriangle size={10} /> 재연결 필요 — 좌측 [영상 재연결]로 파일을 다시 선택하세요</div>}
                  </Field>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <Field label="재생 시간 (초)"><TInput type="number" min="1" value={selNode.data.duration} onChange={(e) => setNodeData(selNode.id, { duration: Number(e.target.value) }, false)} /></Field>
                    <Field label="점수 가산 (+)"><TInput type="number" value={selNode.data.score} onChange={(e) => setNodeData(selNode.id, { score: Number(e.target.value) }, false)} /></Field>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <Field label="트림 시작 (초)"><TInput type="number" min="0" step="0.1" value={selNode.data.trimStart || 0} onChange={(e) => setNodeData(selNode.id, { trimStart: Number(e.target.value) }, false)} /></Field>
                    <Field label="트림 종료 (초)"><TInput type="number" min="0" step="0.1" placeholder="끝까지" value={selNode.data.trimEnd ?? ""} onChange={(e) => setNodeData(selNode.id, { trimEnd: e.target.value === "" ? null : Number(e.target.value) }, false)} /></Field>
                  </div>
                  <div className="text-xs font-bold text-indigo-400 mb-2 mt-4">자막 · 언어별 입력 시 해당 언어 자동 활성화</div>
                  <Field label={`화자 (${LANGS.find((l) => l.code === editLang).short})`}><TInput value={selNode.data.speaker?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "speaker", e.target.value)} /></Field>
                  <Field label={`자막 (${LANGS.find((l) => l.code === editLang).short}) · 입력된 언어: ${langBadge(selNode.data.subtitle) || "없음"}`}>
                    <TArea rows={3} value={selNode.data.subtitle?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "subtitle", e.target.value)} placeholder="이 장면에서 표시할 자막" />
                  </Field>
                  <div className="text-xs font-bold text-indigo-400 mb-2 mt-4">언어별 음성 (더빙 트랙)</div>
                  {LANGS.map((l) => (
                    <label key={l.code} className="flex items-center gap-2 text-xs mb-1.5 bg-slate-800/50 rounded-lg px-2.5 py-2 cursor-pointer hover:bg-slate-800">
                      <span className="font-bold w-7 text-slate-400">{l.short}</span>
                      <span className="flex-1 truncate text-slate-300">{selNode.data.audio?.[l.code] || "음성 파일 업로드…"}</span>
                      <Upload size={11} className="text-slate-500 shrink-0" />
                      <input type="file" accept="audio/*" className="hidden" onChange={(e) => e.target.files[0] && attachAudio(selNode.id, l.code, e.target.files[0])} />
                    </label>
                  ))}
                </>
              )}

              {selNode.type === "choice" && (
                <>
                  <div className="text-xs font-bold text-indigo-400 mb-2">기본 설정</div>
                  <Field label={`질문/대사 (${LANGS.find((l) => l.code === editLang).short}) · 입력된 언어: ${langBadge(selNode.data.question) || "없음"}`}>
                    <TArea value={selNode.data.question?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "question", e.target.value)} placeholder="어디로 이동할까요?" />
                  </Field>
                  <Field label={`화자 (${LANGS.find((l) => l.code === editLang).short})`}><TInput value={selNode.data.speaker?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "speaker", e.target.value)} /></Field>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <Field label="제한시간 (초 · 0=무제한)"><TInput type="number" min="0" value={selNode.data.timer} onChange={(e) => setNodeData(selNode.id, { timer: Number(e.target.value) }, false)} /></Field>
                    <Field label="기본 선택지 (시간 초과 시)">
                      <Sel className="w-full" value={selNode.data.defaultChoice} onChange={(e) => setNodeData(selNode.id, { defaultChoice: Number(e.target.value) })}>
                        {selNode.data.options.map((_, i) => <option key={i} value={i}>{String.fromCharCode(65 + i)}</option>)}
                      </Sel>
                    </Field>
                  </div>
                  <div className="text-xs font-bold text-indigo-400 mb-2 mt-4">선택지 설정</div>
                  {selNode.data.options.map((o, i) => {
                    const linked = project.edges.find((e) => e.from === selNode.id && e.port === String(i));
                    return (
                      <div key={o.id} className="bg-slate-800/50 rounded-xl p-2.5 mb-2" style={{ borderLeft: `3px solid ${o.color}` }}>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <span className="text-xs font-black" style={{ color: o.color }}>{String.fromCharCode(65 + i)}</span>
                          <input value={o.text?.[editLang] || ""} onChange={(e) => setOption(selNode.id, i, { text: { ...(typeof o.text === "object" ? o.text : {}), [editLang]: e.target.value } })} className="flex-1 bg-transparent text-xs font-semibold outline-none min-w-0 border-b border-transparent focus:border-indigo-500" placeholder={`선택지 ${String.fromCharCode(65 + i)}`} />
                          {selNode.data.options.length > 2 && <button onClick={() => { setNodeData(selNode.id, { options: selNode.data.options.filter((_, x) => x !== i) }); update((p) => ({ ...p, edges: p.edges.filter((e) => !(e.from === selNode.id && e.port === String(i))) }), false); }} className="text-slate-600 hover:text-red-400"><X size={11} /></button>}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Sel value={o.icon} onChange={(e) => setOption(selNode.id, i, { icon: e.target.value })} className="!px-1.5 !py-1 !text-sm">{ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}</Sel>
                          <span className="flex gap-1">{CHOICE_COLORS.map((c) => <button key={c} onClick={() => setOption(selNode.id, i, { color: c })} className="w-4 h-4 rounded-full" style={{ background: c, outline: o.color === c ? "2px solid #fff" : "none", outlineOffset: 1 }} />)}</span>
                          <span className="text-xs text-slate-500 ml-auto">점수</span>
                          <input type="number" value={o.score} onChange={(e) => setOption(selNode.id, i, { score: Number(e.target.value) })} className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs outline-none" />
                        </div>
                        <div className="text-xs mt-1.5 text-slate-500">다음 노드 → {linked ? <span className="text-slate-300 font-semibold">{tt(nodesById[linked.to]?.data.title || nodesById[linked.to]?.data.question || nodesById[linked.to]?.data.name, editLang) || linked.to}</span> : <span className="text-amber-400">미연결 — 캔버스에서 포트를 드래그하세요</span>}</div>
                      </div>
                    );
                  })}
                  {selNode.data.options.length < 4 && (
                    <button onClick={() => setNodeData(selNode.id, { options: [...selNode.data.options, { id: uid(), text: mkText("새 선택지"), icon: ICONS[selNode.data.options.length % ICONS.length], color: CHOICE_COLORS[selNode.data.options.length % 4], score: 0 }] })} className="w-full border border-dashed border-slate-700 hover:border-indigo-500 rounded-xl py-2 text-xs text-slate-400 hover:text-indigo-300">＋ 선택지 추가 (최대 4개)</button>
                  )}
                </>
              )}

              {selNode.type === "condition" && (
                <>
                  <Field label="변수">
                    <Sel className="w-full" value={selNode.data.varKey} onChange={(e) => setNodeData(selNode.id, { varKey: e.target.value })}>
                      {project.variables.map((v) => <option key={v.key} value={v.key}>{v.key}</option>)}
                      {[...new Set(project.nodes.filter((n) => n.type === "item").map((n) => "item_" + n.data.itemId))].map((k) => <option key={k} value={k}>{k} (아이템 보유 여부)</option>)}
                    </Sel>
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="연산자"><Sel className="w-full" value={selNode.data.op} onChange={(e) => setNodeData(selNode.id, { op: e.target.value })}>{OPS.map((o) => <option key={o} value={o}>{o}</option>)}</Sel></Field>
                    <Field label="값"><TInput type="number" value={selNode.data.value} onChange={(e) => setNodeData(selNode.id, { value: Number(e.target.value) }, false)} /></Field>
                  </div>
                  <div className="text-xs text-slate-500 bg-slate-800/50 rounded-lg p-2.5 mt-2">조건 충족 시 <b className="text-yellow-400">YES</b>(위 포트), 미충족 시 <b className="text-red-400">NO</b>(아래 포트)로 진행합니다.</div>
                </>
              )}

              {selNode.type === "score" && (
                <div className="grid grid-cols-3 gap-2">
                  <Field label="변수"><Sel className="w-full" value={selNode.data.varKey} onChange={(e) => setNodeData(selNode.id, { varKey: e.target.value })}>{project.variables.map((v) => <option key={v.key} value={v.key}>{v.key}</option>)}</Sel></Field>
                  <Field label="연산"><Sel className="w-full" value={selNode.data.op} onChange={(e) => setNodeData(selNode.id, { op: e.target.value })}><option value="+">＋ 증가</option><option value="-">－ 감소</option><option value="=">＝ 대입</option></Sel></Field>
                  <Field label="값"><TInput type="number" value={selNode.data.value} onChange={(e) => setNodeData(selNode.id, { value: Number(e.target.value) }, false)} /></Field>
                </div>
              )}

              {selNode.type === "text" && (
                <>
                  <Field label={`텍스트 (${LANGS.find((l) => l.code === editLang).short}) · 입력된 언어: ${langBadge(selNode.data.text) || "없음"}`}>
                    <TArea rows={4} value={selNode.data.text?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "text", e.target.value)} />
                  </Field>
                  <Field label="표시 시간 (초)"><TInput type="number" min="1" value={selNode.data.duration} onChange={(e) => setNodeData(selNode.id, { duration: Number(e.target.value) }, false)} /></Field>
                </>
              )}

              {selNode.type === "item" && (
                <>
                  <Field label={`아이템 이름 (${LANGS.find((l) => l.code === editLang).short})`}><TInput value={selNode.data.name?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "name", e.target.value)} /></Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="아이콘"><Sel className="w-full" value={selNode.data.icon} onChange={(e) => setNodeData(selNode.id, { icon: e.target.value })}>{["🎁", ...ICONS].map((ic) => <option key={ic} value={ic}>{ic}</option>)}</Sel></Field>
                    <Field label="동작"><Sel className="w-full" value={selNode.data.action} onChange={(e) => setNodeData(selNode.id, { action: e.target.value })}><option value="add">획득</option><option value="remove">제거</option></Sel></Field>
                  </div>
                  <div className="text-xs text-slate-500 bg-slate-800/50 rounded-lg p-2.5">조건 노드에서 <b className="text-emerald-300 font-mono">item_{selNode.data.itemId} ≥ 1</b>로 보유 여부를 분기할 수 있습니다.</div>
                </>
              )}

              {selNode.type === "ending" && (
                <>
                  <Field label={`엔딩명 (${LANGS.find((l) => l.code === editLang).short})`}><TInput value={selNode.data.title?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "title", e.target.value)} /></Field>
                  <Field label={`결과 요약 (${LANGS.find((l) => l.code === editLang).short})`}><TArea rows={3} value={selNode.data.summary?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "summary", e.target.value)} /></Field>
                  <Field label="리워드 문구 (지역 소비 쿠폰 등 · 선택)"><TArea rows={2} value={selNode.data.reward?.[editLang] || ""} onChange={(e) => setTextMap(selNode.id, "reward", e.target.value)} placeholder="예) 안동 지역 상점 쿠폰 — 시범사업 정책 확정 후 발급" /></Field>
                </>
              )}
              {selNode.type === "start" && <div className="text-xs text-slate-400">게임의 시작 지점입니다. 출력 포트를 첫 번째 비디오 노드에 연결하세요.</div>}
            </div>
          ) : selected?.type === "edge" ? (
            <div className="p-4">
              <div className="text-sm font-black mb-3">연결 설정</div>
              <div className="text-xs text-slate-400 mb-4">선택된 연결선을 삭제하려면 아래 버튼 또는 Delete 키를 누르세요.</div>
              <button onClick={deleteSelected} className="w-full flex items-center justify-center gap-2 bg-red-900/40 hover:bg-red-900/60 text-red-300 rounded-xl py-2.5 text-sm font-bold"><Trash2 size={14} /> 연결 삭제</button>
            </div>
          ) : (
            <div className="p-4">
              <div className="text-sm font-black mb-1">테마 설정</div>
              <div className="text-xs text-slate-500 mb-3">노드를 선택하면 노드 설정이 표시됩니다</div>
              <div className="flex gap-1 mb-4 bg-slate-800/60 rounded-lg p-1">
                {[["choice", "선택 버튼"], ["subtitle", "자막"], ["lang", "언어"]].map(([k, l]) => (
                  <button key={k} onClick={() => setThemeTab(k)} className={`flex-1 py-1.5 rounded-md text-xs font-bold ${themeTab === k ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}>{l}</button>
                ))}
              </div>
              {themeTab === "choice" && (
                <>
                  <Field label="버튼 모양">
                    <div className="flex gap-1.5">{[["rounded", "라운드"], ["pill", "알약형"], ["square", "직각"]].map(([v, l]) => (
                      <button key={v} onClick={() => update((p) => ({ ...p, theme: { ...p.theme, choice: { ...p.theme.choice, shape: v } } }))} className={`flex-1 py-2 text-xs font-bold border rounded-lg ${project.theme.choice.shape === v ? "bg-indigo-600 border-indigo-500" : "border-slate-700 text-slate-400 hover:text-white"}`}>{l}</button>
                    ))}</div>
                  </Field>
                  <Field label="배치">
                    <div className="flex gap-1.5">{[["row", "가로 배열"], ["column", "세로 스택"]].map(([v, l]) => (
                      <button key={v} onClick={() => update((p) => ({ ...p, theme: { ...p.theme, choice: { ...p.theme.choice, layout: v } } }))} className={`flex-1 py-2 text-xs font-bold border rounded-lg ${project.theme.choice.layout === v ? "bg-indigo-600 border-indigo-500" : "border-slate-700 text-slate-400 hover:text-white"}`}>{l}</button>
                    ))}</div>
                  </Field>
                  <Field label="등장 애니메이션">
                    <div className="flex gap-1.5">{[["slide", "슬라이드업"], ["fade", "페이드인"], ["none", "없음"]].map(([v, l]) => (
                      <button key={v} onClick={() => update((p) => ({ ...p, theme: { ...p.theme, choice: { ...p.theme.choice, animation: v } } }))} className={`flex-1 py-2 text-xs font-bold border rounded-lg ${project.theme.choice.animation === v ? "bg-indigo-600 border-indigo-500" : "border-slate-700 text-slate-400 hover:text-white"}`}>{l}</button>
                    ))}</div>
                  </Field>
                  <label className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-2.5 cursor-pointer">
                    <span className="text-xs font-semibold">A/B/C 라벨 표시</span>
                    <input type="checkbox" checked={project.theme.choice.showLabels} onChange={(e) => update((p) => ({ ...p, theme: { ...p.theme, choice: { ...p.theme.choice, showLabels: e.target.checked } } }))} className="accent-indigo-500 w-4 h-4" />
                  </label>
                  <div className="text-xs text-slate-500 mt-3">선택지별 색상·아이콘은 각 선택지 노드에서 설정합니다. 변경 사항은 미리보기에 즉시 반영됩니다.</div>
                </>
              )}
              {themeTab === "subtitle" && (
                <>
                  <Field label="폰트">
                    <div className="flex gap-1.5">{[["sans", "산세리프"], ["serif", "세리프"], ["round", "라운드"]].map(([v, l]) => (
                      <button key={v} onClick={() => update((p) => ({ ...p, theme: { ...p.theme, subtitle: { ...p.theme.subtitle, font: v } } }))} className={`flex-1 py-2 text-xs font-bold border rounded-lg ${project.theme.subtitle.font === v ? "bg-indigo-600 border-indigo-500" : "border-slate-700 text-slate-400 hover:text-white"}`}>{l}</button>
                    ))}</div>
                  </Field>
                  <Field label="기본 크기 (시청자가 설정에서 변경 가능)">
                    <div className="flex gap-1.5">{["S", "M", "L", "XL"].map((v) => (
                      <button key={v} onClick={() => update((p) => ({ ...p, theme: { ...p.theme, subtitle: { ...p.theme.subtitle, size: v } } }))} className={`flex-1 py-2 text-xs font-bold border rounded-lg ${project.theme.subtitle.size === v ? "bg-indigo-600 border-indigo-500" : "border-slate-700 text-slate-400 hover:text-white"}`}>{v}</button>
                    ))}</div>
                  </Field>
                  <Field label="배경 스타일">
                    <div className="flex gap-1.5">{[["bubble", "말풍선"], ["band", "하단 띠"], ["outline", "외곽선만"]].map(([v, l]) => (
                      <button key={v} onClick={() => update((p) => ({ ...p, theme: { ...p.theme, subtitle: { ...p.theme.subtitle, background: v } } }))} className={`flex-1 py-2 text-xs font-bold border rounded-lg ${project.theme.subtitle.background === v ? "bg-indigo-600 border-indigo-500" : "border-slate-700 text-slate-400 hover:text-white"}`}>{l}</button>
                    ))}</div>
                  </Field>
                  <Field label="위치">
                    <div className="flex gap-1.5">{[["bottom", "하단 중앙"], ["bottom-left", "하단 좌측"], ["center", "중앙"]].map(([v, l]) => (
                      <button key={v} onClick={() => update((p) => ({ ...p, theme: { ...p.theme, subtitle: { ...p.theme.subtitle, position: v } } }))} className={`flex-1 py-2 text-xs font-bold border rounded-lg ${project.theme.subtitle.position === v ? "bg-indigo-600 border-indigo-500" : "border-slate-700 text-slate-400 hover:text-white"}`}>{l}</button>
                    ))}</div>
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="자막 색"><input type="color" value={project.theme.subtitle.color} onChange={(e) => update((p) => ({ ...p, theme: { ...p.theme, subtitle: { ...p.theme.subtitle, color: e.target.value } } }), false)} className="w-full h-9 bg-slate-800 border border-slate-700 rounded-lg cursor-pointer" /></Field>
                    <Field label="화자명 색"><input type="color" value={project.theme.subtitle.speakerColor} onChange={(e) => update((p) => ({ ...p, theme: { ...p.theme, subtitle: { ...p.theme.subtitle, speakerColor: e.target.value } } }), false)} className="w-full h-9 bg-slate-800 border border-slate-700 rounded-lg cursor-pointer" /></Field>
                  </div>
                  {/* 실시간 프리뷰 */}
                  <div className="mt-2 rounded-xl overflow-hidden relative h-24" style={{ background: BG_GRADS[0] }}>
                    <div className={`absolute ${project.theme.subtitle.position === "center" ? "top-1/2 -translate-y-1/2" : "bottom-2"} ${project.theme.subtitle.position === "bottom-left" ? "left-2" : "left-1/2 -translate-x-1/2"} px-3 py-1.5 rounded-lg text-center ${project.theme.subtitle.background !== "outline" ? "bg-black/60" : ""}`}
                      style={{ fontFamily: project.theme.subtitle.font === "serif" ? "serif" : "system-ui", textShadow: project.theme.subtitle.background === "outline" ? "0 0 4px #000" : "none" }}>
                      <div className="text-xs font-bold" style={{ color: project.theme.subtitle.speakerColor }}>지혜</div>
                      <div className="text-xs" style={{ color: project.theme.subtitle.color }}>자막 미리보기입니다</div>
                    </div>
                  </div>
                </>
              )}
              {themeTab === "lang" && (
                <>
                  <Field label="기본 언어">
                    <Sel className="w-full" value={project.meta.defaultLanguage} onChange={(e) => update((p) => ({ ...p, meta: { ...p.meta, defaultLanguage: e.target.value } }))}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</Sel>
                  </Field>
                  <div className="text-xs font-bold text-slate-400 mb-2">언어 활성화 상태 (자동)</div>
                  {LANGS.map((l) => {
                    const on = enabled.includes(l.code);
                    return (
                      <div key={l.code} className={`flex items-center justify-between rounded-lg px-3 py-2.5 mb-1.5 ${on ? "bg-emerald-500/10 border border-emerald-500/30" : "bg-slate-800/50 border border-slate-800"}`}>
                        <span className="text-xs font-semibold">{l.label} <span className="text-slate-500">({l.short})</span></span>
                        <span className={`text-xs font-bold ${on ? "text-emerald-400" : "text-slate-600"}`}>{on ? "● 활성" : "○ 비활성"}</span>
                      </div>
                    );
                  })}
                  <div className="text-xs text-slate-500 mt-2 leading-relaxed">노드에 해당 언어의 자막·선택지 텍스트 또는 음성 파일을 업로드하면 언어 모드가 <b className="text-emerald-400">자동으로 활성화</b>되어, 플레이어에서 외국인도 언어를 전환해 즐길 수 있습니다.</div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 숨은 파일 입력 */}
      <input ref={fileRefs.bulk} type="file" accept="video/*" multiple className="hidden" onChange={(e) => { e.target.files.length && bulkUpload([...e.target.files]); e.target.value = ""; }} />
      <input ref={fileRefs.relink} type="file" accept="video/*" multiple className="hidden" onChange={(e) => { e.target.files.length && relinkVideos([...e.target.files]); e.target.value = ""; }} />
      <input ref={fileRefs.json} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { e.target.files[0] && importJson(e.target.files[0]); e.target.value = ""; }} />

      {/* 검증 결과 모달 */}
      {valResult && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setValResult(null)}>
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-[480px] max-h-[70vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-2">
              {valResult.result.ok ? <Check size={16} className="text-emerald-400" /> : <AlertTriangle size={16} className="text-red-400" />}
              <span className="font-bold text-sm">배포 전 검증 — {valResult.result.ok ? "오류 없음 (경고 확인)" : `오류 ${valResult.result.errors.length}건`}</span>
              <button onClick={() => setValResult(null)} className="ml-auto text-slate-500 hover:text-white"><X size={15} /></button>
            </div>
            <div className="p-5 overflow-y-auto text-xs space-y-1.5">
              {valResult.result.errors.map((e, i) => <div key={i} className="flex gap-2 text-red-300"><AlertTriangle size={12} className="shrink-0 mt-0.5" /> {e}</div>)}
              {valResult.result.warns.map((w, i) => <div key={i} className="flex gap-2 text-amber-300/80"><AlertTriangle size={12} className="shrink-0 mt-0.5" /> {w}</div>)}
            </div>
            <div className="px-5 py-4 border-t border-slate-800 flex gap-2 justify-end">
              <button onClick={() => setValResult(null)} className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold">닫고 수정하기</button>
              <button onClick={() => { const f = valResult.doAnyway; setValResult(null); f && f(); }} className={`px-4 py-2 rounded-lg text-xs font-bold ${valResult.result.ok ? "bg-indigo-600 hover:bg-indigo-500" : "bg-red-900/60 hover:bg-red-900 text-red-200"}`}>{valResult.result.ok ? "내보내기 계속" : "경고 무시하고 내보내기"}</button>
            </div>
          </div>
        </div>
      )}

      {/* 토스트 */}
      {toast && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-xs font-bold px-5 py-2.5 rounded-full shadow-2xl z-50 max-w-xl text-center">{toast}</div>}
    </div>
  );
}
