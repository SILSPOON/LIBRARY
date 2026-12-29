/* =========================================================
   银勺小说站 · 应用脚本（原生 JS，hash 路由，无构建依赖）
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 数据层：目录索引随页面加载，简介/章节/正文地址按 50 部一块懒加载 ---------- */
  const DATA = window.__CATALOG_DATA__ || window.__SITE_DATA__;
  if (!DATA) throw new Error('站点目录数据未加载');
  const COVER_BASE_MAIN = '02_%E5%9B%BE%E7%89%87/%E5%B0%81%E9%9D%A2/%E4%B8%BB%E7%AB%99/';
  const COVER_BASE_PENDING = '02_%E5%9B%BE%E7%89%87/%E5%B0%81%E9%9D%A2/%E5%BE%85%E7%BF%BB%E8%AF%91/';
  const DETAIL_CHUNKS = {"001":"05_数据/details-001.e7ae4ff7e0.js","002":"05_数据/details-002.e35493d02c.js","003":"05_数据/details-003.a4edbce221.js","004":"05_数据/details-004.050ed4ec59.js","005":"05_数据/details-005.9c0a4df424.js","006":"05_数据/details-006.33ae1a0cb3.js","007":"05_数据/details-007.958dee42cd.js","008":"05_数据/details-008.975ad52d90.js","009":"05_数据/details-009.f28dd6a810.js","010":"05_数据/details-010.ea6c66a779.js","011":"05_数据/details-011.11a7e56d4d.js","012":"05_数据/details-012.e339eb9e1f.js","013":"05_数据/details-013.fbbf752fed.js","014":"05_数据/details-014.16c0bcbb16.js","015":"05_数据/details-015.9bd4243f8b.js","016":"05_数据/details-016.9a7c01e9e9.js","017":"05_数据/details-017.624df9d5ca.js","018":"05_数据/details-018.74dd1b1ef1.js","019":"05_数据/details-019.f4457bf6e0.js","020":"05_数据/details-020.4de0b404d8.js","021":"05_数据/details-021.53c62588c7.js","022":"05_数据/details-022.d83578acb0.js","023":"05_数据/details-023.4ba6be05ca.js","024":"05_数据/details-024.7b59c23456.js","025":"05_数据/details-025.6690f1e391.js","026":"05_数据/details-026.4fbca492f5.js","027":"05_数据/details-027.7c27cdb5a6.js","028":"05_数据/details-028.e07b85e892.js","029":"05_数据/details-029.2b49969296.js","030":"05_数据/details-030.2876c43830.js","031":"05_数据/details-031.7c3c96573a.js","032":"05_数据/details-032.81062366ea.js","033":"05_数据/details-033.b3d72e5541.js","034":"05_数据/details-034.4d5a02c5bf.js","035":"05_数据/details-035.7e31bf52b6.js","036":"05_数据/details-036.118f922a55.js","037":"05_数据/details-037.bf53f4a157.js","038":"05_数据/details-038.d9a13292fb.js","039":"05_数据/details-039.50f3b34f91.js","040":"05_数据/details-040.d0591379df.js","041":"05_数据/details-041.eb858976e2.js","042":"05_数据/details-042.215d00aa64.js"};
  const DETAIL_CHUNK_SIZE = 50;
  function hydrateCatalogNovel(o) {
    if (!o || o.id != null && Array.isArray(o.chapters) && o.cover) return o;
    const cv = o.cv || '';
    const cover = (cv.indexOf('pending-') === 0 ? COVER_BASE_PENDING : COVER_BASE_MAIN) + cv;
    const n = {
      id: o.i, code: o.c, title: o.t, en: o.e || '', rawTitle: o.r || o.t, author: o.a, status: o.s, length: o.l,
      words: o.w || 0, imgsCount: o.m || 0, cover: cover, summary: o.sm || '', tags: o.tg || [],
      hasZhuyu: !!o.hz, hasYinshao: !!o.hy,
      chapters: new Array(o.cn || 0), chapterCount: o.cn || 0,
      totalChars: o.tc || 0, totalWeight: 0, remote: false, dataUrl: '',
      _detailLoaded: false, _summaryCut: !!o.sc
    };
    if (o.pd) n.pending = true;
    return n;
  }
  const ALL_BOOKS = (DATA.novels || []).map(hydrateCatalogNovel);
  const NOVELS = ALL_BOOKS.filter(function (n) { return !n.pending; });
  const PENDING = ALL_BOOKS.filter(function (n) { return !!n.pending; });
  const BOOK = new Map(ALL_BOOKS.map(function (n) { return [n.id, n]; }));
  const detailChunkCache = new Map();
  function detailChunkKey(id) {
    return String(Math.floor((Number(id) - 1) / DETAIL_CHUNK_SIZE) + 1).padStart(3, '0');
  }
  function loadDetailChunk(key) {
    if (detailChunkCache.has(key)) return detailChunkCache.get(key);
    const src = DETAIL_CHUNKS[key];
    const p = new Promise(function (resolve, reject) {
      if (!src) { reject(new Error('详情分片不存在')); return; }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () {
        s.remove();
        resolve(window.__BOOK_DETAILS__ || {});
      };
      s.onerror = function () { s.remove(); reject(new Error('详情分片加载失败')); };
      document.head.appendChild(s);
    }).catch(function (err) { detailChunkCache.delete(key); throw err; });
    detailChunkCache.set(key, p);
    return p;
  }
  function ensureDetail(n) {
    if (!n) return Promise.reject(new Error('作品不存在'));
    if (n._detailLoaded) return Promise.resolve(n);
    if (n._detailLoading) return n._detailLoading;
    n._detailLoading = loadDetailChunk(detailChunkKey(n.id)).then(function (all) {
      const d = all[String(n.id)] || all[n.id];
      if (!d) throw new Error('详情数据缺失');
      n.summary = d.s || '';
      n.source = d.src || '';
      n.dataUrl = d.du || '';
      n.remote = !!d.rm;
      n.totalWeight = d.tw || 0;
      n.related = Array.isArray(d.rel) ? d.rel : [];
      n.chapters = (d.c || []).map(function (a) {
        return { label: a[0], title: a[1], rawTitle: a[2], chars: a[3], imgs: a[4], weight: a[5], preface: !!a[6] };
      });
      n.chapterCount = n.chapters.length;
      n._detailLoaded = true;
      n._detailLoading = null;
      n._summaryCut = false;
      return n;
    }).catch(function (err) {
      n._detailLoading = null;
      throw err;
    });
    return n._detailLoading;
  }
  const TAGMAP = {};
  DATA.tags.forEach(function (t) { TAGMAP[t.name] = t; });
  const LOGO = DATA.logo;
  const SUBMIT_ART = '02_图片/网站素材/submit_soda.png';
  const AVATARS = DATA.avatars || {};
  // 预加载 Logo、年龄确认插画与投稿页配图，保证切换页面 / 打开弹窗时立刻可见
  [LOGO, DATA.ageGate, SUBMIT_ART].forEach(function (src) {
    if (!src) return;
    const pre = new Image(); pre.decoding = 'async'; pre.src = src;
  });
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');

  const KIND_ORDER = DATA.kindOrder || ['status', 'tone', 'form', 'length', 'character', 'other'];
  const KIND_LABEL = {
    status: ['连载状态', '先看故事走到了哪里'],
    tone: ['题材与氛围', '今天想读哪一种心情？'],
    form: ['来源与形式', '翻译、原创、转载与创作方式'],
    length: ['篇幅', '从一顿下午茶到一场长途旅行'],
    character: ['角色标签', '按角色名与小马 OC 索引的作品'],
    sensitive: ['内容提示', '默认隐藏的敏感内容标签，仅可在设置中开启'],
    other: ['更多标签', 'FimTale 原始分级、设定、征文与故事标签']
  };
  const ROWS_PER_PAGE = 7;
  // 幼驹名单：角色页优先按名单顺序展示，其余角色跟在后面
  const FOAL_PRIORITY = [
    '小苹花', '飞板璐', '甜贝儿', '白银勺勺', '珠玉冠冠', '可爱标记童子军',
    '小霸王', '芭布斯', '和煦光流', '剪剪', '蜗蜗', '皮皮', '纠纠',
    '鸿羽', '轰隆', '小乖', '狂风暗影', '凝心雪儿',
    'oc:落雪', 'oc:聂克丝'
  ];
  const FOAL_RANK = {};
  FOAL_PRIORITY.forEach(function (name, i) { FOAL_RANK[name] = i; });
  const CHARACTER_TAGS = DATA.tags.filter(function (t) { return t.kind === 'character'; })
    .slice()
    .sort(function (a, b) {
      const fa = FOAL_RANK[a.name], fb = FOAL_RANK[b.name];
      if (fa != null || fb != null) {
        if (fa == null) return 1;
        if (fb == null) return -1;
        return fa - fb;
      }
      return (b.count - a.count) || a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
  function isComicBook(n) { return !!(n && (n.tags || []).indexOf('画廊') >= 0); }

  const LS_SETTINGS = 'silver_spoon_settings_v1';
  const LS_PROGRESS = 'silver_spoon_progress_v1';
  const TONES = [
    { id: 'yinshao', name: '银勺', sub: '月白 · 银蓝 · 湖青', swatches: ['#AAB8C2', '#E4EBF4', '#BDFEF8', '#AF8BD3'], light: '#eef4f9', dark: '#0f161d' },
    { id: 'zhuguan', name: '珠冠', sub: '兰紫 · 绯粉 · 星蓝', swatches: ['#B490D8', '#F6BAFA', '#BCC7E3', '#FFFFFF'], light: '#f5f1fa', dark: '#17121f' },
    { id: 'soda', name: '苏打', sub: '柠黄 · 青柠 · 藕紫', swatches: ['#F7F296', '#DEFC63', '#B8E927', '#C7B2DE'], light: '#f5f7e8', dark: '#13150d' }
  ];
  const TONE_IDS = TONES.map(function (t) { return t.id; });
  const DEFAULT_SETTINGS = { mode: 'double', theme: 'light', tone: 'yinshao', fontSize: 18, lineHeight: 1.9, fontFamily: 'serif', fontWeight: 'regular', paper: 'white', pageMargin: 32, motion: true, pcNav: 'side', showSex: false, showGore: false };
  const FONT_MIN = 8, FONT_MAX = 30;
  const MARGIN_MIN = 0, MARGIN_MAX = 80;
  const IMG_ZOOM_MAX = 8;

  const ICONS = {
    spoon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="15.2" cy="8.4" rx="4.3" ry="5.3" transform="rotate(38 15.2 8.4)"/><path d="M12.2 12.6 4.7 20.1"/><path d="M5.4 17.6 7.1 19.3"/><path d="M15.8 4.1c.8.8 1.2 1.9 1.2 3.2"/></svg>',
    gem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.2 4h11.6L21 9l-9 11L3 9z"/><path d="M3 9h18M9 4l3 5 3-5M9 9l3 11 3-11"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.95 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.95a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15Z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.7"/><path d="m16 16 4.2 4.2"/></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12h15M13 5.5l6.5 6.5-6.5 6.5"/></svg>',
    arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 12h-15M11 5.5 4.5 12l6.5 6.5"/></svg>',
    arrowUpRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8.5 7H17v8.5"/></svg>',
    chevronLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 5.5-6.5 6.5 6.5 6.5"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
    bookOpen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.2C9.8 4.7 6.8 4.3 3.5 4.5v14c3.3-.2 6.3.2 8.5 1.7 2.2-1.5 5.2-1.9 8.5-1.7v-14c-3.3-.2-6.3.2-8.5 1.7Z"/><path d="M12 6.2v14"/></svg>',
    gamepad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.2 7.5h9.6a4.2 4.2 0 0 1 4.1 3.4l1 4.5a2.6 2.6 0 0 1-4.6 2.3l-1.2-1.5H7.9l-1.2 1.5a2.6 2.6 0 0 1-4.6-2.3l1-4.5a4.2 4.2 0 0 1 4.1-3.4Z"/><path d="M8 10.2v3M6.5 11.7h3M15.4 11h.01M17.6 12.6h.01"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 4.5h11v16L12 17l-5.5 3.5z"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.4 4.4L19 7"/></svg>',
    type: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 19 9 5.5 13.5 19M6.3 14.2h5.4M15.2 19l3.3-8.5 3.3 8.5M16.5 16.3h4"/></svg>',
    single: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.2" y="3.5" width="11.6" height="17" rx="2"/><path d="M9.3 8.2h5.4M9.3 12h5.4"/></svg>',
    spread: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5.4C10 4 7 3.6 4 3.9v14.2c3-.3 6 .1 8 1.5 2-1.4 5-1.8 8-1.5V3.9c-3-.3-6 .1-8 1.5Z"/><path d="M12 5.4v14.2"/></svg>',
    tags: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5V4h6l10 10-5.5 5.5-10-10V5.5Z"/><circle cx="8" cy="8" r="1.2"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.5"/><path d="M4.8 20c.7-3.4 3.4-5.5 7.2-5.5s6.5 2.1 7.2 5.5"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8.4" r="3.2"/><path d="M2.8 19.2c.6-3 2.9-4.8 6.2-4.8s5.6 1.8 6.2 4.8"/><path d="M15.4 5.5a3.1 3.1 0 0 1 0 5.9M17.2 14.8c2.1.5 3.6 2 4 4.4"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.5 9 4.8-9 4.8-9-4.8 9-4.8Z"/><path d="m3.5 12.4 8.5 4.5 8.5-4.5M3.5 16.3l8.5 4.5 8.5-4.5"/></svg>',
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7" width="17" height="12.5" rx="1.5"/><path d="M8.5 7V5.4A1.4 1.4 0 0 1 9.9 4h4.2a1.4 1.4 0 0 1 1.4 1.4V7M3.5 12.6h17M10 12.6v2h4v-2"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7L11.7 6.6"/><path d="M13.5 10.5a4 4 0 0 0-5.7 0l-2.6 2.6a4 4 0 0 0 5.7 5.7l1.4-1.4"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.2 14.2A8.4 8.4 0 0 1 9.8 3.8a8.4 8.4 0 1 0 10.4 10.4Z"/></svg>',
    translate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h8M8 3.2v2.3M5.6 5.5c.5 3 2.3 5.1 5 6.6M10.5 5.5c-.7 3.2-2.8 5.6-6 7"/><path d="m13.2 19.2 3.6-8.2 3.6 8.2M14.5 16.6h4.6"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v11.2M7.4 10.3 12 14.9l4.6-4.6M4.5 19.5h15"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.2" y="5.2" width="17.6" height="13.6" rx="1.4"/><path d="m3.8 6.2 8.2 6.5 8.2-6.5"/></svg>'
  };

  /* ---------- storage ---------- */
  function readLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeLS(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
  function loadSettings() {
    const saved = readLS(LS_SETTINGS, {}) || {};
    const s = Object.assign({}, DEFAULT_SETTINGS, saved);
    if (['single', 'double'].indexOf(s.mode) < 0) s.mode = DEFAULT_SETTINGS.mode;
    if (['light', 'dark'].indexOf(s.theme) < 0) s.theme = DEFAULT_SETTINGS.theme;
    if (TONE_IDS.indexOf(s.tone) < 0) s.tone = DEFAULT_SETTINGS.tone;
    s.fontSize = Math.max(FONT_MIN, Math.min(FONT_MAX, Number(s.fontSize) || DEFAULT_SETTINGS.fontSize));
    if ([1.65, 1.9, 2.15].indexOf(Number(s.lineHeight)) < 0) s.lineHeight = DEFAULT_SETTINGS.lineHeight;
    if (['serif', 'sans'].indexOf(s.fontFamily) < 0) s.fontFamily = DEFAULT_SETTINGS.fontFamily;
    if (['regular', 'bold'].indexOf(s.fontWeight) < 0) s.fontWeight = DEFAULT_SETTINGS.fontWeight;
    if (['white', 'warm', 'mist'].indexOf(s.paper) < 0) s.paper = DEFAULT_SETTINGS.paper;
    const pm = Number(s.pageMargin);
    s.pageMargin = Number.isFinite(pm) ? clamp(Math.round(pm), MARGIN_MIN, MARGIN_MAX) : DEFAULT_SETTINGS.pageMargin;
    s.motion = s.motion !== false;
    delete s.gravity;
    if (['side', 'top'].indexOf(s.pcNav) < 0) s.pcNav = DEFAULT_SETTINGS.pcNav;
    s.showSex = s.showSex === true;
    s.showGore = s.showGore === true;
    return s;
  }
  function loadProgress() {
    const raw = readLS(LS_PROGRESS, {}) || {};
    const clean = {};
    Object.keys(raw).forEach(function (k) {
      const n = BOOK.get(Number(k));
      const v = raw[k];
      if (!n || !v || typeof v !== 'object') return;
      clean[n.id] = {
        ch: Math.max(0, Math.min(n.chapters.length - 1, parseInt(v.ch, 10) || 0)),
        p: Math.max(0, parseInt(v.p, 10) || 0),
        pages: Math.max(1, parseInt(v.pages, 10) || 1),
        percent: Math.max(0, Math.min(1, Number(v.percent) || 0)),
        updatedAt: Number(v.updatedAt) || Date.now()
      };
    });
    return clean;
  }

  let settings = loadSettings();
  let progress = loadProgress();
  let homeState = { query: '', sort: 'default' };
  let listState = { context: 'all', tag: '', query: '', sort: 'default', page: 1, includePending: false, showMature: false };
  let matureVerified = false; // 仅本次打开站点内有效；每次进入页面默认隐藏 Mature
  let ageGateKeyHandler = null;
  let listPageSize = 28;
  let listResizeTimer = null;
  const RECOMMEND_COUNT = 7;
  let recTimer = null;
  let recPicks = [];

  function currentTone() {
    for (let i = 0; i < TONES.length; i++) if (TONES[i].id === settings.tone) return TONES[i];
    return TONES[0];
  }
  function applyTheme() {
    const dark = settings.theme === 'dark';
    const tone = currentTone();
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.tone = tone.id;
    document.documentElement.dataset.pcNav = settings.pcNav === 'top' ? 'top' : 'side';
    document.documentElement.dataset.weight = settings.fontWeight === 'bold' ? 'bold' : 'regular';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? tone.dark : tone.light);
  }
  function saveSettings() {
    writeLS(LS_SETTINGS, settings);
    document.documentElement.classList.toggle('motion-off', !settings.motion);
    applyTheme();
  }
  /* 移动端：防止浏览器缩放 / 双击放大残留，回到主页时恢复 1:1 视口 */
  function resetViewportScale(force) {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    const base = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
    if (!force && meta.getAttribute('content') === base) return;
    meta.setAttribute('content', 'width=device-width, initial-scale=1');
    meta.setAttribute('content', base);
  }
  function ensureScaleReset() {
    const vv = window.visualViewport;
    if (vv && Math.abs((vv.scale || 1) - 1) > 0.01) resetViewportScale(true);
  }

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function encodeTag(name) { return '#/tag/' + encodeURIComponent(name); }
  function tagKind(name) { return TAGMAP[name] ? TAGMAP[name].kind : 'tone'; }
  function tagLink(name, extra) {
    return '<a class="tag tag--' + tagKind(name) + (extra ? ' ' + extra : '') + '" href="' + encodeTag(name) + '">' + esc(name) + '</a>';
  }
  function tagSwitcherHTML(active) {
    // 标签数量较多时只展示最常用的十余枚，完整列表统一去「全部标签」页查看
    let picks = DATA.tags.slice().sort(function (a, b) { return b.count - a.count; }).slice(0, 14);
    if (active && !picks.some(function (t) { return t.name === active; }) && TAGMAP[active]) picks.push(TAGMAP[active]);
    picks.sort(function (a, b) { return b.count - a.count; });
    return '<nav class="tag-switcher" aria-label="切换标签">' +
      '<a class="tag-switch-all' + (active ? '' : ' is-active') + '" href="#/tags">全部标签</a>' +
      picks.map(function (t) {
        return '<a class="tag tag--' + t.kind + (t.name === active ? ' is-active' : '') + '" href="' + encodeTag(t.name) + '">' + esc(t.name) + '<span class="tag-count">' + t.count + '</span></a>';
      }).join('') + '</nav>';
  }
  function fmtWan(n) {
    if (n >= 10000) return (Math.round(n / 1000) / 10).toFixed(1);
    return String(n);
  }
  function lengthShort(n) {
    if (n.words) return n.words >= 10000 ? fmtWan(n.words) + ' 万字' : n.words.toLocaleString('en-US') + ' 字';
    return n.imgsCount ? n.imgsCount + ' 幅图' : n.length.replace(/^共\s*/, '');
  }
  function chapterMeta(i) {
    const c = reader.book.chapters[i];
    return c.preface ? '序章 · 前言' : '第 ' + c.label + ' 章';
  }
  function resumeHrefFor(book, prog) {
    return '#/read/' + book.id + '?ch=' + (prog ? prog.ch : 0) + (prog && prog.p ? '&p=' + prog.p : '');
  }
  function lastReadInfo() {
    let best = null;
    Object.keys(progress).forEach(function (k) {
      const n = BOOK.get(Number(k)); const p = progress[k];
      if (!n || !p) return;
      if (!best || p.updatedAt > best.prog.updatedAt) best = { book: n, prog: p };
    });
    return best;
  }
  let toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-show'); }, 2300);
  }

  /* ---------- 远程正文：按分片 gzip 按需加载、解压与分章 ---------- */
  const shardCache = new Map();
  const localTextCache = new Map();

  function stripLeadingMetaJS(raw) {
    const lines = String(raw || '').replace(/\r\n/g, '\n').split('\n');
    let i = 0;
    while (i < lines.length && !lines[i].trim()) i++;
    const first = i < lines.length ? lines[i].trim() : '';
    if (first.charAt(0) === '《' && first.charAt(first.length - 1) === '》') i++;
    while (i < lines.length) {
      const s = lines[i].trim();
      if (!s || /^(作者|来源|原作者|原文|译者)[：:]/.test(s)) { i++; continue; }
      break;
    }
    return lines.slice(i).join('\n');
  }

  function parsePlainBlocks(chunk) {
    const lines = String(chunk || '').replace(/\r\n/g, '\n').split('\n');
    const blocks = [];
    let para = [], imgNo = 0;
    function flush() {
      if (!para.length) return;
      const arr = para.map(function (s) { return s.trim(); }).filter(Boolean);
      para = [];
      if (!arr.length) return;
      if (arr.length === 1 && /^#{1,4}\s+/.test(arr[0])) {
        const t = arr[0].replace(/^#{1,4}\s+/, '').trim();
        if (t) blocks.push('<h3 class="book-subhead">' + esc(t) + '</h3>');
        return;
      }
      blocks.push('<p>' + arr.map(esc).join('<br>') + '</p>');
    }
    const IMG_ONLY = /^\[图片:\s*[^\]]+\]$/;
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (!s) { flush(); continue; }
      if (/^=+$/.test(s)) continue;
      if (/^\s*(?:\*\s*){3,}$/.test(s) || /^[-—–_]{3,}$/.test(s)) {
        flush();
        blocks.push({ t: 'hr', html: '<div class="scene-break" aria-hidden="true"><span></span></div>' });
        continue;
      }
      if (IMG_ONLY.test(s)) {
        flush();
        const m = /^\[图片:\s*([^\]]+?)\s*\]$/.exec(s);
        imgNo++;
        blocks.push({ t: 'imgref', url: m[1].trim(), alt: '插图 ' + imgNo });
        continue;
      }
      if (/\[图片:\s*[^\]]+\]/.test(s)) {
        flush();
        const re = /\[图片:\s*([^\]]+?)\s*\]/g;
        let last = 0, m, pending = '';
        while ((m = re.exec(s))) {
          const before = s.slice(last, m.index).trim();
          if (before) pending += (pending ? '<br>' : '') + esc(before);
          if (pending) { blocks.push('<p>' + pending + '</p>'); pending = ''; }
          imgNo++;
          blocks.push({ t: 'imgref', url: m[1].trim(), alt: '插图 ' + imgNo });
          last = re.lastIndex;
        }
        const after = s.slice(last).trim();
        if (after) blocks.push('<p>' + esc(after) + '</p>');
        continue;
      }
      para.push(s);
    }
    flush();
    return blocks;
  }

  function cleanRawChapterTitle(raw, num) {
    let t = String(raw || '').replace(/\s+/g, ' ').trim();
    t = t.replace(/^\d+\s+/, '').trim();
    t = t.replace(/^\d+\s*[.、,，:：\-—]\s*/, '').trim();
    return t || ('第' + num + '章');
  }

  function splitFimFictionChapters(body) {
    const lines = String(body || '').split('\n');
    const sepRe = /^\s*\/\/-{5,}\/\/\s*$/;
    const seps = [];
    for (let i = 0; i < lines.length; i++) if (sepRe.test(lines[i])) seps.push(i);
    const blocks = [];
    for (let k = 0; k < seps.length - 1; k++) {
      const a = seps[k], b = seps[k + 1];
      const mid = [];
      for (let j = a + 1; j < b; j++) { const s = lines[j].trim(); if (s) mid.push(s); }
      if (mid.length === 1 && mid[0].length < 140) blocks.push({ a: a, b: b + 1, title: mid[0] });
    }
    if (!blocks.length) return null;
    return blocks.map(function (bl, idx) {
      const end = idx + 1 < blocks.length ? blocks[idx + 1].a : lines.length;
      const chunk = lines.slice(bl.b, end).join('\n').trim();
      return { rawTitle: bl.title, num: idx + 1, blocks: parsePlainBlocks(chunk) };
    });
  }

  function splitRawChapters(rawText) {
    const body = stripLeadingMetaJS(rawText);
    const hdrRe = /^=+[ \t]*\n[ \t]*第(\d+)章[ \t]*([^\n]*?)[ \t]*\n=+[ \t]*$/gm;
    const matches = [];
    let m;
    while ((m = hdrRe.exec(body))) {
      matches.push({ idx: m.index, end: m.index + m[0].length, num: parseInt(m[1], 10) || 0, raw: (m[2] || '').trim() });
    }
    if (!matches.length) {
      const fim = splitFimFictionChapters(body);
      if (fim && fim.length) return fim;
      return [{ rawTitle: '全文', title: '全文', preface: false, num: 1, blocks: parsePlainBlocks(body) }];
    }
    return matches.map(function (mt, k) {
      const start = mt.end;
      const end = k + 1 < matches.length ? matches[k + 1].idx : body.length;
      const lines = body.slice(start, end).split('\n');
      while (lines.length && /^=+[ \t]*$/.test(lines[lines.length - 1])) lines.pop();
      while (lines.length && /^=+[ \t]*$/.test(lines[0])) lines.shift();
      return { rawTitle: mt.raw, num: mt.num, blocks: parsePlainBlocks(lines.join('\n')) };
    });
  }

  function hydrateBookText(n, rawText) {
    const parsed = splitRawChapters(rawText || '');
    if (parsed.length === n.chapters.length) {
      parsed.forEach(function (pc, i) { n.chapters[i].blocks = pc.blocks; });
      return;
    }
    // 极端兜底：按实际解析结果重建章节元数据
    let serial = 0, totalChars = 0, totalWeight = 0;
    n.chapters = parsed.map(function (pc) {
      const rawT = String(pc.rawTitle || '').trim();
      const isPreface = /^(前言|序|序章|楔子|引言|引子)/.test(rawT);
      const title = rawT === '前言' ? '前言' : (isPreface ? (rawT || '序章') : cleanRawChapterTitle(rawT, pc.num));
      let label;
      if (isPreface) label = '序';
      else { serial++; label = (serial < 10 ? '0' : '') + serial; }
      const imgs = pc.blocks.filter(function (b) { return b && typeof b === 'object' && (b.t === 'img' || b.t === 'imgref'); }).length;
      const textLen = pc.blocks.reduce(function (s, b) {
        const html = typeof b === 'string' ? b : (b.t === 'imgref' ? '' : (b.html || ''));
        return s + html.replace(/<[^>]+>/g, '').replace(/\s+/g, '').length;
      }, 0);
      const weight = textLen + imgs * 500;
      totalChars += textLen; totalWeight += weight;
      return { rawTitle: rawT || ('第' + pc.num + '章'), title: title, preface: isPreface, label: label, chars: textLen, imgs: imgs, weight: weight, blocks: pc.blocks };
    });
    n.totalChars = totalChars; n.totalWeight = totalWeight;
  }

  function gunzipBuffer(buf) {
    if (typeof DecompressionStream !== 'undefined') {
      try {
        const ds = new DecompressionStream('gzip');
        return new Response(new Blob([buf]).stream().pipeThrough(ds)).arrayBuffer();
      } catch (e) { /* fall through to pako */ }
    }
    return new Promise(function (resolve, reject) {
      function run() {
        try {
          const txt = window.pako.ungzip(new Uint8Array(buf), { to: 'string' });
          resolve(new TextEncoder().encode(txt).buffer);
        } catch (err) { reject(err); }
      }
      if (window.pako) { run(); return; }
      const s = document.createElement('script');
      s.src = 'https://fastly.jsdelivr.net/npm/pako@2.1.0/dist/pako.min.js';
      s.onload = run;
      s.onerror = function () { reject(new Error('解压组件加载失败')); };
      document.head.appendChild(s);
    });
  }

  function loadShard(url) {
    if (shardCache.has(url)) return shardCache.get(url);
    const p = fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(gunzipBuffer).then(function (ab) {
      const txt = new TextDecoder('utf-8').decode(ab);
      const arr = JSON.parse(txt);
      const map = new Map();
      arr.forEach(function (pair) { map.set(Number(pair[0]), pair[1]); });
      return map;
    }).catch(function (err) {
      shardCache.delete(url);
      throw err;
    });
    shardCache.set(url, p);
    return p;
  }

  /* 离线包：正文以 <script> 分片放在同源目录 04_正文分片 下（file:// 直接双击也能加载），非 http(s) 地址一律按本地分片读取 */
  function isRemoteUrl(url) { return /^https?:\/\//i.test(String(url || '')); }
  function loadLocalTextShard(url) {
    if (localTextCache.has(url)) return localTextCache.get(url);
    const p = new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = url;
      s.async = true;
      s.onload = function () {
        const all = window.__LOCAL_TEXT_SHARDS__ || {};
        const map = all[url];
        s.remove();
        if (!map) { reject(new Error('正文分片格式错误')); return; }
        resolve(map);
      };
      s.onerror = function () { s.remove(); reject(new Error('正文分片加载失败')); };
      document.head.appendChild(s);
    }).catch(function (err) {
      localTextCache.delete(url);
      throw err;
    });
    localTextCache.set(url, p);
    return p;
  }
  function loadBookBody(n) {
    if (!n.remote) return Promise.resolve(n);
    if (n._bodyLoaded) return Promise.resolve(n);
    if (n._bodyLoading) return n._bodyLoading;
    const textPromise = isRemoteUrl(n.dataUrl)
      ? loadShard(n.dataUrl).then(function (map) {
          const text = map.get(Number(n.id));
          if (text == null) throw new Error('正文缺失');
          return text;
        })
      : loadLocalTextShard(n.dataUrl).then(function (map) {
          const text = map[String(n.id)];
          if (text == null) throw new Error('正文缺失');
          return text;
        });
    n._bodyLoading = textPromise.then(function (text) {
      hydrateBookText(n, text);
      n._bodyLoaded = true;
      n._bodyLoading = null;
      return n;
    }).catch(function (err) {
      n._bodyLoading = null;
      throw err;
    });
    return n._bodyLoading;
  }

  /* ---------- shell ---------- */
  function sidebarHTML(active) {
    const total = NOVELS.length;
    const pendingTotal = PENDING.length;
    const started = NOVELS.filter(function (n) { return !!progress[n.id]; }).length;
    const pct = Math.round(started / total * 100);
    const zCount = CHARACTER_TAGS.length;
    const last = lastReadInfo();
    let lastHTML;
    if (last) {
      const short = last.book.title.length > 13 ? last.book.title.slice(0, 13) + '…' : last.book.title;
      lastHTML = '<a class="side-note__link" href="' + resumeHrefFor(last.book, last.prog) + '">继续读《' + esc(short) + '》' + ICONS.arrowRight + '</a>';
    } else {
      lastHTML = '<p class="side-note__empty">还没有翻开的书。挑一本封面顺眼的，故事就从第一页开始。</p>';
    }
    return '<aside class="sidebar" id="siteSidebar" aria-label="侧边导航">' +
      '<button class="nav-close" type="button" id="navClose" aria-label="关闭导航菜单">' + ICONS.x + '</button>' +
      '<a class="brand" href="#/" aria-label="银勺小说站 首页">' +
        '<span class="brand-logo"><img src="' + LOGO + '" alt="银勺小说站 Logo"></span>' +
        '<span class="brand-text"><strong>银勺小说站</strong><span class="brand-sub">银匙科技旗下网站</span></span>' +
      '</a>' +
      '<nav class="nav" aria-label="站点栏目">' +
        '<div class="nav-label">浏览</div>' +
        '<a class="nav-item' + (active === 'yinshao' ? ' is-active' : '') + '" href="#/"' + (active === 'yinshao' ? ' aria-current="page"' : '') + '>' +
          '<span class="nav-ico">' + ICONS.spoon + '</span><span class="nav-txt"><b>银勺</b><small>全部藏书 · 标签漫游</small></span><span class="nav-count">' + total + '</span>' +
        '</a>' +
        '<a class="nav-item' + (active === 'pending' ? ' is-active' : '') + '" href="#/pending"' + (active === 'pending' ? ' aria-current="page"' : '') + '>' +
          '<span class="nav-ico">' + ICONS.translate + '</span><span class="nav-txt"><b>待翻译</b><small>英文原作 · 等待翻译</small></span><span class="nav-count">' + pendingTotal + '</span>' +
        '</a>' +
        '<a class="nav-item' + (active === 'characters' ? ' is-active' : '') + '" href="#/characters"' + (active === 'characters' ? ' aria-current="page"' : '') + '>' +
          '<span class="nav-ico">' + ICONS.users + '</span><span class="nav-txt"><b>角色</b><small>角色图鉴 · 头像索引</small></span><span class="nav-count">' + zCount + '</span>' +
        '</a>' +
        '<a class="nav-item' + (active === 'work' ? ' is-active' : '') + '" href="#/work"' + (active === 'work' ? ' aria-current="page"' : '') + '>' +
          '<span class="nav-ico">' + ICONS.briefcase + '</span><span class="nav-txt"><b>工作</b><small>工作机会 · 友情链接</small></span>' +
        '</a>' +
        '<a class="nav-item' + (active === 'submit' ? ' is-active' : '') + '" href="#/submit"' + (active === 'submit' ? ' aria-current="page"' : '') + '>' +
          '<span class="nav-ico">' + ICONS.mail + '</span><span class="nav-txt"><b>投稿</b><small>翻译 · 原创投稿信箱</small></span>' +
        '</a>' +
        '<a class="nav-item' + (active === 'settings' ? ' is-active' : '') + '" href="#/settings"' + (active === 'settings' ? ' aria-current="page"' : '') + '>' +
          '<span class="nav-ico">' + ICONS.settings + '</span><span class="nav-txt"><b>设置</b><small>阅读偏好与记录</small></span>' +
        '</a>' +
      '</nav>' +
      '<div class="side-note">' +
        '<span class="side-note__eyebrow">MY BOOKMARK · 我的书签</span>' +
        '<div class="side-note__title">已翻开 <b>' + started + '</b> / ' + total + ' 本</div>' +
        '<div class="side-progress"><i style="width:' + pct + '%"></i></div>' +
        '<div class="side-note__meta"><span>藏书阁阅读足迹</span><span>' + pct + '%</span></div>' +
        lastHTML +
      '</div>' +
      '<div class="side-foot">银勺小说站<br>收录 ' + total + ' 部小马同人作品 · 另有 ' + pendingTotal + ' 部待翻译</div>' +
    '</aside>';
  }
  function topnavHTML(active) {
    const total = NOVELS.length;
    const pendingTotal = PENDING.length;
    const items = [
      { id: 'yinshao', href: '#/', label: '银勺', ico: ICONS.spoon },
      { id: 'pending', href: '#/pending', label: '待翻译', ico: ICONS.translate },
      { id: 'characters', href: '#/characters', label: '角色', ico: ICONS.users },
      { id: 'work', href: '#/work', label: '工作', ico: ICONS.briefcase },
      { id: 'submit', href: '#/submit', label: '投稿', ico: ICONS.mail },
      { id: 'settings', href: '#/settings', label: '设置', ico: ICONS.settings }
    ];
    return '<header class="topnav" id="siteTopnav" aria-label="顶端导航">' +
      '<div class="topnav-inner">' +
        '<a class="topnav-brand" href="#/" aria-label="银勺小说站 首页">' +
          '<span class="brand-logo"><img src="' + LOGO + '" alt="银勺小说站 Logo"></span>' +
          '<span class="brand-text"><strong>银勺小说站</strong><span class="brand-sub">银匙科技旗下网站</span></span>' +
        '</a>' +
        '<nav class="topnav-nav" aria-label="站点栏目">' +
          items.map(function (it) {
            const on = active === it.id;
            return '<a class="topnav-item' + (on ? ' is-active' : '') + '" href="' + it.href + '"' +
              (on ? ' aria-current="page"' : '') + '>' + it.ico + '<span>' + it.label + '</span></a>';
          }).join('') +
        '</nav>' +
        '<div class="topnav-meta" aria-hidden="true"><span>藏书 <b>' + total + '</b></span><span>待翻译 <b>' + pendingTotal + '</b></span></div>' +
      '</div>' +
    '</header>';
  }
  function shellHTML(active, content) {
    return '<div class="site-shell">' +
      '<button class="mobile-corner" id="mobileNavTab" type="button" aria-label="打开导航菜单" aria-controls="siteSidebar" aria-expanded="false"><span class="mobile-corner__ico">' + ICONS.menu + '</span></button>' +
      '<div class="nav-scrim" id="navScrim" aria-hidden="true"></div>' +
      sidebarHTML(active) + '<main class="main" id="main">' + topnavHTML(active) + content + '</main></div>';
  }
  function siteFooterHTML() {
    return '<footer class="site-footer"><span><b>银勺小说站</b></span><span>作品版权归原作者及 FimTale 所有 · 仅供个人阅读收藏</span></footer>';
  }

  /* ---------- book card & browser ---------- */
  function bookCardHTML(n) {
    const prog = progress[n.id];
    const pct = prog ? Math.max(0, Math.min(100, Math.round(prog.percent * 100))) : 0;
    const statusLabel = n.pending ? '待翻译' : n.status;
    const statusCls = n.pending ? ' status-pending' : (n.status === '连载中' ? ' status-serial' : '');
    const tags = n.tags.slice(0, 3).map(function (t) { return tagLink(t); }).join('') +
      (n.tags.length > 3 ? '<button type="button" class="tag tag--more tag-more-btn" data-expand-tags="' + n.id + '" aria-label="展开《' + esc(n.rawTitle) + '》的全部标签">+' + (n.tags.length - 3) + '</button>' : '');
    return '<article class="novel-card">' +
      '<a class="novel-cover" href="#/book/' + n.id + '" aria-label="打开《' + esc(n.rawTitle) + '》详情">' +
        '<img class="cover-blur" src="' + n.cover + '" alt="" aria-hidden="true" loading="lazy" decoding="async">' +
        '<img class="cover-img" src="' + n.cover + '" alt="《' + esc(n.rawTitle) + '》封面" loading="lazy" decoding="async">' +
        '<span class="cover-shade"></span>' +
        '<span class="cover-no">NO. ' + n.code + '</span>' +
        '<span class="cover-status' + statusCls + '">' + statusLabel + '</span>' +
        '<span class="cover-go" aria-hidden="true">' + ICONS.arrowUpRight + '</span>' +
        (prog ? '<span class="cover-progress" title="已读 ' + pct + '%"><i style="width:' + pct + '%"></i></span>' : '') +
      '</a>' +
      '<div class="novel-info">' +
        '<div class="novel-by">BY <b>' + esc(n.author) + '</b></div>' +
        '<h3 class="novel-title"><a href="#/book/' + n.id + '">' + esc(n.title) + '</a></h3>' +
        '<p class="novel-summary">' + esc(n.summary.replace(/\n+/g, ' ')) + '</p>' +
        '<div class="novel-tags">' + tags + '</div>' +
        '<div class="novel-foot"><span>' + n.chapters.length + ' 章 · ' + lengthShort(n) + '</span><a href="#/book/' + n.id + '">翻开' + ICONS.arrowRight + '</a></div>' +
      '</div>' +
    '</article>';
  }

  /* ---------- 年龄确认弹窗（Mature 18+） ---------- */
  function closeAgeGate() {
    const el = document.getElementById('ageGateModal');
    if (el) el.remove();
    document.body.classList.remove('age-gate-open');
    if (ageGateKeyHandler) {
      document.removeEventListener('keydown', ageGateKeyHandler);
      ageGateKeyHandler = null;
    }
  }
  function openAgeGate(onYes, onNo) {
    closeAgeGate();
    const wrap = document.createElement('div');
    wrap.className = 'age-gate';
    wrap.id = 'ageGateModal';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'ageGateTitle');
    wrap.innerHTML =
      '<div class="age-gate__scrim" data-age-no></div>' +
      '<div class="age-gate__box">' +
        '<div class="age-gate__art"><img src="' + (DATA.ageGate || '') + '" alt="白银勺勺" decoding="async"></div>' +
        '<div class="age-gate__copy">' +
          '<span class="age-gate__kicker">MATURE · 18+</span>' +
          '<h2 id="ageGateTitle">白银勺勺问你是否已满18岁</h2>' +
          '<p>带有 Mature 标签的作品可能包含成人向内容。请确认你已经年满 18 岁，选择「是」后才会显示这些作品。</p>' +
          '<div class="age-gate__actions">' +
            '<button class="age-gate__yes" type="button" id="ageGateYes">是</button>' +
            '<button class="age-gate__no" type="button" id="ageGateNo">否</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);
    document.body.classList.add('age-gate-open');
    function finish(yes) {
      closeAgeGate();
      if (yes && onYes) onYes();
      else if (!yes && onNo) onNo();
    }
    const yesBtn = document.getElementById('ageGateYes');
    const noBtn = document.getElementById('ageGateNo');
    if (yesBtn) yesBtn.addEventListener('click', function () { finish(true); });
    if (noBtn) noBtn.addEventListener('click', function () { finish(false); });
    const scrim = wrap.querySelector('[data-age-no]');
    if (scrim) scrim.addEventListener('click', function () { finish(false); });
    ageGateKeyHandler = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    };
    document.addEventListener('keydown', ageGateKeyHandler);
    setTimeout(function () { if (yesBtn && document.body.contains(yesBtn)) yesBtn.focus(); }, 30);
  }

  function browserHTML(title, opts) {
    opts = opts || {};
    const pendingOnly = !!opts.pendingOnly;
    const pendingToggle = pendingOnly
      ? '<label class="pending-check is-locked" title="当前只显示待翻译作品"><input type="checkbox" id="pendingToggle" checked disabled><span>待翻译</span></label>'
      : '<label class="pending-check" title="勾选后，搜索与列表会同时显示待翻译作品"><input type="checkbox" id="pendingToggle"' + (listState.includePending ? ' checked' : '') + '><span>待翻译</span></label>';
    const matureLocked = !pendingOnly && !listState.includePending;
    const matureToggle = '<label class="pending-check mature-check' + (matureLocked ? ' is-locked' : '') + '" title="' + (matureLocked ? '先勾选「待翻译」后再筛选 Mature 内容' : '默认隐藏 Mature 内容，勾选并通过年龄确认后显示') + '">' +
      '<input type="checkbox" id="matureToggle"' + (listState.showMature && matureVerified && !matureLocked ? ' checked' : '') + (matureLocked ? ' disabled' : '') + '><span>Mature 18+</span></label>';
    return '<section class="browser" aria-label="' + esc(title) + '">' +
      '<div class="list-head">' +
        '<div class="list-title"><h2>' + esc(title) + '</h2><span id="listKicker"></span></div>' +
        '<div class="list-tools">' +
          '<label class="search-box"><span class="sr-only">搜索藏书</span>' + ICONS.search +
            '<input id="listSearch" type="search" placeholder="搜索书名、编号、作者或标签…" autocomplete="off" spellcheck="false">' +
            '<button class="search-clear" id="searchClear" type="button" aria-label="清空搜索" hidden>×</button>' +
          '</label>' +
          pendingToggle +
          matureToggle +
          '<div class="sort-box"><label class="sr-only" for="listSort">排序方式</label>' +
            '<select id="listSort"><option value="default">默认排序</option><option value="long">字数从多到少</option><option value="short">字数从少到多</option><option value="title">按书名排序</option></select>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="novel-grid" id="novelGrid"></div>' +
      '<nav class="pager" id="pager" aria-label="作品分页" hidden></nav>' +
    '</section>';
  }

  function sensitiveHiddenTag(n) {
    if (!n) return '';
    const tags = n.tags || [];
    if (tags.indexOf('sex') >= 0 && !settings.showSex) return 'sex';
    if (tags.indexOf('gore') >= 0 && !settings.showGore) return 'gore';
    return '';
  }

  function currentListBooks() {
    let arr;
    const pendingOnly = listState.context === 'pending';
    if (pendingOnly) {
      arr = PENDING.slice();
    } else {
      const pool = listState.includePending ? ALL_BOOKS : NOVELS;
      if (listState.context === 'zhuyu') arr = pool.filter(function (n) { return n.hasZhuyu; });
      else if (listState.context === 'tag') arr = pool.filter(function (n) { return n.tags.indexOf(listState.tag) >= 0; });
      else arr = pool.slice();
    }
    // Mature 分级默认隐藏：只有勾选 Mature 18+ 且完成年龄确认后才纳入列表
    if (!(matureVerified && listState.showMature)) {
      arr = arr.filter(function (n) { return (n.tags || []).indexOf('Mature') < 0; });
    }
    // sex / gore 默认隐藏，只能在设置页开启显示
    if (!settings.showSex) arr = arr.filter(function (n) { return (n.tags || []).indexOf('sex') < 0; });
    if (!settings.showGore) arr = arr.filter(function (n) { return (n.tags || []).indexOf('gore') < 0; });
    const q = String(listState.query || '').trim().toLowerCase();
    if (q) {
      const codeQ = q.replace(/^(?:no\.?|#|编号\s*[:：]?)\s*/i, '').replace(/^0+(?=\d)/, '');
      const codeId = /^\d+$/.test(codeQ) ? parseInt(codeQ, 10) : -1;
      arr = arr.filter(function (n) {
        if (codeId > 0 && n.id === codeId) return true;
        const hay = [n.title, n.en, n.rawTitle, n.author, n.summary, n.tags.join(' '), 'no.' + n.code, 'no.' + n.id, '#' + n.code].join(' ').toLowerCase();
        return hay.indexOf(q) >= 0;
      });
    }
    if (listState.sort === 'long') arr.sort(function (a, b) { return (b.words || b.imgsCount * 800) - (a.words || a.imgsCount * 800); });
    else if (listState.sort === 'short') arr.sort(function (a, b) { return (a.words || a.imgsCount * 800) - (b.words || b.imgsCount * 800); });
    else if (listState.sort === 'title') arr.sort(function (a, b) { return a.title.localeCompare(b.title, 'zh-Hans-CN'); });
    // 搜索编号（如 630、NO.630、#630、0630）：对应作品自动置顶，排序方式不影响这一条
    const codeQ = q.replace(/^(?:no\.?|#|编号\s*[:：]?)\s*/i, '').replace(/^0+(?=\d)/, '');
    if (/^\d+$/.test(codeQ)) {
      const codeId = parseInt(codeQ, 10);
      for (let ci = 0; ci < arr.length; ci++) {
        if (arr[ci].id === codeId) {
          if (ci > 0) arr.unshift(arr.splice(ci, 1)[0]);
          break;
        }
      }
    }
    return arr;
  }

  function computeGridColumns(grid) {
    const tpl = (getComputedStyle(grid).gridTemplateColumns || '').trim();
    let cols = 0;
    if (tpl && tpl !== 'none') cols = tpl.split(/\s+/).filter(function (x) { return x && x !== 'none'; }).length;
    if (!cols || cols < 1) {
      const w = window.innerWidth;
      if (w <= 350) cols = 1;
      else if (w <= 680) cols = 2;
      else {
        const gw = grid.clientWidth || 900;
        const gap = w <= 1220 ? 18 : 22;
        const min = w <= 1220 ? 236 : 252;
        cols = Math.max(1, Math.floor((gw + gap) / (min + gap)));
      }
    }
    return Math.max(1, cols);
  }

  function pagerNumbers(cur, total) {
    if (total <= 7) { const all = []; for (let i = 1; i <= total; i++) all.push(i); return all; }
    const set = new Set([1, total, cur - 1, cur, cur + 1]);
    if (cur <= 4) [2, 3, 4, 5].forEach(function (n) { set.add(n); });
    if (cur >= total - 3) [total - 1, total - 2, total - 3, total - 4].forEach(function (n) { set.add(n); });
    const arr = Array.from(set).filter(function (n) { return n >= 1 && n <= total; }).sort(function (a, b) { return a - b; });
    const out = [];
    arr.forEach(function (n, i) {
      if (i > 0 && n - arr[i - 1] > 1) out.push('…');
      out.push(n);
    });
    return out;
  }

  function renderPager(total, totalPages) {
    const pager = $('#pager');
    if (!pager) return;
    if (!total) { pager.hidden = true; pager.innerHTML = ''; return; }
    pager.hidden = false;
    const cur = listState.page;
    const nums = pagerNumbers(cur, totalPages).map(function (p) {
      if (p === '…') return '<span class="pager__ellipsis" aria-hidden="true">…</span>';
      return '<button type="button" class="pager__num' + (p === cur ? ' is-active' : '') + '" data-page="' + p + '"' + (p === cur ? ' aria-current="page"' : '') + ' aria-label="第 ' + p + ' 页">' + p + '</button>';
    }).join('');
    pager.innerHTML =
      '<div class="pager__meta">共 <b>' + total + '</b> 部作品 · 每页 7 行</div>' +
      '<div class="pager__ctrl">' +
        '<button type="button" class="pager__btn" data-page="' + (cur - 1) + '"' + (cur <= 1 ? ' disabled' : '') + ' aria-label="上一页">' + ICONS.chevronLeft + '<span>上一页</span></button>' +
        '<div class="pager__nums">' + nums + '</div>' +
        '<button type="button" class="pager__btn" data-page="' + (cur + 1) + '"' + (cur >= totalPages ? ' disabled' : '') + ' aria-label="下一页"><span>下一页</span>' + ICONS.chevronRight + '</button>' +
      '</div>' +
      '<div class="pager__step">第 <b>' + cur + '</b> / ' + totalPages + ' 页 · ' + listPageSize + ' 本</div>';
  }

  function updateList() {
    const grid = $('#novelGrid');
    if (!grid) return;
    const books = currentListBooks();
    const kicker = $('#listKicker');
    const clear = $('#searchClear');
    if (clear) clear.hidden = !listState.query;
    listPageSize = Math.max(1, computeGridColumns(grid) * ROWS_PER_PAGE);
    const totalPages = Math.max(1, Math.ceil(books.length / listPageSize));
    listState.page = clamp(parseInt(listState.page, 10) || 1, 1, totalPages);
    if (kicker) {
      const searching = !!listState.query.trim();
      kicker.innerHTML = (searching ? '找到 <b>' + books.length + '</b> 部相关作品' : '共 <b>' + books.length + '</b> 部作品');
    }
    if (!books.length) {
      const matureEmpty = listState.context === 'tag' && listState.tag === 'Mature' && !(matureVerified && listState.showMature);
      const sensitiveEmpty = listState.context === 'tag' && (listState.tag === 'sex' || listState.tag === 'gore') && !(listState.tag === 'sex' ? settings.showSex : settings.showGore);
      grid.innerHTML = '<div class="empty">' +
        '<span class="empty__ico">' + ICONS.search + '</span>' +
        (sensitiveEmpty
          ? '<h3>「' + esc(listState.tag) + '」作品已默认隐藏</h3><p>带有「' + esc(listState.tag) + '」标签的作品默认不显示，只有前往「设置 → 内容显示」开启「显示 ' + esc(listState.tag) + ' 标签作品」后才会出现。</p>'
          : (matureEmpty ? '<h3>Mature 作品已默认隐藏</h3><p>勾选上方的「Mature 18+」并确认已满 18 岁后，这里才会显示这些作品。</p>' : '<h3>没有找到相符的故事</h3><p>换一个关键词，或者回到全部藏书里慢慢翻翻。</p>')) +
        (sensitiveEmpty
          ? '<a class="btn btn--primary" href="#/settings">前往设置' + ICONS.arrowRight + '</a>'
          : '<button class="btn btn--primary" type="button" id="emptyReset">清除搜索与筛选' + ICONS.arrowRight + '</button>') +
      '</div>';
      renderPager(0, 1);
      return;
    }
    const start = (listState.page - 1) * listPageSize;
    grid.innerHTML = books.slice(start, start + listPageSize).map(bookCardHTML).join('');
    renderPager(books.length, totalPages);
  }

  function bindListControls() {
    const input = $('#listSearch');
    const sort = $('#listSort');
    const clear = $('#searchClear');
    const grid = $('#novelGrid');
    const pager = $('#pager');
    const pendingToggle = $('#pendingToggle');
    const matureToggle = $('#matureToggle');
    function syncMatureToggle() {
      if (!matureToggle) return;
      const locked = !(listState.context === 'pending' || listState.includePending);
      matureToggle.disabled = locked;
      matureToggle.checked = !!(listState.showMature && matureVerified && !locked);
      const label = matureToggle.closest('.mature-check');
      if (label) {
        label.classList.toggle('is-locked', locked);
        label.title = locked ? '先勾选「待翻译」后再筛选 Mature 内容' : '默认隐藏 Mature 内容，勾选并通过年龄确认后显示';
      }
    }
    if (!input || !sort || !grid) return;
    input.value = listState.query;
    sort.value = listState.sort;
    input.addEventListener('input', function () {
      listState.query = input.value;
      listState.page = 1;
      updateList();
    });
    sort.addEventListener('change', function () {
      listState.sort = sort.value;
      listState.page = 1;
      updateList();
    });
    if (pendingToggle && !pendingToggle.disabled) {
      pendingToggle.checked = !!listState.includePending;
      pendingToggle.addEventListener('change', function () {
        listState.includePending = pendingToggle.checked;
        if (!listState.includePending) listState.showMature = false;
        listState.page = 1;
        syncMatureToggle();
        updateList();
      });
    }
    if (matureToggle) {
      syncMatureToggle();
      matureToggle.addEventListener('change', function () {
        if (!matureToggle.checked) {
          listState.showMature = false;
          listState.page = 1;
          updateList();
          return;
        }
        if (matureVerified) {
          listState.showMature = true;
          listState.page = 1;
          updateList();
          return;
        }
        matureToggle.checked = false;
        openAgeGate(function () {
          matureVerified = true;
          listState.showMature = true;
          listState.page = 1;
          syncMatureToggle();
          updateList();
        }, function () {
          syncMatureToggle();
        });
      });
    }
    if (clear) {
      clear.addEventListener('click', function () {
        listState.query = '';
        listState.page = 1;
        input.value = '';
        updateList();
        input.focus();
      });
    }
    grid.addEventListener('click', function (e) {
      const more = e.target.closest('[data-expand-tags]');
      if (more) {
        e.preventDefault();
        const book = BOOK.get(Number(more.getAttribute('data-expand-tags')));
        const wrap = more.closest('.novel-tags');
        if (book && wrap) {
          wrap.classList.add('is-expanded');
          wrap.innerHTML = book.tags.map(function (t) { return tagLink(t); }).join('');
        }
        return;
      }
      if (e.target.closest('#emptyReset')) {
        listState.query = '';
        listState.sort = 'default';
        listState.page = 1;
        listState.showMature = false;
        if (listState.context !== 'pending') listState.includePending = false;
        input.value = '';
        sort.value = 'default';
        const pt = $('#pendingToggle');
        if (pt && !pt.disabled) pt.checked = !!listState.includePending;
        if (typeof syncMatureToggle === 'function') syncMatureToggle();
        updateList();
      }
    });
    if (pager) {
      pager.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-page]');
        if (!btn || btn.disabled) return;
        const p = parseInt(btn.getAttribute('data-page'), 10);
        if (!p || p === listState.page) return;
        listState.page = p;
        updateList();
        const sec = grid.closest('.browser');
        if (sec) {
          const y = sec.getBoundingClientRect().top + window.scrollY - (window.innerWidth <= 900 ? 76 : 16);
          window.scrollTo({ top: Math.max(0, y), behavior: settings.motion ? 'smooth' : 'auto' });
        }
      });
    }
    updateList();
  }

  /* ---------- home / shelves ---------- */
  function stopRecAuto() {
    if (recTimer) { clearInterval(recTimer); recTimer = null; }
  }

  function pickRandomRecommendations(count) {
    const pool = NOVELS.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    return pool.slice(0, Math.min(count, pool.length));
  }

  function featuredHTML() {
    const picks = pickRandomRecommendations(RECOMMEND_COUNT);
    if (!picks.length) return '';
    recPicks = picks;
    const total = picks.length;
    const pad = function (n) { return (n < 9 ? '0' : '') + (n + 1); };
    const slides = picks.map(function (n, i) {
      const prog = progress[n.id];
      const tags = n.tags.map(function (t) { return tagLink(t); }).join('');
      const summary = esc(n.summary.replace(/\n+/g, ' '));
      return '<article class="rec-slide' + (i === 0 ? ' is-active' : '') + '" data-rec="' + i + '" aria-hidden="' + (i === 0 ? 'false' : 'true') + '">' +
        '<a class="rec-cover" href="#/book/' + n.id + '" aria-label="查看《' + esc(n.rawTitle) + '》详情">' +
          '<img class="rec-cover__blur" src="' + n.cover + '" alt="" aria-hidden="true">' +
          '<img class="rec-cover__img" src="' + n.cover + '" alt="《' + esc(n.rawTitle) + '》封面" decoding="async">' +
          '<span class="rec-badge">推荐 ' + pad(i) + '</span>' +
          '<span class="rec-status' + (n.status === '连载中' ? ' status-serial' : '') + '">' + esc(n.status) + '</span>' +
        '</a>' +
        '<div class="rec-copy">' +
          '<div class="rec-topline"><span class="rec-kicker">EDITOR\'S PICK</span><span class="rec-meta">' + esc(n.author) + ' · ' + esc(n.length) + ' · ' + n.chapters.length + ' 章</span></div>' +
          '<h2 class="rec-title"><a href="#/book/' + n.id + '">' + esc(n.rawTitle) + '</a></h2>' +
          '<p class="rec-summary" data-rec-summary="' + n.id + '">' + summary + '</p>' +
          '<div class="rec-tags">' + tags + '</div>' +
          '<div class="rec-actions">' +
            '<a class="btn btn--primary" href="#/read/' + n.id + '?ch=0">' + ICONS.bookOpen + '立即阅读</a>' +
            '<a class="btn btn--glass" href="#/book/' + n.id + '">' + ICONS.bookmark + '查看详情' + ICONS.arrowRight + '</a>' +
            (prog ? '<a class="btn btn--ghost" href="' + resumeHrefFor(n, prog) + '">' + ICONS.arrowUpRight + '续读 ' + Math.round(prog.percent * 100) + '%</a>' : '') +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
    const thumbs = picks.map(function (n, i) {
      return '<button class="rec-thumb' + (i === 0 ? ' is-active' : '') + '" type="button" data-rec-go="' + i + '" aria-label="查看推荐《' + esc(n.title) + '》" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' +
        '<span class="rec-thumb__no">' + pad(i) + '</span>' +
        '<img src="' + n.cover + '" alt="">' +
        '<span class="rec-thumb__name">' + esc(n.title) + '</span>' +
      '</button>';
    }).join('');
    return '<section class="featured" id="featured" aria-labelledby="featuredTitle">' +
      '<div class="featured-head">' +
        '<div><span class="eyebrow">EDITOR\'S PICKS</span><h1 id="featuredTitle">作品推荐</h1></div>' +
        '<div class="featured-tools">' +
          '<button class="btn btn--primary btn--small" type="button" id="randomBook">' + ICONS.shuffle + '随机翻一本</button>' +
          '<div class="featured-nav"><button class="sq-btn" type="button" id="recPrev" aria-label="上一条推荐">' + ICONS.chevronLeft + '</button><span id="recCount">01 / ' + pad(total - 1) + '</span><button class="sq-btn" type="button" id="recNext" aria-label="下一条推荐">' + ICONS.chevronRight + '</button></div>' +
        '</div>' +
      '</div>' +
      '<div class="rec-stage">' + slides + '</div>' +
      '<div class="rec-strip" aria-label="切换推荐作品">' + thumbs + '</div>' +
    '</section>';
  }

  function initFeatured() {
    const root = $('#featured');
    stopRecAuto();
    if (!root) return;
    const slides = $$('.rec-slide', root), thumbs = $$('.rec-thumb', root), count = $('#recCount', root);
    const total = slides.length;
    if (!total) return;
    let idx = 0;
    const pad = function (n) { return (n < 9 ? '0' : '') + (n + 1); };
    function loadRecSummary(i) {
      const book = recPicks[i];
      if (!book || !book._summaryCut || book._detailLoaded) return;
      ensureDetail(book).then(function () {
        if (!document.body.contains(root)) return;
        const el = root.querySelector('.rec-slide[data-rec="' + i + '"] .rec-summary');
        if (el) el.textContent = (book.summary || '').replace(/\n+/g, ' ');
      }).catch(function () { /* 保留索引里的短简介 */ });
    }
    function show(next) {
      idx = (next + total) % total;
      slides.forEach(function (s, i) { s.classList.toggle('is-active', i === idx); s.setAttribute('aria-hidden', i === idx ? 'false' : 'true'); });
      thumbs.forEach(function (t, i) { t.classList.toggle('is-active', i === idx); t.setAttribute('aria-pressed', i === idx ? 'true' : 'false'); });
      if (count) count.textContent = pad(idx) + ' / ' + pad(total - 1);
      loadRecSummary(idx);
    }
    function startAuto() {
      stopRecAuto();
      if (!settings.motion) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      recTimer = setInterval(function () {
        if (!document.body.contains(root)) { stopRecAuto(); return; }
        if (document.hidden) return;
        show(idx + 1);
      }, 5200);
    }
    const prev = $('#recPrev', root), next = $('#recNext', root);
    if (prev) prev.addEventListener('click', function () { show(idx - 1); startAuto(); });
    if (next) next.addEventListener('click', function () { show(idx + 1); startAuto(); });
    thumbs.forEach(function (t) { t.addEventListener('click', function () { show(Number(t.dataset.recGo)); startAuto(); }); });
    root.addEventListener('mouseenter', stopRecAuto);
    root.addEventListener('mouseleave', startAuto);
    root.addEventListener('focusin', stopRecAuto);
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) startAuto(); });
    let touchX = null;
    root.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 42) { show(idx + (dx < 0 ? 1 : -1)); startAuto(); }
    }, { passive: true });
    show(0);
    startAuto();
  }

  function tagRibbonHTML() {
    const shown = 9;
    const rest = DATA.tags.length - shown;
    return '<div class="tag-ribbon" id="tagRibbon">' +
      '<span class="tag-ribbon__label">' + ICONS.tags + '标签漫游</span>' +
      '<div class="tag-ribbon__list" id="tagRibbonList">' +
        DATA.tags.slice(0, shown).map(function (t) { return tagLink(t.name); }).join('') +
        (rest > 0 ? '<button type="button" class="tag tag--more tag-more-btn" id="tagRibbonMore" aria-label="展开全部 ' + DATA.tags.length + ' 枚标签">+' + rest + '</button>' : '') +
      '</div>' +
      '<a class="tag-ribbon__all" href="#/tags">全部 ' + DATA.tags.length + ' 枚标签' + ICONS.arrowRight + '</a>' +
    '</div>';
  }

  function zhuyuHeroHTML() {
    const pool = NOVELS.filter(function (n) { return n.hasZhuyu; });
    return '<section class="shelf-hero" aria-labelledby="zhuyuTitle">' +
      '<div class="shelf-hero__copy">' +
        '<span class="eyebrow">DIAMOND TIARA COLLECTION · 珠玉特辑</span>' +
        '<h1 id="zhuyuTitle">珠玉冠冠的<em>主场</em></h1>' +
        '<p>大小姐的骄傲、藏起来的二次元魂，还有那些不肯承认的心动。这里收好了 ' + pool.length + ' 部由珠玉冠冠领衔——或至少抢走不少戏份——的故事。</p>' +
        '<div class="hero-actions">' +
          '<button class="btn btn--primary" type="button" id="randomZhuyu">' + ICONS.shuffle + '随机翻一本</button>' +
          '<a class="btn btn--glass" href="#/">' + ICONS.bookOpen + '回到全部藏书</a>' +
        '</div>' +
      '</div>' +
      '<div class="shelf-gem" aria-hidden="true">' + ICONS.gem + '</div>' +
    '</section>';
  }

  function renderHome(shelf) {
    const isZhuyu = shelf === 'zhuyu';
    stopRecAuto();
    listState = { context: isZhuyu ? 'zhuyu' : 'all', tag: '', query: '', sort: 'default', page: 1, includePending: false, showMature: false };
    let content = isZhuyu ? zhuyuHeroHTML() : (featuredHTML() + tagRibbonHTML());
    content += browserHTML(isZhuyu ? '珠玉特辑' : '银勺藏书阁');
    content += siteFooterHTML();
    app.innerHTML = shellHTML(isZhuyu ? 'zhuyu' : 'yinshao', '<div class="page page--home">' + content + '</div>');
    document.title = isZhuyu ? '珠玉特辑 · 银勺小说站' : '银勺小说站';
    bindListControls();
    if (!isZhuyu) {
      initFeatured();
      const ribbon = $('#tagRibbon');
      const ribbonList = $('#tagRibbonList');
      if (ribbon && ribbonList) {
        ribbonList.addEventListener('click', function (e) {
          const more = e.target.closest('#tagRibbonMore');
          if (!more) return;
          e.preventDefault();
          ribbonList.innerHTML = DATA.tags.map(function (t) { return tagLink(t.name); }).join('');
          ribbonList.classList.add('is-expanded');
          ribbon.classList.add('is-expanded');
        });
      }
    }
    const randomBtn = $('#randomBook');
    if (randomBtn) randomBtn.addEventListener('click', function () {
      const pick = NOVELS[Math.floor(Math.random() * NOVELS.length)];
      location.hash = '#/book/' + pick.id;
    });
    const randomZ = $('#randomZhuyu');
    if (randomZ) randomZ.addEventListener('click', function () {
      const pool = NOVELS.filter(function (n) { return n.hasZhuyu; });
      const pick = pool[Math.floor(Math.random() * pool.length)];
      location.hash = '#/book/' + pick.id;
    });
  }

  /* ---------- 待翻译书架 ---------- */
  function pendingHeroHTML() {
    return '<section class="shelf-hero pending-hero" aria-labelledby="pendingTitle">' +
      '<div class="shelf-hero__copy">' +
        '<span class="eyebrow">TO BE TRANSLATED · 待翻译书架</span>' +
        '<h1 id="pendingTitle">待翻译</h1>' +
        '<p>这里收着 ' + PENDING.length + ' 篇来自 FimFiction 的银勺同人英文原作。它们在等一位译者，也在等愿意先读原文的你。想搜到它们、或在角色标签页里看到它们，记得勾选「待翻译」。</p>' +
        '<div class="hero-actions">' +
          '<a class="btn btn--primary" href="#/">' + ICONS.bookOpen + '回到银勺藏书阁</a>' +
          '<span class="pending-hero__hint">' + ICONS.translate + ' 英文原作 · 未翻译</span>' +
        '</div>' +
      '</div>' +
      '<div class="shelf-gem pending-gem" aria-hidden="true">' + ICONS.translate + '</div>' +
    '</section>';
  }

  function renderPending() {
    stopRecAuto();
    listState = { context: 'pending', tag: '', query: '', sort: 'default', page: 1, includePending: true, showMature: false };
    const content = pendingHeroHTML() + browserHTML('待翻译作品', { pendingOnly: true }) + siteFooterHTML();
    app.innerHTML = shellHTML('pending', '<div class="page page--home page--pending">' + content + '</div>');
    document.title = '待翻译书架 · 银勺小说站';
    bindListControls();
  }

  /* ---------- 角色图鉴 ---------- */
const CHAR_ALIASES = {
    '暮光闪闪': 'ts twilight sparkle', '云宝黛茜': 'rd rainbow dash', '苹果杰克': 'aj applejack',
    '小苹花': '苹果丽丽 ab apple bloom', '瑞瑞': 'rr rarity', '小蝶': 'fs fluttershy',
    '萍琪派': 'pp pinkie pie', '甜贝儿': 'sb sweetie belle', '飞板璐': 'sc scootaloo',
    '露娜公主': 'luna', '塞拉斯蒂娅公主': 'tia celestia', '珠玉冠冠': 'dt diamond tiara 珠玉',
    '白银勺勺': 'ss silver spoon 银勺', '崔克茜': 'trixie', '星光熠熠': 'starlight',
    '余晖烁烁': 'sunset shimmer', '小呆': 'derpy dinky', '小乖': 'dinky ditzy doo 小小呆', '斯派克': 'spike', '无序': 'discord',
    '邪茧女王': 'chrysalis', '韵律公主': 'cadance', '银甲闪闪': 'shining armor',
    '大麦哥': 'big mac 麦金塔大哥', '凝心雪儿': 'flurry heart', '和煦光流': 'cozy glow',
    '提雷克': 'tirek', '苏打': 'soda'
  };
  function avatarInnerHTML(name, alt) {
    const url = AVATARS[name];
    if (url) return '<img src="' + esc(url) + '" alt="' + esc(alt || (name + ' 头像')) + '" loading="lazy" decoding="async">';
    const label = /^oc:/i.test(name) ? name.slice(3).slice(0, 2) : name.replace(/[^0-9A-Za-z\u4e00-\u9fa5]/g, '').slice(0, 2);
    return '<span class="avatar-fallback" aria-hidden="true">' + esc((label || '?').toUpperCase()) + '</span>';
  }
  function charCardHTML(t) {
    const hay = [t.name, t.desc || '', CHAR_ALIASES[t.name] || ''].join(' ').toLowerCase();
    return '<a class="char-card" href="' + encodeTag(t.name) + '" data-search="' + esc(hay) + '" aria-label="查看角色「' + esc(t.name) + '」的 ' + t.count + ' 部作品">' +
      '<span class="char-avatar">' + avatarInnerHTML(t.name) + '</span>' +
      '<span class="char-info"><b>' + esc(t.name) + '</b><small>' + t.count + ' 部作品</small></span>' +
    '</a>';
  }
  function renderCharacters() {
    const total = CHARACTER_TAGS.length;
    const content =
      '<nav class="crumbs" aria-label="面包屑"><a href="#/">' + ICONS.arrowLeft + '银勺藏书阁</a><i>/</i><span>角色图鉴</span></nav>' +
      '<section class="char-hero" aria-labelledby="charTitle">' +
        '<div class="char-hero__copy">' +
          '<span class="eyebrow">CHARACTER INDEX · 角色图鉴</span>' +
          '<h1 id="charTitle">角色</h1>' +
          '<p>全站 ' + DATA.tags.length + ' 枚标签中有 <b>' + total + '</b> 个角色标签（作品数包含待翻译原作）。每一张头像都对应一位角色或 OC，点开就能看到 TA 登场的全部作品。</p>' +
        '</div>' +
        '<div class="char-hero__stat"><b>' + total + '</b><span>CHARACTERS</span></div>' +
      '</section>' +
      '<div class="char-toolbar">' +
        '<label class="search-box char-search"><span class="sr-only">搜索角色</span>' + ICONS.search +
          '<input id="charSearch" type="search" placeholder="搜索角色名字，例如 暮光闪闪 / 云宝…" autocomplete="off" spellcheck="false">' +
          '<button class="search-clear" id="charClear" type="button" aria-label="清空搜索" hidden>×</button>' +
        '</label>' +
        '<button class="game-launch" type="button" id="openCharGame">' + ICONS.gamepad + '<span>小游戏 · 角色2048</span></button>' +
        '<span class="char-result" id="charResult">共 <b>' + total + '</b> 个角色</span>' +
      '</div>' +
      '<div class="char-grid" id="charGrid">' + CHARACTER_TAGS.map(charCardHTML).join('') + '</div>' +
      '<div class="empty char-empty" id="charEmpty" hidden>' +
        '<span class="empty__ico">' + ICONS.search + '</span>' +
        '<h3>没有找到相符的角色</h3>' +
        '<p>换一个名字试试，或者清空搜索看看全部角色头像。</p>' +
        '<button class="btn btn--primary" type="button" id="charReset">显示全部角色' + ICONS.arrowRight + '</button>' +
      '</div>' +
      siteFooterHTML();
    app.innerHTML = shellHTML('characters', '<div class="page page--characters">' + content + '</div>');
    document.title = '角色图鉴 · 银勺小说站';
    const input = $('#charSearch');
    const clear = $('#charClear');
    const grid = $('#charGrid');
    const result = $('#charResult');
    const emptyBox = $('#charEmpty');
    if (!input || !grid) return;
    const cards = $$('.char-card', grid);
    const apply = function () {
      const raw = String(input.value || '').trim().toLowerCase();
      const words = raw ? raw.split(/\s+/).filter(Boolean) : [];
      let shown = 0;
      cards.forEach(function (card) {
        const hay = card.getAttribute('data-search') || '';
        let ok = true;
        for (let i = 0; i < words.length; i++) { if (hay.indexOf(words[i]) < 0) { ok = false; break; } }
        card.hidden = !ok;
        if (ok) shown++;
      });
      if (clear) clear.hidden = !raw;
      if (result) result.innerHTML = raw ? '找到 <b>' + shown + '</b> / ' + total + ' 个角色' : '共 <b>' + total + '</b> 个角色';
      if (emptyBox) emptyBox.hidden = shown > 0;
      grid.hidden = shown === 0;
    };
    input.addEventListener('input', apply);
    if (clear) clear.addEventListener('click', function () { input.value = ''; apply(); input.focus(); });
    const reset = $('#charReset');
    if (reset) reset.addEventListener('click', function () { input.value = ''; apply(); input.focus(); });
    const gameBtn = $('#openCharGame');
    if (gameBtn) gameBtn.addEventListener('click', openCharGame);
    apply();
  }

  /* ---------- 角色小游戏：前 14 位角色头像的 2048 ---------- */
  const GAME_LS = 'silver_spoon_game2048_v1';
  const GAME_PALETTE = ['#f3e3a6', '#ffd6bd', '#f4def5', '#dbe7f2', '#f6d3e6', '#ffe7ae', '#d5e8fb', '#ffd6cd', '#ffdfe9', '#dff2d6', '#f0e0c4', '#e6d9ff', '#f8ddcb', '#d6f1ee'];
  let gameState = null;
  let gameUi = null;
  let gameKeyHandler = null;
  let gameMoveLock = false;
  let gameAnimTimer = null;

  function gameCharacters() {
    return CHARACTER_TAGS.filter(function (t) { return !!AVATARS[t.name]; }).slice(0, 14).map(function (t) {
      return { name: t.name, url: AVATARS[t.name] };
    });
  }
  function gameLevel(v) { return Math.max(0, Math.min(13, Math.round(Math.log(v) / Math.LN2) - 1)); }
  function gameBoardValues() {
    const arr = new Array(16).fill(0);
    gameState.tiles.forEach(function (t) { arr[t.r * 4 + t.c] = t.v; });
    return arr;
  }
  function gameSave() {
    if (!gameState) return;
    try { localStorage.setItem(GAME_LS, JSON.stringify({ grid: gameBoardValues(), score: gameState.score, best: gameState.best, won: gameState.won })); } catch (e) { /* ignore */ }
  }
  function gameSpawn() {
    const occ = {};
    gameState.tiles.forEach(function (t) { occ[t.r + ',' + t.c] = true; });
    const empty = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!occ[r + ',' + c]) empty.push([r, c]);
    if (!empty.length) return null;
    const pos = empty[Math.floor(Math.random() * empty.length)];
    const tile = { id: gameState.nextId++, v: Math.random() < 0.9 ? 2 : 4, r: pos[0], c: pos[1], fresh: true };
    gameState.tiles.push(tile);
    return tile;
  }
  function gameLoad() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(GAME_LS) || 'null'); } catch (e) { saved = null; }
    let tiles = [], score = 0, best = 0, won = false, nextId = 1;
    const ok = saved && Array.isArray(saved.grid) && saved.grid.length === 16 && saved.grid.every(function (v) { return v === 0 || (typeof v === 'number' && isFinite(v) && v >= 2 && Math.pow(2, Math.round(Math.log(v) / Math.LN2)) === v); });
    if (ok) {
      saved.grid.forEach(function (v, i) {
        if (v > 0) tiles.push({ id: nextId++, v: v, r: Math.floor(i / 4), c: i % 4 });
      });
      score = Math.max(0, parseInt(saved.score, 10) || 0);
      best = Math.max(score, parseInt(saved.best, 10) || 0);
      won = !!saved.won;
    }
    gameState = { tiles: tiles, score: score, best: best, won: won, nextId: nextId, over: false };
    if (!gameState.tiles.length) { gameSpawn(); gameSpawn(); }
    gameState.over = gameIsOver();
  }
  function gameIsOver() {
    if (!gameState) return true;
    if (gameState.tiles.length < 16) return false;
    const occ = {};
    gameState.tiles.forEach(function (t) { occ[t.r + ',' + t.c] = t.v; });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      if (c < 3 && occ[r + ',' + c] === occ[r + ',' + (c + 1)]) return false;
      if (r < 3 && occ[r + ',' + c] === occ[(r + 1) + ',' + c]) return false;
    }
    return true;
  }
  function gameLines(dir) {
    const lines = [];
    for (let i = 0; i < 4; i++) {
      const line = [];
      for (let k = 0; k < 4; k++) {
        if (dir === 'left') line.push([i, k]);
        else if (dir === 'right') line.push([i, 3 - k]);
        else if (dir === 'up') line.push([k, i]);
        else line.push([3 - k, i]);
      }
      lines.push(line);
    }
    return lines;
  }
  function gameTileHTML(tile) {
    const chars = gameUi.chars;
    const lv = gameLevel(tile.v);
    const ch = chars[Math.min(chars.length - 1, lv)] || { name: '角色', url: '' };
    return '<div class="g-tile__in" style="--tile-bg:' + GAME_PALETTE[Math.min(GAME_PALETTE.length - 1, lv)] + '">' +
      (ch.url ? '<img class="g-tile__img" src="' + esc(ch.url) + '" alt="" draggable="false">' : '') +
      '<span class="g-tile__meta"><span class="g-tile__name">' + esc(ch.name) + '</span><span class="g-tile__val">' + tile.v + '</span></span>' +
    '</div>';
  }
  function gamePositionEl(el, tile) {
    el.style.setProperty('--c', String(tile.c));
    el.style.setProperty('--r', String(tile.r));
    el.title = tile.v + ' · ' + gameUi.chars[Math.min(gameUi.chars.length - 1, gameLevel(tile.v))].name;
    el.dataset.v = String(tile.v);
  }
  function gameCreateEl(tile, fresh) {
    const el = document.createElement('div');
    el.className = 'g-tile' + (fresh ? ' is-new' : '');
    el.dataset.id = String(tile.id);
    el.innerHTML = gameTileHTML(tile);
    gamePositionEl(el, tile);
    return el;
  }
  function gameRenderAll() {
    if (!gameUi) return;
    gameUi.tilesEl.innerHTML = '';
    gameUi.els.clear();
    gameState.tiles.forEach(function (tile) {
      tile.fresh = false; tile.pop = false;
      const el = gameCreateEl(tile, false);
      gameUi.tilesEl.appendChild(el);
      gameUi.els.set(tile.id, el);
    });
    gameUpdateUI();
  }
  function gameUpdateUI() {
    if (!gameUi || !gameState) return;
    gameUi.scoreEl.textContent = String(gameState.score);
    gameUi.bestEl.textContent = String(gameState.best);
    gameUi.msgEl.textContent = gameState.won ? '已凑出 2048！还可以继续挑战更高分。' : '';
    gameUi.overEl.hidden = !gameState.over;
    gameUi.boardEl.classList.toggle('is-over', !!gameState.over);
    if (gameState.over) gameUi.overScoreEl.textContent = '本局得分 ' + gameState.score + ' · 最高 ' + gameState.best;
  }
  function gameMove(dir) {
    if (!gameUi || !gameState || gameState.over || gameMoveLock) return;
    const lines = gameLines(dir);
    const occ = {};
    gameState.tiles.forEach(function (t) { occ[t.r + ',' + t.c] = t; });
    const byId = new Map(gameState.tiles.map(function (t) { return [t.id, t]; }));
    let moved = false, gained = 0;
    const mergedIds = {}, removed = [];
    lines.forEach(function (line) {
      let idx = 0, last = null;
      line.forEach(function (pos) {
        const tile = occ[pos[0] + ',' + pos[1]];
        if (!tile) return;
        if (last && last.v === tile.v && !mergedIds[last.id]) {
          tile.r = last.r; tile.c = last.c;
          last.v *= 2; gained += last.v; last.pop = true; mergedIds[last.id] = true;
          removed.push(tile); moved = true; last = null;
        } else {
          const nr = line[idx][0], nc = line[idx][1];
          if (tile.r !== nr || tile.c !== nc) { tile.r = nr; tile.c = nc; moved = true; }
          last = tile; idx++;
        }
      });
    });
    if (!moved) return;
    // 先更新所有已有棋子（含被合并掉的棋子，让它滑到目标格再消失）
    gameUi.els.forEach(function (el, id) {
      const t = byId.get(id);
      if (!t) return;
      gamePositionEl(el, t);
      if (removed.indexOf(t) >= 0) { el.classList.add('is-merge-src'); return; }
      if (t.pop) {
        el.innerHTML = gameTileHTML(t);
        el.classList.remove('is-pop'); void el.offsetWidth; el.classList.add('is-pop');
        t.pop = false;
        if (t.v === 2048 && !gameState.won) gameState.won = true;
      }
    });
    gameState.tiles = gameState.tiles.filter(function (t) { return removed.indexOf(t) < 0; });
    gameState.score += gained;
    if (gameState.score > gameState.best) gameState.best = gameState.score;
    const spawned = gameSpawn();
    if (spawned) {
      const el = gameCreateEl(spawned, true);
      gameUi.tilesEl.appendChild(el);
      gameUi.els.set(spawned.id, el);
    }
    gameState.over = gameIsOver();
    gameSave();
    gameUpdateUI();
    gameMoveLock = true;
    clearTimeout(gameAnimTimer);
    gameAnimTimer = setTimeout(function () {
      if (gameUi) {
        removed.forEach(function (t) {
          const el = gameUi.els.get(t.id);
          if (el) el.remove();
          gameUi.els.delete(t.id);
        });
      }
      gameMoveLock = false;
    }, 105);
  }
  function gameNew() {
    const best = gameState ? gameState.best : 0;
    gameState = { tiles: [], score: 0, best: best, won: false, nextId: 1, over: false };
    gameSpawn(); gameSpawn();
    gameSave();
    if (gameUi) gameRenderAll();
  }
  function closeCharGame() {
    if (gameSave) { try { gameSave(); } catch (e) { /* ignore */ } }
    clearTimeout(gameAnimTimer);
    gameMoveLock = false;
    if (gameKeyHandler) { document.removeEventListener('keydown', gameKeyHandler); gameKeyHandler = null; }
    const modal = document.getElementById('charGameModal');
    if (modal) modal.remove();
    document.body.classList.remove('game-open');
    gameUi = null;
  }
  function openCharGame() {
    if (gameUi || document.getElementById('charGameModal')) return;
    gameLoad();
    const chars = gameCharacters();
    if (!chars.length) { toast('暂时没有可用的角色头像'); return; }
    const cells = [];
    for (let i = 0; i < 16; i++) cells.push('<i></i>');
    const wrap = document.createElement('div');
    wrap.className = 'game-modal';
    wrap.id = 'charGameModal';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'charGameTitle');
    wrap.innerHTML =
      '<div class="game-scrim" data-game-close></div>' +
      '<div class="game-box">' +
        '<div class="game-head">' +
          '<div><span class="game-kicker">MINI GAME · 角色小游戏</span><h2 id="charGameTitle">角色 2048</h2></div>' +
          '<button class="game-close" type="button" data-game-close aria-label="关闭小游戏">' + ICONS.x + '</button>' +
        '</div>' +
        '<p class="game-tip">滑动屏幕，或按方向键 / WASD，把相同的小马两两合体，凑出 2048！</p>' +
        '<div class="game-bar">' +
          '<div class="game-score"><span>得分</span><b id="gameScore">0</b></div>' +
          '<div class="game-score game-score--best"><span>最高</span><b id="gameBest">0</b></div>' +
          '<button class="btn btn--primary btn--small game-new" type="button" id="gameNew">新游戏</button>' +
        '</div>' +
        '<div class="game-msg" id="gameMsg" role="status" aria-live="polite"></div>' +
        '<div class="game-board" id="gameBoard" tabindex="0" aria-label="角色 2048 棋盘，使用方向键或滑动操作">' +
          '<div class="game-cells" aria-hidden="true">' + cells.join('') + '</div>' +
          '<div class="game-tiles" id="gameTiles"></div>' +
          '<div class="game-over" id="gameOver" hidden><b>游戏结束</b><span id="gameOverScore"></span><button class="btn btn--primary btn--small" type="button" id="gameRetry">再来一局</button></div>' +
        '</div>' +
        '<div class="game-foot"><span>头像来自角色图鉴前 ' + chars.length + ' 位角色</span><span>进度自动保存在本机</span></div>' +
      '</div>';
    document.body.appendChild(wrap);
    document.body.classList.add('game-open');
    gameUi = {
      wrap: wrap, boardEl: $('#gameBoard', wrap), tilesEl: $('#gameTiles', wrap),
      scoreEl: $('#gameScore', wrap), bestEl: $('#gameBest', wrap), msgEl: $('#gameMsg', wrap),
      overEl: $('#gameOver', wrap), overScoreEl: $('#gameOverScore', wrap), chars: chars, els: new Map()
    };
    gameRenderAll();
    wrap.addEventListener('click', function (e) {
      if (e.target.closest('[data-game-close]')) { closeCharGame(); return; }
      if (e.target.closest('#gameNew') || e.target.closest('#gameRetry')) { gameNew(); }
    });
    gameKeyHandler = function (e) {
      if (!gameUi) return;
      const k = e.key;
      let dir = null;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') dir = 'left';
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') dir = 'right';
      else if (k === 'ArrowUp' || k === 'w' || k === 'W') dir = 'up';
      else if (k === 'ArrowDown' || k === 's' || k === 'S') dir = 'down';
      else if (k === 'Escape') { e.preventDefault(); closeCharGame(); return; }
      if (dir) { e.preventDefault(); gameMove(dir); }
    };
    document.addEventListener('keydown', gameKeyHandler);
    let ptr = null;
    const board = gameUi.boardEl;
    board.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      ptr = { x: e.clientX, y: e.clientY, id: e.pointerId };
      try { board.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    const endPointer = function (e) {
      if (!ptr || e.pointerId !== ptr.id) return;
      const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
      ptr = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      if (Math.abs(dx) > Math.abs(dy)) gameMove(dx > 0 ? 'right' : 'left');
      else gameMove(dy > 0 ? 'down' : 'up');
    };
    board.addEventListener('pointerup', endPointer);
    board.addEventListener('pointercancel', function () { ptr = null; });
    try { board.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  /* ---------- tag pages ---------- */
  function renderTag(tagName) {
    const info = TAGMAP[tagName];
    if (!info) {
      renderNotFound('没有找到这枚标签', '它可能被收进了别的书签里。回藏书阁重新挑一枚吧。');
      return;
    }
    listState = { context: 'tag', tag: tagName, query: '', sort: 'default', page: 1, includePending: tagName === 'Mature' || tagName === 'sex' || tagName === 'gore', showMature: false };
    const count = ALL_BOOKS.filter(function (n) { return n.tags.indexOf(tagName) >= 0; }).length;
    const pendingCount = PENDING.filter(function (n) { return n.tags.indexOf(tagName) >= 0; }).length;
    const countText = '共收录 ' + count + ' 部作品' + (pendingCount ? ' · 含 ' + pendingCount + ' 部待翻译' : '');
    const isChar = info.kind === 'character';
    const crumbs = '<nav class="crumbs" aria-label="面包屑"><a href="#/">' + ICONS.arrowLeft + '银勺藏书阁</a><i>/</i>' +
      (isChar ? '<a href="#/characters">角色图鉴</a><i>/</i>' : '<a href="#/tags">全部标签</a><i>/</i>') +
      '<span>' + esc(tagName) + '</span></nav>';
    const bioInfo = isChar && DATA.bios ? DATA.bios[tagName] : null;
    const bioHTML = bioInfo
      ? '<section class="char-bio" aria-labelledby="charBioTitle">' +
          '<div class="char-bio__head">' +
            '<span class="char-bio__kicker">CHARACTER FILE · 角色简介</span>' +
            '<h2 id="charBioTitle">' + esc(tagName) + (bioInfo.en ? '<small>' + esc(bioInfo.en) + '</small>' : '') + '</h2>' +
          '</div>' +
          '<p class="char-bio__text">' + esc(bioInfo.bio) + '</p>' +
          '<div class="char-bio__foot">' +
            (bioInfo.url
              ? '<a class="char-bio__source" href="' + esc(bioInfo.url) + '" target="_blank" rel="noopener noreferrer">' + ICONS.bookOpen + '资料来源：' + esc(bioInfo.source) + ICONS.arrowUpRight + '</a>'
              : '<span class="char-bio__source char-bio__source--local">' + ICONS.bookOpen + '资料来源：' + esc(bioInfo.source) + '（公开百科暂无独立词条）</span>') +
            '<span class="char-bio__note">简介为百科内容的简要整理，仅供阅读参考</span>' +
          '</div>' +
        '</section>'
      : '';
    const hero = isChar
      ? '<section class="tag-hero tag-hero--character tag-hero--avatar">' +
          '<span class="char-hero__avatar">' + avatarInnerHTML(tagName, tagName + ' 角色头像') + '</span>' +
          '<div class="char-hero__copy">' +
            '<span class="eyebrow">CHARACTER · 角色</span>' +
            '<h1>' + esc(tagName) + '</h1>' +
            '<p>' + esc(info.desc) + '</p>' +
            '<span class="tag-hero__count">' + ICONS.bookOpen + countText + '</span>' +
          '</div>' +
        '</section>'
      : '<section class="tag-hero tag-hero--' + info.kind + '">' +
          '<span class="eyebrow">TAG · 标签</span>' +
          '<h1><span class="hash">#</span>' + esc(tagName) + '</h1>' +
          '<p>' + esc(info.desc) + '</p>' +
          '<span class="tag-hero__count">' + ICONS.bookOpen + countText + '</span>' +
        '</section>';
    const content = crumbs + hero + bioHTML +
      tagSwitcherHTML(tagName) +
      browserHTML('「' + tagName + '」' + (isChar ? '角色' : '标签') + '下的作品') +
      siteFooterHTML();
    app.innerHTML = shellHTML(isChar ? 'characters' : 'yinshao', '<div class="page page--tag' + (isChar ? ' page--character' : '') + '">' + content + '</div>');
    document.title = (isChar ? tagName + ' · 角色' : '#' + tagName + ' · 标签') + ' · 银勺小说站';
    bindListControls();
    // 点开 #Mature 标签时主动询问年龄；确认「是」后才显示作品
    if (tagName === 'Mature' && !matureVerified && document.getElementById('novelGrid')) {
      openAgeGate(function () {
        const cur = parseRoute();
        if (!(cur.segs[0] === 'tag' && cur.segs.slice(1).join('/') === 'Mature')) return;
        matureVerified = true;
        listState.showMature = true;
        listState.page = 1;
        const mt = document.getElementById('matureToggle');
        if (mt) { mt.disabled = false; mt.checked = true; }
        updateList();
      });
    }
  }

  function renderTagsIndex() {
    const groups = KIND_ORDER.map(function (kind) {
      const tags = DATA.tags.filter(function (t) { return t.kind === kind; });
      if (!tags.length) return '';
      const cards = tags.map(function (t) {
        return '<a class="tag-card" href="' + encodeTag(t.name) + '">' +
          '<div class="tag-card__top"><span class="tag tag--' + t.kind + '">' + esc(t.name) + '</span><span class="tag-card__count">' + t.count + ' 部</span></div>' +
          '<p>' + esc(t.desc) + '</p><span class="tag-card__arrow">' + ICONS.arrowRight + '</span>' +
        '</a>';
      }).join('');
      return '<section class="tag-group" aria-label="' + KIND_LABEL[kind][0] + '">' +
        '<div class="tag-group__head"><h2>' + KIND_LABEL[kind][0] + '</h2><span>' + KIND_LABEL[kind][1] + ' · ' + tags.length + ' 枚</span>' +
          (kind === 'character' ? '<a class="tag-group__more" href="#/characters">按头像查看角色图鉴' + ICONS.arrowRight + '</a>' : '') + '</div>' +
        '<div class="tag-index-grid">' + cards + '</div>' +
      '</section>';
    }).join('');
    const content =
      '<nav class="crumbs" aria-label="面包屑"><a href="#/">' + ICONS.arrowLeft + '银勺藏书阁</a><i>/</i><span>全部标签</span></nav>' +
      '<div class="page-heading"><span class="eyebrow">TAG INDEX · 标签索引</span><h1>顺着标签，找到下一本书</h1><p>状态、气氛、来源、篇幅与敏感内容提示——' + DATA.tags.length + ' 枚标签像书脊上的小签条，点开任何一枚，都会把相同气质的封面摆到你面前。</p></div>' +
      groups + siteFooterHTML();
    app.innerHTML = shellHTML('yinshao', '<div class="page page--tags">' + content + '</div>');
    document.title = '全部标签 · 银勺小说站';
  }

  /* ---------- detail page ---------- */
  function htmlBlockToPlain(html) {
    const wrap = document.createElement('div');
    wrap.innerHTML = String(html || '');
    wrap.querySelectorAll('br').forEach(function (br) { br.replaceWith('\n'); });
    let out = '';
    const blockTags = /^(P|DIV|BLOCKQUOTE|H[1-6]|LI|SECTION|FIGURE|FIGCAPTION|TR)$/;
    (function walk(node) {
      if (node.nodeType === 3) { out += node.nodeValue; return; }
      if (node.nodeType !== 1) return;
      const isBlock = blockTags.test(node.tagName);
      if (isBlock) out += '\n';
      Array.prototype.forEach.call(node.childNodes, walk);
      if (isBlock) out += '\n';
    })(wrap);
    return out.split('\n').map(function (line) {
      return line.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
    }).filter(Boolean).join('\n');
  }

  function downloadBookTxt(n) {
    const lines = [];
    const rule = '========================================';
    lines.push(String(n.rawTitle || n.title));
    if (n.en) lines.push(n.en);
    lines.push('作者：' + n.author);
    lines.push('状态：' + n.status + '　篇幅：' + n.length + '　章节：' + n.chapters.length + ' 章');
    lines.push('标签：' + n.tags.join(' / '));
    lines.push('');
    lines.push('【简介】');
    lines.push(htmlBlockToPlain(n.summary || ''));
    lines.push('');
    lines.push(rule);
    lines.push('');
    n.chapters.forEach(function (c) {
      const head = c.preface ? '序章 · 前言' : ('第 ' + c.label + ' 章');
      const extra = (!c.preface && c.title && c.title !== head) ? '　' + c.title : '';
      lines.push(head + extra);
      lines.push('');
      const parts = [];
      (c.blocks || []).forEach(function (b) {
        if (typeof b === 'string') {
          const t = htmlBlockToPlain(b);
          if (t) parts.push(t);
          return;
        }
        if (!b) return;
        if (b.t === 'img') {
          const caption = b.alt && !/^(图\s*\d*|插图\s*\d*)$/i.test(String(b.alt).trim()) ? '：' + String(b.alt).trim() : '';
          parts.push('［插图' + caption + '］');
          return;
        }
        if (b.t === 'imgref') { parts.push('［插图：' + b.url + '］'); return; }
        if (b.t === 'hr') { parts.push('＊　＊　＊'); return; }
        if (b.html) {
          const t = htmlBlockToPlain(b.html);
          if (t) parts.push(t);
        }
      });
      if (parts.length) lines.push(parts.join('\n\n'));
      else lines.push('（本章暂无正文）');
      lines.push('');
      lines.push('');
    });
    let text = lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '') + '\n';
    const safe = String(n.rawTitle || n.title).replace(/[\\/:*?"<>|\r\n]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 60) || '小说';
    const blob = new Blob(['\ufeff' + text.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safe + '.txt';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('已开始下载《' + n.title + '》TXT（共 ' + n.chapters.length + ' 章）');
  }

  function requestDownloadBookTxt(n, btn) {
    if (!n.remote || n._bodyLoaded) { downloadBookTxt(n); return; }
    if (btn && btn.dataset.busy === '1') return;
    if (btn) {
      btn.dataset.busy = '1';
      btn.disabled = true;
      const old = btn.innerHTML;
      btn.innerHTML = ICONS.download + '正在整理全书…';
      var restore = function () {
        btn.dataset.busy = '';
        btn.disabled = false;
        btn.innerHTML = old;
      };
    }
    toast('正在取出《' + n.title + '》全文，请稍候…');
    loadBookBody(n).then(function () {
      if (restore) restore();
      downloadBookTxt(n);
    }).catch(function () {
      if (restore) restore();
      toast('正文加载失败，请检查网络后重试');
    });
  }

  function renderDetailLoading(n, msg, canRetry) {
    const content = '<nav class="crumbs" aria-label="面包屑"><a href="#/">' + ICONS.arrowLeft + '银勺藏书阁</a><i>/</i><span>' + esc(n.title) + '</span></nav>' +
      '<div class="empty detail-loading" role="status" aria-live="polite">' +
        '<span class="empty__ico">' + ICONS.bookOpen + '</span>' +
        '<h3>' + (msg ? '《' + esc(n.title) + '》暂时打不开' : '正在翻开《' + esc(n.title) + '》…') + '</h3>' +
        '<p>' + esc(msg || '正在取出简介与章节目录，马上就好。') + '</p>' +
        (canRetry ? '<button class="btn btn--primary" type="button" id="detailRetry">重新加载' + ICONS.arrowRight + '</button>' : '') +
      '</div>';
    app.innerHTML = shellHTML('yinshao', '<div class="page page--detail">' + content + '</div>');
    document.title = n.title + ' · 银勺小说站';
    const retry = $('#detailRetry');
    if (retry) retry.addEventListener('click', function () { n._detailLoaded = false; renderRoute(); });
  }

  function renderDetail(id) {
    const n = BOOK.get(id);
    if (!n) {
      renderNotFound('这本书不在书架上', '也许它被放到了别处。回到藏书阁，再看看别的封面吧。');
      return;
    }
    const prog = progress[n.id];
    const tags = n.tags.map(function (t) { return tagLink(t); }).join('');
    const chapters = n.chapters.map(function (c, i) {
      return '<a class="chapter-row" href="#/read/' + n.id + '?ch=' + i + '">' +
        '<span class="chapter-row__no">' + c.label + '</span>' +
        '<span class="chapter-row__title">' + esc(c.title) + '</span>' +
        '<span class="chapter-row__go">' + ICONS.chevronRight + '</span>' +
      '</a>';
    }).join('');
    const resumeBtn = prog ? '<a class="btn btn--glass" href="' + resumeHrefFor(n, prog) + '">' + ICONS.bookmark + '继续阅读 · ' + (n.chapters[prog.ch].preface ? '前言' : '第 ' + n.chapters[prog.ch].label + ' 章') + (prog.percent > 0.01 ? '（' + Math.round(prog.percent * 100) + '%）' : '') + '</a>' : '';
    const relatedBtns = (n.related || []).map(function (r) {
      const rb = BOOK.get(Number(r && r.id));
      if (!rb) return '';
      const label = r.rel === 'original' ? '英文原作' : '中文翻译';
      return '<a class="btn btn--glass btn--translation" href="#/book/' + rb.id + '" title="查看《' + esc(rb.rawTitle || rb.title) + '》">' + ICONS.translate + label + ' · ' + esc(rb.title) + ICONS.arrowRight + '</a>';
    }).join('');
    const detailNote = n.pending
      ? (n.remote ? '英文原作 · 待翻译 · 正文为 FimFiction 原文' : '英文原作 · 待翻译 · 正文暂缺')
      : ((isComicBook(n) ? '漫画作品 · 一张图一页，直接展示 · 支持页边距调整' : '支持单页 / 双页书本式阅读 · 插图直接展示') + (n.chapters.length > 1 ? ' · 已自动拆分章节' : ''));
    const content =
      '<nav class="crumbs" aria-label="面包屑"><a href="#/">' + ICONS.arrowLeft + '银勺藏书阁</a><i>/</i><span>' + esc(n.title) + '</span></nav>' +
      '<section class="detail-hero" aria-label="作品头图">' +
        '<img class="detail-hero__bg" src="' + n.cover + '" alt="" aria-hidden="true">' +
        '<div class="detail-hero__art"><img src="' + n.cover + '" alt="《' + esc(n.rawTitle) + '》头图"></div>' +
        '<div class="detail-hero__copy">' +
          '<span class="detail-hero__kicker"><i></i>NO. ' + n.code + (n.pending ? ' · 待翻译' : ' · 银勺典藏') + '</span>' +
          '<h1>' + esc(n.rawTitle) + '</h1>' +
          (n.en ? '<p class="detail-en">' + esc(n.en) + '</p>' : '') +
          '<div class="detail-hero__meta"><span>' + ICONS.user + esc(n.author) + '</span><span>' + ICONS.layers + esc(n.length) + '</span><span>' + ICONS.bookOpen + n.chapters.length + ' 章</span></div>' +
        '</div>' +
      '</section>' +
      '<div class="detail-body">' +
        '<section class="panel detail-main" aria-label="作品简介与目录">' +
          '<div class="section-kicker">SYNOPSIS · 作品简介</div>' +
          '<p class="synopsis">' + esc(n.summary || '这本书暂时没有留下简介。') + '</p>' +
          '<div class="detail-tags" aria-label="作品标签">' + tags + '</div>' +
          '<div class="detail-actions">' +
            '<a class="btn btn--primary" href="#/read/' + n.id + '?ch=0">' + ICONS.bookOpen + '阅读全文' + ICONS.arrowRight + '</a>' +
            relatedBtns +
            '<button class="btn btn--glass btn--download" type="button" id="downloadBook" aria-label="下载《' + esc(n.rawTitle) + '》全本 TXT">' + ICONS.download + '下载 TXT</button>' +
            resumeBtn +
            '<span class="detail-note">' + detailNote + '</span>' +
          '</div>' +
          '<div class="chapters-head"><h2>' + ICONS.list + '章节目录</h2><span>共 ' + n.chapters.length + ' 章' + (n.chapters.length > 7 ? ' · 可上下滚动' : '') + '</span></div>' +
          '<div class="chapter-list">' + chapters + '</div>' +
        '</section>' +
        '<aside class="panel detail-side" aria-label="书籍信息">' +
          '<div class="side-cover"><div class="side-cover__thumb"><img src="' + n.cover + '" alt=""></div><div class="side-cover__txt"><strong>' + esc(n.title) + '</strong><span>' + esc(n.en || '银勺藏书阁典藏') + '</span></div></div>' +
          '<dl class="meta-list">' +
            '<div class="meta-row"><dt>作者</dt><dd>' + esc(n.author) + '</dd></div>' +
            '<div class="meta-row"><dt>状态</dt><dd>' + n.status + '</dd></div>' +
            '<div class="meta-row"><dt>篇幅</dt><dd>' + esc(n.length) + '</dd></div>' +
            '<div class="meta-row"><dt>章节</dt><dd>' + n.chapters.length + ' 章' + (n.chapters.length > 1 ? '（自动拆分）' : '') + '</dd></div>' +
            '<div class="meta-row"><dt>收录编号</dt><dd>NO. ' + n.code + '</dd></div>' +
            (n.source ? '<div class="meta-row"><dt>原文</dt><dd><a href="' + esc(n.source) + '" target="_blank" rel="noopener noreferrer">' + (n.pending ? 'FimFiction · 查看原帖 ↗' : 'FimTale · 查看原帖 ↗') + '</a></dd></div>' : '') +
          '</dl>' +
          '<div class="side-note-box">' + (n.pending ? '本书来自 FimFiction，暂列「待翻译」书架。勾选搜索与标签页里的「待翻译」，就能在角色页找到它。' : (n.hasZhuyu ? '本书属于「珠玉特辑」：珠玉冠冠在故事里占有重要戏份。' : '本书收录于「银勺藏书阁」。点击任意标签，可以顺着气质找到相近的故事。')) + '</div>' +
        '</aside>' +
      '</div>' +
      siteFooterHTML();
    app.innerHTML = shellHTML('yinshao', '<div class="page page--detail">' + content + '</div>');
    document.title = n.title + ' · 银勺小说站';
    const dlBtn = $('#downloadBook');
    if (dlBtn) dlBtn.addEventListener('click', function () { requestDownloadBookTxt(n, dlBtn); });
  }

  /* ---------- settings page ---------- */
  function readingStatsHTML() {
    const started = NOVELS.filter(function (n) { return !!progress[n.id]; }).length;
    const totalPct = NOVELS.reduce(function (s, n) { return s + (progress[n.id] ? progress[n.id].percent : 0); }, 0);
    const explore = Math.round(totalPct / NOVELS.length * 100);
    const last = lastReadInfo();
    let lastHTML;
    if (last) {
      const lastCh = last.book.chapters[last.prog.ch];
      const lastChLabel = lastCh ? (lastCh.preface ? '前言' : '第 ' + lastCh.label + ' 章') : ('第 ' + (last.prog.ch + 1) + ' 章');
      lastHTML = '<div class="last-read"><div><span>最近读到</span><strong>《' + esc(last.book.title) + '》 · ' + lastChLabel + '</strong></div><a href="' + resumeHrefFor(last.book, last.prog) + '">继续' + ICONS.arrowRight + '</a></div>';
    } else {
      lastHTML = '<div class="last-read"><div><span>最近读到</span><strong>还没有阅读记录，去挑一本书吧</strong></div><a href="#/">去书库' + ICONS.arrowRight + '</a></div>';
    }
    return '<div class="reading-stats">' +
        '<div class="stat-tile"><b>' + started + '</b><span>已翻开 / ' + NOVELS.length + ' 本</span></div>' +
        '<div class="stat-tile"><b>' + explore + '%</b><span>全站探索度</span></div>' +
        '<div class="stat-tile"><b>' + (last ? Object.keys(progress).length : 0) + '</b><span>枚阅读书签</span></div>' +
      '</div>' + lastHTML;
  }

  function tonePickerHTML() {
    const cards = TONES.map(function (t) {
      const on = settings.tone === t.id;
      return '<button class="tone-card' + (on ? ' is-active' : '') + '" type="button" data-tone-opt="' + t.id + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="切换到「' + t.name + '」色调">' +
        '<span class="tone-card__swatches" aria-hidden="true">' + t.swatches.map(function (c) { return '<i style="background-color:' + c + '"></i>'; }).join('') + '</span>' +
        '<span class="tone-card__text"><b>' + t.name + '</b><small>' + t.sub + '</small></span>' +
        '<span class="tone-card__check" aria-hidden="true">' + ICONS.check + '</span>' +
      '</button>';
    }).join('');
    return '<div class="tone-picker" role="group" aria-label="界面色调">' + cards + '</div>';
  }

  function renderSettings() {
    const sexCount = PENDING.filter(function (n) { return (n.tags || []).indexOf('sex') >= 0; }).length;
    const goreCount = PENDING.filter(function (n) { return (n.tags || []).indexOf('gore') >= 0; }).length;
    const content =
      '<div class="page-heading"><span class="eyebrow">SETTINGS · 阅读偏好</span><h1>把书页调成你喜欢的样子</h1><p>这里的设置会自动保存在当前设备上。下一次翻开任何一本书，版式、字号与纸张都会记得你的选择。</p></div>' +
      '<div class="settings-grid">' +
        '<section class="setting-card" aria-labelledby="setPaperTitle">' +
          '<div class="setting-head"><span class="setting-no">03</span><div><h2 id="setPaperTitle">外观、色调与动效</h2><p>切换日间或黑夜主题、三套角色色调与电脑端导航；纸张颜色只在阅读器里生效，动效控制封面悬浮时的推近效果。</p></div></div>' +
          '<div class="setting-line pc-nav-line"><span>电脑端导航</span><div class="mini-seg" role="group" aria-label="电脑端导航">' +
            '<button type="button" data-pc-nav-opt="side">侧边导航</button>' +
            '<button type="button" data-pc-nav-opt="top">顶端导航</button>' +
          '</div></div>' +
          '<p class="setting-hint pc-nav-hint">电脑端（窗口宽度大于 900px）生效：侧边导航保留左侧栏，顶端导航把栏目移到页面顶部；手机端仍用左上角小角呼出菜单。</p>' +
          '<div class="setting-line theme-line"><span>界面主题</span><div class="mini-seg" role="group" aria-label="界面主题">' +
            '<button type="button" data-theme-opt="light">' + ICONS.sun + '日间</button>' +
            '<button type="button" data-theme-opt="dark">' + ICONS.moon + '黑夜</button>' +
          '</div></div>' +
          '<div class="tone-block">' +
            '<div class="tone-head"><b>角色色调</b><span>从银勺、珠冠、苏打三位角色的代表色而来</span></div>' +
            tonePickerHTML() +
          '</div>' +
          '<div class="paper-swatches" role="group" aria-label="阅读纸张颜色">' +
            '<button class="paper-swatch" type="button" data-paper-opt="white"><i></i><span>素白</span></button>' +
            '<button class="paper-swatch" type="button" data-paper-opt="warm"><i></i><span>暖纸</span></button>' +
            '<button class="paper-swatch" type="button" data-paper-opt="mist"><i></i><span>雾蓝</span></button>' +
          '</div>' +
          '<div class="toggle-row"><div><b>封面悬浮放大</b><small>鼠标移到小说封面上时，封面图会轻轻放大一点。</small></div><button class="switch" type="button" id="motionSwitch" role="switch" aria-checked="true" aria-label="封面悬浮放大"><i></i></button></div>' +
          '<a class="toggle-row jump-entry" id="openJumpGame" href="#/jump"><div><b>跳跃小游戏</b></div><span class="jump-entry__go">开始游戏' + ICONS.arrowRight + '</span></a>' +
        '</section>' +
        '<section class="setting-card" aria-labelledby="setTypeTitle">' +
          '<div class="setting-head"><span class="setting-no">02</span><div><h2 id="setTypeTitle">字号、页边距与行距</h2><p>找到眼睛最舒服的节奏，长文也不容易累；页边距可以一路调到零。</p></div></div>' +
          '<div class="step-row"><span>正文字号</span><div class="stepper"><button type="button" id="setFontMinus" aria-label="减小字号">A−</button><b id="fontValue">18 px</b><button type="button" id="setFontPlus" aria-label="增大字号">A＋</button></div></div>' +
          '<input class="range" id="fontRange" type="range" min="8" max="30" step="1" value="18" aria-label="正文字号">' +
          '<p class="setting-hint">字号可在 8–30 px 之间调整，阅读器里的 Aa 面板也使用同一范围。</p>' +
          '<div class="step-row margin-step"><span>页边距</span><div class="stepper"><button type="button" id="setMarginMinus" aria-label="减小页边距">−</button><b id="marginValue">32 px</b><button type="button" id="setMarginPlus" aria-label="增大页边距">＋</button></div></div>' +
          '<input class="range" id="marginRange" type="range" min="0" max="80" step="1" value="32" aria-label="页边距，可调到 0 像素">' +
          '<p class="setting-hint">页边距 0–80 px，调到 0 时文字和插图会贴近页边；漫画按一张图一页直接展示，普通插图也会直接显示，左右撑满页边距。</p>' +
          '<div class="setting-line"><span>行距</span><div class="mini-seg"><button type="button" data-lh-opt="1.65">紧凑</button><button type="button" data-lh-opt="1.9">标准</button><button type="button" data-lh-opt="2.15">宽松</button></div></div>' +
          '<div class="setting-line"><span>粗细</span><div class="mini-seg"><button type="button" data-weight-opt="regular">原字体</button><button type="button" data-weight-opt="bold">粗体</button></div></div>' +
          '<div class="setting-line"><span>阅读字体</span><div class="mini-seg"><button type="button" data-family-opt="serif">宋体</button><button type="button" data-family-opt="sans">黑体</button></div></div>' +
          '<div class="settings-preview" id="settingsPreview" data-paper="white"><div class="settings-preview__label">PREVIEW · 试读效果</div><p>很久很久以前，白银勺勺过着井井有条的生活。她的朋友、她的房子、她的学校，一切都对她这样将要出马头地的年轻淑女而言再合适不过。很久很久以前，白银勺勺生活在一座生机勃勃的不夜城里，居住在无数傲然耸立的高塔当中。<br>——《白银准则》</p></div>' +
        '</section>' +
        '<section class="setting-card" aria-labelledby="setModeTitle">' +
          '<div class="setting-head"><span class="setting-no">01</span><div><h2 id="setModeTitle">阅读版式</h2><p>决定打开一本书时，是一页专注，还是两页并排。</p></div></div>' +
          '<div class="seg-cards">' +
            '<button class="seg-card" type="button" data-value="single"><span class="seg-card__ico">' + ICONS.single + '</span><b>单页</b><small>一次只读一页，适合手机与小屏幕。</small></button>' +
            '<button class="seg-card" type="button" data-value="double"><span class="seg-card__ico">' + ICONS.spread + '</span><b>双页</b><small>左右对开，像一本摊平在桌上的书。</small></button>' +
          '</div>' +
          '<p class="setting-hint">窄屏（宽度不超过 960px）会自动切换为单页显示，放宽窗口后会恢复双页。</p>' +
        '</section>' +
        '<section class="setting-card" aria-labelledby="setSensitiveTitle">' +
          '<div class="setting-head"><span class="setting-no">04</span><div><h2 id="setSensitiveTitle">内容显示</h2><p>待翻译作品里，简介带有明显成人向或血腥暗示的条目会被打上 sex / gore 标签，默认隐藏；只有在这里开启后，才会出现在列表、搜索与标签页中。</p></div></div>' +
          '<div class="toggle-row toggle-row--sensitive"><div><b>显示 sex 标签作品</b><small>共 ' + sexCount + ' 部待翻译作品带有 sex 标签 · 疑似成人向、情色或恋物内容，默认隐藏。</small></div><button class="switch" type="button" id="sexSwitch" role="switch" aria-checked="false" aria-label="显示 sex 标签作品"><i></i></button></div>' +
          '<div class="toggle-row toggle-row--sensitive"><div><b>显示 gore 标签作品</b><small>共 ' + goreCount + ' 部待翻译作品带有 gore 标签 · 疑似血腥、虐杀或身体恐怖内容，默认隐藏。</small></div><button class="switch" type="button" id="goreSwitch" role="switch" aria-checked="false" aria-label="显示 gore 标签作品"><i></i></button></div>' +
          '<p class="setting-hint">这两个开关与 Mature 分级分开：Mature 在列表顶部勾选并确认年龄，sex / gore 只在本页开启。关闭后，即使收藏了详情页链接也会先看到隐藏提示。</p>' +
        '</section>' +
        '<section class="setting-card setting-card--data" aria-labelledby="setDataTitle">' +
          '<div class="setting-head"><span class="setting-no">05</span><div><h2 id="setDataTitle">阅读记录</h2><p>阅读进度只保存在这台设备的浏览器里，不会上传，也不会出现在别处。</p></div></div>' +
          '<div id="readingStatsWrap">' + readingStatsHTML() + '</div>' +
          '<div class="setting-actions">' +
            '<button class="btn btn--ghost" type="button" id="resetSettings">恢复默认设置</button>' +
            '<button class="btn btn--danger" type="button" id="clearProgress">清除阅读记录</button>' +
          '</div>' +
        '</section>' +
      '</div>' + siteFooterHTML();
    app.innerHTML = shellHTML('settings', '<div class="page page--settings">' + content + '</div>');
    document.title = '设置 · 银勺小说站';
    syncSettingsUI();
    bindSettingsEvents();
  }

  function syncSettingsUI() {
    if (!document.querySelector('.page--settings')) return;
    $$('#setMode [data-value], .seg-card[data-value]').forEach(function (btn) {
      const on = btn.dataset.value === settings.mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const fv = $('#fontValue'); if (fv) fv.textContent = settings.fontSize + ' px';
    const fr = $('#fontRange'); if (fr) fr.value = settings.fontSize;
    const mv = $('#marginValue'); if (mv) mv.textContent = settings.pageMargin + ' px';
    const mr = $('#marginRange'); if (mr) mr.value = settings.pageMargin;
    $$('[data-lh-opt]').forEach(function (b) { b.classList.toggle('is-active', Number(b.dataset.lhOpt) === Number(settings.lineHeight)); });
    $$('[data-weight-opt]').forEach(function (b) { b.classList.toggle('is-active', b.dataset.weightOpt === settings.fontWeight); });
    $$('[data-family-opt]').forEach(function (b) { b.classList.toggle('is-active', b.dataset.familyOpt === settings.fontFamily); });
    $$('[data-paper-opt]').forEach(function (b) { b.classList.toggle('is-active', b.dataset.paperOpt === settings.paper); });
    $$('[data-tone-opt]').forEach(function (b) {
      const on = b.dataset.toneOpt === settings.tone;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('[data-theme-opt]').forEach(function (b) {
      const on = b.dataset.themeOpt === settings.theme;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('[data-pc-nav-opt]').forEach(function (b) {
      const on = b.dataset.pcNavOpt === settings.pcNav;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const sw = $('#motionSwitch');
    if (sw) { sw.classList.toggle('is-on', settings.motion); sw.setAttribute('aria-checked', settings.motion ? 'true' : 'false'); }
    const sexSw = $('#sexSwitch');
    if (sexSw) { sexSw.classList.toggle('is-on', settings.showSex); sexSw.setAttribute('aria-checked', settings.showSex ? 'true' : 'false'); }
    const goreSw = $('#goreSwitch');
    if (goreSw) { goreSw.classList.toggle('is-on', settings.showGore); goreSw.setAttribute('aria-checked', settings.showGore ? 'true' : 'false'); }
    const prev = $('#settingsPreview');
    if (prev) {
      prev.dataset.paper = settings.paper;
      const p = prev.querySelector('p');
      if (p) {
        p.style.fontSize = settings.fontSize + 'px';
        p.style.lineHeight = String(settings.lineHeight);
        p.style.fontFamily = settings.fontFamily === 'sans' ? 'var(--font-sans)' : 'var(--font-serif)';
        p.style.fontWeight = settings.fontWeight === 'bold' ? '700' : '400';
      }
    }
  }

  function bindSettingsEvents() {
    $$('.seg-card[data-value]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        settings.mode = btn.dataset.value;
        saveSettings(); syncSettingsUI();
        toast(settings.mode === 'double' ? '阅读版式已设为双页' : '阅读版式已设为单页');
      });
    });
    const setFont = function (val) {
      settings.fontSize = clamp(val, FONT_MIN, FONT_MAX);
      saveSettings(); syncSettingsUI();
    };
    $$('[data-theme-opt]').forEach(function (b) {
      b.addEventListener('click', function () {
        settings.theme = b.dataset.themeOpt;
        saveSettings(); syncSettingsUI();
        toast(settings.theme === 'dark' ? '已切换到黑夜模式' : '已切换到日间模式');
      });
    });
    $$('[data-tone-opt]').forEach(function (b) {
      b.addEventListener('click', function () {
        settings.tone = b.dataset.toneOpt;
        saveSettings(); syncSettingsUI();
        toast('已切换到「' + currentTone().name + '」色调');
      });
    });
    $$('[data-pc-nav-opt]').forEach(function (b) {
      b.addEventListener('click', function () {
        settings.pcNav = b.dataset.pcNavOpt === 'top' ? 'top' : 'side';
        saveSettings(); syncSettingsUI();
        toast(settings.pcNav === 'top' ? '已切换为顶端导航' : '已切换为侧边导航');
      });
    });
    const minus = $('#setFontMinus'), plus = $('#setFontPlus'), range = $('#fontRange');
    if (minus) minus.addEventListener('click', function () { setFont(settings.fontSize - 1); });
    if (plus) plus.addEventListener('click', function () { setFont(settings.fontSize + 1); });
    if (range) range.addEventListener('input', function () { setFont(Number(range.value)); });
    const setMargin = function (val) {
      settings.pageMargin = clamp(Math.round(Number(val) || 0), MARGIN_MIN, MARGIN_MAX);
      saveSettings(); syncSettingsUI();
    };
    const mMinus = $('#setMarginMinus'), mPlus = $('#setMarginPlus'), mRange = $('#marginRange');
    if (mMinus) mMinus.addEventListener('click', function () { setMargin(settings.pageMargin - 1); });
    if (mPlus) mPlus.addEventListener('click', function () { setMargin(settings.pageMargin + 1); });
    if (mRange) mRange.addEventListener('input', function () { setMargin(Number(mRange.value)); });
    $$('[data-lh-opt]').forEach(function (b) {
      b.addEventListener('click', function () { settings.lineHeight = Number(b.dataset.lhOpt); saveSettings(); syncSettingsUI(); });
    });
    $$('[data-weight-opt]').forEach(function (b) {
      b.addEventListener('click', function () { settings.fontWeight = b.dataset.weightOpt; saveSettings(); syncSettingsUI(); });
    });
    $$('[data-family-opt]').forEach(function (b) {
      b.addEventListener('click', function () { settings.fontFamily = b.dataset.familyOpt; saveSettings(); syncSettingsUI(); });
    });
    $$('[data-paper-opt]').forEach(function (b) {
      b.addEventListener('click', function () { settings.paper = b.dataset.paperOpt; saveSettings(); syncSettingsUI(); });
    });
    const sw = $('#motionSwitch');
    if (sw) sw.addEventListener('click', function () {
      settings.motion = !settings.motion;
      saveSettings(); syncSettingsUI();
      toast(settings.motion ? '封面悬浮动效已开启' : '封面悬浮动效已关闭');
    });
    const sexSw = $('#sexSwitch');
    if (sexSw) sexSw.addEventListener('click', function () {
      settings.showSex = !settings.showSex;
      saveSettings(); syncSettingsUI();
      toast(settings.showSex ? '已开启：列表将显示 sex 标签作品' : '已隐藏 sex 标签作品');
    });
    const goreSw = $('#goreSwitch');
    if (goreSw) goreSw.addEventListener('click', function () {
      settings.showGore = !settings.showGore;
      saveSettings(); syncSettingsUI();
      toast(settings.showGore ? '已开启：列表将显示 gore 标签作品' : '已隐藏 gore 标签作品');
    });
    const reset = $('#resetSettings');
    if (reset) reset.addEventListener('click', function () {
      settings = Object.assign({}, DEFAULT_SETTINGS);
      saveSettings(); syncSettingsUI();
      toast('已恢复默认阅读设置');
    });
    const clear = $('#clearProgress');
    if (clear) {
      let armed = false, timer = null;
      clear.addEventListener('click', function () {
        if (!armed) {
          armed = true;
          clear.dataset.confirm = '1';
          clear.textContent = '再点一次确认清除';
          clear.classList.add('is-armed');
          clearTimeout(timer);
          timer = setTimeout(function () {
            armed = false; clear.textContent = '清除阅读记录'; clear.classList.remove('is-armed');
          }, 3200);
          return;
        }
        clearTimeout(timer); armed = false;
        progress = {};
        writeLS(LS_PROGRESS, progress);
        const wrap = $('#readingStatsWrap');
        if (wrap) wrap.innerHTML = readingStatsHTML();
        clear.textContent = '阅读记录已清除'; clear.classList.remove('is-armed');
        toast('阅读记录已清除');
      });
    }
  }

  function renderWork() {
    const external = 'https://silspoon.github.io/LAB/';
    const content =
      '<div class="page-heading"><span class="eyebrow">WORK · 工作与链接</span><h1>工作与友情链接</h1><p>银勺小说站由同好维护，也认识一些认真做奇怪研究的邻居。往下那扇门通向银匙科技官网，工作机会与友站入口都收在同一个地方。</p></div>' +
      '<div class="work-grid">' +
        '<a class="work-card work-card--main work-card--merged" href="' + external + '" target="_blank" rel="noopener noreferrer">' +
          '<span class="work-card__kicker">SILSPOON TECH · 工作机会 / 友情链接</span>' +
          '<h2>银匙科技官网</h2>' +
          '<p>想加入银匙科技？这里可以查看工作机会——研究汤为什么从勺子里漏下去，也研究怎样把故事稳稳留在书页上。同时它也是银匙科技官网：产品、历史、招聘，以及一些关于勺子与传送门的正经研究。</p>' +
          '<span class="work-card__link">前往银匙科技官网 · 查看工作机会' + ICONS.arrowUpRight + '</span>' +
        '</a>' +
      '</div>' +
      siteFooterHTML();
    app.innerHTML = shellHTML('work', '<div class="page page--work">' + content + '</div>');
    document.title = '工作 · 银勺小说站';
  }

  function renderSubmit() {
    const email = 'SILSPOONLAB@GMAIL.COM';
    const mailHref = 'mailto:' + email + '?subject=' + encodeURIComponent('银勺小说站投稿');
    const content =
      '<div class="page-heading"><span class="eyebrow">SUBMISSIONS · 投稿</span><h1>把你的故事寄给银勺</h1><p>翻译作品与原创作品都欢迎投稿，两类都可以。写一封邮件，把故事交给苏打。</p></div>' +
      '<section class="submit-panel" aria-labelledby="submitMailTitle">' +
        '<div class="submit-panel__copy">' +
          '<span class="submit-kicker">SUBMISSION MAILBOX · 投稿信箱</span>' +
          '<h2 id="submitMailTitle">苏打的邮箱</h2>' +
          '<p class="submit-lead">想把自己翻译的小马同人故事，或自己写下的原创故事放进银勺小说站？直接给苏打发邮件即可，<b>翻译和原创均可</b>。</p>' +
          '<div class="submit-kinds" aria-label="接收的投稿类型">' +
            '<div class="submit-kind"><b>翻译</b><small>把英文或其他语言的小马同人译成中文</small></div>' +
            '<div class="submit-kind"><b>原创</b><small>自己创作的小马同人故事</small></div>' +
          '</div>' +
          '<a class="submit-mail" href="' + mailHref + '" aria-label="给苏打发邮件投稿：' + email + '">' +
            '<span class="submit-mail__ico">' + ICONS.mail + '</span>' +
            '<span class="submit-mail__body"><small>投稿邮箱 · 点击直接写信</small><strong>' + email + '</strong></span>' +
            '<span class="submit-mail__go">' + ICONS.arrowUpRight + '</span>' +
          '</a>' +
          '<ul class="submit-notes">' +
            '<li>邮件里请注明是「翻译」还是「原创」，并写上作品标题与作者名。</li>' +
            '<li>翻译作品请附上原文链接；正文可以直接贴在邮件里，或附上文档。</li>' +
            '<li>收到邮件后，苏打会回复确认与后续收录安排。</li>' +
          '</ul>' +
        '</div>' +
        '<figure class="submit-panel__art">' +
          '<img src="' + SUBMIT_ART + '" alt="苏打 · 银勺小说站投稿信箱" loading="eager" decoding="async">' +
          '<figcaption><b>苏打</b><span>SODA · 投稿信箱</span></figcaption>' +
        '</figure>' +
      '</section>' +
      siteFooterHTML();
    app.innerHTML = shellHTML('submit', '<div class="page page--submit">' + content + '</div>');
    document.title = '投稿 · 银勺小说站';
  }

  function renderNotFound(title, desc) {
    const content = '<div class="page"><div class="empty" style="margin-top:36px">' +
      '<span class="empty__ico">' + ICONS.bookOpen + '</span>' +
      '<h3>' + esc(title || '这一页走丢了') + '</h3>' +
      '<p>' + esc(desc || '好像翻到了一页空白。回到藏书阁，重新挑一本吧。') + '</p>' +
      '<a class="btn btn--primary" href="#/">回到银勺藏书阁' + ICONS.arrowRight + '</a>' +
    '</div></div>';
    app.innerHTML = shellHTML('yinshao', content);
    document.title = '未找到页面 · 银勺小说站';
  }

  /* =========================================================
     READER
     ========================================================= */
  const reader = {
    book: null, ch: 0, p: 0, pages: 1, token: 0, comic: false, comicImages: [],
    spread: 2, pw: 0, ph: 0, pad: 0, vpad: 0, cw: 0, chh: 0, gap: 0, colGap: 0,
    screen: null, area: null, shell: null, viewport: null, bookEl: null,
    pageL: null, pageR: null, endNote: null, tocList: null, prevBtn: null, nextBtn: null
  };

  const imgViewer = {
    open: false, src: '', alt: '', nw: 0, nh: 0, scale: 1, fit: 1, min: 0.05, max: IMG_ZOOM_MAX,
    tx: 0, ty: 0
  };
  let marginRelayoutTimer = null;
  let readerImageReflowTimer = null;

  function clampPage(page, pages) {
    const sp = reader.spread;
    let p = Math.floor(Math.max(0, Number(page) || 0) / sp) * sp;
    const maxStart = Math.floor((pages - 1) / sp) * sp;
    if (p > maxStart) p = maxStart;
    return p;
  }

  function computeLayout() {
    if (!reader.area) return;
    const narrow = window.innerWidth <= 960;
    const sp = (settings.mode === 'double' && !narrow) ? 2 : 1;
    const areaW = reader.area.clientWidth || 900;
    const areaH = reader.area.clientHeight || 640;
    const gap = sp === 2 ? clamp(Math.round(areaW * 0.012), 10, 16) : 0;
    const availW = Math.max(230, areaW - (sp === 2 ? 12 : 8));
    const availH = Math.max(260, areaH - 4);
    const maxPW = sp === 2 ? 620 : 820;
    let pw = Math.floor(Math.min(maxPW, (availW - gap * (sp - 1)) / sp));
    let ph = Math.floor(Math.min(availH, sp === 2 ? 900 : 920));
    pw = Math.max(220, pw);
    ph = Math.max(250, ph);
    // Page margin is user-controlled (0–80 px): horizontal margin is exact, vertical follows at 72%.
    const margin = clamp(Math.round(Number(settings.pageMargin) || 0), MARGIN_MIN, MARGIN_MAX);
    const pad = margin;
    const vpad = clamp(Math.round(margin * 0.72), 0, 80);
    const cw = Math.max(120, pw - pad * 2);
    const chh = Math.max(150, ph - vpad * 2);
    const colGap = 2 * pad + gap;
    reader.spread = sp; reader.pw = pw; reader.ph = ph; reader.pad = pad; reader.vpad = vpad;
    reader.cw = cw; reader.chh = chh; reader.gap = gap; reader.colGap = colGap;
  }

  function applyGeometry() {
    const sp = reader.spread, pw = reader.pw, ph = reader.ph, pad = reader.pad, vpad = reader.vpad;
    const cw = reader.cw, chh = reader.chh, gap = reader.gap, colGap = reader.colGap;
    const totalW = pw * sp + gap * (sp - 1);
    reader.shell.style.width = totalW + 'px';
    reader.shell.style.height = ph + 'px';
    reader.shell.dataset.spread = String(sp);
    reader.shell.dataset.paper = settings.paper;
    reader.shell.style.setProperty('--vpad', vpad + 'px');
    reader.viewport.style.left = pad + 'px';
    reader.viewport.style.top = vpad + 'px';
    reader.viewport.style.width = (cw * sp + colGap * (sp - 1)) + 'px';
    reader.viewport.style.height = chh + 'px';
    reader.bookEl.style.width = cw + 'px';
    reader.bookEl.style.height = chh + 'px';
    reader.bookEl.style.setProperty('--page-content-h', chh + 'px');
    reader.bookEl.style.setProperty('--comic-page-w', cw + 'px');
    reader.bookEl.style.setProperty('--comic-gap', colGap + 'px');
    reader.bookEl.classList.toggle('book--comic', !!reader.comic);
    reader.shell.classList.toggle('is-comic', !!reader.comic);
    if (reader.comic) {
      reader.bookEl.style.columnWidth = 'auto';
      reader.bookEl.style.webkitColumnWidth = 'auto';
      reader.bookEl.style.columnGap = '0px';
      reader.bookEl.style.webkitColumnGap = '0px';
    } else {
      reader.bookEl.style.columnWidth = cw + 'px';
      reader.bookEl.style.webkitColumnWidth = cw + 'px';
      reader.bookEl.style.columnGap = colGap + 'px';
      reader.bookEl.style.webkitColumnGap = colGap + 'px';
    }
    reader.bookEl.style.setProperty('--r-font-size', settings.fontSize + 'px');
    reader.bookEl.style.setProperty('--r-lh', String(settings.lineHeight));
    reader.bookEl.dataset.family = settings.fontFamily;
    reader.bookEl.dataset.weight = settings.fontWeight;
    reader.pageL.style.left = (pw / 2) + 'px';
    if (sp === 2) {
      reader.pageR.style.display = 'block';
      reader.pageR.style.left = (pw + gap + pw / 2) + 'px';
      reader.endNote.style.left = (pw + gap) + 'px';
      reader.endNote.style.top = '0px';
      reader.endNote.style.width = pw + 'px';
      reader.endNote.style.height = ph + 'px';
    } else {
      reader.pageR.style.display = 'none';
    }
  }

  function normalizeImageUrl(url) {
    let u = String(url || '').trim();
    if (/^http:\/\//i.test(u)) u = 'https://' + u.slice(7);
    else if (/^\/\//.test(u)) u = 'https:' + u;
    return u;
  }

  function chapterInnerHTML(chapter) {
    const html = (chapter.blocks || []).map(function (b) {
      if (typeof b === 'string') return b;
      if (!b) return '';
      if (b.t === 'img') {
        const w = Number(b.w) || 0, h = Number(b.h) || 0;
        const dims = (w > 0 && h > 0) ? (' width="' + w + '" height="' + h + '"') : ' width="800" height="600"';
        const showCap = b.alt && !/^(图\s*\d*|头图.*|插图.*|封面.*)$/i.test(String(b.alt).trim());
        return '<figure class="book-figure"><img class="book-inline-img" src="' + esc(normalizeImageUrl(b.src)) + '"' + dims + ' alt="' + esc(b.alt || '插图') + '" loading="lazy" decoding="async" draggable="false">' + (showCap ? '<figcaption>' + esc(b.alt) + '</figcaption>' : '') + '</figure>';
      }
      if (b.t === 'imgref') {
        const alt = String(b.alt || '插图');
        const showCap = !/^(插图\s*\d*)$/i.test(alt.trim());
        return '<figure class="book-figure book-figure--ref"><img class="book-inline-img" src="' + esc(normalizeImageUrl(b.url)) + '" width="800" height="600" alt="' + esc(alt) + '" loading="lazy" decoding="async" draggable="false">' + (showCap ? '<figcaption>' + esc(alt) + '</figcaption>' : '') + '</figure>';
      }
      if (b.t === 'hr') return b.html || '<div class="scene-break" aria-hidden="true"><span></span></div>';
      return b.html || '';
    }).join('');
    return html || '<p>（本章暂无正文）</p>';
  }

  function collectComicImages(chapter) {
    const out = [];
    (chapter.blocks || []).forEach(function (b) {
      if (!b || typeof b !== 'object') return;
      if (b.t === 'img') {
        out.push({ src: normalizeImageUrl(b.src), alt: b.alt || '', w: Number(b.w) || 0, h: Number(b.h) || 0 });
      } else if (b.t === 'imgref') {
        out.push({ src: normalizeImageUrl(b.url), alt: b.alt || '', w: 0, h: 0 });
      }
    });
    out.forEach(function (im, i) {
      if (!im.alt || /^插图\s*\d*$/i.test(im.alt.trim())) im.alt = '漫画第 ' + (i + 1) + ' 页';
    });
    return out;
  }

  function comicInnerHTML(images) {
    return images.map(function (im, i) {
      return '<div class="comic-page" data-page="' + i + '">' +
        '<img class="comic-img" data-src="' + esc(im.src) + '" alt="' + esc(im.alt || ('漫画第 ' + (i + 1) + ' 页')) + '" draggable="false" decoding="async">' +
        '<span class="comic-state">第 ' + (i + 1) + ' 页</span>' +
      '</div>';
    }).join('');
  }

  function activateComicPages() {
    if (!reader.comic || !reader.bookEl) return;
    const pages = $$('.comic-page', reader.bookEl);
    const sp = reader.spread;
    const from = Math.max(0, reader.p - 2);
    const to = Math.min(pages.length, reader.p + sp + 2);
    pages.forEach(function (pg, i) {
      if (i < from || i >= to) return;
      const img = pg.querySelector('.comic-img');
      if (!img || img.getAttribute('src')) return;
      const src = img.dataset.src;
      if (!src) { pg.classList.add('is-error'); const st = pg.querySelector('.comic-state'); if (st) st.textContent = '图片无法加载'; return; }
      img.src = src;
    });
  }

  function bindComicImages() {
    if (!reader.bookEl) return;
    $$('.comic-page', reader.bookEl).forEach(function (pg) {
      const img = pg.querySelector('.comic-img');
      if (!img) return;
      img.addEventListener('load', function () {
        pg.classList.add('is-loaded');
        pg.classList.remove('is-error');
      });
      img.addEventListener('error', function () {
        pg.classList.add('is-error');
        pg.classList.remove('is-loaded');
        const st = pg.querySelector('.comic-state');
        if (st) st.textContent = '图片无法加载';
      });
    });
    activateComicPages();
  }

  function queueReaderImageReflow() {
    clearTimeout(readerImageReflowTimer);
    readerImageReflowTimer = setTimeout(function () {
      if (!reader.book || !reader.bookEl || reader.comic || !document.getElementById('readerScreen')) return;
      const oldP = reader.p;
      measurePages();
      reader.p = clampPage(reader.p, reader.pages);
      reader.bookEl.classList.add('no-anim');
      reader.bookEl.style.transform = 'translate3d(' + (-reader.p * (reader.cw + reader.colGap)) + 'px,0,0)';
      void reader.bookEl.offsetWidth;
      requestAnimationFrame(function () {
        if (reader.bookEl && !reader.comic) reader.bookEl.classList.remove('no-anim');
      });
      updateChrome();
      saveReaderProgress();
      if (oldP !== reader.p) syncReaderHash();
    }, 90);
  }

  function bindInlineImages() {
    if (!reader.bookEl) return;
    $$('.book-inline-img', reader.bookEl).forEach(function (img) {
      img.addEventListener('load', function () {
        img.classList.add('is-loaded');
        const fig = img.closest('.book-figure');
        if (fig) fig.classList.remove('is-error');
        queueReaderImageReflow();
      });
      img.addEventListener('error', function () {
        img.classList.add('is-error');
        const fig = img.closest('.book-figure');
        if (fig) fig.classList.add('is-error');
        queueReaderImageReflow();
      });
      if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
    });
  }

  function measurePages() {
    if (reader.comic) { reader.pages = Math.max(1, reader.comicImages.length); return; }
    const el = reader.bookEl;
    const step = reader.cw + reader.colGap;
    const sw = Math.max(reader.cw, el.scrollWidth || reader.cw);
    const byScroll = Math.max(1, Math.round((sw + reader.colGap) / step));
    // Fallback: sometimes a multicol container reports only one column width.
    // The last block's right/bottom position cannot reveal columns, so use rendered scrollWidth first.
    reader.pages = byScroll;
  }

  function updateTocActive() {
    if (!reader.tocList) return;
    $$('.toc-item', reader.tocList).forEach(function (btn, i) {
      btn.classList.toggle('is-active', i === reader.ch);
      btn.classList.toggle('is-read', i < reader.ch);
      if (i === reader.ch) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current');
    });
    const active = reader.tocList.querySelector('.is-active');
    if (active) {
      const top = active.offsetTop;
      const listTop = reader.tocList.scrollTop;
      const h = reader.tocList.clientHeight;
      if (top < listTop + 12 || top + active.offsetHeight > listTop + h - 12) {
        reader.tocList.scrollTo({ top: Math.max(0, top - h * 0.35), behavior: settings.motion ? 'smooth' : 'auto' });
      }
    }
  }

  function updateChrome() {
    const n = reader.book;
    if (!n) return;
    const c = n.chapters[reader.ch];
    const p = reader.p, sp = reader.spread, pages = reader.pages;
    const chMeta = c.preface ? '序章 · 前言' : '第 ' + c.label + ' 章';
    const topCh = $('#topChapter'); if (topCh) topCh.textContent = chMeta + ' · ' + c.title;
    document.title = c.title + ' · ' + n.title + ' · 银勺小说站';
    if (reader.pageL) reader.pageL.textContent = String(p + 1);
    if (reader.pageR) reader.pageR.textContent = (sp === 2 && p + 1 < pages) ? String(p + 2) : '';
    const pi = $('#pageIndicator'); if (pi) pi.textContent = (sp === 2 && p + 1 < pages) ? (p + 1) + '–' + (p + 2) : String(p + 1);
    const pt = $('#pageTotal'); if (pt) pt.textContent = String(pages);
    const footRight = reader.screen && reader.screen.querySelector('.foot-right span');
    if (footRight) footRight.textContent = '第 ' + (reader.ch + 1) + ' / ' + n.chapters.length + ' 章';

    const prev = reader.prevBtn, next = reader.nextBtn;
    const atStart = p <= 0, atEnd = p + sp >= pages;
    if (prev) {
      if (atStart) {
        if (reader.ch > 0) { prev.disabled = false; prev.innerHTML = ICONS.chevronLeft + '<span>上一章</span>'; }
        else { prev.disabled = true; prev.innerHTML = ICONS.chevronLeft + '<span>已是首页</span>'; }
      } else {
        prev.disabled = false; prev.innerHTML = ICONS.chevronLeft + '<span>上一页</span>';
      }
    }
    if (next) {
      if (atEnd) {
        if (reader.ch < n.chapters.length - 1) {
          next.disabled = false; next.classList.add('turn-btn--primary'); next.innerHTML = '<span>下一章</span>' + ICONS.chevronRight;
        } else {
          next.disabled = true; next.classList.remove('turn-btn--primary'); next.innerHTML = '<span>已读完</span>' + ICONS.check;
        }
      } else {
        next.disabled = false; next.classList.add('turn-btn--primary'); next.innerHTML = '<span>下一页</span>' + ICONS.chevronRight;
      }
    }
    const endNote = reader.endNote;
    if (endNote) {
      const show = sp === 2 && p === Math.floor((pages - 1) / 2) * 2 && (p + 1 >= pages);
      endNote.classList.toggle('is-visible', show);
      if (show) {
        endNote.querySelector('span').textContent = '本章完';
        endNote.querySelector('small').textContent = reader.ch < n.chapters.length - 1 ? '下一章，故事继续' : '全书完 · 谢谢阅读';
      }
    }
  }

  function saveReaderProgress() {
    const n = reader.book;
    if (!n) return;
    const c = n.chapters[reader.ch];
    const frac = Math.min(1, (reader.p + reader.spread) / Math.max(1, reader.pages));
    let before = 0;
    for (let i = 0; i < reader.ch; i++) before += n.chapters[i].weight;
    let percent = (before + c.weight * frac) / Math.max(1, n.totalWeight);
    percent = Math.max(0, Math.min(1, percent));
    progress[n.id] = { ch: reader.ch, p: reader.p, pages: reader.pages, percent: percent, updatedAt: Date.now() };
    writeLS(LS_PROGRESS, progress);
    const pct = $('#tocPercent'); if (pct) pct.textContent = Math.round(percent * 100) + '%';
    const bar = $('#tocBar'); if (bar) bar.style.width = (percent * 100) + '%';
  }

  function syncReaderHash() {
    const n = reader.book;
    if (!n) return;
    const target = '#/read/' + n.id + '?ch=' + reader.ch + (reader.p ? '&p=' + reader.p : '');
    try { history.replaceState(null, '', target); } catch (e) { /* ignore */ }
  }

  function openChapter(ch, page, opts) {
    opts = opts || {};
    const n = reader.book;
    if (!n) return;
    ch = clamp(Number(ch) || 0, 0, n.chapters.length - 1);
    reader.ch = ch;
    const token = ++reader.token;
    computeLayout();
    const images = isComicBook(n) ? collectComicImages(n.chapters[ch]) : [];
    reader.comic = images.length > 0;
    reader.comicImages = reader.comic ? images : [];
    applyGeometry();
    const el = reader.bookEl;
    el.classList.add('no-anim');
    el.style.transform = 'translate3d(0,0,0)';
    if (reader.comic) {
      el.innerHTML = comicInnerHTML(reader.comicImages);
      reader.pages = Math.max(1, reader.comicImages.length);
      bindComicImages();
    } else {
      el.innerHTML = chapterInnerHTML(n.chapters[ch]);
      bindInlineImages();
      measurePages();
    }
    let target = opts.toEnd ? Math.floor((reader.pages - 1) / reader.spread) * reader.spread : (Number(page) || 0);
    reader.p = clampPage(target, reader.pages);
    el.style.transform = 'translate3d(' + (-reader.p * (reader.cw + reader.colGap)) + 'px,0,0)';
    if (reader.comic) activateComicPages();
    void el.offsetWidth;
    requestAnimationFrame(function () {
      if (token === reader.token) el.classList.remove('no-anim');
    });
    updateTocActive();
    updateChrome();
    saveReaderProgress();
    syncReaderHash();
  }

  function setPage(page, animate) {
    const maxStart = Math.floor((reader.pages - 1) / reader.spread) * reader.spread;
    let p = Math.floor(Math.max(0, page) / reader.spread) * reader.spread;
    if (p > maxStart) p = maxStart;
    const same = p === reader.p;
    reader.p = p;
    const el = reader.bookEl;
    const anim = animate !== false && !same;
    if (!anim) el.classList.add('no-anim');
    el.style.transform = 'translate3d(' + (-p * (reader.cw + reader.colGap)) + 'px,0,0)';
    if (reader.comic) activateComicPages();
    if (!anim) {
      void el.offsetWidth;
      requestAnimationFrame(function () { el.classList.remove('no-anim'); });
    }
    updateChrome();
    updateTocActive();
    saveReaderProgress();
    syncReaderHash();
  }

  function readerNext() {
    if (!reader.book) return;
    if (reader.p + reader.spread < reader.pages) setPage(reader.p + reader.spread, true);
    else if (reader.ch < reader.book.chapters.length - 1) openChapter(reader.ch + 1, 0);
    else toast('已经读到全书的最后一页啦');
  }
  function readerPrev() {
    if (!reader.book) return;
    if (reader.p > 0) setPage(reader.p - reader.spread, true);
    else if (reader.ch > 0) openChapter(reader.ch - 1, 0, { toEnd: true });
  }
  function gotoChapter(idx) {
    if (!reader.book) return;
    document.body.classList.remove('toc-open');
    idx = clamp(idx, 0, reader.book.chapters.length - 1);
    if (idx === reader.ch) { if (reader.p !== 0) setPage(0, true); }
    else openChapter(idx, 0);
  }

  function relayout(preserve) {
    if (!reader.book || !reader.bookEl) return;
    const oldPages = reader.pages, oldP = reader.p, oldSpread = reader.spread;
    const oldRatio = oldPages > 1 ? (oldP + oldSpread) / oldPages : 1;
    computeLayout();
    applyGeometry();
    const token = ++reader.token;
    const el = reader.bookEl;
    el.classList.add('no-anim');
    if (reader.comic) {
      reader.pages = Math.max(1, reader.comicImages.length);
      activateComicPages();
    } else {
      measurePages();
    }
    let target = oldP;
    if (!reader.comic && preserve !== false && oldPages > 1) {
      target = Math.floor(oldRatio * reader.pages - reader.spread + 0.001);
    }
    reader.p = clampPage(target, reader.pages);
    el.style.transform = 'translate3d(' + (-reader.p * (reader.cw + reader.colGap)) + 'px,0,0)';
    if (reader.comic) activateComicPages();
    void el.offsetWidth;
    requestAnimationFrame(function () { if (token === reader.token) el.classList.remove('no-anim'); });
    syncModeUI();
    updateTocActive();
    updateChrome();
    saveReaderProgress();
    syncReaderHash();
  }

  function setReaderMode(mode) {
    if (mode === 'double' && window.innerWidth <= 960) {
      toast('当前窗口较窄，已自动使用单页阅读');
      return;
    }
    const targetSpread = mode === 'double' ? 2 : 1;
    if (settings.mode === mode && reader.spread === targetSpread) return;
    settings.mode = mode;
    saveSettings();
    relayout(true);
    syncTypePop();
  }

  function syncModeUI() {
    if (!reader.screen) return;
    const narrow = window.innerWidth <= 960;
    $$('.mode-switch [data-mode]', reader.screen).forEach(function (btn) {
      const isDouble = btn.dataset.mode === 'double';
      btn.disabled = isDouble && narrow;
      btn.classList.toggle('is-active', (isDouble && reader.spread === 2) || (!isDouble && reader.spread === 1));
      btn.title = (isDouble && narrow) ? '窄屏下自动使用单页阅读' : '';
    });
  }

  function closeTypePop() {
    const pop = $('#typePop'), btn = $('#typeBtn');
    if (pop) pop.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  function syncTypePop() {
    const pop = $('#typePop');
    if (!pop) return;
    const fv = $('#popFontValue'); if (fv) fv.textContent = settings.fontSize + ' px';
    const mrv = $('#popMarginValue'); if (mrv) mrv.textContent = settings.pageMargin + ' px';
    const mrr = $('#popMarginRange'); if (mrr) mrr.value = settings.pageMargin;
    $$('[data-lh]', pop).forEach(function (b) { b.classList.toggle('is-active', Number(b.dataset.lh) === Number(settings.lineHeight)); });
    $$('[data-weight]', pop).forEach(function (b) { b.classList.toggle('is-active', b.dataset.weight === settings.fontWeight); });
    $$('[data-family]', pop).forEach(function (b) { b.classList.toggle('is-active', b.dataset.family === settings.fontFamily); });
    $$('[data-paper]', pop).forEach(function (b) { b.classList.toggle('is-active', b.dataset.paper === settings.paper); });
  }

  /* ---------- 阅读器插图查看器：适应 / 自由放大 / 拖动平移 ---------- */
  function applyImageView() {
    const img = $('#ivImg'), stage = $('#ivStage'), zoomEl = $('#imgViewerZoom');
    if (!img || !stage) return;
    const sw = stage.clientWidth || 1, sh = stage.clientHeight || 1;
    const maxX = Math.max(0, (imgViewer.nw * imgViewer.scale - sw) / 2);
    const maxY = Math.max(0, (imgViewer.nh * imgViewer.scale - sh) / 2);
    imgViewer.tx = Math.max(-maxX, Math.min(maxX, imgViewer.tx));
    imgViewer.ty = Math.max(-maxY, Math.min(maxY, imgViewer.ty));
    img.style.transform = 'translate3d(' + imgViewer.tx.toFixed(2) + 'px,' + imgViewer.ty.toFixed(2) + 'px,0) scale(' + imgViewer.scale.toFixed(5) + ')';
    if (zoomEl) zoomEl.textContent = Math.round(imgViewer.scale * 100) + '%';
  }

  function resetImageView() {
    const stage = $('#ivStage');
    if (!imgViewer.open || !stage || !imgViewer.nw || !imgViewer.nh) return;
    const sw = stage.clientWidth || 1, sh = stage.clientHeight || 1;
    imgViewer.fit = Math.max(0.02, Math.min((sw * 0.94) / imgViewer.nw, (sh * 0.94) / imgViewer.nh, 1));
    imgViewer.min = Math.max(0.03, imgViewer.fit * 0.35);
    imgViewer.max = IMG_ZOOM_MAX;
    imgViewer.scale = imgViewer.fit;
    imgViewer.tx = 0; imgViewer.ty = 0;
    applyImageView();
  }

  function setActualImageView() {
    if (!imgViewer.open || !imgViewer.nw) return;
    imgViewer.scale = clamp(1, imgViewer.min, imgViewer.max);
    imgViewer.tx = 0; imgViewer.ty = 0;
    applyImageView();
  }

  function zoomImageView(factor, clientX, clientY) {
    if (!imgViewer.open) return;
    const stage = $('#ivStage');
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const cx = (clientX == null ? rect.left + rect.width / 2 : clientX) - rect.left - rect.width / 2;
    const cy = (clientY == null ? rect.top + rect.height / 2 : clientY) - rect.top - rect.height / 2;
    const old = imgViewer.scale;
    const next = clamp(old * factor, imgViewer.min, imgViewer.max);
    if (Math.abs(next - old) < 0.0001) return;
    const ratio = next / old;
    imgViewer.tx = cx - (cx - imgViewer.tx) * ratio;
    imgViewer.ty = cy - (cy - imgViewer.ty) * ratio;
    imgViewer.scale = next;
    applyImageView();
  }

  function openImageViewer(src, alt) {
    const v = $('#imgViewer'), img = $('#ivImg');
    if (!v || !img) return;
    closeTypePop();
    document.body.classList.remove('toc-open');
    imgViewer.open = true;
    imgViewer.src = src;
    imgViewer.alt = alt || '插图';
    imgViewer.nw = 0; imgViewer.nh = 0; imgViewer.scale = 1; imgViewer.fit = 1; imgViewer.tx = 0; imgViewer.ty = 0;
    const nameEl = $('#imgViewerName'); if (nameEl) nameEl.textContent = imgViewer.alt;
    const errEl = $('#ivError'), errLink = $('#ivErrorLink'), zoomEl = $('#imgViewerZoom');
    if (errEl) errEl.hidden = true;
    if (zoomEl) zoomEl.textContent = '100%';
    v.hidden = false;
    document.body.classList.add('img-viewer-open');
    img.style.visibility = 'hidden';
    img.style.transform = 'translate3d(0,0,0) scale(1)';
    img.onload = function () {
      if (!imgViewer.open) return;
      imgViewer.nw = img.naturalWidth || 1;
      imgViewer.nh = img.naturalHeight || 1;
      if (errEl) errEl.hidden = true;
      img.style.visibility = 'visible';
      resetImageView();
    };
    img.onerror = function () {
      if (!imgViewer.open) return;
      imgViewer.nw = 0; imgViewer.nh = 0;
      img.style.visibility = 'hidden';
      if (errEl) errEl.hidden = false;
      if (errLink) errLink.href = imgViewer.src;
      if (zoomEl) zoomEl.textContent = '—';
    };
    img.alt = imgViewer.alt;
    img.src = src;
    if (img.complete && img.naturalWidth) img.onload();
    else if (img.complete && !img.naturalWidth && img.src) img.onerror();
  }

  function closeImageViewer() {
    const v = $('#imgViewer'), img = $('#ivImg'), errEl = $('#ivError');
    imgViewer.open = false;
    document.body.classList.remove('img-viewer-open');
    if (v) v.hidden = true;
    if (errEl) errEl.hidden = true;
    if (img) { img.onload = null; img.onerror = null; img.style.visibility = 'hidden'; }
  }

  function bindReaderEvents() {
    reader.tocList.addEventListener('click', function (e) {
      const btn = e.target.closest('.toc-item');
      if (btn) gotoChapter(Number(btn.dataset.ch));
    });
    const closeToc = $('#closeToc'), tocToggle = $('#tocToggle'), scrim = $('#tocScrim'), readerNavTab = $('#readerNavTab');
    if (closeToc) closeToc.addEventListener('click', function () { document.body.classList.remove('toc-open'); });
    if (tocToggle) tocToggle.addEventListener('click', function () { document.body.classList.add('toc-open'); closeTypePop(); });
    if (readerNavTab) readerNavTab.addEventListener('click', function () { document.body.classList.add('toc-open'); closeTypePop(); });
    if (scrim) scrim.addEventListener('click', function () { document.body.classList.remove('toc-open'); });

    $$('.mode-switch [data-mode]', reader.screen).forEach(function (btn) {
      btn.addEventListener('click', function () { setReaderMode(btn.dataset.mode); closeTypePop(); });
    });
    const typeBtn = $('#typeBtn'), pop = $('#typePop');
    if (typeBtn && pop) {
      typeBtn.addEventListener('click', function () {
        const willOpen = pop.hidden;
        pop.hidden = !willOpen;
        typeBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        if (willOpen) syncTypePop();
      });
      pop.addEventListener('click', function (e) {
        const stepBtn = e.target.closest('button[data-font-step]');
        if (stepBtn) {
          settings.fontSize = clamp(settings.fontSize + Number(stepBtn.dataset.fontStep), FONT_MIN, FONT_MAX);
          saveSettings(); syncTypePop(); relayout(true); return;
        }
        const lhBtn = e.target.closest('button[data-lh]');
        if (lhBtn) {
          settings.lineHeight = Number(lhBtn.dataset.lh);
          saveSettings(); syncTypePop(); relayout(true); return;
        }
        const weightBtn = e.target.closest('button[data-weight]');
        if (weightBtn) {
          settings.fontWeight = weightBtn.dataset.weight === 'bold' ? 'bold' : 'regular';
          saveSettings(); syncTypePop(); relayout(true); return;
        }
        const famBtn = e.target.closest('button[data-family]');
        if (famBtn) {
          settings.fontFamily = famBtn.dataset.family;
          saveSettings(); syncTypePop(); relayout(true); return;
        }
        const paperBtn = e.target.closest('button[data-paper]');
        if (paperBtn) {
          settings.paper = paperBtn.dataset.paper;
          saveSettings(); reader.shell.dataset.paper = settings.paper; syncTypePop();
        }
      });
      pop.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'popMarginRange') {
          settings.pageMargin = clamp(Math.round(Number(e.target.value) || 0), MARGIN_MIN, MARGIN_MAX);
          saveSettings(); syncTypePop();
          clearTimeout(marginRelayoutTimer);
          marginRelayoutTimer = setTimeout(function () {
            if (reader.book && reader.bookEl) relayout(true);
          }, 90);
        }
      });
      pop.addEventListener('change', function (e) {
        if (e.target && e.target.id === 'popMarginRange') {
          clearTimeout(marginRelayoutTimer);
          if (reader.book && reader.bookEl) relayout(true);
        }
      });
    }

    // 插图查看器：放大 / 缩小 / 适应 / 1:1 / 拖动 / 双指与滚轮缩放
    const iv = $('#imgViewer');
    if (iv) {
      const ivStage = $('#ivStage'), ivImg = $('#ivImg');
      const zOut = $('#ivZoomOut'), zIn = $('#ivZoomIn'), zReset = $('#ivZoomReset'), zActual = $('#ivZoomActual'), zClose = $('#ivClose');
      if (zOut) zOut.addEventListener('click', function () { zoomImageView(1 / 1.25); });
      if (zIn) zIn.addEventListener('click', function () { zoomImageView(1.25); });
      if (zReset) zReset.addEventListener('click', resetImageView);
      if (zActual) zActual.addEventListener('click', setActualImageView);
      if (zClose) zClose.addEventListener('click', closeImageViewer);
      if (ivStage) {
        ivStage.addEventListener('wheel', function (e) {
          if (!imgViewer.open) return;
          e.preventDefault();
          zoomImageView(clamp(Math.exp(-e.deltaY * 0.0018), 0.72, 1.4), e.clientX, e.clientY);
        }, { passive: false });
        ivStage.addEventListener('dblclick', function (e) { e.preventDefault(); resetImageView(); });
        let mdrag = null;
        ivStage.addEventListener('pointerdown', function (e) {
          if (!imgViewer.open || e.pointerType !== 'mouse' || e.button !== 0) return;
          e.preventDefault();
          try { ivStage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
          mdrag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: imgViewer.tx, ty: imgViewer.ty };
          ivStage.classList.add('is-dragging');
        });
        ivStage.addEventListener('pointermove', function (e) {
          if (!mdrag || e.pointerId !== mdrag.id) return;
          imgViewer.tx = mdrag.tx + (e.clientX - mdrag.x);
          imgViewer.ty = mdrag.ty + (e.clientY - mdrag.y);
          applyImageView();
        });
        const endMouseDrag = function (e) {
          if (!mdrag || (e && e.pointerId !== undefined && e.pointerId !== mdrag.id)) return;
          mdrag = null;
          ivStage.classList.remove('is-dragging');
        };
        ivStage.addEventListener('pointerup', endMouseDrag);
        ivStage.addEventListener('pointercancel', endMouseDrag);

        let tDrag = null, tPinch = null;
        const touchDist = function (a, b) { return Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1; };
        const touchMid = function (a, b) { return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
        ivStage.addEventListener('touchstart', function (e) {
          if (!imgViewer.open) return;
          if (e.touches.length === 2) {
            tDrag = null;
            const mid = touchMid(e.touches[0], e.touches[1]);
            tPinch = { dist: touchDist(e.touches[0], e.touches[1]), scale: imgViewer.scale, tx: imgViewer.tx, ty: imgViewer.ty, mx: mid.x, my: mid.y };
          } else if (e.touches.length === 1) {
            tPinch = null;
            tDrag = { x: e.touches[0].clientX, y: e.touches[0].clientY, tx: imgViewer.tx, ty: imgViewer.ty };
          }
        }, { passive: true });
        ivStage.addEventListener('touchmove', function (e) {
          if (!imgViewer.open) return;
          if (tPinch && e.touches.length >= 2) {
            e.preventDefault();
            const d = touchDist(e.touches[0], e.touches[1]);
            const mid = touchMid(e.touches[0], e.touches[1]);
            const ns = clamp(tPinch.scale * (d / tPinch.dist), imgViewer.min, imgViewer.max);
            const ratio = ns / tPinch.scale;
            imgViewer.scale = ns;
            imgViewer.tx = tPinch.tx * ratio + (mid.x - tPinch.mx);
            imgViewer.ty = tPinch.ty * ratio + (mid.y - tPinch.my);
            applyImageView();
          } else if (tDrag && e.touches.length === 1) {
            e.preventDefault();
            const t = e.touches[0];
            imgViewer.tx = tDrag.tx + (t.clientX - tDrag.x);
            imgViewer.ty = tDrag.ty + (t.clientY - tDrag.y);
            applyImageView();
          }
        }, { passive: false });
        ivStage.addEventListener('touchend', function (e) {
          if (e.touches.length === 1) {
            tPinch = null;
            tDrag = { x: e.touches[0].clientX, y: e.touches[0].clientY, tx: imgViewer.tx, ty: imgViewer.ty };
          } else if (e.touches.length === 0) {
            tPinch = null; tDrag = null;
          }
        }, { passive: true });
        ivStage.addEventListener('touchcancel', function () { tPinch = null; tDrag = null; }, { passive: true });
      }
    }
    reader.prevBtn.addEventListener('click', readerPrev);
    reader.nextBtn.addEventListener('click', readerNext);

    // 左右滑动 / 点击书本左右两侧翻页
    const area = reader.area, shell = reader.shell;
    if (area) {
      let suppressClickUntil = 0;
      let touch = null;
      const resetShellShift = function () { if (shell) shell.style.transform = ''; };
      const popOpen = function () { const p = $('#typePop'); return !!(p && !p.hidden); };
      area.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1 || popOpen() || document.body.classList.contains('toc-open')) { touch = null; return; }
        touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, axis: null };
      }, { passive: true });
      area.addEventListener('touchmove', function (e) {
        if (!touch || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - touch.x, dy = e.touches[0].clientY - touch.y;
        if (!touch.axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
          touch.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
        }
        if (touch.axis === 'x') {
          touch.dx = dx;
          if (shell) {
            const shift = Math.max(-46, Math.min(46, dx * 0.24));
            shell.style.transform = 'translateX(' + shift + 'px)';
          }
        }
      }, { passive: true });
      area.addEventListener('touchend', function (e) {
        if (!touch) return;
        const dx = touch.dx, axis = touch.axis;
        touch = null;
        resetShellShift();
        if (axis !== 'x' || e.changedTouches.length !== 1) return;
        const threshold = Math.max(42, Math.min(72, window.innerWidth * 0.11));
        if (Math.abs(dx) < threshold) return;
        suppressClickUntil = Date.now() + 450;
        if (dx < 0) readerNext(); else readerPrev();
      }, { passive: true });
      area.addEventListener('touchcancel', function () { touch = null; resetShellShift(); }, { passive: true });
      area.addEventListener('click', function (e) {
        if (Date.now() < suppressClickUntil) return;
        if (popOpen() || document.body.classList.contains('toc-open')) return;
        if (e.target.closest('a,button,input,select,textarea')) return;
        const sel = window.getSelection ? window.getSelection() : null;
        if (sel && String(sel).length > 0) return;
        const r = area.getBoundingClientRect();
        const x = e.clientX - r.left;
        if (x < r.width * 0.32) readerPrev();
        else if (x > r.width * 0.68) readerNext();
      });
    }
  }

  function mountReader(n, initCh, initP) {
    reader.book = n;
    reader.ch = clamp(initCh, 0, n.chapters.length - 1);
    reader.p = Math.max(0, initP || 0);
    reader.pages = 1;
    reader.token += 1;
    document.body.classList.add('reader-open');
    document.body.classList.remove('nav-open', 'toc-open', 'img-viewer-open');
    imgViewer.open = false;
    const tocItems = n.chapters.map(function (c, i) {
      return '<button type="button" class="toc-item" data-ch="' + i + '"><span class="toc-item__no">' + c.label + '</span><span class="toc-item__title">' + esc(c.title) + '</span><span class="toc-item__dot"></span></button>';
    }).join('');
    const lastOne = n.chapters.length === 1;
    app.innerHTML =
      '<div class="reader-screen" id="readerScreen">' +
        '<aside class="reader-toc" id="readerToc" aria-label="章节目录">' +
          '<div class="toc-head">' +
            '<div class="toc-toprow"><a class="toc-home" href="#/" aria-label="回到银勺小说站首页" title="回到首页"><img src="' + LOGO + '" alt="银勺小说站 Logo"></a>' +
            '<a class="toc-back" href="#/book/' + n.id + '">' + ICONS.arrowLeft + '书籍详情</a></div>' +
            '<button class="icon-btn toc-close" type="button" id="closeToc" aria-label="关闭章节目录">' + ICONS.x + '</button>' +
            '<div class="toc-book"><img src="' + n.cover + '" alt=""><div><strong>' + esc(n.title) + '</strong><span>' + esc(n.author) + ' · ' + n.status + '</span></div></div>' +
            '<div class="toc-progress"><div class="toc-progress__row"><span>阅读进度</span><b id="tocPercent">0%</b></div><div class="toc-progress__bar"><i id="tocBar"></i></div></div>' +
          '</div>' +
          '<div class="toc-label">' + (lastOne ? '正文' : '章节目录') + '<span>共 ' + n.chapters.length + ' 章</span></div>' +
          '<nav class="toc-list" id="tocList">' + tocItems + '</nav>' +
        '</aside>' +
        '<div class="toc-scrim" id="tocScrim"></div>' +
        '<button class="mobile-corner mobile-corner--reader" id="readerNavTab" type="button" aria-label="打开章节目录" aria-controls="readerToc"><span class="mobile-corner__ico">' + ICONS.menu + '</span></button>' +
        '<section class="reader-main">' +
          '<header class="reader-topbar">' +
            '<div class="top-left">' +
              '<button class="icon-btn toc-toggle" type="button" id="tocToggle" aria-label="打开章节目录">' + ICONS.menu + '</button>' +
              '<a class="reader-logo" href="#/" aria-label="回到银勺小说站首页" title="回到首页"><img src="' + LOGO + '" alt=""></a>' +
              '<a class="reader-back" href="#/book/' + n.id + '" aria-label="返回书籍详情">' + ICONS.arrowLeft + '<span>详情</span></a>' +
              '<div class="reader-book"><strong>' + esc(n.title) + '</strong><span id="topChapter">' + (n.chapters[reader.ch].preface ? '序章 · 前言' : '第 ' + n.chapters[reader.ch].label + ' 章') + '</span></div>' +
            '</div>' +
            '<div class="top-actions">' +
              '<div class="mode-switch" role="group" aria-label="阅读版式">' +
                '<button type="button" data-mode="single">' + ICONS.single + '<span>单页</span></button>' +
                '<button type="button" data-mode="double">' + ICONS.spread + '<span>双页</span></button>' +
              '</div>' +
              '<button class="top-btn" type="button" id="typeBtn" aria-expanded="false" aria-label="排版设置">' + ICONS.type + '<span class="type-label">Aa</span></button>' +
              '<div class="type-pop" id="typePop" hidden>' +
                '<div class="type-group"><div class="type-group__head"><span>正文字号</span><b id="popFontValue">' + settings.fontSize + ' px</b></div>' +
                  '<div class="font-stepper"><button type="button" data-font-step="-1" aria-label="减小字号">A−</button><b>' + settings.fontSize + ' px</b><button type="button" data-font-step="1" aria-label="增大字号">A＋</button></div></div>' +
                '<div class="type-group"><div class="type-group__head"><span>页边距（0–80 px）</span><b id="popMarginValue">' + settings.pageMargin + ' px</b></div>' +
                  '<input class="range pop-range" id="popMarginRange" type="range" min="0" max="80" step="1" value="' + settings.pageMargin + '" aria-label="页边距，可调到 0 像素"></div>' +
                '<div class="type-group"><div class="type-group__head"><span>行距</span></div><div class="mini-options">' +
                  '<button type="button" class="mini-option" data-lh="1.65">紧凑</button><button type="button" class="mini-option" data-lh="1.9">标准</button><button type="button" class="mini-option" data-lh="2.15">宽松</button></div></div>' +
                '<div class="type-group"><div class="type-group__head"><span>粗细</span></div><div class="mini-options">' +
                  '<button type="button" class="mini-option" data-weight="regular">原字体</button><button type="button" class="mini-option" data-weight="bold">粗体</button></div></div>' +
                '<div class="type-group"><div class="type-group__head"><span>字体</span></div><div class="mini-options">' +
                  '<button type="button" class="mini-option" data-family="serif">宋体 · 书卷</button><button type="button" class="mini-option" data-family="sans">黑体 · 清爽</button></div></div>' +
                '<div class="type-group"><div class="type-group__head"><span>纸张</span></div><div class="paper-mini">' +
                  '<button type="button" data-paper="white" aria-label="素白纸张"></button><button type="button" data-paper="warm" aria-label="暖纸"></button><button type="button" data-paper="mist" aria-label="雾蓝纸张"></button></div></div>' +
              '</div>' +
            '</div>' +
          '</header>' +
          '<div class="book-area" id="bookArea">' +
            '<div class="book-shell" id="bookShell" data-spread="2" data-paper="white">' +
              '<div class="paper-bg"></div>' +
              '<div class="book-viewport" id="bookViewport"><div class="book" id="bookContent"></div></div>' +
              '<div class="page-number" id="pageNumL"></div>' +
              '<div class="page-number" id="pageNumR"></div>' +
              '<div class="end-note" id="endNote"><span>本章完</span><small></small></div>' +
            '</div>' +
          '</div>' +
          '<footer class="reader-footer">' +
            '<div class="foot-left"><span class="kbd-hint">← → 翻页</span></div>' +
            '<div class="page-nav">' +
              '<button class="turn-btn" type="button" id="prevBtn">' + ICONS.chevronLeft + '<span>上一页</span></button>' +
              '<div class="page-indicator"><b id="pageIndicator">1</b><span>/ <span id="pageTotal">1</span> 页</span></div>' +
              '<button class="turn-btn turn-btn--primary" type="button" id="nextBtn"><span>下一页</span>' + ICONS.chevronRight + '</button>' +
            '</div>' +
            '<div class="foot-right"><span>第 ' + (reader.ch + 1) + ' / ' + n.chapters.length + ' 章</span></div>' +
          '</footer>' +
          '<div class="reader-brandbar"><span>银勺小说站</span><i>·</i><span>SILVER SPOON LIBRARY</span><i>·</i><span>仅供个人阅读收藏</span></div>' +
        '</section>' +
        '<div class="img-viewer" id="imgViewer" hidden role="dialog" aria-modal="true" aria-label="插图查看与缩放">' +
          '<div class="img-viewer__bar">' +
            '<div class="img-viewer__info"><span id="imgViewerName">插图</span><b id="imgViewerZoom">100%</b></div>' +
            '<div class="img-viewer__tools">' +
              '<button type="button" id="ivZoomOut" aria-label="缩小图片" title="缩小">−</button>' +
              '<button type="button" id="ivZoomReset" aria-label="适应屏幕" title="适应屏幕">适应</button>' +
              '<button type="button" id="ivZoomIn" aria-label="放大图片" title="放大">＋</button>' +
              '<button type="button" id="ivZoomActual" aria-label="原始大小" title="原始大小 100%">1:1</button>' +
              '<button type="button" id="ivClose" aria-label="关闭图片查看" title="关闭">×</button>' +
            '</div>' +
          '</div>' +
          '<div class="img-viewer__stage" id="ivStage"><img id="ivImg" alt="" draggable="false"><div class="img-viewer__error" id="ivError" hidden><p>这张插图无法加载</p><a id="ivErrorLink" href="#" target="_blank" rel="noopener noreferrer">打开原图链接 ↗</a></div></div>' +
          '<div class="img-viewer__hint">滚轮或双指缩放 · 拖动图片平移 · 双击恢复适应</div>' +
        '</div>' +
      '</div>';

    reader.screen = $('#readerScreen');
    reader.area = $('#bookArea');
    reader.shell = $('#bookShell');
    reader.viewport = $('#bookViewport');
    reader.bookEl = $('#bookContent');
    reader.pageL = $('#pageNumL');
    reader.pageR = $('#pageNumR');
    reader.endNote = $('#endNote');
    reader.tocList = $('#tocList');
    reader.prevBtn = $('#prevBtn');
    reader.nextBtn = $('#nextBtn');
    // keep explicit title in the popover instead of the duplicated value inside the stepper
    const stepVal = reader.screen.querySelector('.font-stepper b');
    if (stepVal) stepVal.remove();
    const popHead = $('#popFontValue');
    if (popHead) {
      const stepper = reader.screen.querySelector('.font-stepper');
      if (stepper) stepper.insertBefore(popHead, stepper.children[1] || null);
    }

    bindReaderEvents();
    computeLayout();
    applyGeometry();
    syncModeUI();
    syncTypePop();
    openChapter(reader.ch, reader.p);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (reader.book === n && document.getElementById('readerScreen') && !reader.comic) relayout(true);
      });
    }
  }

  /* ---------- 远程书籍进入阅读器：先展示加载页，正文就绪后再挂载 ---------- */
  let readerLoadSeq = 0;

  function renderReaderLoading(n, msg) {
    reader.book = null;
    reader.bookEl = null;
    document.body.classList.add('reader-open');
    document.body.classList.remove('nav-open', 'toc-open', 'img-viewer-open');
    app.innerHTML = '<div class="reader-loading" role="status" aria-live="polite">' +
      '<a class="reader-loading__logo" href="#/" aria-label="回到银勺小说站首页"><img src="' + LOGO + '" alt="银勺小说站 Logo"></a>' +
      '<strong>' + esc(msg || '正在取出书页…') + '</strong>' +
      '<span>《' + esc(n.title) + '》 · ' + n.chapters.length + ' 章</span>' +
      (msg
        ? '<button class="btn btn--primary" type="button" id="readerRetry">重新加载' + ICONS.arrowRight + '</button>'
        : '<div class="reader-loading__bar"><i></i></div>') +
      '<a class="reader-loading__back" href="#/book/' + n.id + '">' + ICONS.arrowLeft + '返回书籍详情</a>' +
    '</div>';
    document.title = n.title + ' · 正在加载 · 银勺小说站';
  }

  function openReaderRoute(n, initCh, initP) {
    const seq = ++readerLoadSeq;
    if (!n._detailLoaded) {
      renderReaderLoading(n);
      ensureDetail(n).then(function () {
        if (seq !== readerLoadSeq) return;
        const cur = parseRoute();
        if (!(cur.segs[0] === 'read' && Number(cur.segs[1]) === n.id)) return;
        openReaderRoute(n, initCh, initP);
      }).catch(function () {
        if (seq !== readerLoadSeq) return;
        renderReaderLoading(n, '书页没能取出来');
        const retry = $('#readerRetry');
        if (retry) retry.addEventListener('click', function () { openReaderRoute(n, initCh, initP); });
      });
      return;
    }
    initCh = clamp(initCh, 0, n.chapters.length - 1);
    if (!n.remote || n._bodyLoaded) {
      mountReader(n, initCh, initP);
      return;
    }
    renderReaderLoading(n);
    loadBookBody(n).then(function () {
      if (seq !== readerLoadSeq) return;
      const cur = parseRoute();
      if (!(cur.segs[0] === 'read' && Number(cur.segs[1]) === n.id)) return;
      mountReader(n, initCh, initP);
    }).catch(function () {
      if (seq !== readerLoadSeq) return;
      renderReaderLoading(n, '书页没能取出来');
      const retry = $('#readerRetry');
      if (retry) retry.addEventListener('click', function () { openReaderRoute(n, initCh, initP); });
    });
  }

  /* ---------- 跳跃小游戏（平面卷轴） ---------- */
  const JUMP_BEST_LS = 'silver_spoon_jump_best_v1';
  const JUMP_BPM = 70;
  const JUMP_BEAT = 60 / JUMP_BPM; // 70 BPM = 0.857143 秒一拍
  const JUMP_HEIGHT = 240; // 脚底离地最大高度（像素）
  const JUMP_GRAVITY = 2600;
  const JUMP_VELOCITY = Math.sqrt(2 * JUMP_GRAVITY * JUMP_HEIGHT);
  const JUMP_MAX_OBSTACLE = Math.floor(JUMP_HEIGHT * 0.55); // 最高障碍 132px，严格低于跳跃高度
  let jumpGame = null;

  function jumpCharacters() {
    return CHARACTER_TAGS.filter(function (t) { return !!AVATARS[t.name]; }).slice(0, 10).map(function (t) {
      return { name: t.name, url: AVATARS[t.name] };
    });
  }

  // 随机背景与障碍统一做内容安全过滤：排除 sex / gore / 成人评级及中文对应标签、标题与简介
  function jumpSafeBook(n) {
    if (!n) return false;
    const tags = (n.tags || n.tg || []).join(' ');
    if (/sex|gore|nsfw|mature|restricted|explicit|porn|erotic|血腥|色情|性暗示|性爱|性虐|成人|r18/i.test(tags)) return false;
    const text = [n.title || n.t || '', n.en || n.e || '', n.rawTitle || n.r || '', n.summary || n.sm || ''].join(' ');
    return !/sex|gore|nsfw|porn|erotic|血腥|色情|性爱|性交|性教育|性暗示|性虐|强奸|猥亵|r18/i.test(text);
  }
  let jumpObstaclePoolCache = null;
  function jumpObstaclePool() {
    if (jumpObstaclePoolCache) return jumpObstaclePoolCache;
    const base = NOVELS.length ? NOVELS : ALL_BOOKS;
    const safe = base.filter(function (n) { return jumpSafeBook(n) && !!n.cover && n.cover.indexOf('placeholder.webp') === -1; });
    jumpObstaclePoolCache = safe.length ? safe : base;
    return jumpObstaclePoolCache;
  }
  function jumpRandomBook(excludeId) {
    const pool = jumpObstaclePool();
    let n = pool[Math.floor(Math.random() * pool.length)];
    for (let i = 0; i < 6 && excludeId && n.id === excludeId && pool.length > 1; i++) n = pool[Math.floor(Math.random() * pool.length)];
    return n;
  }

  function stopJumpGame() {
    if (jumpGame) {
      if (jumpGame.raf) cancelAnimationFrame(jumpGame.raf);
      if (jumpGame.audio) { try { jumpGame.audio.pause(); jumpGame.audio.currentTime = 0; } catch (e) { /* ignore */ } }
      if (jumpGame.cleanup) { try { jumpGame.cleanup(); } catch (e) { /* ignore */ } }
      jumpGame = null;
    }
    try { delete window.__JUMP_DEBUG__; } catch (e) { /* ignore */ }
    document.body.classList.remove('jump-open');
  }

  function jumpBackgroundData() {
    // 每次生成背景时都从全站作品（主站 + 待翻译）重新洗牌，随机挑选不重复的一批小说
    const source = (ALL_BOOKS.length ? ALL_BOOKS : NOVELS).filter(function (n) {
      return !!n.cover && n.cover.indexOf('placeholder.webp') === -1 && jumpSafeBook(n);
    });
    const pool = source.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    const smallScreen = window.innerWidth < 640;
    const count = Math.min(smallScreen ? 12 : 18, pool.length);
    const picked = pool.slice(0, count);
    const cards = picked.map(function (n) {
      const delay = (-(Math.random() * JUMP_BEAT)).toFixed(3);
      const code = n.code || String(n.id);
      return '<div class="jump-bg-card" style="--delay:' + delay + 's;">' +
        '<em class="jump-bg-card__no">NO. ' + esc(code) + '</em>' +
        '<div class="jump-bg-card__cover"><img src="' + n.cover + '" alt="" decoding="async" draggable="false"></div>' +
        '<b>' + esc(n.title) + '</b><small>' + esc(n.author || '') + '</small></div>';
    }).join('');
    const setHTML = '<div class="jump-bg-set">' + cards + '</div>';
    return {
      count: count,
      html: setHTML + setHTML + setHTML,
      ids: picked.map(function (n) { return n.id; }),
      codes: picked.map(function (n) { return n.code || String(n.id); }),
      poolSize: source.length
    };
  }

  function renderJumpGame() {
    stopJumpGame();
    const cast = jumpCharacters();
    let bgData = jumpBackgroundData();
    let bgCount = bgData.count;
    const bgHTML = '<div class="jump-bg-row"><div class="jump-bg-track" id="jumpBgTrack">' + bgData.html + '</div></div>';
    const best = Math.max(0, parseInt(readLS(JUMP_BEST_LS, 0), 10) || 0);
    const page = document.createElement('div');
    page.className = 'jump-page';
    page.id = 'jumpPage';
    page.style.setProperty('--beat', JUMP_BEAT.toFixed(6) + 's');
    page.innerHTML =
      '<div class="jump-bg" id="jumpBg" aria-hidden="true">' + bgHTML + '</div>' +
      '<header class="jump-hud">' +
        '<a class="jump-back" href="#/settings">' + ICONS.arrowLeft + '返回设置</a>' +
        '<div class="jump-title"><b>跳跃小游戏</b><span>ENV - DARKAS · 70 BPM</span></div>' +
        '<div class="jump-score"><span class="jump-pill">跳过<b id="jumpScore">0</b></span><span class="jump-pill">最佳<b id="jumpBest">' + best + '</b></span></div>' +
      '</header>' +
      '<div class="jump-stage" id="jumpStage" aria-label="跳跃小游戏舞台">' +
        '<div class="jump-ground" id="jumpGround"></div>' +
        '<div class="jump-obstacles" id="jumpObstacles"></div>' +
        '<div class="jump-player" id="jumpPlayer"><img id="jumpPlayerImg" src="" alt="" draggable="false"></div>' +
      '</div>' +
      '<div class="jump-overlay" id="jumpOverlay" role="dialog" aria-modal="true" aria-labelledby="jumpOverlayTitle">' +
        '<div class="jump-panel">' +
          '<div class="jump-panel__kicker" id="jumpOverlayKicker">SIDE-SCROLL JUMP · 70 BPM</div>' +
          '<h2 id="jumpOverlayTitle">跳跃小游戏</h2>' +
          '<div class="jump-panel__char"><img id="jumpOverlayCharImg" src="" alt="" draggable="false"><div>本轮角色<b id="jumpOverlayCharName"></b></div></div>' +
          '<p id="jumpOverlayText">按 空格 / ↑ 或点击屏幕起跳，越过随机小说封面障碍。</p>' +
          '<button class="btn btn--primary" type="button" id="jumpStartBtn">开始游戏' + ICONS.arrowRight + '</button>' +
          '<div class="jump-panel__music">♪ EnV - Darkas</div>' +
        '</div>' +
      '</div>' +
      '<audio id="jumpMusic" src="06_%E9%9F%B3%E9%A2%91/Env%20-%20Darkas.mp3" loop preload="auto"></audio>';
    app.innerHTML = '';
    app.appendChild(page);
    document.title = '跳跃小游戏 · 银勺小说站';
    document.body.classList.add('jump-open');

    const overlay = $('#jumpOverlay'), stage = $('#jumpStage'), playerEl = $('#jumpPlayer'), playerImg = $('#jumpPlayerImg');
    const obstaclesEl = $('#jumpObstacles'), groundEl = $('#jumpGround'), scoreEl = $('#jumpScore'), bestEl = $('#jumpBest');
    const audio = $('#jumpMusic'), overlayImg = $('#jumpOverlayCharImg'), overlayName = $('#jumpOverlayCharName');
    const overlayTitle = $('#jumpOverlayTitle'), overlayText = $('#jumpOverlayText'), overlayKicker = $('#jumpOverlayKicker'), startBtn = $('#jumpStartBtn');
    const bgTrack = $('#jumpBgTrack');
    let bgSet = bgTrack.querySelector('.jump-bg-set');
    let bgRebuilds = 0;
    audio.loop = true;
    audio.volume = 0.85;
    const state = {
      phase: 'ready', running: false, score: 0, best: best, speed: 320, elapsed: 0,
      playerX: 90, jumpY: 0, vy: 0, onGround: true,
      obstacles: [], spawnIn: 1.15, lastBookId: 0, runSeq: 0, spawnPending: false,
      stageW: window.innerWidth, stageH: window.innerHeight, groundH: 86, distance: 0, lastTs: 0, char: null,
      bgOffset: 0, bgSpeed: 56, bgSetW: 0
    };
    function playMusic() {
      try {
        if (audio.paused) { const p = audio.play(); if (p && p.catch) p.catch(function () { /* 等用户手势再播放 */ }); }
      } catch (e) { /* ignore */ }
    }
    function setCharacter(ch) {
      state.char = ch;
      playerImg.src = ch.url; playerImg.alt = ch.name;
      overlayImg.src = ch.url; overlayImg.alt = ch.name + ' 头像';
      overlayName.textContent = ch.name;
    }
    function pickCharacter() {
      const ch = cast[Math.floor(Math.random() * cast.length)];
      setCharacter(ch);
      return ch;
    }
    function measureBackground() {
      state.bgSetW = bgSet ? bgSet.getBoundingClientRect().width : 0;
    }
    function rebuildBackground() {
      bgData = jumpBackgroundData();
      bgTrack.innerHTML = bgData.html;
      bgSet = bgTrack.querySelector('.jump-bg-set');
      bgCount = bgData.count;
      bgRebuilds++;
      state.bgOffset = 0;
      measureBackground();
      updateBackground(0);
      if (window.__JUMP_DEBUG__) {
        window.__JUMP_DEBUG__.bgCount = bgData.count;
        window.__JUMP_DEBUG__.bgNovelIds = bgData.ids.slice();
        window.__JUMP_DEBUG__.bgCodes = bgData.codes.slice();
        window.__JUMP_DEBUG__.bgRebuilds = bgRebuilds;
      }
    }
    function updateBackground(dt) {
      // 背景与障碍同为卷轴移动，但速度只有障碍的约 27%，形成慢速视差；非游戏中也缓慢横移
      const target = state.running ? Math.max(64, state.speed * 0.27) : 56;
      state.bgSpeed = target;
      if (state.bgSetW > 0) {
        state.bgOffset = (state.bgOffset + target * dt) % state.bgSetW;
        if (state.bgOffset < 0) state.bgOffset += state.bgSetW;
      }
      bgTrack.style.transform = 'translate3d(' + (-state.bgOffset).toFixed(1) + 'px,0,0)';
    }
    function measureStage() {
      state.stageW = stage.clientWidth || window.innerWidth;
      state.stageH = stage.clientHeight || window.innerHeight;
      state.groundH = groundEl.offsetHeight || 86;
      state.playerX = clamp(Math.round(state.stageW * 0.14), 58, 170);
      measureBackground();
      renderPlayer();
    }
    function renderPlayer() {
      const half = (playerEl.offsetWidth || 74) / 2;
      playerEl.style.transform = 'translate3d(' + (state.playerX - half).toFixed(1) + 'px,' + (-state.jumpY).toFixed(1) + 'px,0)';
    }
    function showReadyOverlay() {
      overlay.hidden = false;
      overlayKicker.textContent = 'SIDE-SCROLL JUMP · 70 BPM';
      overlayTitle.textContent = '跳跃小游戏';
      overlayText.textContent = '按 空格 / ↑ 或点击屏幕起跳，越过随机小说封面障碍。';
      startBtn.innerHTML = '开始游戏' + ICONS.arrowRight;
    }
    function showOverOverlay() {
      overlay.hidden = false;
      overlayKicker.textContent = 'GAME OVER · 70 BPM';
      overlayTitle.textContent = '撞到书啦';
      overlayText.textContent = '这一轮跳过了 ' + state.score + ' 本小说封面。' +
        (state.score >= state.best && state.score > 0 ? '刷新最佳纪录！' : '最佳纪录：' + state.best + ' 本');
      startBtn.innerHTML = '再来一次' + ICONS.arrowRight;
    }
    function clearObstacles() {
      obstaclesEl.innerHTML = '';
      state.obstacles = [];
    }
    function startRun(isRetry) {
      if (isRetry) {
        pickCharacter();
        rebuildBackground();
      }
      clearObstacles();
      state.runSeq++;
      state.spawnPending = false;
      state.phase = 'running';
      state.running = true;
      state.score = 0;
      state.speed = 320;
      state.elapsed = 0;
      state.jumpY = 0;
      state.vy = 0;
      state.onGround = true;
      state.spawnIn = 1.12;
      state.lastBookId = 0;
      state.distance = 0;
      state.lastTs = performance.now();
      scoreEl.textContent = '0';
      overlay.hidden = true;
      playerEl.classList.remove('is-air');
      measureStage();
      playMusic();
      if (window.__JUMP_DEBUG__) window.__JUMP_DEBUG__.runs = (window.__JUMP_DEBUG__.runs || 0) + 1;
    }
    function endRun() {
      state.running = false;
      state.phase = 'over';
      state.vy = 0;
      state.jumpY = 0;
      state.onGround = true;
      playerEl.classList.remove('is-air');
      renderPlayer();
      if (state.score > state.best) {
        state.best = state.score;
        writeLS(JUMP_BEST_LS, state.best);
        bestEl.textContent = String(state.best);
      }
      showOverOverlay();
      if (window.__JUMP_DEBUG__) window.__JUMP_DEBUG__.gamesOver = (window.__JUMP_DEBUG__.gamesOver || 0) + 1;
    }
    function doJump() {
      if (state.phase === 'ready') { startRun(false); return; }
      if (state.phase === 'over') { startRun(true); return; }
      if (!state.running || !state.onGround) return;
      state.vy = JUMP_VELOCITY;
      state.onGround = false;
      playerEl.classList.add('is-air');
      playMusic();
    }
    // 按封面头图本身宽高比生成障碍（竖图成竖块、横图成横块），同时保证最高/最宽组合仍可跳过
    function jumpObstacleSize(aspect) {
      const ar = clamp(aspect || 0.78, 0.55, 3.2);
      function maxWFor(height) {
        const tAbove = 2 * Math.sqrt(Math.max(0.002, 2 * (JUMP_HEIGHT - height) / JUMP_GRAVITY));
        return Math.max(46, 320 * Math.max(0.08, tAbove - 0.11) - 38);
      }
      let h = Math.round(48 + Math.random() * (JUMP_MAX_OBSTACLE - 48));
      let w = h * ar;
      const cap1 = maxWFor(h);
      if (w > cap1) { w = cap1; h = Math.round(w / ar); }
      if (h < 38) { h = 38; w = h * ar; }
      if (h > JUMP_MAX_OBSTACLE) { h = JUMP_MAX_OBSTACLE; w = h * ar; }
      if (w > 176) { w = 176; h = Math.round(w / ar); }
      const cap2 = maxWFor(clamp(h, 38, JUMP_MAX_OBSTACLE));
      if (w > cap2) { w = cap2; h = Math.round(w / ar); }
      h = clamp(Math.round(h), 36, JUMP_MAX_OBSTACLE);
      w = Math.max(24, Math.round(w));
      return { w: w, h: h, ar: ar };
    }
    function addObstacle(book, size, natW, natH) {
      const el = document.createElement('div');
      el.className = 'jump-obstacle';
      el.style.width = size.w + 'px';
      el.style.height = size.h + 'px';
      const img = document.createElement('img');
      img.src = book.cover;
      img.alt = '';
      img.draggable = false;
      el.appendChild(img);
      const ob = {
        el: el, x: state.stageW + 30, w: size.w, h: size.h, ar: size.ar, natW: natW, natH: natH,
        passed: false, bookId: book.id, bookCode: book.code || String(book.id), bookTitle: book.title
      };
      el.style.transform = 'translate3d(' + ob.x.toFixed(1) + 'px,0,0)';
      obstaclesEl.appendChild(el);
      state.obstacles.push(ob);
      if (window.__JUMP_DEBUG__) {
        window.__JUMP_DEBUG__.obstaclesSpawned = (window.__JUMP_DEBUG__.obstaclesSpawned || 0) + 1;
        window.__JUMP_DEBUG__.maxObstacleHeight = Math.max(window.__JUMP_DEBUG__.maxObstacleHeight || 0, size.h);
        if (!window.__JUMP_DEBUG__.obstacleLog) window.__JUMP_DEBUG__.obstacleLog = [];
        window.__JUMP_DEBUG__.obstacleLog.push({ w: size.w, h: size.h, ar: size.ar, natW: natW, natH: natH, code: ob.bookCode, title: book.title });
      }
    }
    function spawnObstacle() {
      if (state.spawnPending) return;
      const book = jumpRandomBook(state.lastBookId);
      state.lastBookId = book.id;
      const seq = state.runSeq;
      let settled = false;
      const probe = new Image();
      const finish = function (natW, natH) {
        if (settled) return;
        settled = true;
        if (seq !== state.runSeq || !state.running) return;
        state.spawnPending = false;
        const valid = natW > 0 && natH > 0;
        const size = jumpObstacleSize(valid ? natW / natH : 0.78);
        addObstacle(book, size, valid ? natW : 0, valid ? natH : 0);
        state.spawnIn = 1.05 + Math.random() * 0.62;
      };
      probe.onload = function () { finish(probe.naturalWidth, probe.naturalHeight); };
      probe.onerror = function () { finish(0, 0); };
      probe.src = book.cover;
      if (probe.complete && probe.naturalWidth > 0) finish(probe.naturalWidth, probe.naturalHeight);
      if (!settled) {
        state.spawnPending = true;
        setTimeout(function () { finish(probe.naturalWidth, probe.naturalHeight); }, 1200);
      }
    }
    function update(dt) {
      if (!state.running) return;
      const speed = state.speed;
      state.elapsed += dt;
      state.speed = Math.min(470, state.speed + dt * 5.2);
      state.distance += speed * dt;
      groundEl.style.backgroundPositionX = (-state.distance * 0.55).toFixed(1) + 'px';
      if (!state.onGround) {
        state.vy -= JUMP_GRAVITY * dt;
        state.jumpY += state.vy * dt;
        if (state.jumpY <= 0) {
          state.jumpY = 0;
          state.vy = 0;
          state.onGround = true;
          playerEl.classList.remove('is-air');
        }
      }
      state.spawnIn -= dt;
      if (state.spawnIn <= 0 && !state.spawnPending) {
        spawnObstacle();
        if (!state.spawnPending) state.spawnIn = 1.05 + Math.random() * 0.62;
      }
      const playerHalf = 17;
      const playerLeft = state.playerX - playerHalf;
      const playerRight = state.playerX + playerHalf;
      for (let i = state.obstacles.length - 1; i >= 0; i--) {
        const ob = state.obstacles[i];
        ob.x -= speed * dt;
        ob.el.style.transform = 'translate3d(' + ob.x.toFixed(1) + 'px,0,0)';
        if (!ob.passed && ob.x + ob.w < state.playerX - 22) {
          ob.passed = true;
          state.score++;
          scoreEl.textContent = String(state.score);
        }
        if (ob.x < playerRight && ob.x + ob.w > playerLeft && state.jumpY < ob.h - 2) {
          endRun();
          return;
        }
        if (ob.x + ob.w < -60) {
          if (ob.el.parentNode) ob.el.parentNode.removeChild(ob.el);
          state.obstacles.splice(i, 1);
        }
      }
      renderPlayer();
    }
    function onKeyDown(e) {
      if (e.repeat) return;
      const k = e.key;
      if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W') {
        e.preventDefault();
        doJump();
      } else if (k === 'Escape') {
        e.preventDefault();
        location.hash = '#/settings';
      }
    }
    function onResize() {
      measureStage();
      state.obstacles.forEach(function (ob) { ob.el.style.transform = 'translate3d(' + ob.x.toFixed(1) + 'px,0,0)'; });
    }
    function onOverlayDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      doJump();
    }
    function onStageDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      doJump();
    }
    overlay.addEventListener('pointerdown', onOverlayDown);
    stage.addEventListener('pointerdown', onStageDown);
    startBtn.addEventListener('click', function (e) {
      e.preventDefault();
      if (state.phase === 'ready') startRun(false);
      else if (state.phase === 'over') startRun(true);
    });
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);

    pickCharacter();
    measureStage();
    showReadyOverlay();
    window.__JUMP_DEBUG__ = {
      bpm: JUMP_BPM, beat: JUMP_BEAT, jumpHeight: JUMP_HEIGHT, gravity: JUMP_GRAVITY, maxObstacleLimit: JUMP_MAX_OBSTACLE,
      maxObstacleHeight: 0, obstaclesSpawned: 0, runs: 0, gamesOver: 0,
      characters: cast.slice(), bgCount: bgCount, bgSets: 3, bgMode: 'row-parallax', bgRebuilds: 0,
      bgPoolSize: bgData.poolSize, obstaclePoolSize: jumpObstaclePool().length,
      state: state, obstacleLog: [],
      audioSrc: audio.getAttribute('src'), bgNovelIds: bgData.ids.slice(), bgCodes: bgData.codes.slice()
    };
    playMusic();
    let last = performance.now();
    function frame(now) {
      if (!jumpGame) return;
      const dt = clamp((now - last) / 1000, 0.001, 0.034);
      last = now;
      updateBackground(dt);
      update(dt);
      jumpGame.raf = requestAnimationFrame(frame);
    }
    jumpGame = {
      raf: requestAnimationFrame(frame), audio: audio,
      cleanup: function () {
        document.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('resize', onResize);
      }
    };
  }

  /* ---------- routing ---------- */
  function parseRoute() {
    const raw = (location.hash || '#/').slice(1) || '/';
    const idx = raw.indexOf('?');
    const pathPart = idx >= 0 ? raw.slice(0, idx) : raw;
    const queryPart = idx >= 0 ? raw.slice(idx + 1) : '';
    const segs = pathPart.split('/').filter(Boolean).map(function (s) {
      try { return decodeURIComponent(s); } catch (e) { return s; }
    });
    const q = {};
    queryPart.split('&').forEach(function (pair) {
      if (!pair) return;
      const kv = pair.split('=');
      try { q[decodeURIComponent(kv[0])] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' ')); } catch (e) { /* ignore */ }
    });
    return { segs: segs, q: q };
  }

  function renderSensitiveGate(n, tag) {
    const isSex = tag === 'sex';
    const content = '<div class="page page--sensitive-gate"><div class="empty sensitive-gate">' +
      '<span class="empty__ico">' + ICONS.bookOpen + '</span>' +
      '<h3>《' + esc(n.title) + '》已默认隐藏</h3>' +
      '<p>这部作品带有「' + esc(tag) + '」标签，默认不会显示封面、简介与正文。' +
        (isSex ? '只有前往「设置 → 内容显示」开启「显示 sex 标签作品」后，才可查看与阅读。' : '只有前往「设置 → 内容显示」开启「显示 gore 标签作品」后，才可查看与阅读。') +
      '</p>' +
      '<div class="sensitive-gate__actions">' +
        '<a class="btn btn--primary" href="#/settings">前往设置' + ICONS.arrowRight + '</a>' +
        '<a class="btn btn--ghost" href="#/">回到银勺藏书阁</a>' +
      '</div>' +
    '</div></div>';
    app.innerHTML = shellHTML('yinshao', content);
    document.title = '内容已隐藏 · 银勺小说站';
  }

  function renderRoute() {
    const r = parseRoute();
    const first = r.segs[0] || '';
    stopJumpGame();
    document.body.classList.remove('nav-open');
    if (first !== 'read') {
      closeAgeGate();
      readerLoadSeq += 1;
      document.body.classList.remove('reader-open', 'toc-open', 'img-viewer-open');
      imgViewer.open = false;
      clearTimeout(marginRelayoutTimer);
      reader.book = null;
      reader.bookEl = null;
      window.scrollTo(0, 0);
      resetViewportScale(true);
    }
    if (!first) { renderHome('all'); return; }
    if (first === 'pending' && r.segs.length === 1) { renderPending(); return; }
    if (first === 'characters' && r.segs.length === 1) { renderCharacters(); return; }
    if (first === 'zhuyu' && r.segs.length === 1) { location.replace('#/characters'); return; }
    if (first === 'book' && r.segs[1]) {
      const n = BOOK.get(Number(r.segs[1]));
      if (!n) { renderNotFound('这本书不在书架上', '回到藏书阁，再看看别的封面吧。'); return; }
      const hidden = sensitiveHiddenTag(n);
      if (hidden) { renderSensitiveGate(n, hidden); return; }
      if (!n._detailLoaded) {
        const bookId = n.id;
        renderDetailLoading(n);
        ensureDetail(n).then(function () {
          const cur = parseRoute();
          if (cur.segs[0] === 'book' && Number(cur.segs[1]) === bookId) renderDetail(bookId);
        }).catch(function () {
          const cur = parseRoute();
          if (cur.segs[0] === 'book' && Number(cur.segs[1]) === bookId) renderDetailLoading(n, '简介与章节目录加载失败，请检查网络后重试。', true);
        });
        return;
      }
      renderDetail(n.id); return;
    }
    if (first === 'tag') {
      const name = r.segs.slice(1).join('/');
      renderTag(name); return;
    }
    if (first === 'tags' && r.segs.length === 1) { renderTagsIndex(); return; }
    if (first === 'work' && r.segs.length === 1) { renderWork(); return; }
    if (first === 'submit' && r.segs.length === 1) { renderSubmit(); return; }
    if (first === 'settings' && r.segs.length === 1) { renderSettings(); return; }
    if (first === 'jump' && r.segs.length === 1) { renderJumpGame(); return; }
    if (first === 'read' && r.segs[1]) {
      const n = BOOK.get(Number(r.segs[1]));
      if (!n) { renderNotFound('这本书不在书架上', '回到藏书阁，重新挑一本吧。'); return; }
      const hidden = sensitiveHiddenTag(n);
      if (hidden) { renderSensitiveGate(n, hidden); return; }
      const initCh = clamp(parseInt(r.q.ch || '0', 10) || 0, 0, n.chapters.length - 1);
      const initP = Math.max(0, parseInt(r.q.p || '0', 10) || 0);
      openReaderRoute(n, initCh, initP);
      return;
    }
    renderNotFound();
  }

  /* ---------- global events & init ---------- */
  let resizeTimer = null;
  function closeMobileNav() {
    document.body.classList.remove('nav-open');
    const tab = document.getElementById('mobileNavTab');
    if (tab) tab.setAttribute('aria-expanded', 'false');
  }
  function openMobileNav() {
    document.body.classList.add('nav-open');
    const tab = document.getElementById('mobileNavTab');
    if (tab) tab.setAttribute('aria-expanded', 'true');
  }

  function onWindowResize() {
    ensureScaleReset();
    if (window.innerWidth > 900) closeMobileNav();
    if (!reader.book || !document.getElementById('readerScreen')) {
      if (document.getElementById('novelGrid')) {
        clearTimeout(listResizeTimer);
        listResizeTimer = setTimeout(function () {
          if (document.getElementById('novelGrid') && !reader.book) updateList();
        }, 160);
      }
      return;
    }
    document.body.classList.remove('toc-open');
    closeTypePop();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (reader.book && document.getElementById('readerScreen')) relayout(true);
      if (imgViewer.open) resetImageView();
    }, 160);
  }

  function onKeydown(e) {
    if (!reader.book) {
      if (e.key === 'Escape' && document.body.classList.contains('nav-open')) closeMobileNav();
      return;
    }
    if (imgViewer.open) {
      if (e.key === 'Escape') { closeImageViewer(); return; }
      if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomImageView(1.25); return; }
      if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomImageView(1 / 1.25); return; }
      if (e.key === '0') { e.preventDefault(); resetImageView(); return; }
      if (e.key.indexOf('Arrow') === 0 || e.key === ' ' || e.key === 'PageDown' || e.key === 'PageUp') e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      const pop = $('#typePop');
      if (pop && !pop.hidden) closeTypePop();
      else if (document.body.classList.contains('toc-open')) document.body.classList.remove('toc-open');
      return;
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); readerNext(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); readerPrev(); }
    else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); readerNext(); }
  }

  function init() {
    saveSettings();
    window.addEventListener('hashchange', renderRoute);
    window.addEventListener('resize', onWindowResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onWindowResize);
    window.addEventListener('pageshow', function () { resetViewportScale(true); });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { resetViewportScale(true); ensureScaleReset(); onWindowResize(); }, 140);
    });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', onKeydown);
    document.addEventListener('click', function (e) {
      const pop = $('#typePop');
      if (pop && !pop.hidden && !e.target.closest('#typePop') && !e.target.closest('#typeBtn')) closeTypePop();
      // 移动端左侧抽屉：左上角小角开启，遮罩 / 关闭键 / 点击导航项关闭
      const navCorner = e.target.closest('#mobileNavTab');
      if (navCorner) { openMobileNav(); return; }
      if (e.target.closest('#navScrim') || e.target.closest('#navClose')) { closeMobileNav(); return; }
      if (e.target.closest('#siteSidebar a')) closeMobileNav();
      // Re-clicking the active nav item returns to a clean first page.
      const a = e.target.closest('a[href="#/"]');
      if (a) {
        const cur = location.hash || '#/';
        if (cur === '#/' || cur === '') { e.preventDefault(); closeMobileNav(); renderHome('all'); window.scrollTo(0, 0); resetViewportScale(true); }
      }
    });
    renderRoute();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
