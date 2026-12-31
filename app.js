/* =========================================================
   LumenMatch 루멘매치 v2.2 — 프론트 인터랙션 (Minimal / Modern Light UI)
   미디어·콘텐츠·실감영상·XR·전시·미디어아트·공간연출·팝업·AI·AX·생성형AI 통합 매칭 & 공공 평가 허브
   6대 발주처 · 10대 전문분야 · 60초 견적 · RFP 3부 · 제작사 매칭/채팅 · 공고 게시판 ·
   평가위원 원클릭 신청·증빙 묶음·인쇄/PDF · 수익·광고 모델 & 입점 문의
   외부 라이브러리 0 · localStorage 저장 · v2.1 AI 전문분야 통합(2027-01-01) → v2.2 미니멀 UI 리디자인(2027-01-01)
   ========================================================= */
(function () {
  'use strict';

  /* =========================================================
     0) 저장소 · 공통 헬퍼
     ========================================================= */
  const STORE_KEY = 'lumenmatch_state_v4';
  const defaults = {
    clientType: 'gov',
    quotes: [], requests: [], bookmarks: [], activeRequestId: null,
    ledger: [], rewards: { referral: false, review: false, profile: false },
    rfpDraft: null,
    profile: { name: '', affil: '', title: '', field: '', aiSubs: [], email: '', phone: '', edu: '', career: '', perf: '', cert: '' },
    profileSavedTs: null,
    evalApps: [], currentEvalId: null,
    chats: {},
    scenario: 'base',
    /* v2.0 */
    boardNotices: [], boardBookmarks: [], boardMineOnly: false,
    applications: [],
    evidence: { checks: {}, memos: {}, files: {} },
    inquiries: [],
    serviceRequests: []
  };
  let store = loadStore();

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const base = JSON.parse(JSON.stringify(defaults));
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      const s = Object.assign(base, parsed);
      s.profile = Object.assign({}, defaults.profile, parsed.profile || {});
      if (!Array.isArray(s.profile.aiSubs)) s.profile.aiSubs = [];
      if (!Array.isArray(s.evalApps)) s.evalApps = [];
      if (!Array.isArray(s.boardNotices)) s.boardNotices = [];
      if (!Array.isArray(s.boardBookmarks)) s.boardBookmarks = [];
      if (!Array.isArray(s.applications)) s.applications = [];
      if (!Array.isArray(s.inquiries)) s.inquiries = [];
      if (!Array.isArray(s.serviceRequests)) s.serviceRequests = [];
      if (!s.evidence || typeof s.evidence !== 'object') s.evidence = { checks: {}, memos: {}, files: {} };
      s.evidence.checks = s.evidence.checks || {};
      s.evidence.memos = s.evidence.memos || {};
      s.evidence.files = s.evidence.files || {};
      if (!s.chats || typeof s.chats !== 'object') s.chats = {};
      return s;
    } catch (e) {
      return JSON.parse(JSON.stringify(defaults));
    }
  }
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* noop */ }
  }
  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e4).toString(36);
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmtNum(n) { return Number(n).toLocaleString('ko-KR'); }
  function won(man) {
    man = Math.round(man);
    if (man >= 10000) {
      const eok = Math.floor(man / 10000);
      const rest = man % 10000;
      return '₩ ' + fmtNum(eok) + '억' + (rest ? ' ' + fmtNum(rest) + '만' : '');
    }
    return '₩ ' + fmtNum(man) + '만';
  }
  function manLabel(man) {
    man = Math.round(man);
    if (man >= 10000) {
      const eok = man / 10000;
      return (Math.round(eok * 100) / 100) + '억';
    }
    return fmtNum(man) + '만';
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function nowLabel() {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function nowTime() {
    const d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function isoToday(offset) {
    const d = new Date();
    d.setDate(d.getDate() + (offset || 0));
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }
  function $(id) { return document.getElementById(id); }
  function val(id) { const el = $(id); return el ? String(el.value == null ? '' : el.value) : ''; }

  /* =========================================================
     1) 6대 발주처 — 적응형 프리셋
     ========================================================= */
  const CLIENT_TYPES = {
    gov: {
      id: 'gov', name: '관공서', icon: 'G', tag: '지자체·부처',
      desc: '지방자치단체·중앙부처 — 지방계약법·국가계약법 절차',
      contract: '협상에 의한 계약 (제안서 평가)',
      altContract: '수의계약 (2천만원 이하 추정가격)',
      docs: ['과업지시서', '제안요청서(RFP)', '기초금액 산출내역서', '제안서 평가표'],
      badge: '공공입찰 인증',
      rfpPreset: '공공 제안요청서 (협상에 의한 계약형)',
      evalWeight: '기술 80 : 가격 20',
      criteria: [['사업 이해도', 15], ['추진 전략·창의성', 20], ['수행 실적', 15], ['수행 인력·조직', 15], ['발표·질의응답', 15], ['가격 평가', 20]],
      defaultOrg: '○○특별자치시',
      tip: '추정가격 2천만원 이하 소액 사업은 수의계약(2인 이상 견적), 초과 시 협상에 의한 계약(제안서 평가)이 일반적입니다. 나라장터 공고·기초금액 산출내역서 첨부가 핵심입니다.'
    },
    pubinst: {
      id: 'pubinst', name: '공공기관', icon: 'P', tag: '공기업·준정부·출연연',
      desc: '공기업·준정부기관·출연연구기관 — 기관 계약세칙 적용',
      contract: '적격심사 / 협상에 의한 계약 (기관 내규)',
      altContract: '소액 수의계약 (기관 계약세칙)',
      docs: ['과업지시서', '제안요청서(RFP)', '적격심사 기준표', '보안서약서'],
      badge: '공공기관 납품 인증',
      rfpPreset: '공공기관 적격심사형 RFP',
      evalWeight: '기술 70 : 가격 30',
      criteria: [['사업 이해도', 10], ['추진 전략·창의성', 20], ['수행 실적', 15], ['수행 인력·조직', 10], ['발표·질의응답', 15], ['가격 평가', 30]],
      defaultOrg: '○○공공기관',
      tip: '기관 계약세칙에 따라 적격심사 또는 협상에 의한 계약을 적용합니다. 적격심사 기준표(경영·기술·가격)와 보안서약서를 사전에 준비하세요.'
    },
    related: {
      id: 'related', name: '유관기관', icon: 'R', tag: '재단·진흥원·협회',
      desc: '문화재단·진흥원·협회·지역기관 — 소액 수의계약·비교견적 중심',
      contract: '수의계약 (2천만원 이하) / 3사 비교견적',
      altContract: '소액견적 비교 (2인 이상 견적)',
      docs: ['과업지시서', '비교견적서(3개사)', '사업계획 요약', '청렴서약서'],
      badge: '유관기관 실적 인증',
      rfpPreset: '유관기관 소액과업지시서',
      evalWeight: '기술 70 : 가격 30',
      criteria: [['사업 이해도', 20], ['추진 전략·창의성', 20], ['수행 실적', 15], ['수행 인력·조직', 10], ['가격 평가', 35]],
      defaultOrg: '○○문화재단',
      tip: '2천만원 이하 사업은 2인 이상 견적(비교견적서 3개사 첨부)으로 진행하는 경우가 많습니다. 과업지시서와 사업계획 요약을 간결하게 정리하세요.'
    },
    corp: {
      id: 'corp', name: '기업체', icon: 'C', tag: '대기업·중견·스타트업·브랜드',
      desc: '대기업·중견기업·스타트업·브랜드 — 품의·NDA·구매 프로세스 및 팝업·단납기 신속 견적',
      contract: '기업 품의·NDA 후 협상 / 팝업·행사 단납기 신속 견적',
      altContract: '협력사 견적 비교 (2~3개사)',
      docs: ['견적비교표', '회사소개·포트폴리오', '비밀유지계약서(NDA)', '품의서 요약'],
      badge: '기업 NDA 인증',
      rfpPreset: '기업 품의용 제안요청서',
      evalWeight: '기술 60 : 가격 40',
      criteria: [['사업 이해도', 15], ['추진 전략·창의성', 15], ['수행 실적', 10], ['수행 인력·조직', 10], ['일정 준수', 10], ['가격 평가', 40]],
      defaultOrg: '○○주식회사',
      tip: '구매 품의에 필요한 견적비교표·품의서 요약을 먼저 만들고, NDA 체결 후 상세 자료를 공유하는 흐름이 빠릅니다. 오픈일이 정해진 팝업·행사는 일정(단납기)부터 확인하세요.'
    },
    university: {
      id: 'university', name: '대학', icon: 'U', tag: '대학·산학협력단·대학병원',
      desc: '대학·산학협력단·대학병원 — 산학협력 사업·연구용역 계약',
      contract: '산학협력단 용역계약 (협상에 의한 계약)',
      altContract: '소액 비교견적 후 수의계약',
      docs: ['과업지시서', '제안요청서(RFP)', '산학협력단 계약서', '연구비 집행계획'],
      badge: '대학 산학협력 실적 인증',
      rfpPreset: '대학·산학협력단 용역 제안요청서',
      evalWeight: '기술 80 : 가격 20',
      criteria: [['사업 이해도', 15], ['추진 전략·창의성', 20], ['수행 실적', 15], ['수행 인력·조직', 15], ['발표·질의응답', 15], ['가격 평가', 20]],
      defaultOrg: '○○대학교 산학협력단',
      tip: '대학은 산학협력단 명의로 계약하는 경우가 많아 산학협력단 계약 절차·연구비 집행 기준을 먼저 확인하세요. 정부·지자체 연구과제와 연계되면 공동연구·기술이전 조건도 함께 검토합니다.'
    },
    lab: {
      id: 'lab', name: '연구소', icon: 'L', tag: '출연연·기업부설·민간연구소',
      desc: '출연연구원·기업부설연구소·민간 연구소 — 연구용역·기술개발 계약',
      contract: '연구용역 계약 (협상에 의한 계약)',
      altContract: '공동연구·용역계약 (소액 비교견적)',
      docs: ['과업지시서', '제안요청서(RFP)', '연구개발비 산출내역', '보안성 검토서'],
      badge: '연구소 공동연구 실적 인증',
      rfpPreset: '연구용역 제안요청서',
      evalWeight: '기술 85 : 가격 15',
      criteria: [['사업 이해도', 15], ['연구·기술 역량', 25], ['수행 실적', 15], ['연구 인력·조직', 15], ['발표·질의응답', 15], ['가격 평가', 15]],
      defaultOrg: '○○연구원',
      tip: '연구소는 기술성 평가 비중이 높습니다. 유사 연구·기술개발 실적과 연구책임자 이력을 먼저 제시하고, 보안·특허 이슈가 있으면 별도 확인하세요.'
    }
  };
  function currentClient() { return CLIENT_TYPES[store.clientType] || CLIENT_TYPES.gov; }

  function renderClientUI() {
    const ct = currentClient();
    document.querySelectorAll('.client-chip').forEach((b) => {
      const on = b.dataset.client === ct.id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('cp-icon', ct.icon);
    set('cp-name', ct.name);
    set('cp-tag', ct.tag);
    set('cp-desc', ct.desc);
    set('client-contract', ct.contract);
    set('client-rfp-preset', ct.rfpPreset);
    set('client-badge-rec', ct.badge);
    set('client-docs', ct.docs.join(' · '));
    set('cp-alt', '대안 · ' + ct.altContract);
    set('cp-eval-weight', '평가 비중 · ' + ct.evalWeight);
    set('cp-tip', ct.tip);
    set('clientbar-current', ct.name + ' 모드');
    set('rfp-preset-badge', ct.rfpPreset);
    set('chat-client-pill', ct.name + ' 모드');
    const org = $('rfp-org');
    if (org) org.placeholder = '예: ' + ct.defaultOrg + ' 문화관광과';
    const qbox = $('q-client-box');
    if (qbox) {
      qbox.innerHTML = '<b>' + esc(ct.name) + ' 추천</b> · 계약 방식 <b>' + esc(ct.contract) + '</b><br>' +
        '필수 서류: ' + esc(ct.docs.join(', ')) + ' · 평가 ' + esc(ct.evalWeight) + ' · 추천 제작사 인증 <b>' + esc(ct.badge) + '</b>';
    }
  }
  function setClientType(type) {
    if (!CLIENT_TYPES[type] || store.clientType === type) return;
    store.clientType = type;
    saveStore();
    renderClientUI();
    renderQuote();
    renderMakers();
    renderSponsored();
    renderAdSlots();
    toast(CLIENT_TYPES[type].name + ' 발주처 모드로 전환했습니다.');
  }

  /* =========================================================
     2) 견적 시뮬레이터 설정 (v0.3 계승)
     ========================================================= */
  const TYPE_ICONS = { exhibition: '01', mediafacade: '02', popup: '03', kiosk: '04', event: '05', '4d': '06', signage: '07', media: '08', content: '09', spatial: '10', ai_xr: '11', ai_gen: '12', ai_agent: '13', ax_consult: '14', ai_edu: '15', live: '16', youtube: '17', webapp: '18', branding: '19' };
  const PROJECT_TYPES = {
    exhibition: {
      name: '전시관·박물관 실감 콘텐츠', short: '전시관 실감 콘텐츠', base: 4200, weeks: 10,
      tags: ['전시관', '3D', '인터랙티브'],
      note: '기본 4,200만 · 표준 10주 · 공공 사례: 부산시청 들락날락 실감형 영상 0.96억 낙찰'
    },
    mediafacade: {
      name: '미디어파사드·야간 미디어아트', short: '미디어파사드', base: 9500, weeks: 13,
      tags: ['미디어파사드', '3D', '프로젝션'],
      note: '기본 9,500만 · 표준 13주 · 공공 사례: 광주비엔날레 0.80억 / 옛 전남도청 19.5억 낙찰'
    },
    popup: {
      name: '팝업스토어·브랜드 체험 공간', short: '팝업·체험 공간', base: 3200, weeks: 6,
      tags: ['팝업', '행사', '브랜드체험'],
      note: '기본 3,200만 · 표준 6주 · 2026 상반기 팝업 2,130건(전년 동기 +44.9%) 시장'
    },
    kiosk: {
      name: '인터랙티브 키오스크·체험존', short: '인터랙티브 키오스크', base: 1200, weeks: 5,
      tags: ['인터랙티브', '키오스크'],
      note: '기본 1,200만 · 표준 5주 · 소규모 단품 콘텐츠는 크몽 미디어아트 50만~500만 수준 별도'
    },
    event: {
      name: '기업 행사·런칭쇼·컨퍼런스', short: '행사·런칭쇼', base: 2600, weeks: 5,
      tags: ['행사', '사이니지', '영상', '팝업'],
      note: '기본 2,600만 · 표준 5주 · 매치고 공개 전시·공간 영상 평균 약 900만 참고'
    },
    '4d': {
      name: '4D·시뮬레이터·특수영상', short: '4D·특수영상', base: 6200, weeks: 15,
      tags: ['4D', '특수영상', '3D'],
      note: '기본 6,200만 · 표준 15주 · 공공 사례: 국립부산과학관 4D 체험관 1.80억 낙찰'
    },
    signage: {
      name: '디지털 사이니지·상설 영상', short: '사이니지·상설 영상', base: 1400, weeks: 4,
      tags: ['사이니지', '영상'],
      note: '기본 1,400만 · 표준 4주 · 상설 매장·복도 디스플레이용 콘텐츠 기준'
    },
    media: {
      name: '영상·미디어 콘텐츠 제작', short: '영상·미디어 콘텐츠', base: 3000, weeks: 8,
      tags: ['영상', '행사', '사이니지'],
      note: '기본 3,000만 · 표준 8주 · 기관·기업 홍보영상·브랜드 필름·디지털 미디어 콘텐츠 기준'
    },
    content: {
      name: '콘텐츠 기획·IP 개발', short: '콘텐츠 기획·IP', base: 3800, weeks: 10,
      tags: ['콘텐츠', '브랜드체험', '영상'],
      note: '기본 3,800만 · 표준 10주 · 시리즈 콘텐츠·캐릭터·IP 기획 및 개발 용역 기준'
    },
    spatial: {
      name: '공간연출·전시 디자인·무대', short: '공간연출·전시 디자인', base: 3600, weeks: 9,
      tags: ['공간연출', '전시관', '조명', '행사'],
      note: '기본 3,600만 · 표준 9주 · 공간 디자인·연출·조명·목공·설치 포함 기준'
    },
    ai_xr: {
      name: 'AI·XR 인터랙티브 체험 콘텐츠', short: 'AI·XR 체험 콘텐츠', base: 5200, weeks: 12,
      tags: ['AI', 'XR', '인터랙티브', '3D'],
      note: '기본 5,200만 · 표준 12주 · AI 생성·XR 체험·실시간 인터랙티브 개발 기준'
    },
    ai_gen: {
      name: '생성형 AI 콘텐츠·영상 제작', short: '생성형 AI 콘텐츠', base: 2800, weeks: 7,
      tags: ['AI', '생성형AI', '영상'],
      note: '기본 2,800만 · 표준 7주 · 생성형 AI 기반 영상·이미지·카피·시리즈 콘텐츠 제작 기준'
    },
    ai_agent: {
      name: 'AI 에이전트·챗봇 구축', short: 'AI 에이전트 구축', base: 4500, weeks: 10,
      tags: ['AI', 'AI에이전트', '업무자동화'],
      note: '기본 4,500만 · 표준 10주 · LLM·RAG 기반 상담·민원·내부 업무 AI 에이전트 구축 기준'
    },
    ax_consult: {
      name: 'AX 전략·업무자동화 컨설팅', short: 'AX 전략·업무자동화', base: 2200, weeks: 6,
      tags: ['AI', 'AX', '업무자동화'],
      note: '기본 2,200만 · 표준 6주 · 조직 AX 로드맵·업무 진단·자동화 과제 발굴 컨설팅 기준'
    },
    ai_edu: {
      name: 'AI 교육·리터러시 프로그램', short: 'AI 교육·리터러시', base: 900, weeks: 4,
      tags: ['AI', 'AI교육'],
      note: '기본 900만 · 표준 4주 · 공무원·교원·직원 대상 생성형 AI 활용 교육·워크숍 기준'
    },
    live: {
      name: '인터넷방송·라이브 스트리밍 제작', short: '라이브 송출·웨비나', base: 1800, weeks: 5,
      tags: ['인터넷방송', '라이브', '영상', '행사'],
      note: '기본 1,800만 · 표준 5주 · 라이브 스트리밍·유튜브/치지직/SOOP 송출·웨비나·이원중계·스튜디오·OB밴·카메라 스위칭 기준'
    },
    youtube: {
      name: '유튜브·SNS 콘텐츠 제작·채널 운영', short: '유튜브·SNS 콘텐츠', base: 1500, weeks: 4,
      tags: ['유튜브', 'SNS', '영상', '콘텐츠'],
      note: '기본 1,500만 · 표준 4주 · 유튜브 롱폼·쇼츠, 인스타 릴스·틱톡, 썸네일·편집·자막·모션그래픽·브랜드 채널 운영 기준'
    },
    webapp: {
      name: '웹·앱·플랫폼 구축 (홈페이지·예약/전시 웹앱·키오스크 SW·데이터)', short: '웹·앱·플랫폼 구축', base: 4500, weeks: 10,
      tags: ['웹앱', '데이터', '인터랙티브', '콘텐츠'],
      note: '기본 4,500만 · 표준 10주 · 홈페이지·예약/전시 웹앱·키오스크 SW·데이터 시각화·API 연동 구축 기준'
    },
    branding: {
      name: '브랜딩·디자인·마케팅 캠페인 패키지 (BI/CI·그래픽·SNS 광고)', short: '브랜딩·캠페인 패키지', base: 2500, weeks: 8,
      tags: ['브랜딩', '마케팅', '콘텐츠', 'SNS'],
      note: '기본 2,500만 · 표준 8주 · BI/CI·전시 그래픽·홍보물·퍼포먼스/디지털 캠페인·SNS 광고 패키지 기준'
    }
  };

  /* AI 전문분야 세부 태그 (v2.1) */
  const AI_SUBFIELDS = ['생성형 AI', 'AI 영상·VFX', 'AI 에이전트·업무자동화', 'AX 전략·컨설팅', 'AI 교육·리터러시', 'AI 모델·데이터·SW 평가', 'AI 전시·인터랙티브'];
  /* 12대 전문분야 (v2.3 — 11 웹·앱·플랫폼·데이터, 12 브랜딩·디자인·마케팅 추가) */
  const FIELDS12 = [
    { id: 'media', name: '미디어', en: 'Media', desc: '영상·방송·디지털 미디어 콘텐츠 제작' },
    { id: 'content', name: '콘텐츠', en: 'Content', desc: '기획·IP·시리즈 콘텐츠·브랜드 스토리' },
    { id: 'immersive', name: '실감영상·XR', en: 'Immersive · XR', desc: '실감미디어·XR·몰입형 영상·4D·특수영상' },
    { id: 'exhibition', name: '전시', en: 'Exhibition', desc: '전시기획·박물관·미술관·체험관 조성' },
    { id: 'mediaart', name: '미디어아트', en: 'Media Art', desc: '미디어파사드·프로젝션 맵핑·야간 미디어아트' },
    { id: 'spatial', name: '공간연출', en: 'Spatial Design', desc: '공간 디자인·조명·무대·사이니지 연출' },
    { id: 'popup', name: '팝업', en: 'Pop-up', desc: '팝업스토어·브랜드 체험·행사·런칭쇼' },
    { id: 'ai', name: 'AI·AX·생성형AI', chip: 'AI', en: 'AI · AX · GenAI', desc: '생성형 AI·AI 영상·AI 에이전트·AX 전략·AI 교육·AI 평가', tags: AI_SUBFIELDS },
    { id: 'broadcast', name: '인터넷방송·라이브영상', chip: '인터넷방송', en: 'Live · Streaming', desc: '라이브 스트리밍·유튜브/치지직/SOOP 송출·웨비나·이원중계·스튜디오·OB밴·카메라 스위칭', tags: ['라이브 스트리밍', '유튜브·치지직·SOOP 송출', '웨비나·이원중계', '스튜디오·OB밴·스위칭'] },
    { id: 'youtube', name: '유튜브·SNS 콘텐츠 제작', chip: '유튜브·SNS', en: 'YouTube · Social', desc: '유튜브 롱폼·쇼츠·인스타 릴스·틱톡·브랜드 채널 운영·썸네일·편집·자막·모션그래픽', tags: ['유튜브 롱폼·쇼츠', '인스타 릴스·틱톡', '채널 운영·기획', '썸네일·편집·자막·모션그래픽', '크리에이터 협업'] },
    { id: 'webapp', name: '웹·앱·플랫폼·데이터', chip: '웹·앱·데이터', en: 'Web · App · Data', desc: '홈페이지·예약/전시 웹앱·키오스크 SW·데이터 시각화·API', tags: ['홈페이지·랜딩', '예약·전시 웹앱', '키오스크·현장 SW', '데이터 시각화·대시보드', 'API·백엔드 연동'] },
    { id: 'branding', name: '브랜딩·디자인·마케팅', chip: '브랜딩·마케팅', en: 'Branding · Design · Marketing', desc: 'BI/CI·전시 그래픽·홍보물·퍼포먼스/디지털 캠페인·SNS 광고', tags: ['BI·CI 브랜드 아이덴티티', '전시 그래픽·인쇄물', '홍보물·키비주얼', '퍼포먼스·디지털 캠페인', 'SNS 광고'] }
  ];
  const FIELD12_NAMES = FIELDS12.map((f) => f.name);
  function fieldChipLabel(f) { return f.chip || f.name; }
  const METHODS = {
    '2d': { name: '2D 모션그래픽', f: 1.0 },
    ai: { name: 'AI 생성·합성', f: 1.12 },
    '3d': { name: '3D·실사풍 렌더링', f: 1.3 },
    realtime: { name: '실시간 인터랙티브(엔진)', f: 1.55 },
    hybrid: { name: '하이브리드(3D+실시간)', f: 1.42 }
  };
  const INTERACTIONS = {
    none: { name: '없음 (일방향 상영)', f: 1.0 },
    touch: { name: '터치·키오스크', f: 1.12 },
    sensor: { name: '센서·모션 트래킹', f: 1.28 },
    mapping: { name: '프로젝션 맵핑', f: 1.32 },
    multi: { name: '복합 인터랙션', f: 1.45 }
  };
  const DURATIONS = {
    d1: { name: '1개월 이하 (단기 행사)', f: 1.0 },
    d3: { name: '약 3개월 (시즌 전시)', f: 1.06 },
    d6: { name: '약 6개월', f: 1.12 },
    d12: { name: '1년 이상 (상설)', f: 1.2 }
  };
  // 전국 17개 시·도 + 해외 (가격 계수 5단계 유지: 서울 1.0 / 경기·인천 1.05 / 광역시·도 1.10 / 제주 1.14 / 해외 1.20)
  const REGIONS = {
    seoul: { name: '서울', f: 1.0, group: '수도권' },
    gyeonggi: { name: '경기', f: 1.05, group: '수도권' },
    incheon: { name: '인천', f: 1.05, group: '수도권' },
    gangwon: { name: '강원', f: 1.1, group: '수도권' },
    chungbuk: { name: '충북', f: 1.1, group: '충청권' },
    chungnam: { name: '충남', f: 1.1, group: '충청권' },
    daejeon: { name: '대전', f: 1.1, group: '충청권' },
    sejong: { name: '세종', f: 1.1, group: '충청권' },
    jeonbuk: { name: '전북', f: 1.1, group: '호남권' },
    jeonnam: { name: '전남', f: 1.1, group: '호남권' },
    gwangju: { name: '광주', f: 1.1, group: '호남권' },
    gyeongbuk: { name: '경북', f: 1.1, group: '대경권' },
    daegu: { name: '대구', f: 1.1, group: '대경권' },
    gyeongnam: { name: '경남', f: 1.1, group: '동남권' },
    busan: { name: '부산', f: 1.1, group: '동남권' },
    ulsan: { name: '울산', f: 1.1, group: '동남권' },
    jeju: { name: '제주', f: 1.14, group: '제주권' },
    overseas: { name: '해외', f: 1.2, group: '해외' }
  };
  // 2단계 지역 선택: 광역 시·도(17) → 기초 시·군·구(전체 포함).
  // 전국 226개 기초자치단체 + 세종특별자치시(단일) + 제주 행정시 2개 = 229개, 빠짐없이 수록(v0.3 데이터 100% 계승).
  const SIDO_DISTRICTS = {
    seoul: ['종로구','중구','용산구','성동구','광진구','동대문구','중랑구','성북구','강북구','도봉구','노원구','은평구','서대문구','마포구','양천구','강서구','구로구','금천구','영등포구','동작구','관악구','서초구','강남구','송파구','강동구'],
    gyeonggi: ['수원시','용인시','고양시','성남시','화성시','부천시','남양주시','안산시','평택시','안양시','시흥시','파주시','김포시','의정부시','광주시','하남시','이천시','양주시','구리시','오산시','안성시','포천시','의왕시','군포시','여주시','광명시','동두천시','과천시','가평군','양평군','연천군'],
    incheon: ['중구','동구','미추홀구','연수구','남동구','부평구','계양구','서구','강화군','옹진군'],
    gangwon: ['춘천시','원주시','강릉시','동해시','태백시','속초시','삼척시','홍천군','횡성군','영월군','평창군','정선군','철원군','화천군','양구군','인제군','고성군','양양군'],
    chungbuk: ['청주시','충주시','제천시','보은군','옥천군','영동군','증평군','진천군','괴산군','음성군','단양군'],
    chungnam: ['천안시','공주시','보령시','아산시','서산시','논산시','계룡시','당진시','금산군','부여군','서천군','청양군','홍성군','예산군','태안군'],
    daejeon: ['동구','중구','서구','유성구','대덕구'],
    sejong: ['세종시'],
    jeonbuk: ['전주시','군산시','익산시','정읍시','남원시','김제시','완주군','진안군','무주군','장수군','임실군','순창군','고창군','부안군'],
    jeonnam: ['목포시','여수시','순천시','나주시','광양시','담양군','곡성군','구례군','고흥군','보성군','화순군','장흥군','강진군','해남군','영암군','무안군','함평군','영광군','장성군','완도군','진도군','신안군'],
    gwangju: ['동구','서구','남구','북구','광산구'],
    gyeongbuk: ['포항시','경주시','김천시','안동시','구미시','영주시','영천시','상주시','문경시','경산시','의성군','청송군','영양군','영덕군','청도군','고령군','성주군','칠곡군','예천군','봉화군','울진군','울릉군'],
    daegu: ['중구','동구','서구','남구','북구','수성구','달서구','달성군','군위군'],
    gyeongnam: ['창원시','진주시','통영시','사천시','김해시','밀양시','거제시','양산시','의령군','함안군','창녕군','고성군','남해군','하동군','산청군','함양군','거창군','합천군'],
    busan: ['중구','서구','동구','영도구','부산진구','동래구','남구','북구','해운대구','사하구','금정구','강서구','연제구','수영구','사상구','기장군'],
    ulsan: ['중구','남구','동구','북구','울주군'],
    jeju: ['제주시','서귀포시']
  };
  Object.keys(SIDO_DISTRICTS).forEach((k) => { if (REGIONS[k]) REGIONS[k].districts = SIDO_DISTRICTS[k]; });
  const LEGACY_REGION_INFO = {
    metro: { name: '경기·인천', f: 1.05 },
    local: { name: '지방 (광역시·도)', f: 1.1 }
  };
  function regionInfo(code) { return REGIONS[code] || LEGACY_REGION_INFO[code] || null; }
  function regionLabel(code) { const r = regionInfo(code); return r ? r.name : ''; }
  function regionFactor(code) { const r = regionInfo(code); return r ? r.f : 1.0; }
  function makerRegionCode(regionName) {
    return Object.keys(REGIONS).find((k) => REGIONS[k].name === regionName) || null;
  }
  function regionBonus(inputCode, makerRegion) {
    const mc = makerRegionCode(makerRegion);
    if (!mc) return 0;
    if (REGIONS[inputCode]) {
      if (REGIONS[inputCode].name === makerRegion) return 4;
      if (REGIONS[inputCode].group === REGIONS[mc].group) return 2;
      return 0;
    }
    if (inputCode === 'metro') return (makerRegion === '경기' || makerRegion === '인천') ? 4 : ((makerRegion === '서울' || makerRegion === '강원') ? 2 : 0);
    if (inputCode === 'local') return (makerRegion !== '서울' && makerRegion !== '경기' && makerRegion !== '인천' && makerRegion !== '제주' && makerRegion !== '해외') ? 4 : 0;
    if (inputCode === 'jeju') return makerRegion === '제주' ? 4 : 0;
    if (inputCode === 'overseas') return 0;
    return 0;
  }
  function domesticRegionNames() {
    return Object.keys(REGIONS).filter((k) => k !== 'overseas').map((k) => REGIONS[k].name);
  }
  function districtNames(regionCode) { return (REGIONS[regionCode] && REGIONS[regionCode].districts) || []; }
  function populateDistrictOptions(selectId, regionCode, keep) {
    const el = $(selectId);
    if (!el) return;
    const list = ['전체'].concat(districtNames(regionCode));
    el.innerHTML = list.map((d) => '<option value="' + esc(d) + '">' + esc(d) + '</option>').join('');
    el.value = (keep && list.indexOf(keep) >= 0) ? keep : '전체';
  }
  const URGENCY = {
    standard: { name: '표준 일정', f: 1.0 },
    fast: { name: '다소 급함 (표준의 80%)', f: 1.15 },
    rush: { name: '긴급 (표준의 65%)', f: 1.3 }
  };
  const BREAKDOWN_SOFT = [
    ['기획·연출', 15], ['콘텐츠 제작', 45], ['시스템 설계·설치', 20], ['시운전·안정화', 10], ['운영·유지보수', 10]
  ];
  const BREAKDOWN_HW = [
    ['기획·연출', 12], ['콘텐츠 제작', 32], ['시스템·장비', 30], ['설치·시운전', 13], ['운영·유지보수', 8], ['예비비', 5]
  ];

  function populateSelect(id, obj) {
    const el = $(id);
    if (!el) return;
    el.innerHTML = Object.keys(obj).map((k) => '<option value="' + k + '">' + esc(obj[k].name) + '</option>').join('');
  }

  /* ---------- 견적 입력 상태 ---------- */
  const defaultQuoteInput = {
    type: 'exhibition', area: 300, screens: 2, method: '3d', interaction: 'sensor',
    duration: 'd3', region: 'seoul', district: '전체', urgency: 'standard', hardware: false
  };
  let quoteInput = Object.assign({}, defaultQuoteInput);

  function renderTypeCards() {
    const box = $('q-type-cards');
    if (!box) return;
    box.innerHTML = Object.keys(PROJECT_TYPES).map((k) => {
      const t = PROJECT_TYPES[k];
      const on = k === quoteInput.type;
      return '<button type="button" class="choice-card' + (on ? ' active' : '') + '" data-qtype="' + k + '" aria-pressed="' + on + '">' +
        '<span class="cc-icon" aria-hidden="true">' + (TYPE_ICONS[k] || '🎨') + '</span>' +
        '<strong>' + esc(t.short) + '</strong><small>기본 ' + fmtNum(t.base) + '만 · ' + t.weeks + '주</small></button>';
    }).join('');
    box.querySelectorAll('[data-qtype]').forEach((b) => b.addEventListener('click', () => {
      quoteInput.type = b.dataset.qtype;
      renderTypeCards();
      renderQuote();
    }));
  }
  function chipHtml(obj, cur) {
    return Object.keys(obj).map((k) => {
      const on = k === cur;
      return '<button type="button" class="sel-chip' + (on ? ' active' : '') + '" data-val="' + k + '" aria-pressed="' + on + '">' + esc(obj[k].name) + '</button>';
    }).join('');
  }
  function renderChipSelects() {
    const wire = (id, obj, field) => {
      const box = $(id);
      if (!box) return;
      box.innerHTML = chipHtml(obj, quoteInput[field]);
      box.querySelectorAll('[data-val]').forEach((b) => b.addEventListener('click', () => {
        quoteInput[field] = b.dataset.val;
        renderChipSelects();
        renderQuote();
      }));
    };
    wire('q-method-chips', METHODS, 'method');
    wire('q-interaction-chips', INTERACTIONS, 'interaction');
    wire('q-duration-chips', DURATIONS, 'duration');
    wire('q-urgency-chips', URGENCY, 'urgency');
  }
  function syncQuoteControls() {
    const set = (id, v) => { const el = $(id); if (el) el.value = v; };
    set('q-area', quoteInput.area);
    set('q-screens', quoteInput.screens);
    set('q-region', quoteInput.region);
    populateDistrictOptions('q-district', quoteInput.region, quoteInput.district);
    const hw = $('q-hardware');
    if (hw) hw.checked = !!quoteInput.hardware;
    renderTypeCards();
    renderChipSelects();
    renderQuote();
  }
  function readQuoteInput() { return Object.assign({}, quoteInput); }

  function calcQuote(inp) {
    const t = PROJECT_TYPES[inp.type] || PROJECT_TYPES.exhibition;
    const area = Math.min(5000, Math.max(10, Number(inp.area) || 300));
    const screens = Math.min(6, Math.max(1, Number(inp.screens) || 1));
    const areaF = 0.6 + 0.4 * Math.sqrt(area / 200);
    const screenF = 1 + (screens - 1) * 0.12;
    const methodF = (METHODS[inp.method] || METHODS['2d']).f;
    const interF = (INTERACTIONS[inp.interaction] || INTERACTIONS.none).f;
    const durF = (DURATIONS[inp.duration] || DURATIONS.d1).f;
    const regF = regionFactor(inp.region);
    const urgF = (URGENCY[inp.urgency] || URGENCY.standard).f;
    let mid = t.base * areaF * screenF * methodF * interF * durF * regF * urgF;
    if (inp.hardware) mid = mid * 1.35;
    const low = Math.round((mid * 0.85) / 10) * 10;
    const high = Math.round((mid * 1.2) / 10) * 10;
    const midR = Math.round(mid / 10) * 10;
    const weeks = Math.max(2, Math.round(t.weeks * (0.75 + 0.25 * areaF) * (inp.urgency === 'rush' ? 0.65 : inp.urgency === 'fast' ? 0.8 : 1) + (screens - 1) * 0.4));
    const breakdown = (inp.hardware ? BREAKDOWN_HW : BREAKDOWN_SOFT).map(([label, pct]) => ({ label, pct, amount: Math.round((midR * pct) / 100) }));
    const factors = [
      ['기본', t.base], ['면적', Math.round(areaF * 100) / 100], ['화면', Math.round(screenF * 100) / 100],
      ['방식', methodF], ['인터랙션', interF], ['기간', durF], ['지역', regF], ['일정', urgF]
    ];
    return {
      type: inp.type, typeName: t.name, shortName: t.short, tags: t.tags, low, high, mid: midR, weeks, breakdown, factors,
      hardware: !!inp.hardware, area, screens,
      input: Object.assign({}, inp, { area, screens })
    };
  }

  let currentQuote = null;
  let rfpBudgetTouched = false;
  function renderQuote(res) {
    const q = res || calcQuote(readQuoteInput());
    currentQuote = q;
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('q-screens-out', q.screens + '면');
    set('q-type-hint', PROJECT_TYPES[q.type].note);
    set('q-result-type', q.shortName);
    set('q-low', won(q.low));
    set('q-high', won(q.high));
    set('q-mid', won(q.mid));
    set('q-weeks', '약 ' + q.weeks + '주');
    const bd = $('q-breakdown');
    if (bd) bd.innerHTML = q.breakdown.map((b) =>
      '<div class="bar-row"><span class="bar-label">' + esc(b.label) + '</span>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + b.pct + '%"></div></div>' +
      '<span class="bar-val">' + b.pct + '% · ' + won(b.amount) + '</span></div>'
    ).join('');
    const f = q.factors;
    const fEl = $('q-formula');
    if (fEl) fEl.innerHTML =
      '계산식: 기본 ' + fmtNum(f[0][1]) + '만 × 면적 ' + f[1][1] + ' × 화면 ' + f[2][1] + ' × 방식 ' + f[3][1] +
      ' × 인터랙션 ' + f[4][1] + ' × 기간 ' + f[5][1] + ' × 지역 ' + f[6][1] + ' × 일정 ' + f[7][1] +
      (q.hardware ? ' × 장비 포함 1.35' : '') + ' = <b>' + fmtNum(q.mid) + '만원</b> (범위 ±15~20%)';
    if (!rfpBudgetTouched) {
      const b = $('rfp-budget');
      if (b) b.value = q.high;
    }
    if (document.querySelector('.tab-panel.active') && $('tab-quote').classList.contains('active')) renderActiveRequestLight();
    return q;
  }
  function renderActiveRequestLight() { /* placeholder to keep renderQuote side-effect free when request panel hidden */ }

  function pushQuote(q) {
    store.quotes.unshift({
      id: uid('q'), ts: nowLabel(), typeName: q.typeName, shortName: q.shortName, low: q.low, high: q.high, mid: q.mid, weeks: q.weeks,
      area: q.area, screens: q.screens, input: q.input
    });
    if (store.quotes.length > 20) store.quotes = store.quotes.slice(0, 20);
    saveStore();
    renderQuoteHistory();
    updateHomeStats();
  }
  function renderQuoteHistory() {
    const box = $('quote-history');
    if (!box) return;
    const cnt = $('quote-history-count');
    if (cnt) cnt.textContent = store.quotes.length + '건';
    if (!store.quotes.length) {
      box.innerHTML = '<p class="muted">아직 계산한 견적이 없습니다. 조건을 고르고 “견적 저장”을 눌러 보세요.</p>';
      return;
    }
    box.innerHTML = store.quotes.slice(0, 8).map((q) =>
      '<div class="history-item"><span>' + esc(q.ts) + ' · <b>' + esc(q.shortName || q.typeName) + '</b> · ' +
      fmtNum(q.area) + '㎡ · ' + q.screens + '면 · ' + esc(regionLabel(q.input && q.input.region)) + ' ' + esc((q.input && q.input.district && q.input.district !== '전체') ? q.input.district : '') + ' · 약 ' + q.weeks + '주</span>' +
      '<span>' + won(q.low) + ' ~ <b>' + won(q.high) + '</b></span></div>'
    ).join('');
  }
  function resetQuote() {
    quoteInput = Object.assign({}, defaultQuoteInput);
    syncQuoteControls();
    toast('조건을 초기화했습니다.');
  }

  /* =========================================================
     3) RFP 자동 생성기 (제안요청서 · 과업지시서 · 비교견적서)
     ========================================================= */
  let currentRfpDoc = 'rfp';
  function readRfpInputs(q) {
    const ct = currentClient();
    const quote = q || calcQuote(readQuoteInput());
    const name = (val('rfp-name') || '').trim() || '실감형 콘텐츠 제작·설치 용역';
    const org = (val('rfp-org') || '').trim() || ct.defaultOrg;
    const budget = Number(val('rfp-budget')) || quote.high;
    const contact = (val('rfp-contact') || '').trim() || '담당자 미지정';
    const deadline = val('rfp-deadline') || isoToday(21);
    return { name, org, budget, contact, deadline, clientType: ct.id, quote };
  }

  function buildRfpDocs(inp) {
    const ct = CLIENT_TYPES[inp.clientType] || CLIENT_TYPES.gov;
    const q = inp.quote;
    const regName = regionLabel(q.input.region) + ((q.input.district && q.input.district !== '전체') ? ' ' + q.input.district : '');
    const methodName = METHODS[q.input.method].name;
    const interName = INTERACTIONS[q.input.interaction].name;
    const durName = DURATIONS[q.input.duration].name;
    const urgName = URGENCY[q.input.urgency].name;
    const budgetStr = fmtNum(inp.budget) + '만원 (부가세 별도)';
    const today = isoToday(0);
    const criteriaLines = ct.criteria.map((c, i) => '  ' + (i + 1) + ') ' + c[0] + ': ' + c[1] + '점').join('\n');
    const docsLines = ct.docs.map((d, i) => '  ' + (i + 1) + ') ' + d).join('\n');
    const bdLines = q.breakdown.map((b) => '  - ' + b.label + ': ' + b.pct + '% (' + won(b.amount) + ')').join('\n');

    const rfp = [
      '제안요청서 (Request for Proposal)',
      '발주처 유형: ' + ct.name + ' · 양식 프리셋: ' + ct.rfpPreset,
      '',
      '1. 사업 개요',
      '  - 사업명: ' + inp.name,
      '  - 발주기관: ' + inp.org,
      '  - 사업 유형: ' + q.typeName + ' · ' + fmtNum(q.area) + '㎡ · ' + q.screens + '면',
      '  - 제작 방식: ' + methodName + ' / 인터랙션: ' + interName,
      '  - 운영 기간: ' + durName + ' / 일정: ' + urgName,
      '  - 설치 지역: ' + regName,
      '  - 사업예산: ' + budgetStr + ' (표준견적 기준선 ' + won(q.low) + ' ~ ' + won(q.high) + ', 권장 ' + won(q.mid) + ')',
      '  - 계약 방식: ' + ct.contract + ' (대안: ' + ct.altContract + ')',
      '  - 예상 제작 기간: 약 ' + q.weeks + '주',
      '',
      '2. 추진 일정',
      '  - 공고일: ' + today,
      '  - 제안 마감일: ' + inp.deadline,
      '  - 제안 평가: 마감 후 5영업일 내',
      '  - 계약 체결: 평가 결과 통보 후 10일 내',
      '  - 과업 기간: 계약일로부터 약 ' + q.weeks + '주',
      '',
      '3. 참가 자격 및 제출 서류',
      '  - 사업자등록증을 보유한 법인 또는 개인사업자',
      '  - 최근 3년 이내 유사 미디어·콘텐츠·전시·실감영상·공간연출 수행 실적 1건 이상',
      '  - 발주처 유형 추천 인증: ' + ct.badge + ' 보유 제작사 우대',
      '  - 필수 서류:',
      docsLines,
      '  - 공통 서류: 제안서 본문, 가격제안서, 개인정보 수집·이용 동의서',
      '',
      '4. 평가 기준 (' + ct.evalWeight + ')',
      criteriaLines,
      '',
      '5. 계약 조건 및 유의사항',
      '  - 대금 지급: 선금 30% / 중도금 40% / 잔금 30% (협의 가능)',
      '  - 하자보수: 납품 완료 후 12개월 무상 유지보수',
      '  - 지식재산권: 최종 콘텐츠는 발주기관 귀속, 제작사 포트폴리오 활용은 별도 협의',
      '  - 보안: 사업 수행 중 취득한 비밀·개인정보를 제3자에게 누설하지 않음',
      '  - 담당자: ' + inp.contact,
      '  - 유의: 본 문서는 루멘매치 데모 기준으로 자동 생성된 초안이며, 실제 공고 시 기관 계약 규정·공고문을 확인해야 합니다.'
    ].join('\n');

    const scheduleLines = [
      '  - 1~2주차: 착수·기획·시나리오·스토리보드 확정',
      '  - 3~' + Math.max(3, q.weeks - 3) + '주차: 콘텐츠 제작(모델링·렌더링·인터랙션 개발)',
      '  - ' + Math.max(4, q.weeks - 2) + '~' + Math.max(5, q.weeks - 1) + '주차: 현장 설치·시운전·안정화',
      '  - ' + Math.max(5, q.weeks) + '주차: 중간·최종 검수 및 납품'
    ].join('\n');

    const task = [
      '과업지시서',
      '사업명: ' + inp.name + ' / 발주기관: ' + inp.org,
      '',
      '1. 과업 개요',
      '  - 설치 지역: ' + regName + ' · ' + fmtNum(q.area) + '㎡ · ' + q.screens + '면',
      '  - 제작 방식: ' + methodName + ' · 인터랙션: ' + interName + ' · 기간: ' + durName,
      '  - 장비 포함: ' + (q.hardware ? '포함 (프로젝터·LED·센서 등)' : '제외 (콘텐츠 제작·설치 용역 기준)'),
      '',
      '2. 과업 범위 (표준견적 항목 비중)',
      bdLines,
      '',
      '3. 산출물 목록',
      '  1) 최종 콘텐츠 마스터 파일 (해상도·코덱·프레임레이트 발주기관 협의)',
      '  2) 기획안·시나리오·스토리보드 문서',
      '  3) 시스템 구성도 및 운영·유지보수 매뉴얼',
      '  4) 장애 대응·유지보수 계획서 (하자보수 12개월)',
      '  5) 납품 확인서 및 검수 조서',
      '',
      '4. 품질·검수 기준',
      '  - 시운전 2주 이상 실시 후 발주기관 검수 (중간 1회·최종 1회)',
      '  - 수정 요청 2회 포함, 콘텐츠 재생 안정성(프레임 드롭·무응답 1% 미만)',
      '  - 현장 안전·전기·소방 관련 법령 및 발주기관 안전 지침 준수',
      '',
      '5. 일정표',
      scheduleLines,
      '',
      '6. 보안·저작권·하자보수',
      '  - 제작 과정에서 취득한 자료·개인정보는 목적 외 사용 금지',
      '  - 최종 산출물의 저작재산권은 발주기관에 귀속',
      '  - 납품 후 12개월 무상 하자보수 및 장애 대응',
      '  - 발주처 유형: ' + ct.name + ' · 필수 서류: ' + ct.docs.join(', '),
      '  - 본 과업지시서는 루멘매치 데모 기준 자동 생성 초안입니다.'
    ].join('\n');

    // 비교견적: 적합도 상위 3개사
    const ranked = MAKERS.map((m) => Object.assign({}, m, { fit: fitScore(m, q) }))
      .sort((a, b) => b.fit - a.fit || b.rating - a.rating).slice(0, 3);
    const rows = ranked.map((m, i) => {
      const p = buildProposal(m, m.fit, q, i);
      return { maker: m, fit: m.fit, price: p.price, weeks: p.weeks, note: p.note };
    });
    const prices = rows.map((r) => r.price);
    const avg = prices.reduce((s, v) => s + v, 0) / (prices.length || 1);
    const cmpLines = rows.map((r, i) =>
      '  ' + (i + 1) + ') ' + r.maker.name + ' (' + r.maker.region + ' ' + r.maker.district + ') · 적합도 ' + r.fit + '% · 제안금액 ' + won(r.price) + ' · 약 ' + r.weeks + '주 · ' + r.maker.certs.indexOf(ct.badge) >= 0 + ''
      ).join('\n');
    const compare = [
      '비교견적서 (표준견적 기준 3개사 비교)',
      '사업명: ' + inp.name + ' / 발주기관: ' + inp.org + ' / 발주처 유형: ' + ct.name,
      '조건: ' + q.typeName + ' · ' + fmtNum(q.area) + '㎡ · ' + q.screens + '면 · ' + methodName + ' · ' + interName + ' · ' + regName,
      '',
      '1. 표준견적 기준선',
      '  - 범위: ' + won(q.low) + ' ~ ' + won(q.high) + ' / 권장 중간값: ' + won(q.mid) + ' / 예상 기간: 약 ' + q.weeks + '주',
      '',
      '2. 3개사 비교',
      '  1) ' + rows[0].maker.name + ' (' + rows[0].maker.region + ' ' + rows[0].maker.district + ') · 적합도 ' + rows[0].fit + '% · 제안금액 ' + won(rows[0].price) + ' · 약 ' + rows[0].weeks + '주 · 인증: ' + rows[0].maker.certs.join(', '),
      '  2) ' + rows[1].maker.name + ' (' + rows[1].maker.region + ' ' + rows[1].maker.district + ') · 적합도 ' + rows[1].fit + '% · 제안금액 ' + won(rows[1].price) + ' · 약 ' + rows[1].weeks + '주 · 인증: ' + rows[1].maker.certs.join(', '),
      '  3) ' + rows[2].maker.name + ' (' + rows[2].maker.region + ' ' + rows[2].maker.district + ') · 적합도 ' + rows[2].fit + '% · 제안금액 ' + won(rows[2].price) + ' · 약 ' + rows[2].weeks + '주 · 인증: ' + rows[2].maker.certs.join(', '),
      '',
      '3. 요약',
      '  - 3개사 평균 제안금액: ' + won(avg),
      '  - 최저가: ' + rows.slice().sort((a, b) => a.price - b.price)[0].maker.name + ' (' + won(rows.slice().sort((a, b) => a.price - b.price)[0].price) + ')',
      '  - 최고 적합도: ' + rows[0].maker.name + ' (' + rows[0].fit + '%)',
      '  - 기준선 대비: 평균 ' + (avg > q.mid ? '+' : '−') + won(Math.abs(avg - q.mid)) + ' (' + won(q.mid) + ' 기준)',
      '',
      '4. 선정 권고',
      '  - 1순위: ' + rows[0].maker.name + ' — 적합도·금액·인증(' + ct.badge + ') 균형이 가장 우수합니다.',
      '  - 계약 방식: ' + ct.contract,
      '  - 필수 서류: ' + ct.docs.join(', '),
      '  - ※ 본 비교견적서는 데모용 가상 제작사 데이터와 표준견적 산식으로 자동 생성된 초안입니다. 실제 계약 전 견적 유효기간·세금계산서·일정을 확인하세요.'
    ].join('\n');
    return { rfp, task, compare };
  }

  function rfpWatermarkLine(exported) {
    return exported
      ? '[정식 결재용 패키지 · 루멘매치 LumenMatch ' + (store.rfpDraft && store.rfpDraft.exportedTs ? store.rfpDraft.exportedTs : nowLabel()) + ']'
      : '[초안 · 워터마크 — 정식 결재용 패키지 내보내기]';
  }
  function currentRfpText(exported) {
    const d = store.rfpDraft;
    if (!d) return '';
    const body = d.docs[currentRfpDoc] || '';
    return rfpWatermarkLine(exported) + '\n\n' + body;
  }
  function renderRfpOutput() {
    const out = $('rfp-output');
    if (!out) return;
    const d = store.rfpDraft;
    if (!d) {
      out.innerHTML = '<p class="muted">사업명과 발주기관을 입력하고 <b>기본 초안 생성</b>을 누르면 3부 문서가 만들어집니다.</p>';
      return;
    }
    const exported = !!d.exported;
    const body = d.docs[currentRfpDoc] || '';
    out.innerHTML = (exported
      ? '<span class="doc-official">정식 결재용 패키지 · ' + esc(d.exportedTs || '') + '</span>'
      : '<span class="doc-watermark">초안 · 워터마크 — 정식 결재용 패키지 내보내기</span>') +
      '<div class="doc-text" id="rfp-doc-text">' + esc(body) + '</div>';
  }
  function updateRfpExportUI() {
    const d = store.rfpDraft;
    const btn = $('btn-rfp-print');
    if (btn) btn.hidden = !(d && d.exported);
  }
  function setRfpStatus(msg, tone) {
    const el = $('rfp-export-status');
    if (!el) return;
    el.textContent = msg;
    el.style.color = tone === 'warn' ? 'var(--rose)' : (tone === 'ok' ? 'var(--mint)' : '');
    el.style.fontWeight = tone ? '700' : '';
  }
  function generateRfpDraft() {
    const q = renderQuote();
    const inputs = readRfpInputs(q);
    const docs = buildRfpDocs(inputs);
    store.rfpDraft = { id: uid('rfp'), ts: nowLabel(), inputs, docs, exported: false, exportedTs: null };
    saveStore();
    currentRfpDoc = 'rfp';
    document.querySelectorAll('#rfp-doc-tabs .doc-tab').forEach((t) => {
      const on = t.dataset.rfpDoc === 'rfp';
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderRfpOutput();
    updateRfpExportUI();
    setRfpStatus('초안 3부가 생성되었습니다. 정식 결재용 패키지로 내보낼 수 있습니다.', 'ok');
    toast('RFP 3부 초안을 생성했습니다.');
    return store.rfpDraft;
  }
  function exportRfpPackage() {
    if (!store.rfpDraft) generateRfpDraft();
    const d = store.rfpDraft;
    if (d.exported) {
      setRfpStatus('이미 정식 결재용 패키지로 내보낸 초안입니다.', 'ok');
      toast('이미 정식 패키지로 내보낸 초안입니다.');
      return;
    }
    d.exported = true;
    d.exportedTs = nowLabel();
    saveStore();
    renderRfpOutput();
    updateRfpExportUI();
    setRfpStatus('정식 결재용 패키지가 적용되었습니다. 워터마크가 제거된 3부 통합본입니다.', 'ok');
    toast('RFP 정식 패키지 적용 완료');
  }
  function buildFullRfpText() {
    const d = store.rfpDraft;
    if (!d) return '';
    const sep = '\n\n' + '='.repeat(52) + '\n\n';
    return [d.docs.rfp, d.docs.task, d.docs.compare].join(sep) + '\n\n' + rfpWatermarkLine(!!d.exported);
  }

  /* =========================================================
     5) 제작사(데모) 데이터 · 매칭 · 스폰서드 · 1:1 채팅
     ========================================================= */
  const MAKERS = [
    { id: 'm1', name: '스튜디오 루멘', region: '서울', district: '마포구', min: 5000, since: 2019, projects: 48, response: 96, responseMin: 10, reviews: 31, rating: 4.9, sponsored: true, pro: true, tags: ['미디어파사드', '전시관', '3D', '프로젝션', '영상', '콘텐츠'], badges: ['사업자 검증', '포트폴리오 검증', '표준계약 사용'], certs: ['공공입찰 인증', '공공기관 납품 인증', '기업 NDA 인증'] },
    { id: 'm2', name: '프로젝션랩', region: '서울', district: '성동구', min: 3000, since: 2018, projects: 34, response: 94, responseMin: 15, reviews: 24, rating: 4.8, sponsored: false, pro: false, tags: ['미디어파사드', '인터랙티브', '프로젝션'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공입찰 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm3', name: '모먼트 스튜디오', region: '서울', district: '강남구', min: 1500, since: 2020, projects: 62, response: 97, responseMin: 8, reviews: 38, rating: 4.8, sponsored: true, pro: true, tags: ['팝업', '행사', '브랜드체험', '콘텐츠', '공간연출'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['유관기관 실적 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm4', name: '비주얼웍스', region: '경기', district: '성남시', min: 4000, since: 2017, projects: 41, response: 92, responseMin: 20, reviews: 19, rating: 4.7, sponsored: false, pro: false, tags: ['전시관', '4D', '특수영상', '3D', 'AI', '영상'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공입찰 인증', '공공기관 납품 인증', '기업 NDA 인증'] },
    { id: 'm5', name: '인터랙트랩', region: '대전', district: '유성구', min: 1200, since: 2021, projects: 29, response: 98, responseMin: 5, reviews: 16, rating: 4.9, sponsored: false, pro: false, tags: ['인터랙티브', '키오스크', '전시관', 'XR'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공기관 납품 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm6', name: '딥스테이지', region: '부산', district: '해운대구', min: 6000, since: 2018, projects: 22, response: 90, responseMin: 25, reviews: 12, rating: 4.8, sponsored: false, pro: false, tags: ['미디어파사드', '3D', '프로젝션'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공입찰 인증', '공공기관 납품 인증'] },
    { id: 'm7', name: '파노라마랩', region: '서울', district: '송파구', min: 800, since: 2022, projects: 57, response: 95, responseMin: 10, reviews: 27, rating: 4.6, sponsored: true, pro: true, tags: ['사이니지', '행사', '영상', '팝업', '콘텐츠'], badges: ['사업자 검증'], certs: ['유관기관 실적 인증', '신속응답 인증', '기업 NDA 인증'] },
    { id: 'm8', name: '빛결 스튜디오', region: '광주', district: '동구', min: 2500, since: 2020, projects: 18, response: 93, responseMin: 18, reviews: 9, rating: 4.7, sponsored: false, pro: false, tags: ['전시관', '미디어파사드', '3D'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공입찰 인증', '유관기관 실적 인증'] },
    { id: 'm9', name: '펄스 인터랙티브', region: '서울', district: '영등포구', min: 3500, since: 2019, projects: 25, response: 95, responseMin: 12, reviews: 15, rating: 4.8, sponsored: false, pro: false, tags: ['인터랙티브', '4D', '키오스크', 'XR'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공기관 납품 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm10', name: '스페이스모먼트', region: '경기', district: '수원시', min: 1000, since: 2021, projects: 39, response: 96, responseMin: 12, reviews: 22, rating: 4.6, sponsored: false, pro: false, tags: ['팝업', '행사', '키오스크', '공간연출', '콘텐츠'], badges: ['사업자 검증'], certs: ['유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm11', name: '노바픽처스', region: '대구', district: '수성구', min: 3000, since: 2016, projects: 20, response: 89, responseMin: 30, reviews: 8, rating: 4.5, sponsored: false, pro: false, tags: ['4D', '특수영상', '사이니지'], badges: ['사업자 검증'], certs: ['공공입찰 인증', '기업 NDA 인증'] },
    { id: 'm12', name: '오션미디어', region: '제주', district: '제주시', min: 2000, since: 2020, projects: 15, response: 91, responseMin: 22, reviews: 7, rating: 4.7, sponsored: false, pro: false, tags: ['미디어파사드', '행사', '사이니지'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공기관 납품 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm13', name: '설악 비주얼랩', region: '강원', district: '춘천시', min: 2200, since: 2019, projects: 27, response: 94, responseMin: 16, reviews: 14, rating: 4.8, sponsored: false, pro: false, tags: ['미디어파사드', '전시관', '3D', '프로젝션', '공간연출', '조명'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공입찰 인증', '유관기관 실적 인증', '공공기관 납품 인증'] },
    { id: 'm14', name: '빛바다 스튜디오', region: '전남', district: '여수시', min: 2000, since: 2020, projects: 21, response: 93, responseMin: 15, reviews: 11, rating: 4.7, sponsored: false, pro: false, tags: ['미디어파사드', '전시관', '사이니지', '3D'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공입찰 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm15', name: '아우라 XR 스튜디오', region: '서울', district: '강남구', min: 3800, since: 2022, projects: 17, response: 97, responseMin: 9, reviews: 12, rating: 4.9, sponsored: false, pro: false, tags: ['XR', 'AI', '인터랙티브', '3D', '콘텐츠', '영상'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공기관 납품 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm16', name: '레이어 공간연출', region: '서울', district: '용산구', min: 2800, since: 2019, projects: 33, response: 95, responseMin: 11, reviews: 20, rating: 4.8, sponsored: false, pro: false, tags: ['공간연출', '조명', '전시관', '행사', '콘텐츠'], badges: ['사업자 검증', '표준계약 사용'], certs: ['유관기관 실적 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm17', name: '프롬프트웍스', region: '서울', district: '마포구', min: 2400, since: 2023, projects: 18, response: 97, responseMin: 7, reviews: 14, rating: 4.8, sponsored: false, pro: false, tags: ['AI', '생성형AI', 'AI교육', '콘텐츠', '영상'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공기관 납품 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm18', name: '액셀러레이트 AX', region: '서울', district: '강남구', min: 2000, since: 2021, projects: 27, response: 96, responseMin: 9, reviews: 19, rating: 4.9, sponsored: false, pro: false, tags: ['AI', 'AX', '업무자동화', 'AI에이전트', '컨설팅'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공기관 납품 인증', '유관기관 실적 인증', '기업 NDA 인증'] },
    { id: 'm19', name: '에이전틱 스튜디오', region: '경기', district: '성남시', min: 3200, since: 2022, projects: 21, response: 95, responseMin: 10, reviews: 13, rating: 4.8, sponsored: false, pro: false, tags: ['AI', 'AI에이전트', '생성형AI', 'XR', '인터랙티브'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공기관 납품 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm20', name: '라이브웍스 스튜디오', region: '서울', district: '마포구', min: 1800, since: 2019, projects: 38, response: 96, responseMin: 9, reviews: 21, rating: 4.8, sponsored: false, pro: true, tags: ['인터넷방송', '라이브', '영상', '행사', '사이니지'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['유관기관 실적 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm21', name: '온에어 미디어랩', region: '경기', district: '고양시', min: 1400, since: 2020, projects: 31, response: 95, responseMin: 12, reviews: 17, rating: 4.7, sponsored: false, pro: false, tags: ['인터넷방송', '라이브', '영상', '행사'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공기관 납품 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm22', name: '채널나인 스튜디오', region: '서울', district: '강남구', min: 1200, since: 2020, projects: 64, response: 97, responseMin: 8, reviews: 35, rating: 4.9, sponsored: false, pro: true, tags: ['유튜브', 'SNS', '영상', '콘텐츠', '모션그래픽'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['기업 NDA 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm23', name: '릴스메이커스', region: '부산', district: '수영구', min: 900, since: 2022, projects: 47, response: 96, responseMin: 10, reviews: 24, rating: 4.8, sponsored: false, pro: false, tags: ['유튜브', 'SNS', '콘텐츠', '영상'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공기관 납품 인증', '신속응답 인증'] },
    { id: 'm24', name: '코드웨이브 랩', region: '서울', district: '마포구', min: 2600, since: 2019, projects: 36, response: 96, responseMin: 9, reviews: 22, rating: 4.8, sponsored: false, pro: true, tags: ['웹앱', '데이터', '인터랙티브', '콘텐츠'], badges: ['사업자 검증', '포트폴리오 검증', '표준계약 사용'], certs: ['공공입찰 인증', '공공기관 납품 인증', '기업 NDA 인증'] },
    { id: 'm25', name: '플로우데이터 스튜디오', region: '경기', district: '성남시', min: 2200, since: 2021, projects: 29, response: 95, responseMin: 11, reviews: 17, rating: 4.7, sponsored: false, pro: false, tags: ['웹앱', '데이터', '사이니지'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공기관 납품 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm26', name: '브랜드리퍼블릭', region: '서울', district: '성동구', min: 1800, since: 2018, projects: 54, response: 95, responseMin: 10, reviews: 28, rating: 4.8, sponsored: false, pro: true, tags: ['브랜딩', '마케팅', '콘텐츠', '팝업', 'SNS'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['유관기관 실적 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm27', name: '모션브랜딩 컴퍼니', region: '부산', district: '해운대구', min: 1400, since: 2020, projects: 33, response: 94, responseMin: 14, reviews: 16, rating: 4.7, sponsored: false, pro: false, tags: ['브랜딩', '마케팅', '영상', '콘텐츠'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공기관 납품 인증', '유관기관 실적 인증', '신속응답 인증'] }
  ];
  const SPECIALTIES = ['전체', '미디어파사드', '전시관', '팝업', '인터랙티브', '4D', '키오스크', '행사', '사이니지', '영상', '콘텐츠', 'AI', '생성형AI', 'AI에이전트', 'AX', 'AI교육', 'XR', '공간연출', '인터넷방송', '라이브', '유튜브', 'SNS', '웹앱', '데이터', '브랜딩', '마케팅'];

  let filterSpecialty = '전체';
  function getActiveRequest() {
    if (!store.activeRequestId) return null;
    return store.requests.find((r) => r.id === store.activeRequestId) || null;
  }
  function fitScore(maker, q) {
    if (!q) return null;
    let score = 42;
    const overlap = maker.tags.filter((t) => q.tags.includes(t)).length;
    score += Math.min(42, overlap * 14);
    score += Math.round((maker.rating - 4.5) * 10);
    score += Math.round((maker.response - 85) / 5);
    score += regionBonus(q.input.region, maker.region);
    if (maker.min <= q.high) score += 6; else score -= 12;
    return Math.max(35, Math.min(99, score));
  }
  function initials(name) { return String(name).replace(/\s+/g, '').slice(0, 1); }

  function renderSpecialtyChips() {
    const box = $('filter-specialty');
    if (!box) return;
    box.innerHTML = SPECIALTIES.map((s) =>
      '<button type="button" class="filter-chip' + (s === filterSpecialty ? ' active' : '') + '" data-specialty="' + esc(s) + '">' + esc(s) + '</button>'
    ).join('');
    box.querySelectorAll('#filter-specialty .filter-chip, .filter-chip').forEach((btn) => {
      if (!btn.dataset.specialty) return;
      btn.addEventListener('click', () => { filterSpecialty = btn.dataset.specialty; renderSpecialtyChips(); renderMakers(); });
    });
  }
  function renderRegionOptions() {
    const sel = $('filter-region');
    if (!sel) return;
    const regions = ['전체'].concat(domesticRegionNames());
    sel.innerHTML = regions.map((r) => '<option value="' + esc(r) + '">' + (r === '전체' ? '지역 전체' : esc(r)) + '</option>').join('');
    populateDistrictOptions('filter-district', 'all', null);
  }
  function onFilterRegionChange() {
    const sel = $('filter-region');
    const code = Object.keys(REGIONS).find((k) => REGIONS[k].name === sel.value) || 'all';
    populateDistrictOptions('filter-district', code, null);
    renderMakers();
  }

  function certBadgesHtml(m, ct, q) {
    const list = m.certs || [];
    const out = list.map((c) => {
      const rec = c === ct.badge;
      return '<span class="verify-badge' + (rec ? ' rec' : '') + '">' + (rec ? '★ ' : '✓ ') + esc(c) + (rec ? ' · 추천' : '') + '</span>';
    }).join('');
    return out;
  }
  function makerCardHtml(m, q, ct, opts) {
    opts = opts || {};
    const fitHtml = m.fit != null ? '<span class="fit-badge">적합도 ' + m.fit + '%</span>' : '<span class="fit-badge">★ ' + m.rating.toFixed(1) + '</span>';
    const sponsorTop = opts.sponsored
      ? '<div class="sc-top"><span class="sponsored-badge">스폰서드</span><span class="pill amber">AD</span><span class="ad-disclosure">제작사 네이티브 광고 · 추천 슬롯</span></div>'
      : '';
    const proBadge = m.pro ? ' <span class="pro-badge" title="제작사 Pro 인증">PRO</span>' : '';
    return '<article class="maker-card' + (opts.sponsored ? ' sponsored-card' : '') + '" data-maker-id="' + m.id + '">' +
      sponsorTop +
      '<div class="maker-top"><span class="maker-avatar" aria-hidden="true">' + esc(initials(m.name)) + '</span>' +
      '<div class="maker-id"><h3 class="maker-name">' + esc(m.name) + proBadge + '</h3><span class="maker-region">' + esc(m.region) + ' ' + esc(m.district) + ' · ' + m.since + '년 활동 · ★ ' + m.rating.toFixed(1) + ' (' + m.reviews + ')</span></div>' + fitHtml + '</div>' +
      '<div class="tag-row">' + m.tags.map((t) => '<span class="tag' + (q && q.tags.includes(t) ? ' hot' : '') + '">' + esc(t) + '</span>').join('') + '</div>' +
      '<div class="badge-row">' + m.badges.map((b) => '<span class="verify-badge">✓ ' + esc(b) + '</span>').join('') + certBadgesHtml(m, ct, q) + '</div>' +
      '<div class="maker-stats"><div><span>최소 단가</span><b>' + manLabel(m.min) + '~</b></div><div><span>응답 속도</span><b>평균 ' + m.responseMin + '분</b></div><div><span>수행</span><b>' + m.projects + '건</b></div></div>' +
      '<div class="maker-cta-row">' +
        '<button type="button" class="btn btn-chat btn-sm" data-chat-open="' + m.id + '">💬 견적 채팅</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-maker-detail="' + m.id + '">상세</button>' +
        '<button type="button" class="btn btn-ghost btn-sm btn-block" data-request-maker="' + m.id + '">이 제작사에 제안 요청</button>' +
      '</div>' +
    '</article>';
  }
  function wireMakerActions(root) {
    root.querySelectorAll('[data-request-maker]').forEach((btn) => btn.addEventListener('click', () => requestProposalFromMaker(btn.dataset.requestMaker)));
    root.querySelectorAll('[data-maker-detail]').forEach((btn) => btn.addEventListener('click', () => openMakerSheet(btn.dataset.makerDetail)));
    root.querySelectorAll('[data-chat-open]').forEach((btn) => btn.addEventListener('click', () => openChat(btn.dataset.chatOpen)));
  }

  function renderMakers() {
    const grid = $('maker-grid');
    if (!grid) return;
    const req = getActiveRequest();
    const q = req ? req.quote : null;
    const ct = currentClient();
    const region = ($('filter-region') && $('filter-region').value) || '전체';
    const district = ($('filter-district') && $('filter-district').value) || '전체';
    const sort = ($('filter-sort') && $('filter-sort').value) || 'fit';
    let list = MAKERS.filter((m) => (filterSpecialty === '전체' || m.tags.includes(filterSpecialty)) && (region === '전체' || m.region === region) && (district === '전체' || m.district === district));
    list = list.map((m) => Object.assign({}, m, { fit: fitScore(m, q) }));
    list.sort((a, b) => {
      if (sort === 'rating') return b.rating - a.rating;
      if (sort === 'response') return a.responseMin - b.responseMin;
      if (sort === 'min') return a.min - b.min;
      if (sort === 'count') return b.projects - a.projects;
      return (b.fit != null ? b.fit : b.rating * 10) - (a.fit != null ? a.fit : a.rating * 10);
    });
    if (!list.length) { grid.innerHTML = '<p class="muted">조건에 맞는 제작사가 없습니다. 필터를 바꿔 보세요.</p>'; return; }
    grid.innerHTML = list.map((m) => makerCardHtml(m, q, ct)).join('');
    wireMakerActions(grid);
  }

  function renderSponsored() {
    const slot = $('sponsored-slot');
    if (!slot) return;
    const ct = currentClient();
    const pool = MAKERS.filter((m) => m.sponsored);
    const pick = pool.find((m) => m.certs.indexOf(ct.badge) >= 0) || pool[0];
    if (!pick) { slot.innerHTML = ''; return; }
    const req = getActiveRequest();
    const fit = fitScore(pick, req ? req.quote : null);
    slot.innerHTML = '<div class="sponsored-card" data-sponsored="' + pick.id + '">' +
      '<div><div class="sc-top"><span class="sponsored-badge">스폰서드</span><span class="pill amber">AD</span><span class="ad-disclosure">제작사 네이티브 광고 · 추천 슬롯</span></div>' +
      '<h3>' + esc(pick.name) + ' <span class="pill soft">' + esc(pick.region) + ' ' + esc(pick.district) + '</span></h3>' +
      '<div class="sc-sub">★ ' + pick.rating.toFixed(1) + ' (' + pick.reviews + ') · 평균 ' + pick.responseMin + '분 응답 · 수행 ' + pick.projects + '건 · 최소 ' + manLabel(pick.min) + '~ · ' + esc(ct.name) + ' 추천 인증 ' + esc(ct.badge) + '</div>' +
      '<div class="sc-stats">' + pick.certs.map((c) => '<span>✓ ' + esc(c) + '</span>').join('') + (fit != null ? ' <span>적합도 <b>' + fit + '%</b></span>' : '') + '</div>' +
      '<p class="ad-disclosure" style="margin:8px 0 0">스폰서드 추천 슬롯 예시(수익·광고 탭에서 시뮬레이션).</p></div>' +
      '<div class="sc-actions"><button type="button" class="btn btn-chat btn-sm" data-chat-open="' + pick.id + '">💬 견적 채팅</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-request-maker="' + pick.id + '">제안 요청</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-maker-detail="' + pick.id + '">상세</button></div></div>';
    wireMakerActions(slot);
  }

  function requestProposalFromMaker(makerId) {
    const req = getActiveRequest();
    if (!req) {
      toast('먼저 견적·RFP 탭에서 의뢰를 만들어 주세요.');
      setTab('quote');
      return;
    }
    if (req.proposals.some((p) => p.makerId === makerId)) { toast('이미 제안을 요청한 제작사입니다.'); return; }
    const maker = MAKERS.find((m) => m.id === makerId);
    if (!maker) return;
    const fit = fitScore(maker, req.quote);
    req.proposals.push(buildProposal(maker, fit, req.quote, req.proposals.length));
    req.stage = Math.max(req.stage, 1);
    saveStore();
    renderActiveRequest();
    renderMakers();
    toast(maker.name + '님께 제안 요청을 보냈습니다 (모의).');
  }

  function buildProposal(maker, fit, quote, idx) {
    const factor = 0.94 + ((idx % 4) * 0.045) + (fit >= 90 ? 0.02 : 0);
    let price = Math.round((quote.mid * factor) / 10) * 10;
    price = Math.max(price, maker.min);
    const weeks = quote.weeks + (idx === 1 ? 1 : idx === 2 ? -1 : 0);
    const notes = [
      '표준 과업지시서 기준 · 포트폴리오 유사 사례 3건',
      '기획·연출 포함 · 수정 2회 포함 · 일정 여유',
      '콘텐츠 제작 중심 · 현장 설치·시운전 포함'
    ];
    return { id: uid('p'), makerId: maker.id, makerName: maker.name, fit: fit, price: price, weeks: Math.max(2, weeks), note: notes[idx % notes.length], status: '도착' };
  }

  function createRequest() {
    const q = renderQuote();
    pushQuote(q);
    const ranked = MAKERS.map((m) => Object.assign({}, m, { fit: fitScore(m, q) })).sort((a, b) => b.fit - a.fit || b.rating - a.rating).slice(0, 3);
    const proposals = ranked.map((m, i) => buildProposal(m, m.fit, q, i));
    const req = { id: uid('r'), ts: nowLabel(), quote: q, proposals: proposals, stage: 1, selectedMakerId: null, chosenProposalId: null };
    store.requests.unshift(req);
    store.activeRequestId = req.id;
    saveStore();
    renderActiveRequest();
    renderMakers();
    updateHomeStats();
    setTab('match');
    toast('의뢰가 접수되었습니다. 적합도 상위 3곳의 제안이 도착했습니다.');
  }

  const STAGES = ['의뢰 접수', '제안 도착', '비교·선정', '계약 체결', '납품 완료'];
  function renderActiveRequest() {
    const empty = $('active-request-empty');
    const box = $('active-request');
    if (!empty || !box) return;
    const req = getActiveRequest();
    if (!req) { empty.hidden = false; box.hidden = true; box.innerHTML = ''; return; }
    empty.hidden = true; box.hidden = false;
    const q = req.quote;
    const districtLabel = (q.input.district && q.input.district !== '전체') ? ' ' + q.input.district : '';
    const meta = regionLabel(q.input.region) + districtLabel + ' · ' +
      (METHODS[q.input.method] ? METHODS[q.input.method].name : '') + ' · ' +
      (INTERACTIONS[q.input.interaction] ? INTERACTIONS[q.input.interaction].name : '') + ' · ' +
      (DURATIONS[q.input.duration] ? DURATIONS[q.input.duration].name : '') +
      (q.hardware ? ' · 장비 포함' : '');
    const selected = req.proposals.find((p) => p.id === req.chosenProposalId);
    const switched = store.requests.length > 1
      ? '<div class="filter-row" style="margin-bottom:10px"><span class="muted small">내 의뢰 ' + store.requests.length + '건:</span>' +
        store.requests.map((r) => '<button type="button" class="filter-chip' + (r.id === req.id ? ' active' : '') + '" data-switch-req="' + r.id + '">' + esc(r.ts.slice(5)) + ' · ' + esc(r.quote.shortName || r.quote.typeName) + '</button>').join('') + '</div>'
      : '';
    let html = switched +
      '<div class="request-head"><div><h3 class="request-title">' + esc(q.typeName) + ' · ' + fmtNum(q.area) + '㎡ · ' + q.screens + '면</h3>' +
      '<div class="request-meta">' + esc(req.ts) + ' 접수 · 예상 견적 ' + won(q.low) + ' ~ ' + won(q.high) + ' · 약 ' + q.weeks + '주 · ' + esc(meta) + '</div></div>' +
      '<span class="pill ' + (req.stage === 4 ? 'ok' : 'blue') + '">' + STAGES[req.stage] + '</span></div>';
    html += '<div class="stepper">' + STAGES.map((s, i) =>
      '<div class="step' + (i < req.stage ? ' done' : '') + (i === req.stage ? ' current' : '') + '">' + (i + 1) + '. ' + s + '</div>').join('') + '</div>';
    html += '<div class="proposal-grid">' + req.proposals.map((p) => {
      const m = MAKERS.find((x) => x.id === p.makerId);
      const isSel = req.chosenProposalId === p.id;
      return '<div class="proposal-card' + (isSel ? ' selected' : '') + '">' +
        '<h4>' + esc(p.makerName) + '</h4>' +
        '<span class="fit">적합도 ' + p.fit + '% · ' + esc(m ? m.region + ' ' + m.district : '') + '</span>' +
        '<div class="price">' + won(p.price) + '</div>' +
        '<p>예상 기간 약 ' + p.weeks + '주 · ' + esc(p.note) + '</p>' +
        (req.stage === 1
          ? '<button type="button" class="btn btn-ghost btn-sm btn-block" style="margin-top:10px" data-select-proposal="' + p.id + '">이 제작사로 선정</button>'
          : isSel ? '<p style="color:var(--mint);font-weight:800;margin-top:10px">✓ 선정된 제작사</p>' : '') +
      '</div>';
    }).join('') + '</div>';
    if (req.stage === 2) html += '<div class="request-actions"><button type="button" class="btn btn-primary btn-sm" data-advance="3">계약 체결 (모의)</button></div>';
    if (req.stage === 3) html += '<div class="request-actions"><button type="button" class="btn btn-primary btn-sm" data-advance="4">납품 완료 (모의)</button></div>';
    if (req.stage === 4 && selected) {
      html += '<div class="bep-box" style="margin-top:12px"><b class="ok">납품 완료 — 거래 성사(모의)!</b> 선정: ' + esc(selected.makerName) + ' · 계약 ' + won(selected.price) + '</div>';
    }
    html += '<div class="request-actions">' +
      '<button type="button" class="btn btn-ghost btn-sm" data-tab-link="quote">새 의뢰 만들기</button>' +
      (req.stage < 4 ? '<button type="button" class="btn btn-ghost btn-sm" data-delete-req="' + req.id + '">이 의뢰 삭제</button>' : '') +
      '</div>';
    html += '<p class="escrow-note">※ 프로토타입에서는 결제·에스크로·전자계약을 실제로 처리하지 않습니다. 초기에는 당사자 간 직접 정산 + 플랫폼 기록 방식입니다.</p>';
    box.innerHTML = html;

    box.querySelectorAll('[data-select-proposal]').forEach((btn) => btn.addEventListener('click', () => {
      const p = req.proposals.find((x) => x.id === btn.dataset.selectProposal);
      req.chosenProposalId = p.id; req.selectedMakerId = p.makerId; req.stage = 2;
      saveStore(); renderActiveRequest(); renderMakers(); toast(p.makerName + ' 선정 완료. 다음은 계약 체결입니다.');
    }));
    box.querySelectorAll('[data-advance]').forEach((btn) => btn.addEventListener('click', () => {
      req.stage = Number(btn.dataset.advance); saveStore(); renderActiveRequest(); updateHomeStats();
      toast(req.stage === 3 ? '계약 체결 단계로 진행했습니다 (모의).' : '납품 완료로 처리했습니다 (모의).');
    }));
    box.querySelectorAll('[data-delete-req]').forEach((btn) => btn.addEventListener('click', () => {
      store.requests = store.requests.filter((r) => r.id !== btn.dataset.deleteReq);
      store.activeRequestId = store.requests.length ? store.requests[0].id : null;
      saveStore(); renderActiveRequest(); renderMakers(); updateHomeStats(); toast('의뢰를 삭제했습니다.');
    }));
    box.querySelectorAll('[data-switch-req]').forEach((btn) => btn.addEventListener('click', () => {
      store.activeRequestId = btn.dataset.switchReq; saveStore(); renderActiveRequest(); renderMakers();
    }));
    box.querySelectorAll('[data-tab-link]').forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.tabLink)));
  }

  /* ---------- 1:1 견적 채팅 ---------- */
  const QUICK_REPLIES = [
    { label: '예산 조정 가능한가요?', send: '예산 조정 가능한가요?' },
    { label: '납기 맞출 수 있나요?', send: '납기(일정) 맞출 수 있나요?' },
    { label: '현장 답사 필요할까요?', send: '현장 답사가 필요한가요?' },
    { label: '포트폴리오 보여주세요', send: '유사 포트폴리오 보여주세요' },
    { label: '일정 조율', send: '다음 주 착수 일정 조율 가능할까요?' },
    { label: '장비 포함 견적', send: '장비 포함 견적도 주세요' }
  ];
  let currentChatMakerId = null;
  let chatReplyTimer = null;

  function chatQuoteData() {
    const req = getActiveRequest();
    const q = req ? req.quote : calcQuote(readQuoteInput());
    return { low: q.low, high: q.high, mid: q.mid, weeks: q.weeks, typeName: q.typeName, shortName: q.shortName };
  }
  function ensureChat(makerId) {
    const maker = MAKERS.find((m) => m.id === makerId);
    if (!maker) return null;
    if (!store.chats[makerId] || !Array.isArray(store.chats[makerId].messages) || !store.chats[makerId].messages.length) {
      const qd = chatQuoteData();
      store.chats[makerId] = {
        messages: [
          { role: 'maker', text: '안녕하세요, ' + maker.name + '입니다. 요청하신 조건 기준으로 표준 견적을 정리해 드렸어요. 예산·납기·현장 답사 일정 편하게 문의해 주세요.', ts: nowTime() },
          { role: 'card', quote: Object.assign({ makerName: maker.name, region: maker.region + ' ' + maker.district, valid: '14일', scope: '기획·연출, 콘텐츠 제작, 설치·시운전, 12개월 하자보수' }, qd), ts: nowTime() }
        ]
      };
      saveStore();
    }
    return store.chats[makerId];
  }
  function makerReplyFor(text, maker) {
    const t = String(text || '');
    const ct = currentClient();
    const q = chatQuoteData();
    if (/예산|조정|할인|가격|비용|금액/.test(t)) {
      return '표준 견적 범위(' + won(q.low) + '~' + won(q.high) + ') 안에서 조정 가능합니다. 기획·연출 축소 또는 장비 별도 분리 시 ±8% 조정이 가능해요. 어떤 항목을 우선하시는지 알려주세요.';
    }
    if (/납기|일정|마감|긴급|착수|기간/.test(t)) {
      return '표준 제작 기간은 약 ' + q.weeks + '주 기준이고, 긴급 일정(표준의 80% 이내)도 협의 가능합니다. 다음 주 착수도 가능하며, 계약 후 5영업일 내 킥오프를 진행합니다.';
    }
    if (/답사|현장|실측|방문/.test(t)) {
      return '네, 설치 지역 기준으로 현장 실측 답사를 진행합니다. 희망하시는 날짜 2~3개를 알려주시면 답사 일정을 조율해 드릴게요.';
    }
    if (/포트폴리오|사례|보여|레퍼런스|자료/.test(t)) {
      return '유사 실감미디어 사례 3건과 포트폴리오 PDF를 보내드릴게요. 공개 가능한 범위에서 기관명·규모·역할을 정리해 첨부하겠습니다.';
    }
    if (/세금|계약|견적서|계산서|과업/.test(t)) {
      return '표준계약서(과업지시서 포함)와 세금계산서 발행 모두 가능합니다. ' + ct.name + ' 발주처 유형에 맞는 계약 양식(' + ct.contract + ')으로 진행할게요.';
    }
    if (/장비|프로젝터|LED|센서/.test(t)) {
      return '장비 포함 견적은 시스템 설계·설치 비중이 커져 표준 대비 약 +35% 수준입니다. 프로젝터·LED·센서 사양서를 함께 정리해 드릴 수 있어요.';
    }
    if (/일정 조율|통화|미팅|시간|주간|오전|오후/.test(t)) {
      return '이번 주 평일 오전 10시~오후 4시에 통화 가능합니다. 희망 시간을 남겨주시면 확정해 드리고, 일정 조율 후 계약 일정표를 함께 보내드릴게요.';
    }
    return '확인했습니다. 해당 조건은 내부 검토 후 30분 내로 정리해 회신드릴게요. 추가로 원하시는 조건이 있으면 이어서 말씀해 주세요.';
  }
  function renderChat() {
    const panel = $('chat-panel');
    const maker = MAKERS.find((m) => m.id === currentChatMakerId);
    if (!panel || !maker) return;
    const chat = ensureChat(maker.id);
    $('chat-maker-name').textContent = maker.name;
    $('chat-avatar').textContent = initials(maker.name);
    $('chat-status').textContent = '● 온라인 · 평균 ' + maker.responseMin + '분 응답';
    const msgs = $('chat-messages');
    msgs.innerHTML = '<div class="chat-day">오늘 · 견적 상담</div>' + chat.messages.map((m) => {
      if (m.role === 'card') {
        const q = m.quote || {};
        return '<div class="msg card"><div class="chat-quote-card"><div class="cqc-head"><span>📄 표준 견적서 카드</span><span>' + esc(m.ts || '') + '</span></div>' +
          '<div class="cqc-price">' + won(q.low) + ' ~ ' + won(q.high) + '</div>' +
          '<ul><li><b>사업 유형</b> ' + esc(q.shortName || q.typeName || '') + '</li>' +
          '<li><b>제작 기간</b> 약 ' + esc(q.weeks) + '주 · <b>유효기간</b> ' + esc(q.valid || '14일') + '</li>' +
          '<li><b>포함 범위</b> ' + esc(q.scope || '') + '</li>' +
          '<li><b>제작사</b> ' + esc(q.makerName || maker.name) + ' (' + esc(maker.region + ' ' + maker.district) + ')</li></ul></div></div>';
      }
      const cls = m.role === 'me' ? 'me' : 'maker';
      return '<div class="msg ' + cls + '"><div class="bubble">' + esc(m.text) + '</div><span class="time">' + esc(m.ts || '') + '</span></div>';
    }).join('');
    msgs.scrollTop = msgs.scrollHeight;
    const quick = $('chat-quick');
    quick.innerHTML = QUICK_REPLIES.map((qr) => '<button type="button" class="quick-chip" data-quick="' + esc(qr.send) + '">' + esc(qr.label) + '</button>').join('');
    quick.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => sendChat(b.dataset.quick)));
  }
  function openChat(makerId) {
    const maker = MAKERS.find((m) => m.id === makerId);
    if (!maker) return;
    currentChatMakerId = makerId;
    ensureChat(makerId);
    const panel = $('chat-panel');
    panel.hidden = false;
    document.body.classList.add('chat-open');
    renderChat();
    setTimeout(() => { const inp = $('chat-input'); if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { /* noop */ } } }, 120);
  }
  function closeChat() {
    const panel = $('chat-panel');
    if (!panel) return;
    panel.hidden = true;
    document.body.classList.remove('chat-open');
    currentChatMakerId = null;
    clearTimeout(chatReplyTimer);
  }
  function sendChat(text) {
    const t = String(text == null ? '' : text).trim();
    if (!t || !currentChatMakerId) return;
    const maker = MAKERS.find((m) => m.id === currentChatMakerId);
    if (!maker) return;
    const chat = ensureChat(maker.id);
    chat.messages.push({ role: 'me', text: t, ts: nowTime() });
    saveStore();
    renderChat();
    const inp = $('chat-input');
    if (inp) inp.value = '';
    clearTimeout(chatReplyTimer);
    chatReplyTimer = setTimeout(() => {
      if (!currentChatMakerId) return;
      const c2 = ensureChat(currentChatMakerId);
      const m2 = MAKERS.find((m) => m.id === currentChatMakerId);
      if (!c2 || !m2) return;
      c2.messages.push({ role: 'maker', text: makerReplyFor(t, m2), ts: nowTime() });
      saveStore();
      renderChat();
    }, 280);
  }

  /* =========================================================
     6) 입찰 레이더 (실제 공개 공고·낙찰 요약 — demo)
     ========================================================= */
  const RADAR = [
    { id: 'b1', title: '옛 전남도청 미디어파사드 제작 및 설치', org: '문화체육관광부', type: '미디어파사드', region: '전남', district: '목포시', budget: 199000, award: 195000, participants: 9, date: '2026-12-16 계약', state: '낙찰', note: '배정예산 1,990,000,000원 · 낙찰 1,950,000,000원 (프리다츠 70% · 모노플로 30%) · 제한경쟁·협상에 의한 계약', url: 'https://work.00data.kr/projects/R26BK01828472' },
    { id: 'b2', title: '빛섬 파크 미디어아트 콘텐츠 개발 용역', org: '여수시', type: '미디어아트', region: '전남', district: '여수시', budget: 143500, award: null, participants: null, date: '2026-12-14 제안서 마감', state: '공고', note: '기초금액 1,435,000,000원(부가세 포함) · 24개월 · 연차별 2.2억 / 3.65억 / 8.5억 · 협상에 의한 계약', url: 'https://www.g2b.go.kr/' },
    { id: 'b3', title: '애기봉평화생태공원 미디어아트 전시콘텐츠 조성', org: '김포시', type: '미디어아트', region: '경기', district: '김포시', budget: 25000, award: null, participants: null, date: '2026-08-10 마감', state: '공고', note: '기초금액 250,000,000원 · 추정가격 227,272,727원 · 제한경쟁·총액입찰·협상에 의한 계약', url: 'https://www.g2b.go.kr/' },
    { id: 'b4', title: '금강권 역사문화관광 플랫폼 구축사업 영상 제작 용역', org: '충청남도 부여군', type: '미디어아트', region: '충남', district: '부여군', budget: 22000, award: 19140, participants: 4, date: '2026-12-14 계약', state: '낙찰', note: '배정예산 220,000,000원 · 낙찰 191,400,000원 (엔토닉크리에이티브) · 참가 4곳', url: 'https://work.00data.kr/projects/R26BK01815755' },
    { id: 'b5', title: '국립부산과학관 4D 체험관 신규 영상 제작·설치 사업', org: '국립부산과학관', type: '4D·특수영상', region: '부산', district: '기장군', budget: 19758.5, award: 18000, participants: 2, date: '2026-12-08 계약', state: '낙찰', note: '배정예산 197,585,000원 · 낙찰 180,000,000원 (빅파인애니메이션스튜디오) · 참가 2곳', url: 'https://work.00data.kr/projects/R26BK01780275' },
    { id: 'b6', title: '2026 광주비엔날레 미디어파사드 자체 콘텐츠 제작·운영 용역', org: '전남광주통합특별시북구시설관리공단', type: '미디어파사드', region: '광주', district: '북구', budget: 8000, award: 7975, participants: 2, date: '2026-12-04 계약', state: '낙찰', note: '배정예산 80,000,000원 · 낙찰 79,750,000원 (로커스) · 참가 2곳', url: 'https://work.00data.kr/projects/R26BK01812973' },
    { id: 'b7', title: '시청 들락날락 미디어아트전시관 실감형 영상 콘텐츠 제작', org: '부산광역시', type: '미디어아트', region: '부산', district: '연제구', budget: 10909, award: 9600, participants: 5, date: '2026-05-15 개찰', state: '낙찰', note: '추정가격 109,090,909원 · 낙찰 96,000,000원 (공감) · 참가 5곳', url: 'https://www.gonggoitda.com/bids/R26BK01484053' }
  ];
  let radarType = 'all', radarRegion = 'all', radarDistrict = '전체', radarOnlyBookmarked = false;

  function initRadarFilters() {
    const types = Array.from(new Set(RADAR.map((r) => r.type)));
    const regions = domesticRegionNames();
    const t = $('radar-type'), r = $('radar-region');
    if (!t || !r) return;
    t.innerHTML = '<option value="all">유형 전체</option>' + types.map((x) => '<option value="' + esc(x) + '">' + esc(x) + '</option>').join('');
    r.innerHTML = '<option value="all">지역 전체</option>' + regions.map((x) => '<option value="' + esc(x) + '">' + esc(x) + '</option>').join('');
    populateDistrictOptions('radar-district', 'all', null);
    t.addEventListener('change', (e) => { radarType = e.target.value; renderRadar(); });
    r.addEventListener('change', (e) => {
      radarRegion = e.target.value;
      const code = Object.keys(REGIONS).find((k) => REGIONS[k].name === radarRegion) || 'all';
      populateDistrictOptions('radar-district', code, null);
      radarDistrict = '전체';
      renderRadar();
    });
    $('radar-district').addEventListener('change', (e) => { radarDistrict = e.target.value; renderRadar(); });
    $('radar-only-bookmarked').addEventListener('change', (e) => { radarOnlyBookmarked = e.target.checked; renderRadar(); });
  }
  function renderRadar() {
    const box = $('radar-list');
    if (!box) return;
    const awarded = RADAR.filter((r) => r.award);
    const avg = awarded.reduce((s, r) => s + r.award, 0) / (awarded.length || 1);
    const max = Math.max.apply(null, awarded.map((r) => r.award));
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('radar-count', RADAR.length);
    set('radar-avg', manLabel(avg));
    set('radar-max', manLabel(max));
    set('radar-my', store.bookmarks.length);

    const list = RADAR.filter((r) =>
      (radarType === 'all' || r.type === radarType) &&
      (radarRegion === 'all' || r.region === radarRegion) &&
      (radarDistrict === '전체' || r.district === radarDistrict) &&
      (!radarOnlyBookmarked || store.bookmarks.includes(r.id))
    );
    if (!list.length) { box.innerHTML = '<p class="muted">조건에 맞는 공고가 없습니다. 필터를 바꿔 보세요.</p>'; return; }
    box.innerHTML = list.map((r) => {
      const on = store.bookmarks.includes(r.id);
      const mainAmount = r.award ? manLabel(r.award) : manLabel(r.budget);
      const mainLabel = r.award ? '낙찰금액' : '기초금액';
      const sub = r.award ? ('예산 ' + manLabel(r.budget) + (r.participants ? ' · 참가 ' + r.participants + '곳' : '')) : ('상태 ' + r.state + (r.participants ? ' · 참가 ' + r.participants + '곳' : ''));
      return '<article class="radar-card">' +
        '<div><div class="radar-meta"><span>' + esc(r.org) + '</span><span>' + esc(r.region) + '</span><span>' + esc(r.date) + '</span></div>' +
        '<h3 class="radar-title">' + esc(r.title) + '</h3>' +
        '<p class="muted" style="margin:0;font-size:12.5px">' + esc(r.note) + '</p>' +
        '<div class="tag-row radar-tags"><span class="tag hot">' + esc(r.type) + '</span><span class="tag">' + esc(r.state) + '</span>' +
        '<a class="tag" style="text-decoration:none" href="' + esc(r.url) + '" target="_blank" rel="noopener">출처 보기 ↗</a></div></div>' +
        '<div class="radar-money"><span class="stat-label">' + mainLabel + '</span><span class="amount">' + mainAmount + '</span><span class="sub">' + esc(sub) + '</span>' +
        '<br><button type="button" class="bookmark-btn' + (on ? ' on' : '') + '" data-bookmark="' + r.id + '">' + (on ? '★ 관심 등록됨' : '☆ 관심 등록') + '</button></div>' +
      '</article>';
    }).join('');
    box.querySelectorAll('[data-bookmark]').forEach((btn) => btn.addEventListener('click', () => {
      const id = btn.dataset.bookmark;
      if (store.bookmarks.includes(id)) { store.bookmarks = store.bookmarks.filter((x) => x !== id); toast('관심 공고에서 해제했습니다.'); }
      else { store.bookmarks.push(id); toast('관심 공고에 등록했습니다. 로그인하면 계정에 저장됩니다.'); }
      saveStore(); renderRadar(); updateHomeStats();
    }));
  }
  function renderHomeRadar() {
    const el = $('home-radar');
    if (!el) return;
    const top = RADAR.filter((r) => r.award).sort((a, b) => b.award - a.award).slice(0, 3);
    el.innerHTML = top.map((r) =>
      '<li><span>' + esc(r.title) + ' <span class="muted">· ' + esc(r.org) + '</span></span><b>' + manLabel(r.award) + '</b></li>'
    ).join('');
  }

  /* =========================================================
     7) 제안서 평가위원 신청서 자동화
     ========================================================= */
  const EVAL_DOC_TABS = ['apply', 'cv', 'pledge', 'consent'];
  let currentEvalDoc = 'apply';
  const EVAL_ORG_NAMES = { gov: '관공서', pubinst: '공공기관', related: '유관기관', corp: '기업체', university: '대학', lab: '연구소' };
  const EVAL_PRESETS = {
    gov1: { orgType: 'gov', org: '○○시청', noticeNo: '2027-001', notice: '2027년 실감형 콘텐츠 제작·설치 용역 제안서 평가위원 모집', field: '실감미디어·전시연출', due: '2026-12-30', date: '2027-01-08' },
    pub1: { orgType: 'pubinst', org: '○○공사', noticeNo: '2026-PW-114', notice: '미디어파사드 콘텐츠 제작 용역 제안서 평가위원 모집', field: '미디어아트·미디어파사드', due: '2026-12-28', date: '2027-01-05' },
    rel1: { orgType: 'related', org: '○○문화재단', noticeNo: '2026-CF-072', notice: '지역 문화콘텐츠 지원사업 평가위원 모집', field: '전시기획·연출', due: '2026-12-27', date: '2027-01-04' },
    ai1: { orgType: 'pubinst', org: '○○지역정보개발원', noticeNo: '2027-AI-104', notice: '2027년 공공데이터 AI·SW 통합 구축 용역 제안서 평가위원 모집', field: 'AI 모델·데이터·SW 평가', due: '2027-01-11', date: '2027-01-22' },
    uni1: { orgType: 'university', org: '○○대학교 산학협력단', noticeNo: '2027-UN-021', notice: '2027년 산학협력 실감형 콘텐츠 연구용역 제안서 평가위원 모집', field: '실감미디어·몰입형 콘텐츠', due: '2027-01-13', date: '2027-01-25' },
    lab1: { orgType: 'lab', org: '○○융합기술연구원', noticeNo: '2027-RI-058', notice: '2027년 실감영상·XR 기술개발 연구용역 제안서 평가위원 모집', field: '실감영상·XR·인터랙티브', due: '2027-01-15', date: '2027-01-27' }
  };
  /* ---------- AI 세부 역량 체크 (v2.1) ---------- */
  function aiSubChecksHtml(prefix) {
    return AI_SUBFIELDS.map((s) =>
      '<label class="sub-check"><input type="checkbox" data-' + prefix + '-ai-sub value="' + esc(s) + '"><span>' + esc(s) + '</span></label>'
    ).join('');
  }
  function readAiSubs(prefix) {
    return Array.from(document.querySelectorAll('input[data-' + prefix + '-ai-sub]:checked')).map((el) => el.value);
  }
  function setAiSubs(prefix, arr) {
    const list = Array.isArray(arr) ? arr : [];
    document.querySelectorAll('input[data-' + prefix + '-ai-sub]').forEach((el) => { el.checked = list.indexOf(el.value) >= 0; });
  }
  function mountAiSubChecks() {
    const ep = $('ep-ai-subs');
    if (ep && !ep.querySelector('input')) ep.innerHTML = aiSubChecksHtml('ep');
    const ap = $('ap-ai-subs');
    if (ap && !ap.querySelector('input')) ap.innerHTML = aiSubChecksHtml('ap');
  }
  function readProfileForm() {
    return {
      name: val('ep-name').trim(), affil: val('ep-affil').trim(), title: val('ep-title').trim(), field: val('ep-field'),
      aiSubs: readAiSubs('ep'),
      email: val('ep-email').trim(), phone: val('ep-phone').trim(), edu: val('ep-edu').trim(), career: val('ep-career').trim(),
      perf: val('ep-perf').trim(), cert: val('ep-cert').trim()
    };
  }
  function populateProfileForm() {
    const p = store.profile || {};
    const set = (id, v) => { const el = $(id); if (el) el.value = v || ''; };
    set('ep-name', p.name); set('ep-affil', p.affil); set('ep-title', p.title); set('ep-field', p.field);
    set('ep-email', p.email); set('ep-phone', p.phone); set('ep-edu', p.edu); set('ep-career', p.career);
    set('ep-perf', p.perf); set('ep-cert', p.cert);
    setAiSubs('ep', p.aiSubs);
    const st = $('profile-save-status');
    if (st) {
      st.textContent = (p.name ? '저장됨' : '미저장') + (store.profileSavedTs && p.name ? ' · ' + store.profileSavedTs : '');
      st.className = 'pill ' + (p.name ? 'ok' : 'soft');
    }
  }
  function saveProfile() {
    const p = readProfileForm();
    if (!p.name) { toast('성명을 입력해 주세요.'); const el = $('ep-name'); if (el) el.focus(); return false; }
    store.profile = p;
    store.profileSavedTs = nowLabel();
    saveStore();
    populateProfileForm();
    toast('평가위원 프로필을 저장했습니다.');
    return true;
  }
  function readEvalNotice() {
    const orgType = val('eval-org-type') || 'gov';
    const org = val('eval-org').trim() || { gov: '○○시청', pubinst: '○○공공기관', related: '○○문화재단', corp: '○○주식회사', university: '○○대학교 산학협력단', lab: '○○연구원' }[orgType];
    const notice = val('eval-notice').trim() || EVAL_ORG_NAMES[orgType] + ' 제안서 평가위원 모집 공고';
    return {
      orgType, orgTypeName: EVAL_ORG_NAMES[orgType] || '관공서', org,
      noticeNo: val('eval-notice-no').trim() || '공고번호 미정',
      notice, field: val('eval-eval-field').trim() || store.profile.field || '실감미디어',
      due: val('eval-due') || isoToday(10), date: val('eval-date') || isoToday(15)
    };
  }
  function buildEvalDocs(profile, notice) {
    const p = profile;
    const n = notice;
    const or = (v) => v || '—';
    const affiliated = (p.affil || '') + ((p.affil && p.title) ? ' · ' : '') + (p.title || '');
    const aiSubLine = (p.aiSubs || []).filter(Boolean).join(', ');
    const orSub = aiSubLine || '—';
    const apply = [
      '제안서 평가위원 신청서',
      '기관 유형: ' + n.orgTypeName + ' · ' + n.org,
      '',
      '1. 신청 공고',
      '  - 공고명: ' + n.notice + ' (' + n.noticeNo + ')',
      '  - 모집 마감일: ' + n.due + ' / 제안서 평가일: ' + n.date,
      '',
      '2. 신청인 정보',
      '  - 성명: ' + or(p.name),
      '  - 소속·직위: ' + or(affiliated),
      '  - 전문분야: ' + or(p.field) + ' (희망 평가분야: ' + or(n.field) + ')',
      '  - AI 세부 역량: ' + orSub,
      '  - 이메일: ' + or(p.email) + ' / 연락처: ' + or(p.phone),
      '  - 자격·인증: ' + or(p.cert),
      '',
      '3. 학력',
      '  ' + or(p.edu).replace(/\n/g, '\n  '),
      '',
      '4. 주요 경력',
      '  ' + or(p.career).replace(/\n/g, '\n  '),
      '',
      '5. 수행 실적',
      '  ' + or(p.perf).replace(/\n/g, '\n  '),
      '',
      '6. 지원 사유 및 활동 가능 기간',
      '  - 위 분야의 전문성과 수행 경험을 바탕으로 본 용역의 공정하고 전문적인 제안서 평가에 기여하고자 합니다.',
      ((p.aiSubs || []).length ? '  - AI 세부 역량(' + aiSubLine + ')을 바탕으로 ' + or(n.field) + ' 분야의 기술·제안 평가에 기여할 수 있습니다.' : '  - AI·AX 등 신기술 분야 평가 시 윤리·저작권·데이터 보안 기준을 함께 검토할 수 있습니다.'),
      '  - 위촉 기간 중 평가회의·서면평가·현장 확인 등에 성실히 참여할 수 있습니다.',
      '',
      '7. 확인 사항',
      '  - 본인은 위 기재 내용이 사실임을 확인하며, 허위 기재 시 위촉 취소에 동의합니다.',
      '',
      '  신청일: ' + isoToday(0),
      '  신청인: ' + or(p.name) + ' (서명)'
    ].join('\n');

    const cv = [
      '경력요약 (CV)',
      '[평가위원 신청용 요약]',
      '',
      '■ 기본 정보',
      '  성명: ' + or(p.name) + ' · 소속/직위: ' + or(affiliated),
      '  전문분야: ' + or(p.field) + ' · 자격·인증: ' + or(p.cert),
      '  AI 세부 역량: ' + orSub,
      '',
      '■ 핵심 역량',
      '  - ' + or(p.field) + ' 분야 실무·기획·연출 경험',
      ((p.aiSubs || []).length ? '  - AI 세부 역량: ' + aiSubLine + ' 실무·평가 역량' : '  - AI·AX 기반 콘텐츠·업무혁신에 대한 이해'),
      '  - 공공·민간 실감미디어 사업 수행 및 평가 참여 역량',
      '  - ' + ((n.orgTypeName === '기업체') ? '민간 제안·계약 절차 및 품의·NDA 프로세스 이해' : ((n.orgTypeName === '대학' || n.orgTypeName === '연구소') ? '산학협력·연구용역 제안서 평가 및 연구비 집행 기준 이해' : (n.orgTypeName === '관공서' ? '지방계약법·국가계약법 제안서 평가 절차 이해' : (n.orgTypeName === '공공기관' ? '공공기관 계약세칙·적격심사 이해' : '유관기관 비교견적·소액계약 이해')))),
      '',
      '■ 학력',
      '  ' + or(p.edu).replace(/\n/g, '\n  '),
      '',
      '■ 주요 경력',
      '  ' + or(p.career).replace(/\n/g, '\n  '),
      '',
      '■ 수행 실적',
      '  ' + or(p.perf).replace(/\n/g, '\n  '),
      '',
      '■ 평가 참여 이력',
      '  - (기관 요청 시 상세 내역 제출) 최근 3년 제안서 평가위원 참여 이력',
      '',
      '작성일: ' + isoToday(0)
    ].join('\n');

    const pledge = [
      '보안각서 (비밀유지 서약서)',
      '',
      '본인은 ' + n.org + '에서 시행하는 「' + n.notice + '」의 제안서 평가위원으로 위촉되어 평가 업무를 수행함에 있어 다음 사항을 엄수할 것을 서약합니다.',
      '',
      '1. 평가 과정에서 취득한 제안서·가격·평가위원 명단·평가 결과 등 일체의 정보를 외부에 누설하거나 목적 외로 사용하지 않는다.',
      '2. 제안업체及其 관계자와 부당한 접촉이나 금품·향응 수수를 하지 않는다.',
      '3. 평가와 관련된 개인정보를 관계 법령에 따라 안전하게 관리하며, 업무 종료 후 즉시 반환·파기한다.',
      '4. 이해충돌(친인척·전 직장·공동수급 등)이 발생한 경우 즉시 기관에 신고하고 해당 평가에서 회피한다.',
      '5. 위 서약을 위반할 경우 위촉 해제·평가 무효 등 기관 조치와 민·형사상 책임을 감수한다.',
      '',
      '서약일: ' + isoToday(0),
      '서약자: ' + or(p.name) + ' (서명)',
      '소속: ' + or(affiliated),
      '발주기관: ' + n.org
    ].join('\n').replace('제안업체及其 관계자', '제안업체 및 관계자');

    const consent = [
      '개인정보 수집·이용 및 제3자 제공 동의서',
      '',
      '1. 수집·이용 주체: ' + n.org + ' (평가위원 운영 부서)',
      '2. 수집·이용 목적: 제안서 평가위원 후보자 선정, 위촉·관리, 평가회의 운영, 수당 지급',
      '3. 수집 항목: 성명, 소속·직위, 전문분야, 연락처(이메일·전화), 학력, 주요 경력, 수행실적, 자격·인증',
      '4. 보유 및 이용 기간: 평가위원 위촉 종료 후 3년 (관계 법령에 별도 규정이 있는 경우 해당 기간)',
      '5. 동의를 거부할 권리: 귀하는 개인정보 수집·이용에 동의하지 않을 권리가 있으며, 동의하지 않는 경우 평가위원 후보자 선정이 제한될 수 있습니다.',
      '6. 제3자 제공: 「' + n.notice + '」 평가회의 운영을 위한 최소 범위에서 기관 내부 부서에 제공될 수 있습니다.',
      '',
      '위 사항을 확인하였으며, 개인정보 수집·이용에 동의합니다.',
      '',
      '  □ 동의함   □ 동의하지 않음',
      '',
      '성명: ' + or(p.name) + ' (서명)',
      '연락처: ' + or(p.phone) + ' / 이메일: ' + or(p.email),
      '일자: ' + isoToday(0)
    ].join('\n');

    return { apply, cv, pledge, consent };
  }
  function currentEvalApp() {
    if (!store.currentEvalId) return null;
    return store.evalApps.find((a) => a.id === store.currentEvalId) || null;
  }
  function evalWatermarkLine(exported, exportedTs) {
    return exported
      ? '[정식 양식 · 루멘매치 LumenMatch ' + (exportedTs || '') + ']'
      : '[초안 · 워터마크 — 정식 양식 내보내기]';
  }
  function currentEvalText(exported) {
    const app = currentEvalApp();
    if (!app) return '';
    return evalWatermarkLine(exported, app.exportedTs) + '\n\n' + (app.docs[currentEvalDoc] || '');
  }
  function renderEvalOutput() {
    const out = $('eval-output');
    if (!out) return;
    const app = currentEvalApp();
    if (!app) {
      out.innerHTML = '<p class="muted">① 프로필을 저장하고 ② 모집 공고 정보를 입력한 뒤 <b>신청서 4종 생성</b>을 누르세요.</p>';
      return;
    }
    const exported = !!app.exported;
    out.innerHTML = (exported
      ? '<span class="doc-official">정식 양식 · ' + esc(app.exportedTs || '') + '</span>'
      : '<span class="doc-watermark">초안 · 워터마크 — 정식 양식 내보내기</span>') +
      '<div class="doc-text" id="eval-doc-text">' + esc(app.docs[currentEvalDoc] || '') + '</div>';
  }
  function updateEvalUI() {
    const app = currentEvalApp();
    const btn = $('btn-eval-print');
    if (btn) btn.hidden = !(app && app.exported);
  }
  function setEvalStatus(msg, tone) {
    const el = $('eval-export-status');
    if (!el) return;
    el.textContent = msg;
    el.style.color = tone === 'warn' ? 'var(--rose)' : (tone === 'ok' ? 'var(--mint)' : '');
    el.style.fontWeight = tone ? '700' : '';
  }
  function renderEvalHistory() {
    const box = $('eval-history');
    if (!box) return;
    const cnt = $('eval-history-count');
    if (cnt) cnt.textContent = store.evalApps.length + '건';
    if (!store.evalApps.length) {
      box.innerHTML = '<p class="muted">아직 생성한 신청서가 없습니다.</p>';
      return;
    }
    box.innerHTML = store.evalApps.slice(0, 8).map((a) => {
      const cur = a.id === store.currentEvalId;
      return '<div class="history-item"><span>' + esc(a.ts) + ' · <b>' + esc(a.inputs ? a.inputs.orgTypeName : '') + '</b> · ' + esc(a.inputs ? a.inputs.notice : '') + ' · ' + (a.exported ? '<span class="pill ok">정식 양식</span>' : '<span class="pill soft">초안</span>') + '</span>' +
        '<button type="button" class="btn ' + (cur ? 'btn-primary' : 'btn-ghost') + ' btn-sm" data-eval-open="' + a.id + '">' + (cur ? '보는 중' : '불러오기') + '</button></div>';
    }).join('');
    box.querySelectorAll('[data-eval-open]').forEach((b) => b.addEventListener('click', () => {
      store.currentEvalId = b.dataset.evalOpen; saveStore();
      currentEvalDoc = 'apply';
      syncEvalTabs(); renderEvalOutput(); renderEvalHistory(); updateEvalUI();
      const app = currentEvalApp();
      if (app) setEvalStatus(app.exported ? '정식 양식으로 내보낸 신청서입니다.' : '초안 신청서를 불러왔습니다.', app.exported ? 'ok' : '');
    }));
  }
  function syncEvalTabs() {
    document.querySelectorAll('#eval-doc-tabs .doc-tab').forEach((t) => {
      const on = t.dataset.evalDoc === currentEvalDoc;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function generateEvalApp() {
    const p = store.profile;
    if (!p || !p.name) {
      toast('먼저 ① 전문가 프로필의 성명을 입력하고 프로필 저장을 눌러 주세요.');
      const el = $('ep-name'); if (el) el.focus();
      return null;
    }
    const inputs = readEvalNotice();
    const docs = buildEvalDocs(p, inputs);
    const app = { id: uid('ev'), ts: nowLabel(), inputs, docs, exported: false, exportedTs: null };
    store.evalApps.unshift(app);
    if (store.evalApps.length > 10) store.evalApps = store.evalApps.slice(0, 10);
    store.currentEvalId = app.id;
    saveStore();
    currentEvalDoc = 'apply';
    syncEvalTabs();
    renderEvalOutput();
    renderEvalHistory();
    updateEvalUI();
    updateHomeStats();
    setEvalStatus('신청서 4종 초안을 생성했습니다. 정식 양식으로 내보낼 수 있습니다.', 'ok');
    toast('평가위원 신청서 4종 초안을 생성했습니다.');
    return app;
  }
  function exportEvalDoc() {
    let app = currentEvalApp();
    if (!app) { app = generateEvalApp(); if (!app) return; }
    if (app.exported) {
      setEvalStatus('이미 정식 양식으로 내보낸 신청서입니다.', 'ok');
      toast('이미 정식 양식으로 내보낸 신청서입니다.');
      return;
    }
    app.exported = true;
    app.exportedTs = nowLabel();
    saveStore();
    renderEvalOutput();
    renderEvalHistory();
    updateEvalUI();
    setEvalStatus('정식 양식이 적용되었습니다. 워터마크가 제거된 4종 양식입니다.', 'ok');
    toast('평가위원 정식 양식 적용 완료');
  }
  function buildFullEvalText() {
    const app = currentEvalApp();
    if (!app) return '';
    const sep = '\n\n' + '='.repeat(52) + '\n\n';
    return [app.docs.apply, app.docs.cv, app.docs.pledge, app.docs.consent].join(sep) + '\n\n' + evalWatermarkLine(!!app.exported, app.exportedTs);
  }
  function applyEvalPreset(key) {
    const p = EVAL_PRESETS[key];
    if (!p) return;
    const set = (id, v) => { const el = $(id); if (el) el.value = v; };
    set('eval-org-type', p.orgType); set('eval-org', p.org); set('eval-notice-no', p.noticeNo); set('eval-notice', p.notice);
    set('eval-eval-field', p.field); set('eval-due', p.due); set('eval-date', p.date);
    toast('모집 공고 프리셋을 적용했습니다.');
  }

  /* =========================================================
     8) 수익·보상 시뮬레이터 (3중 하이브리드)
     ========================================================= */
  const SCENARIOS = {
    conservative: { label: '보수', adSlots: 2, adPrice: 25, leadCnt: 3, leadPrice: 5.9, fixed: 80 },
    base: { label: '기본', adSlots: 4, adPrice: 35, leadCnt: 6, leadPrice: 7.4, fixed: 120 },
    stretch: { label: '도전', adSlots: 8, adPrice: 50, leadCnt: 15, leadPrice: 9.9, fixed: 250 }
  };
  function readBiz() {
    const v = (id) => Number(val(id)) || 0;
    return {
      adSlots: v('bz-ad-slots'), adPrice: v('bz-ad-price'),
      leadCnt: v('bz-lead-cnt'), leadPrice: v('bz-lead-price'),
      fixed: v('bz-fixed')
    };
  }
  function calcBiz(b) {
    const adRev = b.adSlots * b.adPrice;
    const leadRev = b.leadCnt * b.leadPrice;
    const rev = adRev + leadRev;
    const cost = b.fixed;
    const profit = rev - cost;
    const bepSlots = b.adPrice > 0 ? Math.ceil(cost / b.adPrice) : Infinity;
    const bepLeads = b.leadPrice > 0 ? Math.ceil(cost / b.leadPrice) : Infinity;
    return { adRev, leadRev, rev, cost, profit, bepSlots, bepLeads };
  }
  function renderBiz() {
    const profitEl = $('bz-profit');
    if (!profitEl) return;
    const b = readBiz();
    const r = calcBiz(b);
    const badge = $('bz-badge');
    badge.textContent = r.profit >= 0 ? '흑자' : '적자';
    badge.className = 'pill ' + (r.profit >= 0 ? 'ok' : 'warn');
    profitEl.textContent = (r.profit >= 0 ? '+' : '−') + won(Math.abs(r.profit));
    profitEl.style.color = r.profit >= 0 ? 'var(--mint)' : 'var(--rose)';
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('bz-revenue', won(r.rev));
    set('bz-adrev', won(r.adRev));
    set('bz-leadrev', won(r.leadRev));
    const max = Math.max(r.rev, r.cost, 1);
    const rows = [['스폰서 구좌', r.adRev, 'var(--primary)'], ['전문가 연결', r.leadRev, 'var(--teal)'], ['고정비', r.cost, 'var(--rose)']];
    $('bz-breakdown').innerHTML = rows.map(([label, v, color]) =>
      '<div class="bar-row"><span class="bar-label">' + label + '</span>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + Math.min(100, Math.round((v / max) * 100)) + '%;background:' + color + '"></div></div>' +
      '<span class="bar-val">' + won(v) + '</span></div>').join('');
    const bep = $('bz-bep');
    if (r.profit >= 0) {
      bep.innerHTML = '<b class="ok">✓ 현재 구조는 흑자입니다.</b> 월 매출 ' + won(r.rev) + ' − 고정비 ' + won(r.cost) + '. 고정비만 덮으려면 스폰서 구좌 <b>' + (isFinite(r.bepSlots) ? r.bepSlots : '∞') + '개</b> 또는 리드젠 <b>' + (isFinite(r.bepLeads) ? r.bepLeads : '∞') + '건</b>이면 됩니다 (현재 구좌 ' + b.adSlots + '개 · 연결 ' + b.leadCnt + '건).';
    } else {
      bep.innerHTML = '<b class="bad">△ 아직 적자입니다.</b> 월 매출 ' + won(r.rev) + ' · 고정비 ' + won(r.cost) + '. 고정비 회수(BEP)는 스폰서 구좌 <b>' + (isFinite(r.bepSlots) ? r.bepSlots : '∞') + '개</b> 또는 리드젠 <b>' + (isFinite(r.bepLeads) ? r.bepLeads : '∞') + '건</b>이 필요합니다 (현재 구좌 ' + b.adSlots + '개 · 연결 ' + b.leadCnt + '건).';
    }
    $('bz-annual').innerHTML = '연 환산 매출 <b>' + won(r.rev * 12) + '</b> · 연 환산 손익 <b>' + (r.profit >= 0 ? '+' : '−') + won(Math.abs(r.profit) * 12) + '</b>';
    const tbody = document.querySelector('#biz-scenario-table tbody');
    if (tbody) {
      tbody.innerHTML = Object.keys(SCENARIOS).map((key) => {
        const sc = SCENARIOS[key];
        const sr = calcBiz({ adSlots: sc.adSlots, adPrice: sc.adPrice, leadCnt: sc.leadCnt, leadPrice: sc.leadPrice, fixed: sc.fixed });
        const isCur = store.scenario === key;
        return '<tr class="' + (isCur ? 'current' : '') + '"><td><b>' + sc.label + '</b>' + (isCur ? ' (현재)' : '') + '</td>' +
          '<td>' + sc.adSlots + '개</td><td>' + sc.adPrice + '만</td><td>' + sc.leadCnt + '건</td><td>' + sc.leadPrice + '만</td>' +
          '<td><b>' + won(sr.rev) + '</b></td><td>' + (sr.profit >= 0 ? '▲ ' : '▼ ') + won(Math.abs(sr.profit)) + '</td>' +
          '<td>' + (sr.profit >= 0 ? '도달 ✓' : '미달') + '</td></tr>';
      }).join('');
    }
  }
  function applyScenario(key) {
    const sc = SCENARIOS[key];
    if (!sc) return;
    const set = (id, v) => { const el = $(id); if (el) el.value = v; };
    set('bz-ad-slots', sc.adSlots); set('bz-ad-price', sc.adPrice);
    set('bz-lead-cnt', sc.leadCnt); set('bz-lead-price', sc.leadPrice);
    set('bz-fixed', sc.fixed);
    store.scenario = key;
    saveStore();
    renderBiz();
    toast(sc.label + ' 시나리오를 적용했습니다.');
  }
  function renderAdSlots() {
    const box = $('ad-slot-list');
    if (!box) return;
    const ct = currentClient();
    const pool = MAKERS.filter((m) => m.sponsored);
    box.innerHTML = pool.map((m, i) =>
      '<div class="ad-slot-item"><span><span class="sponsored-badge">스폰서드</span> ' + (i + 1) + '순위 추천 슬롯 · <b>' + esc(m.name) + '</b> (' + esc(m.region) + ' ' + esc(m.district) + ') · 추천 인증 ' + esc(ct.badge) + '</span>' +
      '<span class="pill amber">별도 협의 · 맞춤 제안</span></div>'
    ).join('') + '<p class="muted small" style="margin:8px 0 0">‘스폰서드’·‘AD’ 표기를 항상 노출합니다.</p>';
  }

  /* =========================================================
     9) 홈 통계 · 탭 전환
     ========================================================= */
  function updateHomeStats() {
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('stat-my-quotes', store.quotes.length);
    set('stat-my-requests', store.requests.length);
    set('stat-my-evals', store.evalApps.length);
    set('stat-bookmarks', (store.boardBookmarks || []).length + (store.bookmarks || []).length);
    const box = $('home-requests');
    if (!box) return;
    if (!store.requests.length) {
      box.innerHTML = '<p class="muted">아직 만든 의뢰가 없습니다. <button class="link-btn" data-tab-link="quote">표준 견적</button>에서 시작해 보세요.</p>';
    } else {
      box.innerHTML = '<ul class="mini-radar">' + store.requests.slice(0, 5).map((r) =>
        '<li><span>' + esc(r.ts.slice(5)) + ' · ' + esc(r.quote.typeName) + ' · ' + fmtNum(r.quote.area) + '㎡ <span class="muted">(' + STAGES[r.stage] + ')</span></span><b>' + won(r.quote.low) + '~</b></li>'
      ).join('') + '</ul>';
    }
    box.querySelectorAll('[data-tab-link]').forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.tabLink)));
  }

  function setTab(name) {
    closeSheet();
    if (!$('tab-' + name)) return;
    if (name !== 'match') { /* keep chat closed when switching tabs */ closeChat(); }
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const on = b.dataset.tabbar === name;
      b.classList.toggle('active', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (name === 'match') { renderSpecialtyChips(); renderMakers(); renderActiveRequest(); renderSponsored(); }
    if (name === 'rental') { renderRentalPartner(); renderRental(); }
    if (name === 'about') renderRadar();
    if (name === 'biz') { renderBiz(); renderRevenueAxes(); renderAdInventory(); }
    if (name === 'inquiry') { renderInquiryList(); }
    if (name === 'home') updateHomeStats();
    if (name === 'quote') renderQuote();
    if (name === 'board') renderBoard();
    if (name === 'evaluator') { populateProfileForm(); renderEvalOutput(); renderEvalHistory(); updateEvalUI(); renderApplyHistory(); }
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* file:// noop */ }
  }
  function gotoRfpStudio() {
    setTab('quote');
    const el = $('rfp-studio');
    if (el) setTimeout(() => { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); const n = $('rfp-name'); if (n) n.focus({ preventScroll: true }); } catch (e) { /* noop */ } }, 80);
  }

  /* =========================================================
     10) PWA — 서비스 워커 · 설치 · 오프라인 · 바텀시트
     ========================================================= */
  let deferredInstallPrompt = null;
  const TAB_META = {
    home: ['◇', '홈', '12대 전문분야 · 6대 발주처 · 가이드 영상 · 핵심 액션'],
    board: ['▤', '공고 게시판', '평가위원·전문가 섭외·단기 스태프 공고 찾기·등록'],
    quote: ['▦', '견적·RFP', '60초 표준 견적 + RFP 3부 자동 생성'],
    match: ['◎', '매칭·채팅', '제작사 카드 · 스폰서드 슬롯 · 1:1 견적 채팅'],
    rental: ['◈', '장비 렌탈 매칭', '카메라·짐벌·드론·방송·조명·음향·전시 빔프로젝터·스튜디오 렌탈 매칭'],
    evaluator: ['✓', '평가위원', '원클릭 신청·증빙 묶음·신청서 4종 자동 생성'],
    biz: ['₩', '수익 모델', 'B2B 2트랙 · 스폰서 구좌 · 전문가 연결 (별도 협의)'],
    inquiry: ['✉', '1:1 문의', 'B2B 광고·스폰서 / 장비·렌탈 입점 / 전문가·기관 제휴 / 일반 문의'],
    about: ['!', '검증·안내', '냉정한 검증·한계·출처·입찰 레이더']
  };

  let sheetOpen = false;
  function openSheet(title, html) {
    const sheet = $('sheet');
    const back = $('sheet-backdrop');
    if (!sheet || !back) return;
    $('sheet-title').textContent = title;
    $('sheet-body').innerHTML = html;
    back.hidden = false;
    sheet.hidden = false;
    document.body.classList.add('sheet-open');
    sheetOpen = true;
    requestAnimationFrame(() => { back.classList.add('show'); sheet.classList.add('open'); });
    const focusEl = sheet.querySelector('button, [href]');
    if (focusEl) setTimeout(() => { try { focusEl.focus({ preventScroll: true }); } catch (e) { /* noop */ } }, 140);
  }
  function closeSheet() {
    if (!sheetOpen) return;
    const sheet = $('sheet');
    const back = $('sheet-backdrop');
    if (!sheet || !back) return;
    sheetOpen = false;
    sheet.classList.remove('open');
    back.classList.remove('show');
    document.body.classList.remove('sheet-open');
    setTimeout(() => { if (!sheetOpen) { sheet.hidden = true; back.hidden = true; } }, 220);
  }
  function openMenuSheet() {
    const active = (document.querySelector('.tab-panel.active') || {}).id || 'tab-home';
    const cur = active.replace('tab-', '');
    const list = Object.keys(TAB_META).map((k) => {
      const m = TAB_META[k];
      return '<button type="button" class="sheet-menu-item' + (k === cur ? ' active' : '') + '" data-sheet-tab="' + k + '">' +
        '<span class="ico" aria-hidden="true">' + m[0] + '</span>' +
        '<span><strong>' + esc(m[1]) + '</strong><small>' + esc(m[2]) + '</small></span></button>';
    }).join('');
    const html = '<div class="sheet-menu-list">' + list + '</div>' +
      '<div class="sheet-section-title">비즈니스</div>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost btn-sm" id="sheet-inquiry-btn">1:1 문의 게시판</button></div>' +
      '<div class="sheet-section-title">앱</div>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-primary btn-sm" id="sheet-install-btn">앱 설치 (홈 화면에 추가)</button></div>' +
      '<button type="button" class="btn btn-ghost btn-sm sheet-danger" id="sheet-clear-btn" style="width:100%;margin-top:8px">저장 데이터 초기화</button>' +
      '<p class="sheet-note">루멘매치 PWA v2.3 · 오프라인 캐시로 한 번 연 뒤에는 인터넷 없이도 열립니다. 모든 기록은 이 브라우저의 localStorage에만 저장됩니다.</p>';
    openSheet('앱 메뉴', html);
    const body = $('sheet-body');
    body.querySelectorAll('[data-sheet-tab]').forEach((btn) => btn.addEventListener('click', () => {
      const t = btn.dataset.sheetTab;
      closeSheet();
      setTab(t);
    }));
    $('sheet-install-btn').addEventListener('click', promptInstall);
    const inqBtn = $('sheet-inquiry-btn');
    if (inqBtn) inqBtn.addEventListener('click', () => { closeSheet(); openInquiryTab('일반 1:1 문의'); });
    const clearBtn = $('sheet-clear-btn');
    clearBtn.addEventListener('click', () => {
      if (clearBtn.dataset.armed === '1') {
        try { localStorage.removeItem(STORE_KEY); } catch (e) { /* noop */ }
        closeSheet();
        toast('저장 데이터를 초기화했습니다.');
        setTimeout(() => location.reload(), 250);
      } else {
        clearBtn.dataset.armed = '1';
        clearBtn.textContent = '한 번 더 누르면 모든 저장 데이터가 삭제됩니다';
      }
    });
  }

  function openMakerSheet(makerId) {
    const m = MAKERS.find((x) => x.id === makerId);
    if (!m) return;
    const req = getActiveRequest();
    const fit = req ? fitScore(m, req.quote) : null;
    const ct = currentClient();
    const fitHtml = fit != null ? '<span class="fit-badge">적합도 ' + fit + '%</span>' : '<span class="fit-badge">★ ' + m.rating.toFixed(1) + '</span>';
    const html = '<div class="maker-detail-head"><div><h4>' + esc(m.name) + '</h4>' +
      '<span class="maker-region">' + esc(m.region) + ' ' + esc(m.district) + ' · ' + m.since + '년 활동 · ★ ' + m.rating.toFixed(1) + ' (' + m.reviews + ')</span></div>' + fitHtml + '</div>' +
      '<div class="tag-row" style="margin-top:8px">' + m.tags.map((t) => '<span class="tag' + (req && req.quote.tags.includes(t) ? ' hot' : '') + '">' + esc(t) + '</span>').join('') + '</div>' +
      '<div class="badge-row" style="margin-top:8px">' + m.badges.map((b) => '<span class="verify-badge">✓ ' + esc(b) + '</span>').join('') + certBadgesHtml(m, ct, req ? req.quote : null) + '</div>' +
      '<div class="maker-stats" style="margin-top:12px"><div><span>최소 단가</span><b>' + manLabel(m.min) + '~</b></div><div><span>응답 속도</span><b>평균 ' + m.responseMin + '분</b></div><div><span>수행</span><b>' + m.projects + '건</b></div></div>' +
      '<div class="maker-detail-block">' + (fit != null
        ? '<b>내 의뢰 기준 적합도 ' + fit + '%</b> — 분야 태그 일치·평점·응답률·지역·예산 적합을 합산한 데모 점수입니다.'
        : '아직 진행 중인 의뢰가 없어 적합도는 의뢰를 만든 뒤 표시됩니다. <b>견적·RFP</b>에서 조건을 입력하고 매칭을 요청해 보세요.') +
      '<br>추천 인증 배지: <b>' + esc(ct.badge) + '</b> (' + esc(ct.name) + ' 모드)</div>' +
      '<div class="sheet-actions" style="margin-top:14px">' +
        '<button type="button" class="btn btn-chat" data-sheet-chat="' + m.id + '">💬 견적 채팅 열기</button>' +
        '<button type="button" class="btn btn-primary" data-sheet-request-maker="' + m.id + '">이 제작사에 제안 요청</button>' +
        '<button type="button" class="btn btn-ghost" data-sheet-goto-match="1">매칭 결과 보기</button>' +
      '</div>' +
      '<p class="sheet-note">※ 모든 제작사 정보는 데모용 가상 데이터입니다. 실제 서비스에서는 사업자등록·포트폴리오·수행 이력 검증을 거친 업체만 노출합니다.</p>';
    openSheet('제작사 상세', html);
    const body = $('sheet-body');
    body.querySelector('[data-sheet-chat]').addEventListener('click', () => { const id = m.id; closeSheet(); setTimeout(() => openChat(id), 220); });
    body.querySelector('[data-sheet-request-maker]').addEventListener('click', () => { closeSheet(); requestProposalFromMaker(m.id); });
    body.querySelector('[data-sheet-goto-match]').addEventListener('click', () => { closeSheet(); setTab('match'); });
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function updateInstallUI() {
    const installed = isStandalone();
    const btn = $('btn-install');
    const homeBtn = $('btn-install-home');
    if (btn) btn.hidden = installed || !deferredInstallPrompt;
    if (homeBtn) {
      homeBtn.textContent = installed ? '설치됨 ✓' : (deferredInstallPrompt ? '지금 설치' : '설치 방법');
      homeBtn.disabled = !!installed;
    }
  }
  function openInstallSheet() {
    const canPrompt = !!deferredInstallPrompt;
    const html = (canPrompt ? '<div class="sheet-actions" style="margin-bottom:12px"><button type="button" class="btn btn-primary" id="sheet-install-now">지금 앱 설치하기</button></div>' : '') +
      '<p class="muted" style="margin:0;font-size:13.5px">주소창 없이 전체 화면 앱으로 열리고, 한 번 열면 오프라인에서도 저장된 화면이 동작합니다.</p>' +
      '<ol class="sheet-steps">' +
        '<li><b>아이폰·아이패드(사파리)</b> — 하단 <b>공유</b> 버튼 → <b>홈 화면에 추가</b> → <b>추가</b></li>' +
        '<li><b>안드로이드(크롬)</b> — 우측 상단 <b>⋮</b> → <b>앱 설치</b> 또는 <b>홈 화면에 추가</b></li>' +
        '<li><b>데스크톱(크롬·엣지)</b> — 주소창 오른쪽 <b>설치</b> 아이콘 → <b>설치</b></li>' +
      '</ol>' +
      '<p class="sheet-note">※ 정식 설치(standalone)와 Service Worker 오프라인 캐시는 HTTPS 또는 localhost에서 동작합니다. 파일을 직접 연 경우(file://)에는 화면은 그대로 동작하지만 설치·오프라인 캐시는 지원되지 않습니다.</p>';
    openSheet('앱 설치 안내', html);
    const now = $('sheet-install-now');
    if (now) now.addEventListener('click', doInstallPrompt);
  }
  async function doInstallPrompt() {
    if (!deferredInstallPrompt) { openInstallSheet(); return; }
    const evt = deferredInstallPrompt;
    deferredInstallPrompt = null;
    try {
      evt.prompt();
      const choice = await evt.userChoice;
      if (choice && choice.outcome === 'accepted') toast('앱 설치를 시작했습니다.');
      else toast('설치를 취소했습니다. 언제든 다시 설치할 수 있습니다.');
    } catch (e) { /* noop */ }
    closeSheet();
    updateInstallUI();
  }
  function promptInstall() {
    if (isStandalone()) { toast('이미 앱으로 설치되어 실행 중입니다.'); return; }
    if (deferredInstallPrompt) doInstallPrompt(); else openInstallSheet();
  }
  function updateOnlineStatus() {
    const b = $('offline-banner');
    if (b) b.hidden = navigator.onLine !== false;
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallUI();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updateInstallUI();
    toast('홈 화면에 앱으로 설치되었습니다.');
  });
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!secure) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              toast('새 버전이 준비되었습니다. 새로고침하면 적용됩니다.');
            }
          });
        });
      }).catch(() => { /* 등록 실패 시에도 앱은 정상 동작 */ });
    });
  }
  function copyText(t, title) {
    const openFallback = () => openCopySheet(t, title || '복사용 텍스트');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(() => toast('클립보드에 복사했습니다.'), openFallback);
        return;
      }
    } catch (e) { /* fallthrough */ }
    openFallback();
  }
  function openCopySheet(text, title) {
    openSheet(title, '<p class="hint" style="margin:0 0 8px">이 화면에서는 자동 복사가 막혀 있을 수 있습니다. 아래 텍스트를 길게 눌러 전체 선택한 뒤 복사해 주세요.</p>' +
      '<div class="export-preview" id="copy-sheet-text">' + esc(text) + '</div>' +
      '<div class="sheet-actions" style="margin-top:10px"><button type="button" class="btn btn-primary btn-sm" id="copy-sheet-select">전체 선택</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="copy-sheet-close">닫기</button></div>');
    const box = $('copy-sheet-text');
    const selBtn = $('copy-sheet-select');
    if (selBtn && box) selBtn.addEventListener('click', () => {
      try {
        const range = document.createRange();
        range.selectNodeContents(box);
        const sel = window.getSelection();
        sel.removeAllRanges(); sel.addRange(range);
        box.scrollIntoView({ block: 'nearest' });
        toast('전체 선택했습니다. 길게 눌러 복사하세요.');
      } catch (e) { toast('텍스트를 길게 눌러 선택해 주세요.'); }
    });
    const closeBtn = $('copy-sheet-close');
    if (closeBtn) closeBtn.addEventListener('click', closeSheet);
  }

  /* =========================================================
     10-B) v2.0~v2.2 — 10대 전문분야(AI·AX·생성형AI 독립, 인터넷방송·라이브영상, 유튜브·SNS 콘텐츠 제작) · 공고 게시판 · 원클릭 신청 · 문의 · 수익 모델
     ========================================================= */
  function dateDiffDays(iso) {
    const a = new Date(iso + 'T00:00:00');
    const b = new Date(isoToday(0) + 'T00:00:00');
    return Math.round((a - b) / 86400000);
  }
  function ddayInfo(due) {
    const d = dateDiffDays(due);
    if (d < 0) return { d, open: false, urgent: false, label: '마감', cls: 'closed' };
    if (d === 0) return { d, open: true, urgent: true, label: 'D-DAY', cls: 'soon' };
    return { d, open: true, urgent: d <= 7, label: 'D-' + d, cls: d <= 7 ? 'soon' : '' };
  }

  function renderDomainStrip() {
    const box = $('home-domains');
    if (!box) return;
    box.innerHTML = FIELDS12.map((f, i) =>
      '<button type="button" class="domain-tile' + (f.id === 'ai' ? ' domain-ai' : '') + '" data-field-link="' + esc(f.name) + '" data-field-id="' + esc(f.id) + '">' +
      '<span class="dt-no">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</span>' +
      '<strong>' + esc(f.name) + '</strong>' +
      '<span class="dt-en">' + esc(f.en) + '</span>' +
      '<span class="dt-desc">' + esc(f.desc) + '</span>' +
      (f.tags ? '<span class="dt-tags">' + f.tags.map(esc).join(' · ') + '</span>' : '') +
      '</button>'
    ).join('');
  }

  /* ---------- 공고 게시판 (샘플 8건 + 내가 등록한 공고) ---------- */
  const NOTICE_CATS = ['제안서평가위원', '자문위원', '컨설팅', '전문위원', '심사·감수', '연구·용역 RFP', '전문가 섭외·컨설팅·자문', '프로젝트 스태프·단기 섭외'];
  const EXPERT_CAT = '전문가 섭외·컨설팅·자문';
  const STAFF_CAT = '프로젝트 스태프·단기 섭외';
  /* 전문가 섭외 역량 태그 (v2.3) — 정직원 채용 아님(위촉·용역·자문) */
  const EXPERT_TAGS = ['AX 강연', 'RFP 자문', '사업기획 컨설팅', '심사/평가위원', '기술감리', '현장감독'];
  /* 프로젝트 스태프·프리랜서 단기 섭외 포지션 (v2.3) */
  const STAFF_POSITIONS = ['카메라 오퍼레이터', '프로젝션 맵핑 기사', '드론 조종사', '유튜브 편집자', '조명·음향 기사', '현장 스태프'];
  const DEAL_DISCLAIMER = '루멘매치는 위촉·용역·직거래를 연결하는 중개 플랫폼이며 근로계약·채용 알선이 아닙니다.';
  function sampleNotices() {
    const y = new Date().getFullYear() + 1;
    const mk = (o) => Object.assign({ sample: true, pinned: false, urgent: false, mine: false, createdAt: isoToday(-3) }, o);
    return [
      mk({ id: 'bn1', cat: '제안서평가위원', org: '○○특별시 문화본부', orgType: 'gov', field: '실감영상·XR', regionCode: 'seoul', district: '마포구',
        title: y + '년 문화비축기지 실감영상 상설 콘텐츠 제작·설치 용역 제안서 평가위원 모집', noticeNo: y + '-실감-011',
        due: isoToday(3), evalDate: isoToday(16), count: 6, fee: 30, budget: 42000, pinned: true, urgent: true,
        desc: '몰입형 실감영상 상설관 조성 사업의 제안서 평가위원(기술·가격 평가)을 모집합니다. 실감미디어·영상 제작 5년 이상 경력자 우대.' }),
      mk({ id: 'bn2', cat: '제안서평가위원', org: '○○시설관리공단', orgType: 'pubinst', field: '미디어아트', regionCode: 'busan', district: '해운대구',
        title: '광안대교 야간 미디어아트 콘텐츠 연출 용역 평가위원 모집', noticeNo: '2026-미아-204',
        due: isoToday(5), evalDate: isoToday(18), count: 5, fee: 25, budget: 9500, urgent: true,
        desc: '교량 파사드 프로젝션 맵핑·야간 미디어아트 연출 용역의 제안서 평가위원을 모집합니다. 프로젝션 맵핑·미디어아트 실적 필수.' }),
      mk({ id: 'bn3', cat: '제안서평가위원', org: '○○문화재단', orgType: 'related', field: '전시', regionCode: 'seoul', district: '종로구',
        title: y + ' 상반기 기획전시 〈도시의 빛〉 전시기획·연출 용역 제안서 평가위원 모집', noticeNo: '2026-CF-072',
        due: isoToday(7), evalDate: isoToday(19), count: 5, fee: 20, budget: 12000,
        desc: '도시와 빛을 주제로 한 기획전시의 전시기획·공간연출·운영 용역 평가위원을 모집합니다. 전시기획·큐레이션 경력자 우대.' }),
      mk({ id: 'bn4', cat: '연구·용역 RFP', org: '○○콘텐츠진흥원', orgType: 'related', field: 'AI·AX·생성형AI', sub: 'AI 전시·인터랙티브', regionCode: 'daejeon', district: '유성구',
        title: 'AI·XR 체험형 공공문화 콘텐츠 개발 사업 연구·용역 RFP 공고', noticeNo: '2026-AX-318',
        due: isoToday(9), evalDate: isoToday(21), count: 7, fee: 30, budget: 38000, pinned: true,
        desc: 'AI 생성·XR·인터랙티브 체험 콘텐츠 개발 연구·용역의 수행기관을 공모합니다. 참여 연구진·기술 적합성 검토를 함께 진행합니다.' }),
      mk({ id: 'bn5', cat: '컨설팅', org: '○○주식회사', orgType: 'corp', field: '콘텐츠', regionCode: 'seoul', district: '강남구',
        title: '브랜드 콘텐츠 IP 기획·제작 컨설팅 파트너 모집', noticeNo: 'BR-' + y + '-07',
        due: isoToday(15), evalDate: isoToday(26), count: 3, fee: 30, budget: 8000,
        desc: '브랜드 시리즈 콘텐츠 IP 기획·제작 파트너의 컨설팅 제안을 평가할 전문가를 모집합니다. 콘텐츠 기획·IP 비즈니스 경력자 우대.' }),
      mk({ id: 'bn6', cat: '자문위원', org: '○○문화진흥원', orgType: 'related', field: '팝업', regionCode: 'gyeonggi', district: '수원시',
        title: y + ' 청년문화 팝업스토어 기획·운영 자문위원 위촉 공고', noticeNo: '2026-POP-045',
        due: isoToday(18), evalDate: isoToday(29), count: 5, fee: 20, budget: 3200,
        desc: '청년문화 팝업스토어 기획·공간연출·운영 사업의 자문위원을 위촉합니다. 팝업·브랜드 체험 기획 경력 우대.' }),
      mk({ id: 'bn7', cat: '전문위원', org: '○○문화전당', orgType: 'pubinst', field: '공간연출', regionCode: 'gwangju', district: '동구',
        title: '상설 전시관 공간연출·조명 연출 용역 전문위원 모집', noticeNo: '2026-SP-112',
        due: isoToday(22), evalDate: isoToday(33), count: 5, fee: 25, budget: 6800,
        desc: '상설 전시관 리뉴얼 공간연출·조명·사이니지 설치 용역의 기술 검토를 담당할 전문위원을 모집합니다. 공간디자인·조명 연출 경력자 우대.' }),
      mk({ id: 'bn8', cat: '제안서평가위원', org: '○○시청', orgType: 'gov', field: '미디어', regionCode: 'gangwon', district: '춘천시',
        title: '지역 방송·온라인 미디어 콘텐츠 제작 용역 제안서 평가위원 모집', noticeNo: '2026-MED-039',
        due: isoToday(-2), evalDate: isoToday(12), count: 4, fee: 20, budget: 4500,
        desc: '지역 방송·온라인 미디어 콘텐츠 제작 용역의 제안서 평가위원을 모집합니다. 영상·방송 제작 경력자 우대.' }),
      mk({ id: 'bn9', cat: '심사·감수', org: '○○영상위원회', orgType: 'related', field: '미디어', regionCode: 'seoul', district: '서초구',
        title: y + ' 지역영상 지원사업 심사·감수위원 모집', noticeNo: '2026-FV-088',
        due: isoToday(6), evalDate: isoToday(17), count: 6, fee: 25, budget: 5500, urgent: true,
        desc: '지역영상 지원사업의 심사 및 제작물 감수위원을 모집합니다. 영상 제작·방송 심의·감수 경력자 우대.' }),
      mk({ id: 'bn10', cat: '컨설팅', org: '○○전시기획사', orgType: 'corp', field: '전시', regionCode: 'seoul', district: '용산구',
        title: '2027 기업 전시 참가·부스 연출 컨설팅 자문단 모집', noticeNo: 'EX-' + y + '-31',
        due: isoToday(12), evalDate: isoToday(23), count: 4, fee: 30, budget: 4000,
        desc: '기업 전시 참가·부스 연출·운영을 자문할 컨설팅 자문단을 모집합니다. 전시 디자인·부스 기획·해외 전시 경력 우대.' }),
      mk({ id: 'bn11', cat: '자문위원', org: '○○테크노파크', orgType: 'pubinst', field: '실감영상·XR', regionCode: 'incheon', district: '연수구',
        title: 'AI·XR 콘텐츠 기업 기술 자문위원 위촉 공고', noticeNo: '2026-TP-207',
        due: isoToday(20), evalDate: isoToday(31), count: 4, fee: 25, budget: 5000,
        desc: 'AI·XR 콘텐츠 기업의 기술 사업화를 자문할 자문위원을 위촉합니다. AI·XR 개발·사업화 경력 5년 이상 우대.' }),
      mk({ id: 'bn12', cat: '연구·용역 RFP', org: '○○대학교 산학협력단', orgType: 'university', field: '콘텐츠', regionCode: 'gyeonggi', district: '성남시',
        title: '지역 콘텐츠 IP 육성 정책 연구·용역 RFP 공고', noticeNo: 'RND-' + y + '-014',
        due: isoToday(16), evalDate: isoToday(27), count: 5, fee: 20, budget: 3600,
        desc: '지역 콘텐츠 IP 육성 정책·생태계 연구 용역의 수행기관을 공모합니다. 콘텐츠 산업 정책·IP 연구 경력 우대.' }),
      mk({ id: 'bn13', cat: '전문위원', org: '○○테크노파크', orgType: 'pubinst', field: '콘텐츠', regionCode: 'incheon', district: '연수구',
        title: '2027 콘텐츠 산업 육성 멘토링 전문위원 모집', noticeNo: '2026-TP-210',
        due: isoToday(11), evalDate: isoToday(24), count: 8, fee: 20, budget: 6000,
        desc: '콘텐츠 스타트업 멘토링을 담당할 전문위원을 모집합니다. 콘텐츠 기획·제작·투자 분야 경력자 우대.' }),
      mk({ id: 'bn14', cat: '제안서평가위원', org: '○○지역정보개발원', orgType: 'pubinst', field: 'AI·AX·생성형AI', sub: 'AI 모델·데이터·SW 평가', regionCode: 'seoul', district: '송파구',
        title: y + '년 공공데이터 AI·SW 통합 구축 용역 제안서 평가위원 모집', noticeNo: '2027-AI-104',
        due: isoToday(10), evalDate: isoToday(22), count: 5, fee: 30, budget: 28000,
        desc: '공공데이터 기반 AI 모델·데이터 파이프라인·SW 통합 구축 용역의 제안서 평가위원을 모집합니다. AI 모델 평가·데이터 품질·SW 아키텍처 경력 5년 이상 우대.' }),
      mk({ id: 'bn15', cat: '자문위원', org: '○○특별시 디지털정책과', orgType: 'gov', field: 'AI·AX·생성형AI', sub: '생성형 AI', regionCode: 'seoul', district: '중구',
        title: y + '년 생성형 AI 행정 도입·AI 윤리 거버넌스 자문위원 위촉 공고', noticeNo: '2026-AI-058',
        due: isoToday(13), evalDate: isoToday(25), count: 4, fee: 25, budget: 6000,
        desc: '생성형 AI의 공공 행정 도입 전략과 AI 윤리·개인정보·환각(hallucination) 대응 거버넌스를 자문할 위원을 위촉합니다. 생성형 AI 도입·AI 윤리 정책 경력자 우대.' }),
      mk({ id: 'bn16', cat: '컨설팅', org: '○○도시공사', orgType: 'pubinst', field: 'AI·AX·생성형AI', sub: 'AX 전략·컨설팅', regionCode: 'gyeonggi', district: '성남시',
        title: y + '년 공공기관 AX 업무자동화 로드맵 수립 컨설팅 자문단 모집', noticeNo: '2027-AX-021',
        due: isoToday(17), evalDate: isoToday(29), count: 4, fee: 30, budget: 9000,
        desc: '공공기관 내부 행정·민원 업무의 AX(인공지능 전환) 로드맵과 업무자동화 과제 발굴을 자문할 컨설팅 자문단을 모집합니다. AX 전략·RPA·AI 에이전트 도입 컨설팅 경력 우대.' }),
      mk({ id: 'bn17', cat: '전문위원', org: '○○영상산업진흥원', orgType: 'related', field: 'AI·AX·생성형AI', sub: 'AI 영상·VFX', regionCode: 'busan', district: '해운대구',
        title: y + '년 AI 영상·VFX 제작 지원사업 전문위원(기술 심의) 모집', noticeNo: '2026-AV-233',
        due: isoToday(21), evalDate: isoToday(33), count: 5, fee: 25, budget: 7200,
        desc: 'AI 영상 생성·VFX·합성 파이프라인을 활용한 제작 지원사업의 기술 심의를 담당할 전문위원을 모집합니다. AI 영상·콘텐츠 제작·VFX 실무 경력자 우대.' }),
      mk({ id: 'bn18', cat: '연구·용역 RFP', org: '○○디지털진흥원', orgType: 'related', field: 'AI·AX·생성형AI', sub: 'AI 에이전트·업무자동화', regionCode: 'daejeon', district: '유성구',
        title: y + '년 민원 응대 AI 에이전트 구축·운영 연구·용역 RFP 공고', noticeNo: '2027-AG-042',
        due: isoToday(24), evalDate: isoToday(36), count: 6, fee: 30, budget: 30000,
        desc: 'LLM·RAG 기반 민원 응대 AI 에이전트 구축·운영 연구·용역의 수행기관을 공모합니다. AI 에이전트·챗봇 구축·운영 경험과 기술 적합성을 함께 검토합니다.' }),
      mk({ id: 'bn19', cat: '제안서평가위원', org: '○○방송문화재단', orgType: 'related', field: '인터넷방송·라이브영상', regionCode: 'seoul', district: '마포구',
        title: y + '년 시민참여 라이브 스트리밍·웨비나 제작·송출 용역 제안서 평가위원 모집', noticeNo: '2027-LIVE-042',
        due: isoToday(12), evalDate: isoToday(24), count: 5, fee: 25, budget: 6800,
        desc: '유튜브·치지직·SOOP 동시 송출, 스튜디오·OB밴 운영, 웨비나 이원중계를 포함한 라이브 스트리밍 제작·송출 용역의 제안서 평가위원을 모집합니다. 인터넷방송·라이브 제작 실적 우대.' }),
      mk({ id: 'bn20', cat: '전문위원', org: '○○미디어그룹', orgType: 'corp', field: '유튜브·SNS 콘텐츠 제작', regionCode: 'gyeonggi', district: '성남시',
        title: y + '년 브랜드 유튜브 채널 운영·쇼츠·릴스 패키지 제작 전문위원 모집', noticeNo: '2027-SNS-115',
        due: isoToday(16), evalDate: isoToday(27), count: 4, fee: 20, budget: 4200,
        desc: '유튜브 롱폼·쇼츠, 인스타그램 릴스·틱톡, 썸네일·편집·자막·모션그래픽, 브랜드 채널 운영을 포함한 SNS 콘텐츠 제작 파트너의 전문위원을 모집합니다. 유튜브·SNS 콘텐츠 기획·제작 경력자 우대.' }),
      mk({ id: 'bn21', cat: '연구·용역 RFP', org: '○○융합기술연구원', orgType: 'lab', field: '실감영상·XR', regionCode: 'daejeon', district: '유성구',
        title: y + '년 실감영상·XR 기술개발 연구용역 RFP 공고', noticeNo: '2027-RI-058',
        due: isoToday(19), evalDate: isoToday(31), count: 6, fee: 30, budget: 26000,
        desc: '실감영상·XR 기술개발 연구용역의 수행기관을 공모합니다. 연구책임자·연구진 실적과 기술성, 보안·특허 검토를 함께 진행합니다.' }),
      /* ---- v2.3: 11 웹·앱·플랫폼·데이터 / 12 브랜딩·디자인·마케팅 샘플 ---- */
      mk({ id: 'bn22', cat: '제안서평가위원', org: '○○문화정보원', orgType: 'pubinst', field: '웹·앱·플랫폼·데이터', regionCode: 'seoul', district: '종로구',
        title: y + '년 예약·전시 안내 웹앱·키오스크 SW 통합 구축 용역 제안서 평가위원 모집', noticeNo: '2027-WEB-061',
        due: isoToday(11), evalDate: isoToday(23), count: 5, fee: 25, budget: 14000,
        desc: '예약·전시 안내 웹앱, 현장 키오스크 소프트웨어, 데이터 대시보드, 공공데이터 API 연동을 포함한 통합 구축 용역의 제안서 평가위원을 모집합니다. 웹·앱 개발·데이터 시각화·API 아키텍처 경력 5년 이상 우대.' }),
      mk({ id: 'bn23', cat: '전문위원', org: '○○도시브랜드재단', orgType: 'related', field: '브랜딩·디자인·마케팅', regionCode: 'busan', district: '수영구',
        title: y + ' 도시브랜드 BI·전시 그래픽·디지털 캠페인 통합 브랜딩 용역 전문위원 모집', noticeNo: '2027-BR-118',
        due: isoToday(14), evalDate: isoToday(26), count: 4, fee: 25, budget: 8800,
        desc: '도시브랜드 BI/CI 개발, 전시 그래픽·홍보물, 퍼포먼스·디지털 캠페인과 SNS 광고를 묶은 통합 브랜딩 용역의 기술 검토 전문위원을 모집합니다. 브랜드 전략·그래픽 디자인·퍼포먼스 마케팅 실무 경력자 우대.' }),
      /* ---- v2.3: 전문가 섭외·컨설팅·자문 샘플 (정직원 채용 아님) ---- */
      mk({ id: 'bn24', cat: EXPERT_CAT, org: '○○공공디지털원', orgType: 'pubinst', field: 'AI·AX·생성형AI', sub: 'AX 전략·컨설팅', regionCode: 'seoul', district: '중구',
        title: y + ' 공공기관 관리자 대상 AX 전환 리더십 특강(AX 강연) 강연자 섭외', noticeNo: '2027-EXP-014',
        due: isoToday(12), evalDate: isoToday(24), count: 1, fee: null,
        tags: ['AX 강연', '사업기획 컨설팅'], expertPeriod: '2027년 2월 중 2시간 특강 1회 (온·오프라인 협의)',
        desc: '공공기관 관리자 대상 AX(인공지능 전환) 리더십 특강 강연자를 섭외합니다. 공공 AX 로드맵·업무자동화 사례 중심으로 90~120분 강연이 가능한 전문가를 찾습니다.' }),
      mk({ id: 'bn25', cat: EXPERT_CAT, org: '○○문화관광재단', orgType: 'related', field: '콘텐츠', regionCode: 'gyeonggi', district: '수원시',
        title: y + ' 지역 콘텐츠 사업 RFP 자문·사업기획 컨설팅 자문위원 섭외', noticeNo: '2027-EXP-019',
        due: isoToday(18), evalDate: isoToday(30), count: 2, fee: null,
        tags: ['RFP 자문', '사업기획 컨설팅', '심사/평가위원'], expertPeriod: '2027년 2월~4월 · 월 1회 자문회의(총 3회)',
        desc: '지역 콘텐츠 지원사업의 제안요청서(RFP) 설계 자문과 사업기획 컨설팅, 지원사업 심사·평가위원 활동을 함께할 전문가를 섭외합니다. 콘텐츠 사업 기획·공모 심사 경력자 우대.' }),
      /* ---- v2.3: 프로젝트 스태프·프리랜서 단기 섭외 샘플 (정직원 채용 아님) ---- */
      mk({ id: 'bn26', cat: STAFF_CAT, org: '○○미디어제작사', orgType: 'corp', field: '미디어', regionCode: 'seoul', district: '마포구',
        title: y + ' 현장 촬영 카메라 오퍼레이터 1일 단기 섭외', noticeNo: '2027-STF-021',
        due: isoToday(10), evalDate: isoToday(15), count: 1, fee: null,
        position: '카메라 오퍼레이터', workDate: isoToday(21), workPeriod: isoToday(21) + ' 09:00~18:00 (1일) · 협의 가능',
        dayRate: '일당 25만~35만원', positions: ['카메라 오퍼레이터', '조명·음향 기사'],
        desc: '기업 홍보영상 현장 촬영을 함께할 카메라 오퍼레이터(프리랜서)를 단기 섭외합니다. 시네마 카메라 운용 경험자 우대, 장비는 현장 지급.' }),
      mk({ id: 'bn27', cat: STAFF_CAT, org: '○○전시연출사', orgType: 'corp', field: '미디어아트', regionCode: 'busan', district: '해운대구',
        title: y + ' 전시 오프닝 프로젝션 맵핑 기사(설치·캘리브레이션) 단기 섭외', noticeNo: '2027-STF-024',
        due: isoToday(13), evalDate: isoToday(18), count: 2, fee: null,
        position: '프로젝션 맵핑 기사', workDate: isoToday(24), workPeriod: isoToday(24) + '~' + isoToday(26) + ' (3일) · 설치·리허설 포함',
        dayRate: '일당 30만~45만원', positions: ['프로젝션 맵핑 기사', '현장 스태프'],
        desc: '전시 오프닝 프로젝션 맵핑 설치·캘리브레이션·리허설을 맡을 맵핑 기사를 단기 섭외합니다. 매핑 프로그램(Resolume 등) 운용과 프로젝터 설치 경험자 우대.' }),
      mk({ id: 'bn28', cat: STAFF_CAT, org: '○○브랜드채널', orgType: 'corp', field: '유튜브·SNS 콘텐츠 제작', regionCode: 'gyeonggi', district: '성남시',
        title: y + ' 브랜드 유튜브 쇼츠·릴스 유튜브 편집자 주 3일 단기 섭외', noticeNo: '2027-STF-027',
        due: isoToday(16), evalDate: isoToday(21), count: 1, fee: null,
        position: '유튜브 편집자', workDate: isoToday(27), workPeriod: isoToday(27) + '부터 4주 · 주 3일(협의)',
        dayRate: '일당 18만~28만원', positions: ['유튜브 편집자'],
        desc: '브랜드 유튜브 쇼츠·인스타 릴스 편집을 맡을 프리랜서 유튜브 편집자를 단기 섭외합니다. 프리미어·파이널컷·애프터이펙트 활용과 자막·썸네일 작업 가능자.' })
    ];
  }
  function allNotices() { return sampleNotices().concat(store.boardNotices || []); }
  function findNotice(id) {
    const n = allNotices().find((x) => x.id === id);
    if (n) return n;
    const app = (store.applications || []).find((a) => a.noticeId === id);
    return app ? app.notice : null;
  }

  let boardCat = '전체';
  let boardField = '전체';
  let boardOrgType = 'all';
  let boardRegion = 'all';
  let boardDistrict = '전체';
  let boardDeadline = 'open';
  let boardSort = 'due';
  let boardSearch = '';

  function renderBoardFieldChips() {
    const box = $('board-field-chips');
    if (!box) return;
    const chips = [{ name: '전체', label: '전체' }].concat(FIELDS12.map((f) => ({ name: f.name, label: fieldChipLabel(f) })));
    box.innerHTML = '<span class="filter-label">분야</span>' + chips.map((c) =>
      '<button type="button" class="filter-chip' + (c.name === boardField ? ' active' : '') + '" data-board-field="' + esc(c.name) + '" aria-pressed="' + (c.name === boardField) + '">' + esc(c.label) + '</button>'
    ).join('');
  }
  function renderBoardCatChips() {
    const box = $('board-cat-chips');
    if (!box) return;
    box.innerHTML = '<span class="filter-label">유형</span>' + ['전체'].concat(NOTICE_CATS).map((c) =>
      '<button type="button" class="filter-chip' + (c === boardCat ? ' active' : '') + '" data-board-cat="' + esc(c) + '" aria-pressed="' + (c === boardCat) + '">' + esc(c) + '</button>'
    ).join('');
  }
  function boardFilteredList() {
    const q = (boardSearch || '').trim().toLowerCase();
    let list = allNotices().map((n) => Object.assign({}, n, { dd: ddayInfo(n.due) }));
    list = list.filter((n) => {
      if (boardCat !== '전체' && n.cat !== boardCat) return false;
      if (boardOrgType !== 'all' && n.orgType !== boardOrgType) return false;
      if (boardField !== '전체' && n.field !== boardField) return false;
      if (boardRegion !== 'all' && n.regionCode !== boardRegion) return false;
      if (boardDistrict !== '전체' && n.district !== boardDistrict) return false;
      if (boardDeadline === 'open' && !n.dd.open) return false;
      if (boardDeadline === 'urgent' && !n.dd.urgent) return false;
      if (boardDeadline === 'closed' && n.dd.open) return false;
      if (store.boardMineOnly && !n.mine) return false;
      if (q && (n.title + ' ' + n.org + ' ' + n.noticeNo + ' ' + n.field + ' ' + (n.sub || '') + ' ' + (n.cat || '') + ' ' + ((n.tags || []).join(' ')) + ' ' + (n.position || '') + ' ' + ((n.positions || []).join(' ')) + ' ' + (n.dayRate || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    list.sort((a, b) => {
      if (boardSort === 'latest') return String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || a.dd.d - b.dd.d;
      if (boardSort === 'budget') return (b.budget || 0) - (a.budget || 0);
      const pin = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pin) return pin;
      return a.dd.d - b.dd.d;
    });
    return list;
  }
  function isExpertNotice(n) { return !!n && n.cat === EXPERT_CAT; }
  function isStaffNotice(n) { return !!n && n.cat === STAFF_CAT; }
  function serviceCardHtml(n) {
    const dd = n.dd || ddayInfo(n.due);
    const regionName = regionLabel(n.regionCode) || '';
    const staff = isStaffNotice(n);
    const bookmarked = store.boardBookmarks.includes(n.id);
    const badges = [];
    if (n.mine) badges.push('<span class="pill ink">내가 등록</span>');
    if (n.sample) badges.push('<span class="pill soft">샘플</span>');
    if (n.pinned) badges.push('<span class="pill blue">상단 노출</span>');
    if (n.urgent && dd.open) badges.push('<span class="pill warn">긴급</span>');
    const tags = (n.tags && n.tags.length) ? n.tags : (staff ? (n.positions || (n.position ? [n.position] : [])) : []);
    const positions = staff ? (n.positions || (n.position ? [n.position] : [])) : [];
    const meta = staff
      ? '<dl class="notice-meta">' +
          '<div><dt>투입일</dt><dd>' + esc(n.workDate || n.due) + '</dd></div>' +
          '<div><dt>포지션</dt><dd>' + esc(positions.join(' · ')) + '</dd></div>' +
          '<div><dt>지역</dt><dd>' + esc(regionName + ' ' + (n.district || '')) + '</dd></div>' +
          '<div><dt>일당 범위</dt><dd>' + esc(n.dayRate || '별도 협의') + '</dd></div>' +
          '<div><dt>근무 기간</dt><dd>' + esc(n.workPeriod || '') + '</dd></div>' +
          '<div><dt>모집 마감</dt><dd>' + esc(n.due) + '</dd></div>' +
        '</dl>'
      : '<dl class="notice-meta">' +
          '<div><dt>활동 일정</dt><dd>' + esc(n.expertPeriod || '별도 협의') + '</dd></div>' +
          '<div><dt>지역</dt><dd>' + esc(regionName + ' ' + (n.district || '')) + '</dd></div>' +
          '<div><dt>섭외 인원</dt><dd>' + esc(n.count || 1) + '명</dd></div>' +
          '<div><dt>섭외 조건</dt><dd>별도 협의 · 맞춤 견적</dd></div>' +
          '<div><dt>모집 마감</dt><dd>' + esc(n.due) + '</dd></div>' +
          '<div><dt>공고번호</dt><dd>' + esc(n.noticeNo) + '</dd></div>' +
        '</dl>';
    return '<article class="notice-card service-card ' + (staff ? 'staff-card' : 'expert-card') + (dd.open ? '' : ' is-closed') + '" data-notice-id="' + esc(n.id) + '" data-cat="' + esc(n.cat) + '" data-service-kind="' + (staff ? 'staff' : 'expert') + '">' +
      '<div class="notice-top"><span class="pill notice-cat">' + esc(staff ? '프로젝트 스태프' : '전문가 섭외') + '</span><span class="notice-org">' + esc(n.org) + '</span>' + badges.join('') +
        '<span class="notice-dday ' + dd.cls + '">' + esc(dd.label) + '</span></div>' +
      '<h3 class="notice-title">' + esc(n.title) + '</h3>' +
      '<div class="tag-row"><span class="tag hot">' + esc(n.field) + '</span>' + tags.map((t) => '<span class="tag sub">' + esc(t) + '</span>').join('') + '<span class="tag">' + esc(EVAL_ORG_NAMES[n.orgType] || '발주기관') + '</span></div>' +
      meta +
      '<p class="notice-desc">' + esc(n.desc || '') + '</p>' +
      '<p class="service-note">' + (staff ? '단기·프리랜서 용역 섭외이며 근로계약·채용 알선이 아닙니다.' : '위촉·자문·용역 섭외이며 근로계약·채용 알선이 아닙니다.') + '</p>' +
      '<div class="notice-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-service-request="' + esc(n.id) + '" data-service-kind="' + (staff ? 'staff' : 'expert') + '">' + (dd.open ? '섭외 요청하기 →' : '섭외 요청 양식 보기') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-notice-detail="' + esc(n.id) + '">공고 상세</button>' +
        '<button type="button" class="btn btn-ghost btn-sm bookmark-btn' + (bookmarked ? ' on' : '') + '" data-board-bookmark="' + esc(n.id) + '">' + (bookmarked ? '★ 관심' : '☆ 관심') + '</button>' +
      '</div>' +
    '</article>';
  }
  function noticeCardHtml(n) {
    if (isExpertNotice(n) || isStaffNotice(n)) return serviceCardHtml(n);
    const dd = n.dd || ddayInfo(n.due);
    const regionName = regionLabel(n.regionCode) || '';
    const applied = (store.applications || []).some((a) => a.noticeId === n.id);
    const bookmarked = store.boardBookmarks.includes(n.id);
    const badges = [];
    if (n.mine) badges.push('<span class="pill ink">내가 등록</span>');
    if (n.sample) badges.push('<span class="pill soft">샘플</span>');
    if (n.pinned) badges.push('<span class="pill blue">상단 노출</span>');
    if (n.matchBadge) badges.push('<span class="pill ok">맞춤 위원 추천</span>');
    if (n.urgent && dd.open) badges.push('<span class="pill warn">긴급</span>');
    return '<article class="notice-card' + (dd.open ? '' : ' is-closed') + (n.pinned ? ' is-pinned' : '') + '" data-notice-id="' + esc(n.id) + '" data-cat="' + esc(n.cat || '') + '">' +
      '<div class="notice-top"><span class="pill notice-cat">' + esc(n.cat || '제안서평가위원') + '</span><span class="notice-org">' + esc(n.org) + '</span>' + badges.join('') +
        '<span class="notice-dday ' + dd.cls + '">' + esc(dd.label) + '</span></div>' +
      '<h3 class="notice-title">' + esc(n.title) + '</h3>' +
      '<div class="tag-row"><span class="tag hot">' + esc(n.field) + '</span>' + (n.sub ? '<span class="tag sub">' + esc(n.sub) + '</span>' : '') + '<span class="tag">' + esc(EVAL_ORG_NAMES[n.orgType] || '발주기관') + '</span><span class="pill amber">수당·자문료 ' + esc(n.fee) + '만원</span></div>' +
      '<dl class="notice-meta">' +
        '<div><dt>지역</dt><dd>' + esc(regionName + ' ' + (n.district || '')) + '</dd></div>' +
        '<div><dt>모집 마감</dt><dd>' + esc(n.due) + '</dd></div>' +
        '<div><dt>제안서 평가일</dt><dd>' + esc(n.evalDate) + '</dd></div>' +
        '<div><dt>모집 인원 · 수당</dt><dd>' + esc(n.count) + '명 · ' + esc(n.fee) + '만원</dd></div>' +
        '<div><dt>사업예산</dt><dd>' + won(n.budget || 0) + '</dd></div>' +
        '<div><dt>공고번호</dt><dd>' + esc(n.noticeNo) + '</dd></div>' +
      '</dl>' +
      '<p class="notice-desc">' + esc(n.desc || '') + '</p>' +
      '<div class="notice-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-apply="' + esc(n.id) + '">' + (dd.open ? '바로 신청하기 →' : '신청서 양식 보기') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-notice-detail="' + esc(n.id) + '">공고 상세</button>' +
        '<button type="button" class="btn btn-ghost btn-sm bookmark-btn' + (bookmarked ? ' on' : '') + '" data-board-bookmark="' + esc(n.id) + '">' + (bookmarked ? '★ 관심' : '☆ 관심') + '</button>' +
        (applied ? '<span class="notice-applied">✓ 신청서 생성됨</span>' : '') +
      '</div>' +
    '</article>';
  }
  function renderBoard() {
    const grid = $('notice-grid');
    if (!grid) return;
    const all = allNotices().map((n) => Object.assign({}, n, { dd: ddayInfo(n.due) }));
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('board-stat-open', all.filter((n) => n.dd.open).length);
    set('board-stat-urgent', all.filter((n) => n.dd.urgent).length);
    set('board-stat-bookmarks', store.boardBookmarks.length);
    set('board-stat-mine', (store.boardNotices || []).length);
    const mineBtn = $('btn-board-filter-mine');
    if (mineBtn) {
      mineBtn.textContent = store.boardMineOnly ? '✓ 내가 쓴 공고만' : '내가 쓴 공고만';
      mineBtn.classList.toggle('btn-primary', !!store.boardMineOnly);
      mineBtn.classList.toggle('btn-ghost', !store.boardMineOnly);
    }
    const list = boardFilteredList();
    const cnt = $('board-count');
    if (cnt) cnt.textContent = '공고 ' + list.length + '건 · 전체 ' + all.length + '건';
    const empty = $('board-empty');
    if (!list.length) { grid.innerHTML = ''; if (empty) empty.hidden = false; return; }
    if (empty) empty.hidden = true;
    grid.innerHTML = list.map(noticeCardHtml).join('');
    renderServiceRequests();
  }
  function renderHomeSponsor() {
    const el = $('home-sponsor');
    if (el) {
      el.innerHTML = '<span class="sc-label">AD · 스폰서 구좌</span>' +
        '<span class="sc-text"><b>히어로 스폰서 구좌</b> — 장비·렌탈·대관·AI 툴 업체 고정 배너. <b>별도 협의 · 맞춤 제안</b>.</span>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-inquiry-open="1" data-inquiry-product="B2B 광고·스폰서">구좌 문의</button>';
    }
    const b = $('board-sponsor');
    if (b) {
      b.innerHTML = '<div class="sponsor-cta" style="margin-top:0"><span class="sc-label">AD · 스폰서드</span>' +
        '<div class="sc-text"><b>공고판 스폰서 카드</b> — <b>별도 협의 · 맞춤 제안</b></div>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-inquiry-open="1" data-inquiry-product="B2B 광고·스폰서">구좌 문의</button></div>';
    }
  }
  function openNoticeSheet(id) {
    const n = findNotice(id);
    if (!n) return;
    const dd = ddayInfo(n.due);
    if (isExpertNotice(n) || isStaffNotice(n)) {
      const staff = isStaffNotice(n);
      const tags = (n.tags && n.tags.length) ? n.tags : (n.positions || [n.position]);
      const html = '<div class="maker-detail-head"><div><span class="eyebrow">' + esc(n.cat) + ' · ' + esc(n.field) + ' · ' + esc(EVAL_ORG_NAMES[n.orgType] || '발주기관') + '</span>' +
        '<h4>' + esc(n.title) + '</h4>' +
        '<span class="maker-region">' + esc(n.org) + ' · 공고번호 ' + esc(n.noticeNo) + ' · 마감 ' + esc(n.due) + ' (' + esc(dd.label) + ')</span></div></div>' +
        '<div class="maker-detail-block">' +
          '<b>지역</b> ' + esc(regionLabel(n.regionCode) + ' ' + (n.district || '')) + '<br>' +
          '<b>분야</b> ' + esc(n.field) + ' · <b>역량·포지션 태그</b> ' + tags.map(esc).join(' · ') + '<br>' +
          (staff
            ? '<b>투입일</b> ' + esc(n.workDate || n.due) + ' · <b>근무 기간</b> ' + esc(n.workPeriod || '') + ' · <b>일당 범위</b> ' + esc(n.dayRate || '별도 협의') + ' · <b>모집 인원</b> ' + esc(n.count || 1) + '명<br>'
            : '<b>활동 일정</b> ' + esc(n.expertPeriod || '별도 협의') + ' · <b>섭외 인원</b> ' + esc(n.count || 1) + '명 · <b>섭외 조건</b> 별도 협의 · 맞춤 견적<br>') +
          '<b>안내</b> ' + esc(n.desc || '') + '<br>' +
          '<b>중개 안내</b> ' + esc(DEAL_DISCLAIMER) + ' 위촉·계약·대금 지급은 당사자 간 직접 진행합니다.' +
        '</div>' +
        '<div class="sheet-actions" style="margin-top:14px">' +
          '<button type="button" class="btn btn-primary" data-sheet-service="' + esc(n.id) + '" data-service-kind="' + (staff ? 'staff' : 'expert') + '">섭외 요청하기 →</button>' +
        '</div>' +
        '<p class="sheet-note">' + (n.sample ? '※ 시연용 샘플 공고입니다. 실제 기관·기업 공고가 아닙니다. ' : '') + '정직원 채용(구인구직) 공고가 아닙니다.</p>';
      openSheet('공고 상세', html);
      const sb = $('sheet-body');
      const sv = sb.querySelector('[data-sheet-service]');
      if (sv) sv.addEventListener('click', () => { const nid = sv.dataset.sheetService; const kind = sv.dataset.serviceKind; closeSheet(); setTimeout(() => openServiceRequestSheet(nid, kind), 220); });
      return;
    }
    const applied = (store.applications || []).some((a) => a.noticeId === n.id);
    const html = '<div class="maker-detail-head"><div><span class="eyebrow">' + esc(n.cat || '제안서평가위원') + ' · ' + esc(n.field) + (n.sub ? ' · ' + esc(n.sub) : '') + ' · ' + esc(EVAL_ORG_NAMES[n.orgType] || '발주기관') + '</span>' +
      '<h4>' + esc(n.title) + '</h4>' +
      '<span class="maker-region">' + esc(n.org) + ' · 공고번호 ' + esc(n.noticeNo) + ' · 마감 ' + esc(n.due) + ' (' + esc(dd.label) + ')</span></div>' +
      (n.pinned ? '<span class="pill blue">상단 노출</span>' : '') + '</div>' +
      '<div class="maker-detail-block">' +
        '<b>지역</b> ' + esc(regionLabel(n.regionCode) + ' ' + (n.district || '')) + '<br>' +
        '<b>' + esc(n.cat || '제안서평가위원') + '</b> · <b>모집 분야</b> ' + esc(n.field) + (n.sub ? ' (' + esc(n.sub) + ')' : '') + ' · <b>평가·활동일</b> ' + esc(n.evalDate) + ' · <b>모집 인원</b> ' + esc(n.count) + '명 · <b>수당·자문료</b> ' + esc(n.fee) + '만원<br>' +
        '<b>사업예산</b> ' + won(n.budget || 0) + (n.noticeNo ? ' · <b>공고번호</b> ' + esc(n.noticeNo) : '') + '<br>' +
        '<b>안내</b> ' + esc(n.desc || '') +
      '</div>' +
      '<div class="sheet-actions" style="margin-top:14px">' +
        '<button type="button" class="btn btn-primary" data-sheet-apply="' + esc(n.id) + '">' + (dd.open ? '바로 신청하기 · 프로필·증빙·신청서 자동 생성 →' : '신청서 양식 보기 →') + '</button>' +
        '<button type="button" class="btn btn-ghost" data-sheet-bookmark="' + esc(n.id) + '">' + (store.boardBookmarks.includes(n.id) ? '★ 관심 해제' : '☆ 관심 공고 등록') + '</button>' +
      '</div>' +
      (applied ? '<p class="sheet-note" style="color:var(--emerald);font-weight:700">✓ 이 공고로 생성한 신청서가 있습니다.</p>' : '') +
      '<p class="sheet-note">' + (n.sample ? '※ 시연용 샘플 공고입니다. 실제 기관 공고가 아닙니다. ' : '') + '기관 공고문의 양식·제출처·마감을 최종 확인하세요.</p>';
    openSheet('공고 상세', html);
    const body = $('sheet-body');
    const a = body.querySelector('[data-sheet-apply]');
    if (a) a.addEventListener('click', () => { const nid = a.dataset.sheetApply; closeSheet(); setTimeout(() => openApplyDrawer(nid), 220); });
    const bm = body.querySelector('[data-sheet-bookmark]');
    if (bm) bm.addEventListener('click', () => { toggleBoardBookmark(bm.dataset.sheetBookmark); closeSheet(); });
  }
  function toggleBoardBookmark(id) {
    if (store.boardBookmarks.includes(id)) { store.boardBookmarks = store.boardBookmarks.filter((x) => x !== id); toast('관심 공고에서 해제했습니다.'); }
    else { store.boardBookmarks.push(id); toast('관심 공고에 등록했습니다. 로그인하면 계정에 저장됩니다.'); }
    saveStore(); renderBoard();
  }
  function openNoticeForm() {
    const regionOptions = Object.keys(REGIONS).map((k) => '<option value="' + k + '">' + esc(REGIONS[k].name) + '</option>').join('');
    const fieldOptions = FIELDS12.map((f) => '<option value="' + esc(f.name) + '">' + esc(f.name) + '</option>').join('');
    const subOptions = AI_SUBFIELDS.map((s) => '<option value="' + esc(s) + '"></option>').join('');
    const html = '<form id="notice-form" onsubmit="return false;">' +
      '<p class="auth-hint">로그인하면 내 공고 등록 이력과 관심 공고를 계정에 저장할 수 있어요. 지금은 이 브라우저에 임시 저장됩니다. <button type="button" class="link-btn" data-auth-open>로그인</button></p>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label for="nf-org">발주기관명 *</label><input type="text" id="nf-org" placeholder="예: ○○시청 문화관광과"></div>' +
        '<div class="field"><label for="nf-orgtype">기관 유형</label><select id="nf-orgtype">' +
          '<option value="gov">관공서</option><option value="pubinst">공공기관</option><option value="related">유관기관</option><option value="corp">기업체</option><option value="university">대학</option><option value="lab">연구소</option></select></div>' +
      '</div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label for="nf-cat">공고 유형 *</label><select id="nf-cat">' + NOTICE_CATS.map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('') + '</select></div>' +
        '<div class="field"><label for="nf-title">공고명 *</label><input type="text" id="nf-title" placeholder="예: 2027년 실감영상 콘텐츠 제작·설치 용역 제안서 평가위원 모집"></div>' +
      '</div>' +
      '<div class="form-grid-3">' +
        '<div class="field"><label for="nf-field">모집 분야 *</label><select id="nf-field">' + fieldOptions + '</select></div>' +
        '<div class="field"><label for="nf-region">지역 시·도 *</label><select id="nf-region">' + regionOptions + '</select></div>' +
        '<div class="field"><label for="nf-district">시·군·구</label><select id="nf-district"></select></div>' +
      '</div>' +
      '<div class="field"><label for="nf-sub">세부 태그 (선택 — AI 분야 등)</label><input type="text" id="nf-sub" list="nf-sub-list" placeholder="예: 생성형 AI · AI 영상·VFX · AI 에이전트·업무자동화 · AX 전략·컨설팅"><datalist id="nf-sub-list">' + subOptions + '</datalist></div>' +
      '<div class="form-grid-3">' +
        '<div class="field"><label for="nf-due">모집 마감일 *</label><input type="date" id="nf-due" value="' + isoToday(14) + '"></div>' +
        '<div class="field"><label for="nf-eval">제안서 평가일</label><input type="date" id="nf-eval" value="' + isoToday(25) + '"></div>' +
        '<div class="field"><label for="nf-no">공고번호</label><input type="text" id="nf-no" placeholder="예: 2027-001"></div>' +
      '</div>' +
      '<div class="form-grid-3">' +
        '<div class="field"><label for="nf-count">모집 인원 (명)</label><input type="number" id="nf-count" min="1" max="50" value="5"></div>' +
        '<div class="field"><label for="nf-fee">평가 수당 (만원)</label><input type="number" id="nf-fee" min="0" max="500" value="25"></div>' +
        '<div class="field"><label for="nf-budget">사업예산 (만원)</label><input type="number" id="nf-budget" min="0" step="100" value="8000"></div>' +
      '</div>' +
      '<div class="field"><label for="nf-desc">상세 안내</label><textarea id="nf-desc" rows="3" placeholder="평가 대상·자격 요건·제출 방법 등을 적어 주세요."></textarea></div>' +
      '<div class="field"><label>노출 옵션 (선택)</label><div class="radio-cards">' +
        '<label class="radio-card"><input type="radio" name="nf-plan" value="free" checked><span>기본 공고 등록</span><b>기본 노출</b></label>' +
        '<label class="radio-card"><input type="radio" name="nf-plan" value="badge"><span>긴급 배지 <small class="muted">— 카드 상단 긴급 표시</small></span><b>긴급 표시</b></label>' +
        '<label class="radio-card"><input type="radio" name="nf-plan" value="match"><span>맞춤 위원 추천 배지 <small class="muted">— 분야 일치 위원에게 우선 노출</small></span><b>추천 노출</b></label>' +
        '<label class="radio-card"><input type="radio" name="nf-plan" value="pinned"><span>상단 고정 노출 <small class="muted">— 목록 최상단 고정</small></span><b>상단 고정</b></label>' +
        '<label class="radio-card"><input type="radio" name="nf-plan" value="banner"><span>상단 고정 + 메인 배너 <small class="muted">— 홈·공고판 상단</small></span><b>배너 노출</b></label>' +
      '</div></div>' +
      '<p class="hint">노출 옵션은 공고 카드의 강조 방식과 위치만 변경합니다. 현재 모든 옵션을 선택할 수 있습니다.</p>' +
      '<div class="form-actions"><button type="button" class="btn btn-primary" id="nf-submit">공고 게시하기</button>' +
      '<button type="button" class="btn btn-ghost" id="nf-cancel">취소</button></div>' +
      '<p class="hint">게시한 공고는 이 브라우저(localStorage)에 저장되며, 공고 카드의 ‘바로 신청하기’로 평가위원 신청까지 이어집니다.</p>' +
      '</form>';
    openSheet('제안서평가 공고 등록', html);
    const body = $('sheet-body');
    const reg = body.querySelector('#nf-region');
    const dist = body.querySelector('#nf-district');
    populateDistrictOptions('nf-district', reg.value, null);
    reg.addEventListener('change', () => populateDistrictOptions('nf-district', reg.value, null));
    body.querySelector('#nf-cancel').addEventListener('click', closeSheet);
    body.querySelector('#nf-submit').addEventListener('click', () => {
      const org = val('nf-org').trim();
      const title = val('nf-title').trim();
      const due = val('nf-due');
      if (!org) { toast('발주기관명을 입력해 주세요.'); const e = $('nf-org'); if (e) e.focus(); return; }
      if (!title) { toast('공고명을 입력해 주세요.'); const e = $('nf-title'); if (e) e.focus(); return; }
      if (!due) { toast('모집 마감일을 입력해 주세요.'); return; }
      const planEl = body.querySelector('input[name="nf-plan"]:checked');
      const plan = planEl ? planEl.value : 'free';
      const notice = {
        id: uid('bn'), mine: true, sample: false, createdAt: isoToday(0), matchBadge: plan === 'match',
        cat: val('nf-cat') || NOTICE_CATS[0],
        org, orgType: val('nf-orgtype') || 'gov', title,
        noticeNo: val('nf-no').trim() || '미지정',
        field: val('nf-field') || FIELD12_NAMES[0],
        sub: val('nf-sub').trim(),
        regionCode: val('nf-region') || 'seoul',
        district: (val('nf-district') || '전체'),
        due, evalDate: val('nf-eval') || isoToday(20),
        count: Number(val('nf-count')) || 5, fee: Number(val('nf-fee')) || 0,
        budget: Number(val('nf-budget')) || 0,
        desc: val('nf-desc').trim() || '발주기관이 등록한 제안서 평가위원 모집 공고입니다.',
        plan, pinned: plan === 'pinned' || plan === 'banner', urgent: plan === 'badge'
      };
      store.boardNotices.unshift(notice);
      saveStore();
      closeSheet();
      boardCat = '전체'; boardField = '전체'; boardOrgType = 'all'; boardRegion = 'all'; boardDistrict = '전체'; boardDeadline = 'open'; boardSearch = ''; boardSort = 'latest';
      const bReg = $('board-region'); if (bReg) bReg.value = 'all';
      populateDistrictOptions('board-district', 'all', null);
      const bDl = $('board-deadline'); if (bDl) bDl.value = 'open';
      const bSt = $('board-sort'); if (bSt) bSt.value = 'latest';
      const bSe = $('board-search'); if (bSe) bSe.value = '';
      renderBoardCatChips(); renderBoardFieldChips();
      renderBoard();
      setTab('board');
      const planMsg = plan === 'free' ? '' : ' · 노출 옵션: ' + (plan === 'badge' ? '긴급 배지' : plan === 'match' ? '맞춤 위원 추천 배지' : plan === 'pinned' ? '상단 고정' : '상단 고정+메인 배너');
      toast('공고를 게시했습니다' + planMsg);
    });
  }

  /* ---------- 평가위원 원클릭 신청 · 증빙서류 자동 묶음 ---------- */
  const EVIDENCE_ITEMS = [
    { id: 'employment', name: '재직증명서', hint: '최근 3개월 이내 발급분' },
    { id: 'career', name: '경력증명서', hint: '주요 경력·수행실적 증빙' },
    { id: 'degree', name: '학위증명서', hint: '학사·석사·박사 학위 증명' },
    { id: 'cert', name: '자격증 사본', hint: '해당자에 한함' },
    { id: 'privacy', name: '개인정보 수집·이용 동의서', hint: '신청서에 자동 포함' },
    { id: 'integrity', name: '청렴서약서', hint: '신청서에 자동 포함' }
  ];
  let currentApplyNotice = null;
  let currentApplyDoc = null;
  let currentApplyAppId = null;

  function populateApplyProfile() {
    const p = store.profile || {};
    const set = (id, v) => { const el = $(id); if (el) el.value = v || ''; };
    set('ap-name', p.name); set('ap-affil', p.affil); set('ap-title', p.title); set('ap-field', p.field);
    set('ap-email', p.email); set('ap-phone', p.phone); set('ap-edu', p.edu); set('ap-career', p.career); set('ap-cert', p.cert);
    setAiSubs('ap', p.aiSubs);
    const st = $('apply-profile-status');
    if (st) {
      st.textContent = (p.name ? '저장된 프로필 있음' : '미저장') + (store.profileSavedTs && p.name ? ' · ' + store.profileSavedTs : '');
      st.className = 'pill ' + (p.name ? 'ok' : 'soft');
    }
  }
  function readApplyProfile() {
    return {
      name: val('ap-name').trim(), affil: val('ap-affil').trim(), title: val('ap-title').trim(), field: val('ap-field').trim(),
      aiSubs: readAiSubs('ap'),
      email: val('ap-email').trim(), phone: val('ap-phone').trim(), edu: val('ap-edu').trim(), career: val('ap-career').trim(),
      cert: val('ap-cert').trim()
    };
  }
  function saveApplyProfile(silent) {
    const p = readApplyProfile();
    if (!p.name) { toast('성명을 입력해 주세요.'); const el = $('ap-name'); if (el) el.focus(); return false; }
    const keepPerf = (store.profile && store.profile.perf) || '';
    store.profile = Object.assign({}, store.profile, p, { perf: keepPerf });
    store.profileSavedTs = nowLabel();
    saveStore();
    populateApplyProfile();
    populateProfileForm();
    if (!silent) toast('평가위원 프로필을 저장했습니다.');
    return true;
  }
  function evidenceSummaryLines() {
    const ev = store.evidence || { checks: {}, memos: {}, files: {} };
    return EVIDENCE_ITEMS.map((it) => {
      const files = ev.files[it.id] || [];
      const memo = (ev.memos[it.id] || '').trim();
      const mark = ev.checks[it.id] ? '[✓]' : '[ ]';
      let line = '  ' + mark + ' ' + it.name + ' — ';
      if (files.length) line += '첨부 ' + files.length + '건 (' + files.join(', ') + ')';
      else if (ev.checks[it.id]) line += '체크 완료 (파일 첨부 없음)';
      else line += '미준비';
      if (memo) line += ' · 메모: ' + memo;
      return line;
    });
  }
  function renderEvidence() {
    const box = $('evidence-list');
    if (!box) return;
    const ev = store.evidence || (store.evidence = { checks: {}, memos: {}, files: {} });
    box.innerHTML = EVIDENCE_ITEMS.map((it) => {
      const checked = !!ev.checks[it.id];
      const files = ev.files[it.id] || [];
      const memo = ev.memos[it.id] || '';
      const state = files.length ? '첨부 ' + files.length + '건' : (checked ? '체크됨' : '미첨부');
      return '<div class="evidence-item' + (checked ? ' checked' : '') + '" data-ev-id="' + it.id + '">' +
        '<div class="evidence-row">' +
          '<label class="ev-check"><input type="checkbox" data-ev-check="' + it.id + '"' + (checked ? ' checked' : '') + '>' +
          '<span>' + esc(it.name) + '<br><span class="ev-hint">' + esc(it.hint) + '</span></span></label>' +
          '<span class="ev-state' + (checked ? ' ready' : '') + '">' + esc(state) + '</span>' +
        '</div>' +
        '<div class="evidence-extra">' +
          '<input type="file" data-ev-file="' + it.id + '" multiple aria-label="' + esc(it.name) + ' 파일 첨부">' +
          '<input type="text" data-ev-memo="' + it.id + '" value="' + esc(memo) + '" placeholder="메모 (예: 2026-12-15 발급, 원본 보관)" aria-label="' + esc(it.name) + ' 메모">' +
        '</div>' +
        (files.length ? '<div class="evidence-files">첨부: <b>' + files.map(esc).join(', ') + '</b></div>' : '') +
      '</div>';
    }).join('');
    const done = EVIDENCE_ITEMS.filter((it) => ev.checks[it.id]).length;
    const txt = $('evidence-progress-text');
    if (txt) txt.textContent = '준비 ' + done + ' / ' + EVIDENCE_ITEMS.length;
    const fill = $('evidence-fill');
    if (fill) fill.style.width = Math.round((done / EVIDENCE_ITEMS.length) * 100) + '%';
  }
  function buildApplyDoc() {
    const n = currentApplyNotice || { org: '○○기관', title: '제안서 평가위원 모집', noticeNo: '미지정', field: '전문분야', due: isoToday(10), evalDate: isoToday(15), count: 5, fee: 25, orgType: 'gov', cat: '제안서평가위원' };
    const catName = n.cat || '제안서평가위원';
    const p = readApplyProfile();
    const or = (v) => (v && String(v).trim()) ? String(v).trim() : '—';
    const affiliated = (p.affil || '') + ((p.affil && p.title) ? ' · ' : '') + (p.title || '');
    return [
      catName + ' 신청서',
      '[공식 신청서 양식 · ' + n.org + ' · 공고번호 ' + n.noticeNo + ']',
      '',
      '1. 신청 공고',
      '  - 공고명: ' + n.title,
      '  - 발주기관: ' + n.org + ' (' + (EVAL_ORG_NAMES[n.orgType] || '발주기관') + ')',
      '  - 공고번호: ' + n.noticeNo,
      '  - 공고 유형: ' + catName + ' / 모집분야: ' + n.field + (n.sub ? ' / 세부 분야: ' + n.sub : '') + ' / 모집 인원: ' + n.count + '명 / 수당·자문료: ' + n.fee + '만원',
      '  - 모집 마감일: ' + n.due + ' / 제안서 평가일: ' + n.evalDate,
      '',
      '2. 신청인 인적사항',
      '  - 성명: ' + or(p.name),
      '  - 소속·직위: ' + or(affiliated),
      '  - 전문분야: ' + or(p.field),
      '  - AI 세부 역량: ' + or((p.aiSubs || []).join(', ')),
      '  - 이메일: ' + or(p.email) + ' / 연락처: ' + or(p.phone),
      '  - 자격·인증: ' + or(p.cert),
      '',
      '3. 학력',
      '  ' + or(p.edu).replace(/\n/g, '\n  '),
      '',
      '4. 주요 경력',
      '  ' + or(p.career).replace(/\n/g, '\n  '),
      '',
      '5. ' + catName + ' 활동 적합성 및 활동 가능 기간',
      '  - ' + n.field + (n.sub ? ' — ' + n.sub : '') + ' 분야의 전문성과 수행 경험을 바탕으로 본 ' + catName + ' 활동에 공정하고 전문적으로 기여하고자 합니다.',
      ((p.aiSubs || []).length ? '  - AI 세부 역량(' + p.aiSubs.join(', ') + ')을 바탕으로 ' + (n.sub || 'AI·AX') + ' 분야의 기술·제안 평가에 기여할 수 있습니다.' : '  - 생성형 AI·AX 등 신기술 분야 평가 시 관련 윤리·저작권·데이터 보안 기준을 함께 검토할 수 있습니다.'),
      '  - 위촉 기간 중 서면평가·회의·현장 확인·자문 등에 성실히 참여할 수 있습니다.',
      '',
      '6. 증빙서류 체크리스트 (자동 묶음)',
      evidenceSummaryLines().join('\n'),
      '',
      '7. 확인 사항',
      '  - 본인은 위 기재 내용이 사실임을 확인하며, 허위 기재 시 위촉 취소에 동의합니다.',
      '  - 본 신청서는 루멘매치에서 자동 생성한 초안이며, 제출 양식·마감·제출처는 기관 공고문을 최종 확인해야 합니다.',
      '',
      '  신청일: ' + isoToday(0),
      '  신청인: ' + or(p.name) + ' (서명)'
    ].join('\n');
  }
  function renderApplyPreview() {
    const out = $('apply-preview');
    if (!out) return;
    if (!currentApplyDoc) { out.innerHTML = '<p class="muted">① 프로필을 입력하고 ② 증빙서류를 체크한 뒤 <b>신청서 생성</b>을 누르세요.</p>'; return; }
    out.innerHTML = '<span class="doc-official">공식 등록 신청서 · ' + esc(nowLabel()) + '</span>' +
      '<div class="doc-text" id="apply-doc-text">' + esc(currentApplyDoc) + '</div>';
  }
  function openApplyDrawer(noticeId) {
    const n = findNotice(noticeId);
    if (!n) { toast('공고를 찾을 수 없습니다.'); return; }
    currentApplyNotice = n;
    currentApplyDoc = null;
    currentApplyAppId = null;
    const dd = ddayInfo(n.due);
    const t = $('apply-notice-title');
    if (t) t.textContent = n.title;
    const meta = $('apply-notice-meta');
    if (meta) {
      meta.innerHTML = '<span class="pill ink">' + esc(n.cat || '제안서평가위원') + '</span>' +
        '<span class="pill blue">' + esc(n.field) + '</span>' +
        (n.sub ? '<span class="pill blue">' + esc(n.sub) + '</span>' : '') +
        '<span class="pill soft">' + esc(n.org) + '</span>' +
        '<span class="pill soft">공고번호 ' + esc(n.noticeNo) + '</span>' +
        '<span class="pill ' + (dd.open ? 'ok' : 'soft') + '">마감 ' + esc(n.due) + ' · ' + esc(dd.label) + '</span>' +
        '<span class="pill soft">평가일 ' + esc(n.evalDate) + '</span>' +
        '<span class="pill amber">평가 수당 ' + esc(n.fee) + '만원</span>';
    }
    populateApplyProfile();
    renderEvidence();
    currentApplyDoc = null;
    renderApplyPreview();
    const st = $('apply-status');
    if (st) st.textContent = '';
    const existing = (store.applications || []).find((a) => a.noticeId === n.id);
    if (existing) {
      currentApplyDoc = existing.doc;
      currentApplyAppId = existing.id;
      renderApplyPreview();
      if (st) st.textContent = '저장된 신청 기록(' + existing.ts + ')을 불러왔습니다. 내용을 고친 뒤 다시 저장할 수 있습니다.';
    }
    const drawer = $('apply-drawer');
    if (drawer) drawer.hidden = false;
    document.body.classList.add('apply-open');
  }
  function closeApplyDrawer() {
    const drawer = $('apply-drawer');
    if (!drawer || drawer.hidden) return;
    drawer.hidden = true;
    document.body.classList.remove('apply-open');
  }
  function generateApplyDoc(silent) {
    if (!currentApplyNotice) return null;
    const p = readApplyProfile();
    if (!p.name) {
      toast('① 평가위원 프로필의 성명을 입력해 주세요.');
      const el = $('ap-name'); if (el) { el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      return null;
    }
    currentApplyDoc = buildApplyDoc();
    renderApplyPreview();
    const st = $('apply-status');
    if (st) { st.style.color = 'var(--emerald)'; st.textContent = '공고명·모집분야·증빙서류가 자동으로 채워진 신청서를 생성했습니다. 인쇄/PDF 또는 신청 기록 저장으로 이어가세요.'; }
    if (!silent) toast(((currentApplyNotice && currentApplyNotice.cat) ? currentApplyNotice.cat : '제안서평가위원') + ' 신청서를 생성했습니다.');
    return currentApplyDoc;
  }
  function printApplyDoc() {
    if (!currentApplyDoc) { if (!generateApplyDoc(true)) return; }
    printDoc(((currentApplyNotice && currentApplyNotice.cat) ? currentApplyNotice.cat : '제안서평가위원') + ' 신청서', currentApplyDoc, (currentApplyNotice ? currentApplyNotice.org + ' · 공고번호 ' + currentApplyNotice.noticeNo : 'LumenMatch 루멘매치 v2.2'));
  }
  function copyApplyDoc() {
    if (!currentApplyDoc) { if (!generateApplyDoc(true)) return; }
    copyText(currentApplyDoc, ((currentApplyNotice && currentApplyNotice.cat) ? currentApplyNotice.cat : '제안서평가위원') + ' 신청서');
  }
  function saveApplyApp() {
    if (!currentApplyDoc) { if (!generateApplyDoc(true)) return; }
    if (!currentApplyNotice) return;
    const profile = readApplyProfile();
    const existing = (store.applications || []).find((a) => a.noticeId === currentApplyNotice.id);
    const evDone = EVIDENCE_ITEMS.filter((it) => store.evidence.checks[it.id]).length;
    if (existing) {
      existing.doc = currentApplyDoc; existing.ts = nowLabel(); existing.profile = profile; existing.evidenceDone = evDone;
      currentApplyAppId = existing.id;
    } else {
      const app = {
        id: uid('ap'), ts: nowLabel(), noticeId: currentApplyNotice.id,
        notice: Object.assign({}, currentApplyNotice), profile, doc: currentApplyDoc, evidenceDone: evDone
      };
      store.applications.unshift(app);
      if (store.applications.length > 20) store.applications = store.applications.slice(0, 20);
      currentApplyAppId = app.id;
    }
    saveStore();
    renderApplyHistory();
    renderBoard();
    const st = $('apply-status');
    if (st) { st.style.color = 'var(--emerald)'; st.textContent = '신청 기록을 저장했습니다. 평가위원 탭의 ‘원클릭 신청 기록’에서 다시 열거나 인쇄할 수 있습니다.'; }
    toast('평가위원 신청 기록을 저장했습니다.');
  }
  function printSavedApp(appId) {
    const app = (store.applications || []).find((a) => a.id === appId);
    if (!app) return;
    printDoc((app.notice.cat || '제안서평가위원') + ' 신청서', app.doc, app.notice.org + ' · 공고번호 ' + app.notice.noticeNo);
  }
  function renderApplyHistory() {
    const box = $('apply-history');
    if (!box) return;
    const cnt = $('apply-history-count');
    if (cnt) cnt.textContent = (store.applications || []).length + '건';
    if (!(store.applications || []).length) {
      box.innerHTML = '<p class="muted">아직 신청 기록이 없습니다. <button class="link-btn" data-tab-link="board">공고 게시판</button>에서 <b>바로 신청하기</b>를 눌러 보세요.</p>';
      return;
    }
    box.innerHTML = store.applications.slice(0, 8).map((a) =>
      '<div class="history-item"><span>' + esc(a.ts) + ' · <b>' + esc(a.notice.org) + '</b> · ' + esc(a.notice.title) +
      ' <span class="pill soft">' + esc(a.notice.field) + '</span> <span class="pill ok">증빙 ' + (a.evidenceDone || 0) + '/6</span></span>' +
      '<span><button type="button" class="btn btn-ghost btn-sm" data-apply-open="' + esc(a.noticeId) + '">다시 보기</button> ' +
      '<button type="button" class="btn btn-ghost btn-sm" data-apply-print="' + esc(a.id) + '">인쇄 / PDF</button></span></div>'
    ).join('');
  }

  /* ---------- 광고·제휴 입점 문의 ---------- */
  /* =========================================================
     8-B) 통합 1:1 문의 (v2.3) — 유형 4종 · 입력 5칸 · 내 문의 내역
     ========================================================= */
  const INQ_TYPES = ['B2B 광고·스폰서', '장비·렌탈 입점', '전문가·기관 제휴', '일반 1:1 문의'];
  const INQ_TYPE_HINTS = {
    'B2B 광고·스폰서': '히어로·공고판 배너, 카테고리 독점, 뉴스레터 스폰서십 등 스폰서 구좌 제안을 받아 보세요.',
    '장비·렌탈 입점': '장비·렌탈·대관 업체의 입점과 추천 렌탈 파트너 슬롯 노출을 문의합니다.',
    '전문가·기관 제휴': 'AX 강연·컨설팅·검증 리뷰 연결, 기관·협회 제휴, 공동 사업을 문의합니다.',
    '일반 1:1 문의': '서비스 이용, 공고·견적, 가이드 영상 등 그 밖의 문의를 남겨 주세요.'
  };
  function inquiryTypeFromProduct(product) {
    const p = String(product || '');
    if (INQ_TYPES.indexOf(p) >= 0) return p;
    if (/렌탈|입점/.test(p)) return '장비·렌탈 입점';
    if (/스폰서|배너|구좌|뉴스레터|광고/.test(p)) return 'B2B 광고·스폰서';
    if (/전문가|리드젠|강연|컨설팅|검증 리뷰|제휴/.test(p)) return '전문가·기관 제휴';
    return '일반 1:1 문의';
  }
  function setInquiryType(type) {
    const t = INQ_TYPES.indexOf(type) >= 0 ? type : '일반 1:1 문의';
    const sel = $('iq-type');
    if (sel) sel.value = t;
    document.querySelectorAll('#inquiry-type-tabs [data-iq-type]').forEach((b) => {
      const on = b.dataset.iqType === t;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const hint = $('iq-type-hint');
    if (hint) hint.textContent = INQ_TYPE_HINTS[t] || '';
  }
  function clearInquiryErrors() {
    ['iq-org', 'iq-contact', 'iq-msg'].forEach((id) => {
      const el = $(id); if (el) { el.removeAttribute('aria-invalid'); el.classList.remove('invalid'); }
      const er = $(id + '-error'); if (er) { er.textContent = ''; er.hidden = true; }
    });
  }
  function showInquiryError(id, msg) {
    const el = $(id); const er = $(id + '-error');
    if (el) { el.setAttribute('aria-invalid', 'true'); el.classList.add('invalid'); }
    if (er) { er.textContent = '⚠ ' + msg; er.hidden = false; }
  }
  function openInquiryTab(presetProduct, opts) {
    const o = opts || {};
    setTab('inquiry');
    const type = o.type || inquiryTypeFromProduct(presetProduct);
    setInquiryType(type);
    if (o.prefill && $('iq-msg') && !$('iq-msg').value.trim()) $('iq-msg').value = o.prefill;
    if (o.period && $('iq-period')) $('iq-period').value = o.period;
    const box = $('iq-success'); if (box) box.hidden = true;
    setTimeout(() => { const t = $('inquiry-form'); if (t) { try { t.scrollIntoView({ block: 'start' }); } catch (e) {} } const f = $('iq-org'); if (f && !f.value.trim()) { try { f.focus({ preventScroll: true }); } catch (e) {} } }, 60);
  }
  function submitInquiry() {
    clearInquiryErrors();
    const org = val('iq-org').trim();
    const contact = val('iq-contact').trim();
    const type = val('iq-type') || INQ_TYPES[0];
    const period = val('iq-period').trim();
    const msg = val('iq-msg').trim();
    let firstBad = null;
    if (org.length < 2) { showInquiryError('iq-org', '업체/기관명과 담당자를 2자 이상 적어 주세요.'); firstBad = firstBad || 'iq-org'; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && !/^[0-9+\-()\s]{8,20}$/.test(contact)) { showInquiryError('iq-contact', '연락처를 이메일(name@company.com) 또는 전화번호로 적어 주세요.'); firstBad = firstBad || 'iq-contact'; }
    if (msg.length < 5) { showInquiryError('iq-msg', '요청 내용을 5자 이상 적어 주세요.'); firstBad = firstBad || 'iq-msg'; }
    if (firstBad) {
      const el = $(firstBad); if (el) el.focus();
      toast('입력하지 않았거나 형식이 맞지 않는 칸을 확인해 주세요.');
      return false;
    }
    const inq = {
      id: 'INQ-' + Date.now().toString(36).toUpperCase().slice(-6),
      ts: nowLabel(), type, org, contact, period, message: msg
    };
    store.inquiries.unshift(inq);
    if (store.inquiries.length > 30) store.inquiries = store.inquiries.slice(0, 30);
    saveStore();
    renderInquiryList();
    const box = $('iq-success');
    if (box) {
      box.hidden = false;
      box.innerHTML = '<b>✓ 문의가 접수되었습니다.</b> 접수번호 <b>' + esc(inq.id) + '</b> · ' + esc(inq.ts) + ' · 유형 <b>' + esc(inq.type) + '</b><br>' +
        '확인 후 <b>맞춤 제안서·미디어킷</b>으로 회신드립니다. <span class="muted">(현재 정적 웹이라 브라우저 임시 저장 · 추후 DB 연결 시 자동 연동)</span><br>' +
        '<span class="muted">접수 내용: ' + esc(inq.org) + ' · ' + esc(inq.contact) + (inq.period ? ' · 희망 ' + esc(inq.period) : '') + '</span>';
    }
    const form = $('inquiry-form');
    if (form) form.reset();
    setInquiryType(type);
    toast('문의를 접수했습니다. (접수번호 ' + inq.id + ')');
    return true;
  }
  function renderInquiryList() {
    const box = $('inquiry-list');
    if (!box) return;
    const list = store.inquiries || [];
    const cnt = $('inquiry-count');
    if (cnt) cnt.textContent = list.length + '건';
    if (!list.length) {
      box.innerHTML = '<p class="muted">아직 접수한 문의가 없습니다. 위 <b>1:1 문의</b>에서 남겨 보세요.</p>';
      return;
    }
    box.innerHTML = list.slice(0, 15).map((q) => {
      /* v2.2 이전 저장분(company/name/product/budget)도 그대로 보여 준다 */
      const type = q.type || inquiryTypeFromProduct(q.product);
      const org = q.org || ((q.company || '') + (q.name ? ' / ' + q.name : ''));
      const extra = q.period ? ' · 희망 ' + esc(q.period) : (q.product ? ' · ' + esc(q.product) : '');
      const msg = q.message || '';
      return '<div class="inq-row" data-inq-id="' + esc(q.id) + '"><span><span class="inq-id">' + esc(q.id) + '</span> · <span class="pill blue">' + esc(type) + '</span> · <b>' + esc(org) + '</b> · ' + esc(q.contact || '') + extra +
        (msg ? '<br><span class="muted">' + esc(msg) + '</span>' : '') + '</span>' +
        '<span class="inq-row-side"><span class="muted small">' + esc(q.ts || '') + '</span><button type="button" class="btn btn-ghost btn-sm inq-del" data-inq-delete="' + esc(q.id) + '">삭제</button></span></div>';
    }).join('');
  }
  function deleteInquiry(id, btn) {
    if (!btn) return;
    if (btn.dataset.armed !== '1') {
      btn.dataset.armed = '1'; btn.textContent = '한 번 더 누르면 삭제'; btn.classList.add('armed');
      setTimeout(() => { if (btn.isConnected && btn.dataset.armed === '1') { btn.dataset.armed = ''; btn.textContent = '삭제'; btn.classList.remove('armed'); } }, 4000);
      return;
    }
    store.inquiries = (store.inquiries || []).filter((q) => q.id !== id);
    saveStore(); renderInquiryList(); toast('문의를 삭제했습니다.');
  }
  function initInquiry() {
    const tabs = $('inquiry-type-tabs');
    if (tabs) tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-iq-type]'); if (b) setInquiryType(b.dataset.iqType); });
    const sel = $('iq-type');
    if (sel) sel.addEventListener('change', () => setInquiryType(sel.value));
    const sub = $('iq-submit'); if (sub) sub.addEventListener('click', submitInquiry);
    const rst = $('iq-reset');
    if (rst) rst.addEventListener('click', () => {
      if (rst.dataset.armed === '1') {
        rst.dataset.armed = ''; rst.textContent = '입력 초기화'; rst.classList.remove('armed');
        const f = $('inquiry-form'); if (f) f.reset();
        clearInquiryErrors(); const box = $('iq-success'); if (box) box.hidden = true;
        setInquiryType('일반 1:1 문의'); toast('입력란을 초기화했습니다.');
      } else {
        rst.dataset.armed = '1'; rst.textContent = '한 번 더 누르면 초기화'; rst.classList.add('armed');
        setTimeout(() => { if (rst.isConnected && rst.dataset.armed === '1') { rst.dataset.armed = ''; rst.textContent = '입력 초기화'; rst.classList.remove('armed'); } }, 4000);
      }
    });
    ['iq-org', 'iq-contact', 'iq-msg'].forEach((id) => {
      const el = $(id); if (!el) return;
      el.addEventListener('input', () => { if (el.classList.contains('invalid')) { el.classList.remove('invalid'); el.removeAttribute('aria-invalid'); const er = $(id + '-error'); if (er) er.hidden = true; } });
      el.addEventListener('blur', () => {
        if (!el.value.trim()) return;
        if (id === 'iq-org' && el.value.trim().length < 2) showInquiryError('iq-org', '업체/기관명과 담당자를 2자 이상 적어 주세요.');
        if (id === 'iq-contact') { const v = el.value.trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && !/^[0-9+\-()\s]{8,20}$/.test(v)) showInquiryError('iq-contact', '연락처를 이메일(name@company.com) 또는 전화번호로 적어 주세요.'); }
        if (id === 'iq-msg' && el.value.trim().length < 5) showInquiryError('iq-msg', '요청 내용을 5자 이상 적어 주세요.');
      });
    });
    document.addEventListener('click', (e) => {
      const d = e.target.closest('[data-inq-delete]');
      if (d) deleteInquiry(d.dataset.inqDelete, d);
    });
    const box = $('iq-success');
    if (box) box.addEventListener('click', () => { box.hidden = true; });
  }

  /* ---------- 수익 모델: B2B 2트랙 (스폰서 구좌 · 전문가 연결 리드젠) ---------- */
  function renderRevenueAxes() {
    const box = $('revenue-axes');
    if (!box) return;
    const axes = [
      {
        kicker: 'TRACK 01 · 직접 B2B', hl: true, title: '직접 B2B 스폰서 구좌',
        price: '별도 협의 · 맞춤 제안',
        list: [['장비·렌탈·대관·AI 툴 업체 고정 배너', '별도 협의'], ['히어로·공고판·뉴스레터 지면', '별도 협의'], ['기간·지면 맞춤 캠페인', '맞춤 제안']],
        desc: '장비·렌탈·대관·AI 툴 업체의 고정 배너. 지면과 기간에 맞춰 별도 협의·맞춤 제안으로 안내합니다.',
        product: 'B2B 광고·스폰서', cta: '구좌 문의'
      },
      {
        kicker: 'TRACK 02 · 전문가 연결', hl: false, title: '전문가 연결 · 리드젠',
        price: '별도 협의 · 맞춤 견적',
        list: [['AX 강연·컨설팅 연결', '별도 협의'], ['AI+인간 하이브리드 검증 리뷰', '별도 협의'], ['성사 시 맞춤 정산', '맞춤 견적']],
        desc: 'AX 강연·컨설팅과 AI+인간 하이브리드 검증 리뷰를 전문가에게 연결합니다. 건별로 별도 협의·맞춤 견적으로 진행합니다.',
        product: '전문가·기관 제휴', cta: '연결 문의'
      }
    ];
    box.innerHTML = axes.map((a) =>
      '<div class="axis-card' + (a.hl ? ' hl' : '') + '">' +
      '<span class="axis-kicker">' + esc(a.kicker) + '</span>' +
      '<h4>' + esc(a.title) + '</h4>' +
      '<div class="axis-price">' + a.price + '</div>' +
      '<ul class="axis-list">' + a.list.map((it) => '<li>' + esc(it[0]) + ' <span>' + esc(it[1]) + '</span></li>').join('') + '</ul>' +
      '<p class="hint" style="margin:2px 0 10px' + (a.hl ? ';color:rgba(255,255,255,.66)' : '') + '">' + esc(a.desc) + '</p>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-inquiry-open="1" data-inquiry-product="' + esc(a.product) + '">' + esc(a.cta) + '</button>' +
      '</div>'
    ).join('');
  }
  function renderAdInventory() {
    const box = $('ad-inventory');
    if (!box) return;
    const groups = [
      { cat: 'SPONSOR 01 · 장비·렌탈·대관', title: '장비·디스플레이·음향·조명 · 렌탈·대관·운송',
        desc: '발주처·제작사가 견적·현장 단계에서 바로 보는 고정 배너.',
        product: 'B2B 광고·스폰서' },
      { cat: 'SPONSOR 02 · AI·툴', title: 'AI 콘텐츠·클라우드·SaaS 툴',
        desc: 'RFP·제안서·콘텐츠 제작 도구를 쓰는 실무자에게 노출.',
        product: 'B2B 광고·스폰서' }
    ];
    box.innerHTML = groups.map((g) =>
      '<div class="advertiser-card">' +
      '<span class="adv-cat">' + esc(g.cat) + '</span>' +
      '<h4>' + esc(g.title) + '</h4>' +
      '<p>' + esc(g.desc) + '</p>' +
      '<ul class="axis-list">' +
        '<li>히어로·공고판 고정 배너 <span>별도 협의</span></li>' +
        '<li>카테고리 독점·뉴스레터 <span>별도 협의</span></li>' +
      '</ul>' +
      '<div class="adv-price">별도 협의 · 맞춤 제안</div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-inquiry-open="1" data-inquiry-product="' + esc(g.product) + '">구좌 문의</button>' +
      '</div>'
    ).join('');
  }

  /* ---------- 공고 등록 순차 유료화 3단계 로드맵 & 평가위원 자동화 3트랙 요금제 ---------- */
  const NOTICE_ROADMAP = [
    {
      step: '1단계', phase: '초기 유입기', current: true,
      title: '기본 공고 등록 무료',
      price: '0원', unit: '/ 건',
      list: ['기본 공고 등록·노출 무료 — 기관 유입 극대화', '긴급 배지 · 19만원', '상단 고정 노출 · 29만원', '맞춤 위원 추천 배지 · 19만원', '상단 고정 + 메인 배너 · 49만원'],
      desc: '기관 진입장벽 0 · 유료 노출 옵션만 병행',
      note: '현재 적용 중', product: '공고 상단·긴급 노출', cta: '노출 옵션 문의'
    },
    {
      step: '2단계', phase: '전환기 — 트래픽 확보 후', current: false,
      title: '월 2건 무료, 3건째부터 건당 9.9만원',
      price: '건당 9.9만원', unit: '+ 검증 리포트 19만원',
      list: ['월 2건까지 무료 공고 등록', '3건째부터 건당 9.9만원', '지원자 자격·증빙 자동 검증 리포트 · 19만원', '기존 유료 노출 옵션 유지 (19만~49만원)'],
      desc: '초과분 건당 과금 + 지원자 검증 리포트',
      note: '트래픽 지표(월 활성 기관·평가위원) 달성 시 전환', product: '공고 등록 요금제 (2단계 전환기)', cta: '전환 상담'
    },
    {
      step: '3단계', phase: '정착기', current: false,
      title: '지자체·공공기관 연간 통합 공고 라이선스',
      price: '연 120만~360만원', unit: '/ 기관',
      list: ['부서 무제한 공고 등록', '평가위원 풀 매칭 (분야·지역·이해충돌 자동 필터)', '감사 증빙 아카이브 (신청서·증빙·평가 이력 보관)', '기관 규모·부서 수에 따른 3구간 요금 (120만 / 240만 / 360만)'],
      desc: '기관 단위 연간 라이선스로 반복 매출',
      note: '연 매출 안정화 구간', product: '지자체·공공기관 연간 통합 공고 라이선스', cta: '라이선스 문의'
    }
  ];
  const EVAL_PLANS = [
    {
      id: 'single', name: '건당 패키지', price: '3,900원', unit: '/ 건',
      list: ['프로필 입력 무료', '공고별 맞춤 신청서 + 증빙 일괄 PDF 생성', '필요한 공고만 건별 결제'],
      note: '10회권 29,000원 (건당 2,900원)', cta: '건당 결제 (데모)', product: '평가위원 신청서 자동화 — 건당 패키지 3,900원'
    },
    {
      id: 'season', name: '연간 시즌 패스', price: '49,000원', unit: '/ 연', hl: true,
      list: ['전국 공고 원클릭 무제한 신청', '공고별 맞춤 신청서 + 증빙 PDF 무제한', '증빙 만료 알림', '다기관 신청 기록 관리'],
      note: '연 49,000원 — 자주 신청하는 평가위원용', cta: '시즌 패스 선택 (데모)', product: '평가위원 연간 시즌 패스 49,000원'
    },
    {
      id: 'pro', name: 'Pro 패스', price: '79,000원', unit: '/ 연',
      list: ['연간 시즌 패스 전체 포함', '경력·실적 요약서 AI 다듬기', '마감 임박 공고 우선 알림', 'Pro 평가위원 프로필 우선 노출'],
      note: '연 79,000원 — 활동량 많은 전문가용', cta: 'Pro 패스 선택 (데모)', product: '평가위원 Pro 패스 79,000원'
    }
  ];

  function renderNoticeRoadmap() {
    const box = $('notice-roadmap');
    if (!box) return;
    box.innerHTML = NOTICE_ROADMAP.map((r) =>
      '<div class="roadmap-card' + (r.current ? ' current' : '') + '">' +
      '<div class="rm-head"><span class="rm-step">' + esc(r.step) + '</span><span class="rm-phase">' + esc(r.phase) + '</span>' + (r.current ? '<span class="pill ok">현재</span>' : '') + '</div>' +
      '<h4>' + esc(r.title) + '</h4>' +
      '<div class="rm-price">' + esc(r.price) + ' <small>' + esc(r.unit) + '</small></div>' +
      '<ul class="axis-list">' + r.list.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '<p class="hint">' + esc(r.desc) + '</p>' +
      '<p class="rm-note">' + esc(r.note) + '</p>' +
      '<button type="button" class="btn ' + (r.current ? 'btn-ghost' : 'btn-ghost') + ' btn-sm" data-inquiry-open="1" data-inquiry-product="' + esc(r.product) + '">' + esc(r.cta) + '</button>' +
      '</div>'
    ).join('');
  }
  function renderEvalPricing() {
    const box = $('eval-pricing');
    if (!box) return;
    box.innerHTML = EVAL_PLANS.map((p) =>
      '<div class="plan-card' + (p.hl ? ' hl' : '') + '">' +
      '<span class="plan-name">' + esc(p.name) + '</span>' +
      '<div class="plan-price">' + esc(p.price) + ' <small>' + esc(p.unit) + '</small></div>' +
      '<ul class="axis-list">' + p.list.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '<p class="plan-note">' + esc(p.note) + '</p>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-inquiry-open="1" data-inquiry-product="' + esc(p.product) + '">도입 문의</button>' +
      '</div>'
    ).join('');
  }
  /* ---------- 인쇄 전용 (window.print) ---------- */
  function printDoc(title, text, meta) {
    const area = $('print-area');
    if (!area) { window.print(); return; }
    area.innerHTML = '';
    const h = document.createElement('div');
    h.className = 'print-title';
    h.textContent = title;
    area.appendChild(h);
    if (meta) {
      const m = document.createElement('div');
      m.className = 'print-meta';
      m.textContent = meta;
      area.appendChild(m);
    }
    const pre = document.createElement('pre');
    pre.textContent = text || '';
    area.appendChild(pre);
    const f = document.createElement('div');
    f.className = 'print-foot';
    f.textContent = 'LumenMatch 루멘매치 v2.2 · ' + nowLabel() + ' 자동 생성 문서 · 제출 양식과 마감은 기관 공고문으로 최종 확인하세요.';
    area.appendChild(f);
    window.print();
  }
  function buildQuoteSheetText() {
    const q = currentQuote || calcQuote(readQuoteInput());
    const inp = q.input || {};
    const district = (inp.district && inp.district !== '전체') ? ' ' + inp.district : '';
    return [
      '표준 견적서 (데모 기준)',
      '',
      '1. 사업 개요',
      '  - 프로젝트 유형: ' + q.typeName,
      '  - 규모: ' + fmtNum(q.area) + '㎡ · 화면 ' + q.screens + '면',
      '  - 제작 방식: ' + (METHODS[inp.method] ? METHODS[inp.method].name : '-') + ' / 인터랙션: ' + (INTERACTIONS[inp.interaction] ? INTERACTIONS[inp.interaction].name : '-'),
      '  - 운영 기간: ' + (DURATIONS[inp.duration] ? DURATIONS[inp.duration].name : '-') + ' / 일정: ' + (URGENCY[inp.urgency] ? URGENCY[inp.urgency].name : '-'),
      '  - 설치 지역: ' + regionLabel(inp.region) + district,
      '  - 장비 포함: ' + (q.hardware ? '포함' : '제외'),
      '',
      '2. 견적 범위',
      '  - 표준 견적 범위: ' + won(q.low) + ' ~ ' + won(q.high) + ' (부가세 별도)',
      '  - 권장 중간값: ' + won(q.mid) + ' · 예상 제작 기간: 약 ' + q.weeks + '주',
      '',
      '3. 항목별 비중',
      q.breakdown.map((b) => '  - ' + b.label + ': ' + b.pct + '% · ' + won(b.amount)).join('\n'),
      '',
      '4. 발주처 유형: ' + currentClient().name + ' · 추천 계약 방식: ' + currentClient().contract,
      '  - 필수 서류: ' + currentClient().docs.join(', '),
      '',
      '※ 본 견적은 공개 낙찰 사례와 공개 단가를 기준으로 한 참고용 추정치이며 실제 계약 금액을 보장하지 않습니다.'
    ].join('\n');
  }
  function printQuoteSheet() {
    printDoc('LumenMatch 표준 견적서', buildQuoteSheetText(), currentClient().name + ' 모드 · ' + nowLabel());
  }

  function initBoard() {
    const reg = $('board-region');
    if (reg) {
      const names = domesticRegionNames();
      const codes = Object.keys(REGIONS).filter((k) => k !== 'overseas');
      reg.innerHTML = '<option value="all">지역 전체</option>' + codes.map((k) => '<option value="' + k + '">' + esc(REGIONS[k].name) + '</option>').join('') + (names.length ? '' : '');
      populateDistrictOptions('board-district', 'all', null);
      reg.addEventListener('change', (e) => {
        boardRegion = e.target.value;
        populateDistrictOptions('board-district', boardRegion, null);
        boardDistrict = '전체';
        renderBoard();
      });
    }
    const dist = $('board-district');
    if (dist) dist.addEventListener('change', (e) => { boardDistrict = e.target.value; renderBoard(); });
    const ot = $('board-orgtype');
    if (ot) ot.addEventListener('change', (e) => { boardOrgType = e.target.value; renderBoard(); });
    const dl = $('board-deadline');
    if (dl) dl.addEventListener('change', (e) => { boardDeadline = e.target.value; renderBoard(); });
    const st = $('board-sort');
    if (st) st.addEventListener('change', (e) => { boardSort = e.target.value; renderBoard(); });
    const se = $('board-search');
    if (se) se.addEventListener('input', (e) => { boardSearch = e.target.value; renderBoard(); });
    const catChips = $('board-cat-chips');
    if (catChips) catChips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-board-cat]');
      if (!b) return;
      boardCat = b.dataset.boardCat;
      renderBoardCatChips();
      renderBoard();
    });
    const chips = $('board-field-chips');
    if (chips) chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-board-field]');
      if (!b) return;
      boardField = b.dataset.boardField;
      renderBoardFieldChips();
      renderBoard();
    });
    const nb = $('btn-board-new');
    if (nb) nb.addEventListener('click', openNoticeForm);
    const mine = $('btn-board-filter-mine');
    if (mine) mine.addEventListener('click', () => { store.boardMineOnly = !store.boardMineOnly; saveStore(); renderBoard(); });
    const rst = $('btn-board-reset');
    if (rst) rst.addEventListener('click', () => {
      boardCat = '전체'; boardField = '전체'; boardOrgType = 'all'; boardRegion = 'all'; boardDistrict = '전체'; boardDeadline = 'open'; boardSort = 'due'; boardSearch = '';
      store.boardMineOnly = false; saveStore();
      if (reg) reg.value = 'all';
      populateDistrictOptions('board-district', 'all', null);
      if (dl) dl.value = 'open';
      if (st) st.value = 'due';
      if (se) se.value = '';
      const otR = $('board-orgtype'); if (otR) otR.value = 'all';
      renderBoardCatChips(); renderBoardFieldChips(); renderBoard();
    });
    const grid = $('notice-grid');
    if (grid) grid.addEventListener('click', (e) => {
      const ap = e.target.closest('[data-apply]');
      if (ap) { openApplyDrawer(ap.dataset.apply); return; }
      const dt = e.target.closest('[data-notice-detail]');
      if (dt) { openNoticeSheet(dt.dataset.noticeDetail); return; }
      const bm = e.target.closest('[data-board-bookmark]');
      if (bm) { toggleBoardBookmark(bm.dataset.boardBookmark); return; }
    });
    renderBoardCatChips();
    renderBoardFieldChips();
  }

  function initApplyDrawer() {
    const close = $('apply-close');
    if (close) close.addEventListener('click', closeApplyDrawer);
    const back = $('apply-backdrop');
    if (back) back.addEventListener('click', closeApplyDrawer);
    const load = $('btn-apply-load');
    if (load) load.addEventListener('click', () => { populateApplyProfile(); toast('저장된 평가위원 프로필을 불러왔습니다.'); });
    const save = $('btn-apply-save');
    if (save) save.addEventListener('click', () => saveApplyProfile());
    const list = $('evidence-list');
    if (list) {
      list.addEventListener('change', (e) => {
        const chk = e.target.closest('[data-ev-check]');
        if (chk) {
          const id = chk.dataset.evCheck;
          store.evidence.checks[id] = chk.checked;
          if (!chk.checked) delete store.evidence.checks[id];
          saveStore(); renderEvidence(); return;
        }
        const file = e.target.closest('[data-ev-file]');
        if (file) {
          const id = file.dataset.evFile;
          const names = Array.from(file.files || []).map((f) => f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + 'KB)');
          if (names.length) {
            store.evidence.files[id] = names;
            store.evidence.checks[id] = true;
            saveStore(); renderEvidence(); toast('첨부 파일명을 기록했습니다. (내용은 저장되지 않음)');
          }
        }
      });
      list.addEventListener('input', (e) => {
        const memo = e.target.closest('[data-ev-memo]');
        if (memo) { store.evidence.memos[memo.dataset.evMemo] = memo.value; saveStore(); }
      });
    }
    const gen = $('btn-apply-generate');
    if (gen) gen.addEventListener('click', () => generateApplyDoc(false));
    const pr = $('btn-apply-print');
    if (pr) pr.addEventListener('click', printApplyDoc);
    const cp = $('btn-apply-copy');
    if (cp) cp.addEventListener('click', copyApplyDoc);
    const sv = $('btn-apply-save-app');
    if (sv) sv.addEventListener('click', saveApplyApp);
    const hist = $('apply-history');
    if (hist) hist.addEventListener('click', (e) => {
      const op = e.target.closest('[data-apply-open]');
      if (op) { openApplyDrawer(op.dataset.applyOpen); return; }
      const p = e.target.closest('[data-apply-print]');
      if (p) { printSavedApp(p.dataset.applyPrint); return; }
    });
  }

  /* =========================================================
     10-D) 장비 렌탈 매칭 (v2.2.1 — 방송·영상·음향·전시 장비)
     ========================================================= */
  const RENTAL_DISCLAIMER = '루멘매치는 매칭·견적 연결 플랫폼이며, 실제 렌탈 계약·보증금·파손 책임·드론 비행승인은 업체와 발주처 간 직접 진행됩니다.';
  const RENTAL_CATS = ['카메라·렌즈', '짐벌·그립·특수촬영', '드론·항공촬영', '방송·라이브·스위칭', '조명·전원', '음향·사운드', '전시·디스플레이·프로젝션', '스튜디오·세트·편집'];
  const RENTAL_VENDORS = [
    { id: 'r1', name: '시네렌탈 스튜디오', region: '서울', district: '마포구', partner: false, since: 2018, responseMin: 12, rating: 4.9, reviews: 34,
      cats: ['카메라·렌즈', '짐벌·그립·특수촬영'],
      desc: '시네마 카메라·렌즈·짐벌·슬라이더까지 촬영 장비 풀세트 렌탈.',
      items: ['시네마 카메라 RED·ARRI·FX', '미러리스·캠코더', '프라임·줌·아나모픽 렌즈', '모니터·리코더', '3축 짐벌·스테디캠', '슬라이더·지미짚·트랙달리', '삼각대·헤드', '크레인·리깅'],
      badges: ['사업자 검증', '장비 목록 검증', '보험 가입'] },
    { id: 'r2', name: '에어샷 드론렌탈', region: '경기', district: '성남시', partner: false, since: 2020, responseMin: 15, rating: 4.8, reviews: 22,
      cats: ['드론·항공촬영'],
      desc: 'FPV·시네마 드론렌탈과 항공촬영 패키지(조종사·비행승인 안내 포함).',
      items: ['FPV·시네마 드론(Mavic·Inspire 등)', '항공촬영 패키지(조종사·비행승인 안내 포함)', '드론 배터리·충전 세트', '모니터·FPV 고글'],
      badges: ['사업자 검증', '조종자 자격 확인', '비행승인 안내'] },
    { id: 'r3', name: '온에어 방송장비', region: '서울', district: '강남구', partner: false, since: 2017, responseMin: 10, rating: 4.9, reviews: 41,
      cats: ['방송·라이브·스위칭'],
      desc: '라이브 송출·웨비나·중계를 위한 스위칭·인코딩·OB밴 패키지.',
      items: ['스위처(ATEM·vMix)', '캡처보드·인코더', 'PTZ 카메라', '프롬프터', '인터컴·무전기', 'OB밴·중계차'],
      badges: ['사업자 검증', '장비 목록 검증', '현장 기사 지원'] },
    { id: 'r4', name: '사운드웨이브 렌탈', region: '경기', district: '고양시', partner: false, since: 2016, responseMin: 18, rating: 4.8, reviews: 27,
      cats: ['음향·사운드', '조명·전원'],
      desc: '무선 마이크·믹서·PA·동시통역 장비와 LED·HMI 조명까지.',
      items: ['무선 핀·핸드 마이크', '샷건·붐폴', '오디오 믹서·리코더', 'PA 스피커·모니터·앰프', '동시통역 장비', 'LED·HMI·텅스텐 조명', '소프트박스·플래그·디퓨저', '스탠드·C스탠드', 'V마운트·포터블 파워'],
      badges: ['사업자 검증', '장비 목록 검증'] },
    { id: 'r5', name: '루멘 프로젝션 렌탈', region: '서울', district: '성동구', partner: true, since: 2019, responseMin: 8, rating: 4.9, reviews: 38,
      cats: ['전시·디스플레이·프로젝션'],
      desc: '전시용 고안시 빔프로젝터·LED 월·미디어 서버·인터랙티브 센서 렌탈.',
      items: ['전시용 고안시 빔프로젝터(단초점·레이저·맵핑용)', '프로젝션 스크린', 'LED 월·키오스크·DID', '미디어 서버(Resolume 등)', '인터랙티브 센서'],
      badges: ['사업자 검증', '장비 목록 검증', '설치·기술 지원', '스폰서 구좌 입점'] },
    { id: 'r6', name: '스튜디오 메이커스', region: '서울', district: '강서구', partner: false, since: 2021, responseMin: 20, rating: 4.7, reviews: 19,
      cats: ['스튜디오·세트·편집', '조명·전원'],
      desc: '크로마키·호리존·방음 부스·편집 워크스테이션·NAS·조명 렌탈.',
      items: ['크로마키·호리존', '방음 부스', '편집 워크스테이션·컬러그레이딩 모니터', 'NAS·백업 스토리지', 'LED·HMI·텅스텐 조명', '소프트박스·플래그·디퓨저'],
      badges: ['사업자 검증', '방음·세트 실측 검증'] }
  ];
  let rentalCats = [];
  let rentalSearch = '';
  let rentalSort = 'fit';

  function rentalMatches(v) {
    if (rentalCats.length && !rentalCats.some((c) => v.cats.indexOf(c) >= 0)) return false;
    const q = (rentalSearch || '').trim().toLowerCase();
    if (q) {
      const hay = (v.name + ' ' + v.desc + ' ' + v.cats.join(' ') + ' ' + v.items.join(' ') + ' ' + v.region + ' ' + v.district).toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    return true;
  }
  function renderRentalChips() {
    const box = $('rental-cat-chips');
    if (!box) return;
    const chips = [{ name: '전체', label: '전체' }].concat(RENTAL_CATS.map((c) => ({ name: c, label: c })));
    box.innerHTML = '<span class="filter-label">카테고리</span>' + chips.map((c) => {
      const on = c.name === '전체' ? rentalCats.length === 0 : rentalCats.indexOf(c.name) >= 0;
      return '<button type="button" class="filter-chip' + (on ? ' active' : '') + '" data-rental-cat="' + esc(c.name) + '" aria-pressed="' + on + '">' + esc(c.label) + '</button>';
    }).join('');
  }
  function rentalCardHtml(v) {
    return '<article class="rental-card" data-rental-id="' + esc(v.id) + '">' +
      '<div class="rental-top">' + v.cats.map((c) => '<span class="tag hot">' + esc(c) + '</span>').join('') + '<span class="pill soft">' + esc(v.region) + ' ' + esc(v.district) + '</span></div>' +
      '<h4>' + esc(v.name) + ' <span class="muted small">★ ' + v.rating.toFixed(1) + ' (' + v.reviews + ') · 평균 ' + v.responseMin + '분 응답</span></h4>' +
      '<p class="muted small">' + esc(v.desc) + '</p>' +
      '<ul class="rental-items">' + v.items.map((it) => '<li>' + esc(it) + '</li>').join('') + '</ul>' +
      '<div class="rental-stats">' + v.badges.map((b) => '<span>✓ ' + esc(b) + '</span>').join('') + '</div>' +
      '<div class="form-actions"><button type="button" class="btn btn-primary btn-sm" data-rental-inquiry="' + esc(v.id) + '">렌탈 견적 문의</button></div>' +
      '</article>';
  }
  function renderRental() {
    const grid = $('rental-grid');
    if (!grid) return;
    const list = RENTAL_VENDORS.filter(rentalMatches).slice();
    list.sort((a, b) => {
      if (rentalSort === 'response') return a.responseMin - b.responseMin;
      if (rentalSort === 'rating') return b.rating - a.rating;
      return ((b.partner ? 1 : 0) - (a.partner ? 1 : 0)) || (b.rating - a.rating);
    });
    grid.innerHTML = list.map(rentalCardHtml).join('');
    const empty = $('rental-empty');
    if (empty) empty.hidden = list.length > 0;
    const cnt = $('rental-count');
    if (cnt) cnt.textContent = '렌탈 업체 ' + list.length + '곳 · 카테고리 ' + RENTAL_CATS.length + '종 (검색·필터 결과)';
    renderRentalChips();
  }
  function renderRentalPartner() {
    const slot = $('rental-partner-slot');
    if (!slot) return;
    const pick = RENTAL_VENDORS.find((v) => v.partner);
    if (!pick) { slot.innerHTML = ''; return; }
    slot.innerHTML = '<div class="sponsored-card" data-rental-partner="' + esc(pick.id) + '">' +
      '<div><div class="sc-top"><span class="sponsored-badge">추천 렌탈 파트너</span><span class="pill amber">AD</span><span class="ad-disclosure">렌탈 파트너 스폰서 슬롯</span></div>' +
      '<h3>' + esc(pick.name) + ' <span class="pill soft">' + esc(pick.region) + ' ' + esc(pick.district) + '</span></h3>' +
      '<div class="sc-sub">' + esc(pick.items.join(' · ')) + '</div>' +
      '<div class="sc-stats">' + pick.badges.map((b) => '<span>✓ ' + esc(b) + '</span>').join('') + '</div>' +
      '<p class="ad-disclosure" style="margin:8px 0 0">추천 렌탈 파트너 슬롯 예시(수익·광고 탭 스폰서 구좌와 연결).</p></div>' +
      '<div class="sc-actions"><button type="button" class="btn btn-primary btn-sm" data-rental-inquiry="' + esc(pick.id) + '">렌탈 견적 문의</button></div>' +
      '</div>';
  }
  function initRental() {
    const chips = $('rental-cat-chips');
    if (chips) chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rental-cat]');
      if (!b) return;
      const c = b.dataset.rentalCat;
      if (c === '전체') rentalCats = [];
      else if (rentalCats.indexOf(c) >= 0) rentalCats = rentalCats.filter((x) => x !== c);
      else rentalCats = rentalCats.concat([c]);
      renderRental();
    });
    const se = $('rental-search');
    if (se) se.addEventListener('input', (e) => { rentalSearch = e.target.value; renderRental(); });
    const so = $('rental-sort');
    if (so) so.addEventListener('change', (e) => { rentalSort = e.target.value; renderRental(); });
    const rst = $('btn-rental-reset');
    if (rst) rst.addEventListener('click', () => {
      rentalCats = []; rentalSearch = ''; rentalSort = 'fit';
      if (se) se.value = '';
      if (so) so.value = 'fit';
      renderRental();
    });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rental-inquiry]');
      if (!b) return;
      const v = RENTAL_VENDORS.find((x) => x.id === b.dataset.rentalInquiry);
      if (v) openInquiryTab('일반 1:1 문의', { type: '일반 1:1 문의', prefill: '렌탈 견적 문의 — ' + v.name + ' (' + v.region + ' ' + v.district + ')' + '\n' + '희망 장비: ', period: v.region + ' ' + v.district });
    });
  }

  /* =========================================================
     10-C) 로그인 · 간편가입 모달 (Supabase Auth 연동 준비)
     - 설정: window.LUMENMATCH_AUTH_CONFIG = { supabaseUrl, supabaseAnonKey }
       (없으면 public-config.js의 window.LUMENMATCH_CONFIG 값을 함께 본다)
     - 공개 인터페이스: window.LumenMatchAuth = { openModal, closeModal, signInWithOAuth, isConfigured, getConfig }
     - 키가 없을 때는 로그인 완료를 흥내 내지 않고, 안내 문구만 정직하게 보여 준다.
     ========================================================= */
  const AUTH_PROVIDER_NAMES = { kakao: '카카오', google: 'Google' };
  let authOpen = false;
  let authLastFocus = null;
  let authClient = null;

  function authConfig() {
    const a = (window.LUMENMATCH_AUTH_CONFIG || {});
    const b = (window.LUMENMATCH_CONFIG || {});
    return {
      supabaseUrl: String(a.supabaseUrl || b.supabaseUrl || '').trim(),
      supabaseAnonKey: String(a.supabaseAnonKey || b.supabaseAnonKey || '').trim()
    };
  }
  function authConfigured() {
    const c = authConfig();
    return /^https?:\/\//i.test(c.supabaseUrl) && c.supabaseAnonKey.length >= 20;
  }
  function setAuthStatus(msg) {
    const el = $('auth-status');
    if (el) el.textContent = msg || '';
  }
  function authFocusables() {
    const modal = $('auth-modal');
    if (!modal) return [];
    return Array.prototype.slice.call(modal.querySelectorAll('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
  }
  function openAuthModal(opts) {
    const modal = $('auth-modal');
    const back = $('auth-backdrop');
    if (!modal || !back) return false;
    if (authOpen) return true;
    authLastFocus = document.activeElement;
    const configured = authConfigured();
    modal.dataset.authConfigured = configured ? 'true' : 'false';
    const note = $('auth-note');
    if (note) note.hidden = configured;
    setAuthStatus(opts && opts.message ? String(opts.message) : '');
    back.hidden = false;
    modal.hidden = false;
    document.body.classList.add('auth-open');
    requestAnimationFrame(() => { back.classList.add('show'); modal.classList.add('open'); });
    authOpen = true;
    setTimeout(() => {
      const f = $('auth-kakao');
      if (f) { try { f.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
    }, 140);
    return true;
  }
  function closeAuthModal() {
    if (!authOpen) return false;
    const modal = $('auth-modal');
    const back = $('auth-backdrop');
    authOpen = false;
    document.body.classList.remove('auth-open');
    if (modal) modal.classList.remove('open');
    if (back) back.classList.remove('show');
    setTimeout(() => { if (!authOpen && modal && back) { modal.hidden = true; back.hidden = true; } }, 200);
    if (authLastFocus && typeof authLastFocus.focus === 'function') {
      try { authLastFocus.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
    return true;
  }
  async function signInWithOAuth(provider) {
    const p = String(provider || '').toLowerCase();
    if (!AUTH_PROVIDER_NAMES[p]) {
      setAuthStatus('카카오 또는 Google 중 하나를 선택해 주세요.');
      return { ok: false, reason: 'unsupported_provider' };
    }
    if (!authConfigured()) {
      setAuthStatus('실제 간편로그인은 Supabase·카카오/구글 키 연결 후 활성화됩니다. 현재는 브라우저 임시 저장으로 바로 이용하실 수 있어요.');
      return { ok: false, reason: 'not_configured', provider: p };
    }
    const sb = window.supabase;
    if (!sb || typeof sb.createClient !== 'function') {
      setAuthStatus('Supabase SDK가 아직 연결되지 않았습니다. 키 연결과 함께 간편로그인이 활성화됩니다.');
      return { ok: false, reason: 'sdk_missing', provider: p };
    }
    try {
      const c = authConfig();
      if (!authClient) authClient = sb.createClient(c.supabaseUrl, c.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      setAuthStatus(AUTH_PROVIDER_NAMES[p] + ' 로그인 화면으로 이동합니다…');
      const res = await authClient.auth.signInWithOAuth({ provider: p, options: { redirectTo: location.origin + location.pathname } });
      if (res && res.error) {
        setAuthStatus('간편로그인을 시작하지 못했습니다: ' + res.error.message);
        return { ok: false, reason: 'sdk_error', provider: p, error: res.error.message };
      }
      return { ok: true, provider: p };
    } catch (e) {
      const msg = e && e.message ? e.message : String(e);
      setAuthStatus('간편로그인을 시작하지 못했습니다: ' + msg);
      return { ok: false, reason: 'exception', provider: p, error: msg };
    }
  }
  if (!window.LUMENMATCH_AUTH_CONFIG) window.LUMENMATCH_AUTH_CONFIG = { supabaseUrl: '', supabaseAnonKey: '' };
  window.LumenMatchAuth = {
    openModal: openAuthModal,
    closeModal: closeAuthModal,
    signInWithOAuth,
    isConfigured: authConfigured,
    getConfig: authConfig
  };

  /* =========================================================
     11) 초기화 & 이벤트 연결
     ========================================================= */
  function init() {
    mountAiSubChecks();
    populateSelect('q-region', REGIONS);
    renderRegionOptions();
    renderSpecialtyChips();
    initRadarFilters();

    // 견적 컨트롤
    syncQuoteControls();
    const qArea = $('q-area'), qScreens = $('q-screens'), qHw = $('q-hardware');
    qArea.addEventListener('input', () => { quoteInput.area = Number(qArea.value) || 10; renderQuote(); });
    qArea.addEventListener('change', () => { quoteInput.area = Number(qArea.value) || 10; renderQuote(); });
    qScreens.addEventListener('input', () => { quoteInput.screens = Number(qScreens.value) || 1; renderQuote(); });
    qHw.addEventListener('change', () => { quoteInput.hardware = qHw.checked; renderQuote(); });
    $('q-region').addEventListener('change', (e) => {
      quoteInput.region = e.target.value;
      quoteInput.district = '전체';
      populateDistrictOptions('q-district', e.target.value, null);
      renderQuote();
    });
    $('q-district').addEventListener('change', (e) => { quoteInput.district = e.target.value; renderQuote(); });
    $('btn-quote-calc').addEventListener('click', () => { const q = renderQuote(); pushQuote(q); toast('표준 견적을 계산하고 기록에 추가했습니다.'); });
    $('btn-quote-reset').addEventListener('click', resetQuote);
    $('btn-create-request').addEventListener('click', createRequest);
    $('btn-quote-print').addEventListener('click', printQuoteSheet);
    $('btn-goto-rfp').addEventListener('click', gotoRfpStudio);

    // RFP
    $('rfp-budget').addEventListener('input', () => { rfpBudgetTouched = true; });
    document.querySelectorAll('#rfp-doc-tabs .doc-tab').forEach((t) => t.addEventListener('click', () => {
      currentRfpDoc = t.dataset.rfpDoc;
      document.querySelectorAll('#rfp-doc-tabs .doc-tab').forEach((x) => {
        const on = x === t; x.classList.toggle('active', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderRfpOutput();
    }));
    $('btn-rfp-draft').addEventListener('click', generateRfpDraft);
    $('btn-rfp-export').addEventListener('click', exportRfpPackage);
    $('btn-rfp-copy').addEventListener('click', () => {
      if (!store.rfpDraft) { toast('먼저 기본 초안을 생성해 주세요.'); return; }
      copyText(currentRfpText(!!store.rfpDraft.exported), 'RFP 초안 텍스트');
    });
    $('btn-rfp-print').addEventListener('click', () => printDoc('제안요청서 패키지 3부', buildFullRfpText(), currentClient().name + ' 모드 · ' + nowLabel()));

    // 매칭
    $('filter-region').addEventListener('change', onFilterRegionChange);
    $('filter-district').addEventListener('change', renderMakers);
    $('filter-sort').addEventListener('change', renderMakers);

    // 평가위원
    $('btn-profile-save').addEventListener('click', saveProfile);
    $('btn-profile-reset').addEventListener('click', () => {
      ['ep-name', 'ep-affil', 'ep-title', 'ep-email', 'ep-phone', 'ep-edu', 'ep-career', 'ep-perf', 'ep-cert'].forEach((id) => { const el = $(id); if (el) el.value = ''; });
      const f = $('ep-field'); if (f) f.value = '';
      setAiSubs('ep', []);
      toast('입력란을 비웠습니다. 저장을 눌러야 반영됩니다.');
    });
    $('eval-preset').addEventListener('change', (e) => { if (e.target.value !== 'custom') applyEvalPreset(e.target.value); });
    $('eval-org-type').addEventListener('change', () => {
      const org = $('eval-org');
      if (org && !org.value.trim()) {
        const map = { gov: '예: ○○시청', pubinst: '예: ○○공사', related: '예: ○○○문화재단', corp: '예: ○○주식회사', university: '예: ○○대학교 산학협력단', lab: '예: ○○연구원' };
        org.placeholder = map[val('eval-org-type')] || '예: ○○기관';
      }
    });
    document.querySelectorAll('#eval-doc-tabs .doc-tab').forEach((t) => t.addEventListener('click', () => {
      currentEvalDoc = t.dataset.evalDoc;
      syncEvalTabs();
      renderEvalOutput();
    }));
    $('btn-eval-generate').addEventListener('click', generateEvalApp);
    $('btn-eval-export').addEventListener('click', exportEvalDoc);
    $('btn-eval-copy').addEventListener('click', () => {
      const app = currentEvalApp();
      if (!app) { toast('먼저 신청서를 생성해 주세요.'); return; }
      copyText(currentEvalText(!!app.exported), '평가위원 신청서 텍스트');
    });
    $('btn-eval-print').addEventListener('click', () => printDoc('제안서 평가위원 신청서 4종', buildFullEvalText(), '루멘매치 LumenMatch v2.2 · ' + nowLabel()));

    // 수익·보상
    ['bz-ad-slots', 'bz-ad-price', 'bz-lead-cnt', 'bz-lead-price', 'bz-fixed'].forEach((id) => {
      const el = $(id);
      if (el) el.addEventListener('input', () => { store.scenario = null; renderBiz(); });
    });
    document.querySelectorAll('[data-preset]').forEach((btn) => btn.addEventListener('click', () => applyScenario(btn.dataset.preset)));
    $('btn-biz-calc').addEventListener('click', () => { renderBiz(); toast('수익성을 다시 계산했습니다.'); });

    // 채팅
    $('chat-close').addEventListener('click', closeChat);
    $('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('chat-input');
      sendChat(inp ? inp.value : '');
    });
    $('chat-panel').addEventListener('click', (e) => { if (e.target === $('chat-panel')) closeChat(); });

    // 내비게이션
    document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
    document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tabbar)));
    document.querySelectorAll('.client-chip').forEach((b) => b.addEventListener('click', () => setClientType(b.dataset.client)));
    document.addEventListener('click', (e) => {
      const tl = e.target.closest('[data-tab-link]');
      if (tl) { e.preventDefault(); setTab(tl.dataset.tabLink); return; }
      const ao = e.target.closest('[data-auth-open]');
      if (ao) { e.preventDefault(); openAuthModal(); return; }
      const inq = e.target.closest('[data-inquiry-open]');
      if (inq) { e.preventDefault(); openInquiryTab(inq.dataset.inquiryProduct || ''); return; }
      const srv = e.target.closest('[data-service-request]');
      if (srv) { e.preventDefault(); openServiceRequestSheet(srv.dataset.serviceRequest, srv.dataset.serviceKind || 'expert'); return; }
      const fl = e.target.closest('[data-field-link]');
      if (fl) { boardField = fl.dataset.fieldLink; boardDeadline = 'open'; const dl = $('board-deadline'); if (dl) dl.value = 'open'; renderBoardFieldChips(); renderBoard(); setTab('board'); return; }
    });
    const actRfp = $('act-rfp');
    if (actRfp) actRfp.addEventListener('click', gotoRfpStudio);

    // 시트 · PWA
    $('btn-menu').addEventListener('click', openMenuSheet);
    $('sheet-close').addEventListener('click', closeSheet);
    $('sheet-backdrop').addEventListener('click', closeSheet);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (authOpen) { closeAuthModal(); return; }
        if (typeof a11yOpen !== 'undefined' && a11yOpen) { closeA11yPanel(); return; }
        if (typeof ahOpen !== 'undefined' && ahOpen) { closeAiHelper(); return; }
        closeSheet(); closeChat(); closeApplyDrawer();
      }
    });
    // 로그인 · 간편가입 모달
    const authBack = $('auth-backdrop');
    if (authBack) authBack.addEventListener('click', closeAuthModal);
    const authCloseBtn = $('auth-close');
    if (authCloseBtn) authCloseBtn.addEventListener('click', closeAuthModal);
    ['auth-kakao', 'auth-google'].forEach((id) => {
      const b = $(id);
      if (b) b.addEventListener('click', () => { signInWithOAuth(b.dataset.provider); });
    });
    const authModalEl = $('auth-modal');
    if (authModalEl) authModalEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !authOpen) return;
      const items = authFocusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    $('btn-install-home').addEventListener('click', promptInstall);
    $('btn-install').addEventListener('click', promptInstall);
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    window.addEventListener('hashchange', () => {
      const h = (location.hash || '').replace('#', '');
      if (h && $('tab-' + h)) setTab(h);
    });
    updateOnlineStatus();
    updateInstallUI();

    // 렌더
    renderQuoteHistory();
    renderHomeRadar();
    updateHomeStats();
    renderQuote();
    renderActiveRequest();
    renderMakers();
    renderSponsored();
    renderRadar();
    renderBiz();
    populateProfileForm();
    renderEvalOutput();
    renderEvalHistory();
    updateEvalUI();
    renderAdSlots();
    if (store.rfpDraft) { renderRfpOutput(); updateRfpExportUI(); }
    renderClientUI();
    /* v2.0·v2.1 모듈 */
    renderDomainStrip();
    renderHomeSponsor();
    initBoard();
    initApplyDrawer();
    renderRevenueAxes();
    renderAdInventory();
    renderNoticeRoadmap();
    renderEvalPricing();
    renderInquiryList();
    renderApplyHistory();
    initRental();
    renderRentalPartner();
    renderRental();
    /* v2.3 모듈 */
    initInquiry();
    renderInquiryList();
    renderServiceRequests();
    initA11y();
    initAiHelper();
    initGuideVideo();
    initLang();

    const hash = (location.hash || '').replace('#', '');
    if (hash && $('tab-' + hash)) setTab(hash);

    registerServiceWorker();
  }


  /* =========================================================
     11) v2.3 — 빠른 섭외 요청 (전문가·단기 스태프) · 다국어 · 접근성 · AI 도우미
     ========================================================= */

  /* ---------- 11-A) 빠른 섭외 요청 ---------- */
  function serviceRequestContext(noticeId, kind) {
    const n = findNotice(noticeId) || {};
    const k = kind === 'staff' ? 'staff' : 'expert';
    return {
      kind: k, noticeId: noticeId,
      noticeTitle: n.title || '자유 섭외 요청',
      org: n.org || '', field: n.field || '',
      label: k === 'staff' ? '프로젝트 스태프·프리랜서 단기 섭외 요청' : '전문가 섭외·컨설팅·자문 요청'
    };
  }
  function srvShowError(id, msg) {
    const el = $(id); const er = $(id + '-error');
    if (el) { el.setAttribute('aria-invalid', 'true'); el.classList.add('invalid'); }
    if (er) { er.textContent = '⚠ ' + msg; er.hidden = false; }
  }
  function openServiceRequestSheet(noticeId, kind) {
    const ctx = serviceRequestContext(noticeId, kind);
    const staff = ctx.kind === 'staff';
    const html = '<form id="srv-form" novalidate onsubmit="return false;">' +
      '<div class="srv-ctx"><span class="pill blue">' + esc(ctx.label) + '</span><p class="muted small">' + esc(ctx.noticeTitle) + (ctx.org ? ' · ' + esc(ctx.org) : '') + '</p></div>' +
      '<div class="field"><label for="srv-org">① 요청 기관·담당자 *</label><input type="text" id="srv-org" placeholder="예: ○○문화재단 / 김담당"><p class="field-error" id="srv-org-error" role="alert" hidden></p></div>' +
      '<div class="field"><label for="srv-contact">② 연락처 (이메일/전화) *</label><input type="text" id="srv-contact" placeholder="예: name@org.kr 또는 010-0000-0000"><p class="field-error" id="srv-contact-error" role="alert" hidden></p></div>' +
      '<div class="field"><label for="srv-when">③ ' + (staff ? '투입일·근무 기간' : '희망 일정·기간') + '</label><input type="text" id="srv-when" placeholder="' + (staff ? '예: 2027-02-05 09:00~18:00 (1일)' : '예: 2027년 2월 중 2시간 특강') + '"></div>' +
      '<div class="field"><label for="srv-msg">④ 요청 내용</label><textarea id="srv-msg" rows="3" placeholder="' + (staff ? '필요한 포지션·인원·현장 조건을 간단히 적어 주세요.' : '섭외 배경·역량 요건·예산 범위를 간단히 적어 주세요.') + '"></textarea></div>' +
      '<div class="form-actions"><button type="button" class="btn btn-primary" id="srv-submit">섭외 요청 보내기</button><button type="button" class="btn btn-ghost" id="srv-cancel">닫기</button></div>' +
      '<p class="hint">' + esc(DEAL_DISCLAIMER) + ' 요청 내용은 이 브라우저(localStorage)에만 저장되는 데모입니다.</p>' +
      '</form>';
    openSheet(ctx.label, html);
    const body = $('sheet-body');
    body.querySelector('#srv-cancel').addEventListener('click', closeSheet);
    body.querySelector('#srv-submit').addEventListener('click', () => {
      const org = val('srv-org').trim(), contact = val('srv-contact').trim();
      let bad = null;
      if (org.length < 2) { srvShowError('srv-org', '요청 기관과 담당자를 2자 이상 적어 주세요.'); bad = bad || 'srv-org'; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && !/^[0-9+\-()\s]{8,20}$/.test(contact)) { srvShowError('srv-contact', '연락처를 이메일 또는 전화번호로 적어 주세요.'); bad = bad || 'srv-contact'; }
      if (bad) { const el = $(bad); if (el) el.focus(); return; }
      const req = {
        id: 'SRV-' + Date.now().toString(36).toUpperCase().slice(-6), ts: nowLabel(),
        kind: ctx.kind, noticeId: ctx.noticeId, noticeTitle: ctx.noticeTitle,
        org, contact, when: val('srv-when').trim(), message: val('srv-msg').trim()
      };
      store.serviceRequests.unshift(req);
      if (store.serviceRequests.length > 30) store.serviceRequests = store.serviceRequests.slice(0, 30);
      saveStore();
      renderServiceRequests();
      body.innerHTML = '<div class="inq-success"><b>✓ 섭외 요청이 접수되었습니다.</b> 접수번호 <b>' + esc(req.id) + '</b> · ' + esc(req.ts) + '<br>' +
        esc(req.noticeTitle) + '<br><span class="muted">(데모: 이 브라우저에만 저장되며 실제 발송은 없습니다. 위촉·계약·대금은 당사자 간 직접 진행합니다.)</span></div>' +
        '<div class="sheet-actions" style="margin-top:12px"><button type="button" class="btn btn-primary" id="srv-done">확인</button></div>';
      body.querySelector('#srv-done').addEventListener('click', closeSheet);
      toast('섭외 요청을 접수했습니다. (' + req.id + ')');
    });
  }
  function renderServiceRequests() {
    const box = $('service-request-list');
    if (!box) return;
    const list = store.serviceRequests || [];
    const cnt = $('service-request-count');
    if (cnt) cnt.textContent = list.length + '건';
    if (!list.length) {
      box.innerHTML = '<p class="muted">아직 보낸 섭외 요청이 없습니다. 전문가 섭외·단기 스태프 카드에서 <b>섭외 요청</b>을 눌러 짧게 요청해 보세요.</p>';
      return;
    }
    box.innerHTML = list.slice(0, 12).map((r) =>
      '<div class="inq-row"><span><span class="inq-id">' + esc(r.id) + '</span> · <span class="pill ' + (r.kind === 'staff' ? 'amber' : 'blue') + '">' + (r.kind === 'staff' ? '단기 스태프' : '전문가 섭외') + '</span> · <b>' + esc(r.org) + '</b> · ' + esc(r.contact) +
      (r.when ? ' · 희망 ' + esc(r.when) : '') + '<br><span class="muted">' + esc(r.noticeTitle) + (r.message ? ' — ' + esc(r.message) : '') + '</span></span>' +
      '<span class="muted small">' + esc(r.ts) + '</span></div>'
    ).join('');
  }

  /* ---------- 11-B) 다국어 (KO · EN · JA · ZH) ---------- */
  const LANG_KEY = 'lumenmatch_lang_v1';
  const I18N_KEYS = {
    en: {
      nav_home: 'Home', nav_board: 'Notices', nav_quote: 'Quote · RFP', nav_match: 'Match · Chat', nav_rental: 'Equipment', nav_eval: 'Evaluators', nav_biz: 'Revenue', nav_inquiry: '1:1 Inquiry', nav_about: 'About',
      tabbar_home: 'Home', tabbar_board: 'Notices', tabbar_quote: 'Quote', tabbar_match: 'Match', tabbar_rental: 'Rental', tabbar_evaluator: 'Panel', tabbar_biz: 'Revenue',
      btn_login: 'Sign in', btn_install: 'Install app',
      hero_eyebrow: 'LumenMatch · 12 professional fields · Public evaluation hub',
      hero_h1: 'From media to AI & branding,<br><em>commission</em> it in one place.',
      hero_lead: 'Quotes, RFPs, maker matching, evaluator notices and expert / short-term crew booking across 12 fields in one flow. Pick your client type and the contract method and documents adapt automatically.',
      hero_cta_quote: 'Start a standard quote', hero_cta_board: 'See evaluator notices',
      hero_proto_summary: 'About this prototype', hero_proto_body: 'Makers, references, notices and ad data are demo samples. Real payment, contracts and external delivery are not connected.',
      act_quote: 'Standard quote', act_biz: 'Revenue & ads model',
      guide_eyebrow: 'Guide video · 40 sec', guide_title: '40 seconds is enough to start',
      guide_desc: 'From finding notices to quotes & RFPs, expert and short-term crew booking, and 1:1 inquiry — shown on the real LumenMatch screens in order.',
      guide_point1: 'Narration and subtitles play together. Pause and follow along if you like.',
      guide_point2: 'You can also ask the <b>AI helper</b> at the bottom right — it points you straight to the right tab.',
      guide_download: 'Download the guide video',
      board_title: 'Evaluator · expert · short-term crew notices',
      board_lead: 'Filter by type, field, region and deadline, then <b>apply in one click</b> or <b>send a booking request</b>. <span class="muted">※ Includes sample notices.</span>',
      biz_eyebrow: 'Revenue model', biz_title: 'Revenue comes from two B2B tracks',
      biz_lead: 'Notices, evaluator application & evidence automation, standard quotes and RFP drafting are provided as one flow. Revenue comes from two inquiry-based B2B tracks. Prices are not published — we share <b>a tailored proposal after consultation</b>.',
      biz_cta: 'Send a 1:1 inquiry',
      inq_eyebrow: '1:1 Inquiry board', inq_title: 'Ads, listing, partnership and general inquiries in one place',
      inq_lead: 'Pick an inquiry type and fill in just five fields. We will reply with a tailored proposal and media kit.',
      inq_back_biz: 'See revenue & ads structure', inq_f1: '① Company / institution · contact person <span class="req">*</span>', inq_f2: '② Contact (email / phone) <span class="req">*</span>',
      inq_f3: '③ Inquiry type', inq_f4: '④ Preferred location · period (optional)', inq_f5: '⑤ Your request <span class="req">*</span>',
      inq_submit: 'Submit inquiry', inq_reset: 'Clear form',
      inq_note: 'This static site stores your inquiry in this browser (localStorage) for now and will sync automatically once a database is connected. Nothing is sent externally.',
      inq_side_title: 'What happens after you submit?', inq_side_1: 'A <b>reference number</b> is issued immediately and saved under <b>My inquiries</b>.',
      inq_side_2: 'We review it and reply with a <b>tailored proposal · media kit</b>.', inq_side_3: 'Sponsor and partnership pricing is not published — we share <b>a tailored proposal after consultation</b>.',
      inq_side_4: 'Expert matching and advisory are arranged as <b>a tailored quote after consultation</b>.', inq_history_title: 'My 1:1 inquiries',
      footer_tagline: '— 12 fields (media, content, immersive, exhibition, media art, spatial, pop-up, AI·AX, live streaming, YouTube·SNS, web·app·data, branding·design·marketing) integrated matching & public evaluation hub',
      footer_inquiry: '1:1 Inquiry', footer_guide: 'Guide video', footer_meta: 'PWA · offline cache · no payment · data in localStorage',
      a11y_eyebrow: 'Accessibility', a11y_title: 'Accessibility settings', a11y_font: '① Text size', a11y_contrast: '② High contrast', a11y_underline: '③ Underline links', a11y_motion: '④ Reduce motion',
      a11y_reset: 'Reset accessibility settings', a11y_done: 'Done', a11y_note: 'Settings are saved in this browser. Status is always shown with icons and text as well as colour.',
      ah_title: 'AI helper', ah_sub: 'Quick answers on how to use LumenMatch', ah_send: 'Ask', ah_toggle: 'AI helper'
    },
    ja: {
      nav_home: 'ホーム', nav_board: '公募', nav_quote: '見積・RFP', nav_match: 'マッチング', nav_rental: '機材レンタル', nav_eval: '評価委員', nav_biz: '収益・広告', nav_inquiry: '1:1 お問い合わせ', nav_about: '検証・案内',
      tabbar_home: 'ホーム', tabbar_board: '公募', tabbar_quote: '見積', tabbar_match: 'マッチ', tabbar_rental: 'レンタル', tabbar_evaluator: '委員', tabbar_biz: '収益',
      btn_login: 'ログイン', btn_install: 'アプリをインストール',
      hero_eyebrow: 'LumenMatch · 12分野 統合マッチング · 公共評価ハブ',
      hero_h1: 'メディアからAI・ブランディングまで、<br>発注を<em>ひとつの場所で</em>。',
      hero_lead: '12分野の見積・RFP・制作会社マッチング・評価委員公募・専門家／短期スタッフの手配をひとつの流れに。発注者タイプを選ぶと契約方式と書類が自動で変わります。',
      hero_cta_quote: '標準見積を始める', hero_cta_board: '評価委員の公募を見る',
      hero_proto_summary: 'プロトタイプについて', hero_proto_body: '制作会社・実績・公募・広告データはデモ用サンプルです。実際の決済・契約・外部送信は接続されていません。',
      act_quote: '標準見積', act_biz: '収益・広告モデル',
      guide_eyebrow: 'ガイド動画 · 40秒', guide_title: '初めてでも40秒で十分です',
      guide_desc: '公募探し → 見積・RFP → 専門家・短期スタッフ手配 → 1:1お問い合わせまで、実際の画面で順番に案内します。',
      guide_point1: '音声と字幕が同時に流れます。止めて真似しながらご覧ください。',
      guide_point2: '右下の <b>AIアシスタント</b> に聞いても、すぐに案内します。',
      guide_download: 'ガイド動画をダウンロード',
      board_title: '評価委員・専門家・短期スタッフの公募',
      board_lead: '種類・分野・地域・締切で絞り込み、カードから<b>ワンクリック応募</b>や<b>手配依頼</b>ができます。<span class="muted">※ サンプル公募を含みます。</span>',
      biz_eyebrow: '収益モデル', biz_title: '収益はB2B 2トラックから生み出します',
      biz_lead: '公募の閲覧・登録、評価委員の応募書類・証憑の自動化、標準見積・RFP作成をひとつの流れで提供し、収益は問い合わせ型のB2B 2トラックで得ます。金額は公開せず<b>別途協議・カスタム提案</b>としてご案内します。',
      biz_cta: '1:1 お問い合わせ',
      inq_eyebrow: '1:1 お問い合わせ掲示板', inq_title: '広告・入札・提携・一般のお問い合わせを一か所で',
      inq_lead: 'お問い合わせ種類を選び、5つの欄を埋めるだけで受付できます。確認後、カスタム提案書・メディアキットでご返信します。',
      inq_back_biz: '収益・広告の構造を見る', inq_f1: '① 会社・機関名・担当者 <span class="req">*</span>', inq_f2: '② 連絡先（メール／電話） <span class="req">*</span>',
      inq_f3: '③ お問い合わせ種類', inq_f4: '④ 希望の場所・期間（任意）', inq_f5: '⑤ ご依頼内容 <span class="req">*</span>',
      inq_submit: 'お問い合わせを送信', inq_reset: '入力をクリア',
      inq_note: '現在は静的サイトのため、このブラウザ（localStorage）に一時保存されます。データベース接続後に自動連携されます。外部への自動送信はありません。',
      inq_side_title: '受付後の流れ', inq_side_1: '受付と同時に<b>受付番号</b>が発行され、下の<b>お問い合わせ履歴</b>に残ります。',
      inq_side_2: '担当者が内容を確認し、<b>カスタム提案書・メディアキット</b>でご返信します。', inq_side_3: 'スポンサー・パートナーシップの金額は公開せず<b>別途協議・カスタム提案</b>でご案内します。',
      inq_side_4: '専門家のご紹介・助言は<b>別途協議・カスタム見積</b>で進めます。', inq_history_title: '私のお問い合わせ履歴',
      footer_tagline: '— 12分野（メディア・コンテンツ・没入映像・展示・メディアアート・空間演出・ポップアップ・AI·AX・ライブ配信・YouTube·SNS・ウェブ·アプリ·データ・ブランディング·デザイン·マーケティング）統合マッチング＆公共評価ハブ',
      footer_inquiry: '1:1 お問い合わせ', footer_guide: 'ガイド動画', footer_meta: 'PWA · オフラインキャッシュ · 決済なし · データはlocalStorage',
      a11y_eyebrow: 'アクセシビリティ', a11y_title: 'アクセシビリティ設定', a11y_font: '① 文字サイズ', a11y_contrast: '② ハイコントラスト', a11y_underline: '③ リンクに下線', a11y_motion: '④ 動きを減らす',
      a11y_reset: 'アクセシビリティ設定をリセット', a11y_done: '完了', a11y_note: '設定はこのブラウザに保存されます。色だけでなくアイコンと文字でも状態を示します。',
      ah_title: 'AIアシスタント', ah_sub: 'LumenMatchの使い方をすばやく案内します', ah_send: '質問', ah_toggle: 'AIアシスタント'
    },
    zh: {
      nav_home: '首页', nav_board: '公告', nav_quote: '报价·RFP', nav_match: '匹配·聊天', nav_rental: '设备租赁', nav_eval: '评审委员', nav_biz: '收益·广告', nav_inquiry: '1:1 咨询', nav_about: '验证·指南',
      tabbar_home: '首页', tabbar_board: '公告', tabbar_quote: '报价', tabbar_match: '匹配', tabbar_rental: '租赁', tabbar_evaluator: '委员', tabbar_biz: '收益',
      btn_login: '登录', btn_install: '安装应用',
      hero_eyebrow: 'LumenMatch · 12大专业领域 综合匹配 · 公共评审枢纽',
      hero_h1: '从媒体到AI与品牌，<br><em>发包</em>一站完成。',
      hero_lead: '12大领域的报价、RFP、制作公司匹配、评审委员公告与专家／短期人员预约，一条流程完成。选择发包方类型后，合同方式与所需文件会自动变化。',
      hero_cta_quote: '开始标准报价', hero_cta_board: '查看评审委员公告',
      hero_proto_summary: '原型说明', hero_proto_body: '制作公司、业绩、公告与广告数据均为演示样本，未接入真实支付、合同与外部发送。',
      act_quote: '标准报价', act_biz: '收益·广告模式',
      guide_eyebrow: '指南视频 · 40秒', guide_title: '初次使用，40秒就够',
      guide_desc: '从查找公告 → 报价·RFP → 专家·短期人员预约 → 1:1咨询，用真实的LumenMatch界面依次说明。',
      guide_point1: '配音与字幕同时播放，可暂停后跟着操作。',
      guide_point2: '也可以询问右下角的 <b>AI助手</b>，会直接带您到对应页面。',
      guide_download: '下载指南视频',
      board_title: '评审委员·专家·短期人员公告',
      board_lead: '按类型、领域、地区、截止日筛选，在卡片上<b>一键申请</b>或<b>发送预约请求</b>。<span class="muted">※ 含示例公告。</span>',
      biz_eyebrow: '收益模式', biz_title: '收益来自两条B2B轨道',
      biz_lead: '公告浏览·登记、评审委员申请书与证明材料自动化、标准报价与RFP生成提供为一条流程；收益来自两条咨询型B2B轨道。金额不公开，按<b>另行协商·定制方案</b>说明。',
      biz_cta: '1:1 咨询',
      inq_eyebrow: '1:1 咨询板', inq_title: '广告、入驻、合作与一般咨询集中在一处',
      inq_lead: '选择咨询类型并填写五个栏目即可受理。确认后以定制方案书·媒体资料包回复。',
      inq_back_biz: '查看收益·广告结构', inq_f1: '① 公司/机构名 · 负责人 <span class="req">*</span>', inq_f2: '② 联系方式（邮箱/电话） <span class="req">*</span>',
      inq_f3: '③ 咨询类型', inq_f4: '④ 希望地点·期间（可选）', inq_f5: '⑤ 请求内容 <span class="req">*</span>',
      inq_submit: '提交咨询', inq_reset: '清空输入',
      inq_note: '当前为静态网站，咨询内容暂存在本浏览器（localStorage），日后接入数据库后自动联动，不会自动对外发送。',
      inq_side_title: '提交后如何办理？', inq_side_1: '提交即生成<b>受理编号</b>，并保存在下方<b>我的咨询记录</b>中。',
      inq_side_2: '负责人确认后，以<b>定制方案书·媒体资料包</b>回复。', inq_side_3: '赞助与合作伙伴金额不公开，按<b>另行协商·定制方案</b>说明。',
      inq_side_4: '专家对接与顾问按<b>另行协商·定制报价</b>进行。', inq_history_title: '我的1:1咨询',
      footer_tagline: '— 12大专业领域（媒体·内容·沉浸影像·展览·媒体艺术·空间导演·快闪·AI·AX·网络直播·YouTube·SNS·网页·应用·数据·品牌·设计·营销）综合匹配与公共评审枢纽',
      footer_inquiry: '1:1 咨询', footer_guide: '指南视频', footer_meta: 'PWA · 离线缓存 · 无支付 · 数据存于localStorage',
      a11y_eyebrow: '无障碍', a11y_title: '无障碍设置', a11y_font: '① 字体大小', a11y_contrast: '② 高对比模式', a11y_underline: '③ 链接下划线', a11y_motion: '④ 减少动效',
      a11y_reset: '重置无障碍设置', a11y_done: '完成', a11y_note: '设置保存在本浏览器。状态同时用图标和文字表示，不只依靠颜色。',
      ah_title: 'AI助手', ah_sub: '快速说明LumenMatch的用法', ah_send: '提问', ah_toggle: 'AI助手'
    }
  };
  const LANG_NOTE = {
    en: 'EN: Navigation, hero, main buttons, guide, modals and footer are translated. User-registered and sample notice bodies stay in the original Korean until the translation API is connected.',
    ja: 'JA: ナビゲーション・ヒーロー・主要ボタン・ガイド・モーダル・フッターを中心に翻訳しています。利用者登録・サンプル公募の本文は翻訳API連携まで原文（韓国語）のままです。',
    zh: 'ZH: 已优先翻译导航、首屏、主要按钮、指南、弹窗与页脚。用户登记与示例公告正文在接入翻译API之前保持韩文原文。'
  };
  let currentLang = 'ko';
  let i18nOrig = new Map();
  function captureI18nOriginals() {
    i18nOrig = new Map();
    document.querySelectorAll('[data-i18n], [data-i18n-html], [data-i18n-ph], [data-i18n-aria]').forEach((el) => {
      if (i18nOrig.has(el)) return;
      i18nOrig.set(el, {
        text: el.textContent, html: el.innerHTML, isHtml: el.children.length > 0,
        ph: el.getAttribute('placeholder'), aria: el.getAttribute('aria-label')
      });
    });
  }
  function applyLang(lang, opts) {
    const o = opts || {};
    const l = (lang === 'en' || lang === 'ja' || lang === 'zh') ? lang : 'ko';
    currentLang = l;
    const dict = I18N_KEYS[l] || null;
    i18nOrig.forEach((orig, el) => {
      if (!el.isConnected) return;
      const keyT = el.getAttribute('data-i18n');
      const keyH = el.getAttribute('data-i18n-html');
      const keyP = el.getAttribute('data-i18n-ph');
      const keyA = el.getAttribute('data-i18n-aria');
      if (keyT != null) {
        const has = dict && Object.prototype.hasOwnProperty.call(dict, keyT);
        if (has) { if (orig.isHtml) el.innerHTML = dict[keyT]; else el.textContent = dict[keyT]; }
        else if (orig.isHtml) el.innerHTML = orig.html; else el.textContent = orig.text;
      }
      if (keyH != null) el.innerHTML = (dict && Object.prototype.hasOwnProperty.call(dict, keyH)) ? dict[keyH] : orig.html;
      if (keyP != null) { if (dict && dict[keyP]) el.setAttribute('placeholder', dict[keyP]); else if (orig.ph != null) el.setAttribute('placeholder', orig.ph); }
      if (keyA != null) { if (dict && dict[keyA]) el.setAttribute('aria-label', dict[keyA]); else if (orig.aria != null) el.setAttribute('aria-label', orig.aria); }
    });
    document.documentElement.setAttribute('lang', l === 'ko' ? 'ko' : (l === 'zh' ? 'zh-CN' : l));
    const sel = $('lang-select'); if (sel) sel.value = l;
    const note = $('lang-note');
    if (note) { if (l === 'ko') { note.hidden = true; note.textContent = ''; } else { note.hidden = false; note.textContent = LANG_NOTE[l] || ''; } }
    try { if (!o.skipSave) localStorage.setItem(LANG_KEY, l); } catch (e) { /* noop */ }
    if (typeof renderAiHelperQuick === 'function') renderAiHelperQuick();
    if (typeof ahReset === 'function' && $('ai-helper-log')) ahReset();
  }
  function initLang() {
    const sel = $('lang-select');
    if (sel) sel.addEventListener('change', () => { applyLang(sel.value); toast(sel.value === 'ko' ? '한국어로 표시합니다.' : ('Language: ' + sel.value.toUpperCase())); });
    let saved = 'ko';
    try { saved = localStorage.getItem(LANG_KEY) || 'ko'; } catch (e) { /* noop */ }
    captureI18nOriginals();
    applyLang(saved, { skipSave: true });
  }

  /* ---------- 11-C) 배리어프리 (접근성 설정 패널) ---------- */
  const A11Y_KEY = 'lumenmatch_a11y_v1';
  let a11y = { font: '100', contrast: false, underline: false, motion: false };
  function loadA11y() {
    try {
      const raw = localStorage.getItem(A11Y_KEY);
      if (raw) {
        const p = JSON.parse(raw) || {};
        a11y = { font: (p.font === '112' || p.font === '125') ? p.font : '100', contrast: !!p.contrast, underline: !!p.underline, motion: !!p.motion };
      }
    } catch (e) { /* noop */ }
  }
  function saveA11y() { try { localStorage.setItem(A11Y_KEY, JSON.stringify(a11y)); } catch (e) { /* noop */ } }
  function applyA11y() {
    const root = document.documentElement;
    root.setAttribute('data-font', a11y.font);
    root.classList.toggle('a11y-contrast', !!a11y.contrast);
    root.classList.toggle('a11y-underline', !!a11y.underline);
    root.classList.toggle('a11y-reduce-motion', !!a11y.motion);
    document.querySelectorAll('.a11y-seg-btn').forEach((b) => {
      const on = b.dataset.font === a11y.font;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const map = { 'a11y-contrast': 'contrast', 'a11y-underline': 'underline', 'a11y-motion': 'motion' };
    Object.keys(map).forEach((id) => { const el = $(id); if (el) el.checked = !!a11y[map[id]]; });
  }
  function setA11y(patch, opts) {
    a11y = Object.assign({}, a11y, patch);
    applyA11y();
    if (!(opts && opts.silent)) saveA11y();
  }
  let a11yOpen = false;
  function openA11yPanel() {
    const p = $('a11y-panel'), b = $('a11y-backdrop'), btn = $('btn-a11y');
    if (!p || !b) return;
    b.hidden = false; p.hidden = false; a11yOpen = true;
    requestAnimationFrame(() => { b.classList.add('show'); p.classList.add('open'); });
    if (btn) btn.setAttribute('aria-expanded', 'true');
    const f = p.querySelector('button'); if (f) setTimeout(() => { try { f.focus({ preventScroll: true }); } catch (e) {} }, 80);
  }
  function closeA11yPanel() {
    const p = $('a11y-panel'), b = $('a11y-backdrop'), btn = $('btn-a11y');
    if (!p || !b || !a11yOpen) return;
    a11yOpen = false;
    p.classList.remove('open'); b.classList.remove('show');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    setTimeout(() => { if (!a11yOpen) { p.hidden = true; b.hidden = true; } }, 180);
  }
  function initA11y() {
    loadA11y(); applyA11y();
    const btn = $('btn-a11y'); if (btn) btn.addEventListener('click', openA11yPanel);
    const cl = $('a11y-close'); if (cl) cl.addEventListener('click', closeA11yPanel);
    const dn = $('a11y-done'); if (dn) dn.addEventListener('click', closeA11yPanel);
    const bk = $('a11y-backdrop'); if (bk) bk.addEventListener('click', closeA11yPanel);
    document.querySelectorAll('.a11y-seg-btn').forEach((b) => b.addEventListener('click', () => { setA11y({ font: b.dataset.font }); toast('글자 크기: ' + b.textContent.trim()); }));
    const c1 = $('a11y-contrast'); if (c1) c1.addEventListener('change', () => { setA11y({ contrast: c1.checked }); toast(c1.checked ? '고대비 모드를 켰습니다.' : '고대비 모드를 껐습니다.'); });
    const c2 = $('a11y-underline'); if (c2) c2.addEventListener('change', () => { setA11y({ underline: c2.checked }); toast(c2.checked ? '링크 밑줄 강조를 켰습니다.' : '링크 밑줄 강조를 껐습니다.'); });
    const c3 = $('a11y-motion'); if (c3) c3.addEventListener('change', () => { setA11y({ motion: c3.checked }); toast(c3.checked ? '모션 줄이기를 켰습니다.' : '모션 줄이기를 껐습니다.'); });
    const rs = $('a11y-reset'); if (rs) rs.addEventListener('click', () => { setA11y({ font: '100', contrast: false, underline: false, motion: false }); toast('접근성 설정을 초기화했습니다.'); });
  }

  /* ---------- 11-D) AI 도우미 (규칙·키워드 기반 · 외부 AI 호출 없음) ---------- */
  const AH_INTENTS = [
    { id: 'board', tab: 'board', quick: true, q: ['공고 찾기', 'Find notices', '公募を探す', '查找公告'],
      keys: ['공고', '평가위원', '모집', '신청', '구인', '공모', 'notice', 'board', 'evaluat'],
      msg: { ko: '공고 게시판에서 유형(평가위원·자문·전문가 섭외·단기 스태프)과 12대 분야, 지역, 마감으로 거를 수 있어요. 카드의 <b>바로 신청하기 / 섭외 요청하기</b>를 누르면 됩니다.', en: 'On the Notices board you can filter by type, 12 fields, region and deadline. Press <b>Apply</b> or <b>Booking request</b> on any card.', ja: '公募掲示板では種類・12分野・地域・締切で絞り込めます。カードの<b>応募／手配依頼</b>を押してください。', zh: '在公告板可按类型、12大领域、地区和截止日筛选，点击卡片上的<b>一键申请／预约请求</b>即可。' },
      act: { tab: 'board', label: { ko: '공고 게시판 열기 →', en: 'Open Notices →', ja: '公募掲示板を開く →', zh: '打开公告板 →' } } },
    { id: 'rental', tab: 'rental', quick: true, q: ['장비 렌탈', 'Equipment rental', '機材レンタル', '设备租赁'],
      keys: ['렌탈', '장비', '카메라', '드론', '빔', '프로젝터', '조명', '음향', '스튜디오', 'rental', 'camera', 'drone'],
      msg: { ko: '장비 렌탈 매칭에서 카메라·짐벌·드론·방송 스위칭·조명·음향·전시 빔프로젝터·LED·스튜디오를 찾아 <b>렌탈 견적 문의</b>로 연결할 수 있어요.', en: 'The Equipment tab covers cameras, gimbals, drones, broadcast switching, lighting, sound, projectors, LED and studios — press <b>Rental quote inquiry</b> on a vendor card.', ja: '機材レンタルではカメラ・ジンバル・ドローン・放送スイッチング・照明・音響・プロジェクター・LED・スタジオを探して<b>レンタル見積依頼</b>できます。', zh: '设备租赁页可查找相机、稳定器、无人机、播控、灯光、音响、投影、LED与摄影棚，并发送<b>租赁报价咨询</b>。' },
      act: { tab: 'rental', label: { ko: '장비 렌탈 열기 →', en: 'Open Equipment rental →', ja: '機材レンタルを開く →', zh: '打开设备租赁 →' } } },
    { id: 'expert', tab: 'board', quick: true, cat: EXPERT_CAT, q: ['전문가 섭외', 'Book an expert', '専門家に依頼', '预约专家'],
      keys: ['전문가', '섭외', '자문', '컨설팅', '강연', '기술감리', '현장감독', '심사', '자문위원', 'expert', 'consult', 'advisor'],
      msg: { ko: '공고 게시판에서 유형 <b>전문가 섭외·컨설팅·자문</b>을 고르면 AX 강연·RFP 자문·사업기획 컨설팅·심사/평가위원·기술감리·현장감독 태그의 섭외 카드가 보여요. 카드의 <b>섭외 요청하기</b>로 짧게 요청할 수 있고, 정직원 채용이 아닙니다.', en: 'On the Notices board choose type <b>Expert booking · consulting · advisory</b> to see cards tagged AX lecture, RFP advisory, business planning, review/panel, technical supervision and site supervision. Send a short request with <b>Booking request</b>. This is not a job recruitment listing.', ja: '公募掲示板で種類<b>専門家手配・コンサル・助言</b>を選ぶと、AX講演・RFP助言・事業企画・審査／評価委員・技術監理・現場監督のタグが付いたカードが表示されます。<b>手配依頼</b>で短く依頼できます。正社員採用ではありません。', zh: '在公告板选择类型<b>专家预约·咨询·顾问</b>，可看到带AX讲座、RFP顾问、事业企划、评审委员、技术监理、现场监督标签的卡片，点击<b>预约请求</b>发送简短需求。这不是正式招聘。' },
      act: { tab: 'board', cat: EXPERT_CAT, label: { ko: '전문가 섭외 카드 보기 →', en: 'See expert booking cards →', ja: '専門家手配カードを見る →', zh: '查看专家预约卡片 →' } } },
    { id: 'staff', tab: 'board', quick: true, cat: STAFF_CAT, q: ['단기 스태프', 'Short-term crew', '短期スタッフ', '短期人员'],
      keys: ['스태프', '프리랜서', '단기', '일당', '오퍼레이터', '맵핑', '기사', '편집자', '조종사', 'crew', 'freelanc', 'staff'],
      msg: { ko: '공고 게시판에서 유형 <b>프로젝트 스태프·단기 섭외</b>를 고르면 투입일·포지션(카메라 오퍼레이터·프로젝션 맵핑 기사·드론 조종사·유튜브 편집자 등)·지역·일당 범위를 한눈에 보고 <b>섭외 요청하기</b>로 바로 요청할 수 있어요.', en: 'Choose type <b>Project crew · short-term booking</b> on the Notices board to see work date, position (camera operator, projection mapping technician, drone pilot, YouTube editor…), region and day-rate range at a glance, then press <b>Booking request</b>.', ja: '公募掲示板で種類<b>プロジェクトスタッフ・短期手配</b>を選ぶと、稼働日・ポジション（カメラオペレーター、プロジェクションマッピング技師、ドローンパイロット、YouTube編集者など）・地域・日当範囲が一目で分かり、<b>手配依頼</b>からすぐ依頼できます。', zh: '在公告板选择类型<b>项目人员·短期预约</b>，可一眼看到投入日期、岗位（摄像师、投影映射技师、无人机飞手、YouTube剪辑师等）、地区和日薪范围，点击<b>预约请求</b>即可。' },
      act: { tab: 'board', cat: STAFF_CAT, label: { ko: '단기 스태프 카드 보기 →', en: 'See short-term crew cards →', ja: '短期スタッフカードを見る →', zh: '查看短期人员卡片 →' } } },
    { id: 'inquiry', tab: 'inquiry', quick: true, q: ['광고/1:1 문의', 'Ads / 1:1 inquiry', '広告・1:1問い合わせ', '广告/1:1咨询'],
      keys: ['광고', '스폰서', '입점', '제휴', '문의', '1:1', '미디어킷', '배너', 'inquiry', 'contact', 'ad', 'sponsor'],
      msg: { ko: '<b>1:1 문의 게시판</b>에서 유형(B2B 광고·스폰서 / 장비·렌탈 입점 / 전문가·기관 제휴 / 일반 1:1 문의)을 고르고 다섯 칸만 채우면 접수됩니다. 스폰서·파트너십 금액은 공개하지 않고 <b>별도 협의 · 맞춤 제안</b>으로 안내해요.', en: 'On the <b>1:1 Inquiry board</b>, pick a type (B2B ads/sponsor, equipment/rental listing, expert/institution partnership, general) and fill in five fields. Sponsor and partnership pricing is not published — we reply with a <b>tailored proposal after consultation</b>.', ja: '<b>1:1お問い合わせ掲示板</b>で種類（B2B広告・スポンサー／機材・レンタル入札／専門家・機関提携／一般）を選び、5つの欄を埋めると受付されます。スポンサー・提携金額は公開せず<b>別途協議・カスタム提案</b>でご案内します。', zh: '在<b>1:1咨询板</b>选择类型（B2B广告·赞助／设备·租赁入驻／专家·机构合作／一般咨询）并填写五个栏目即可提交。赞助与合作金额不公开，按<b>另行协商·定制方案</b>回复。' },
      act: { tab: 'inquiry', label: { ko: '1:1 문의 열기 →', en: 'Open 1:1 Inquiry →', ja: '1:1お問い合わせを開く →', zh: '打开1:1咨询 →' } } },
    { id: 'guide', tab: 'guide', quick: true, q: ['가이드 영상', 'Guide video', 'ガイド動画', '指南视频'],
      keys: ['가이드', '영상', '사용법', '처음', '초보', '도움말', 'video', 'guide', 'how to'],
      msg: { ko: '홈 화면의 <b>가이드 영상(40초)</b>이 실제 화면으로 공고 찾기 → 견적·RFP → 전문가·단기 스태프 섭외 → 1:1 문의 순서를 안내해요. 소리와 자막이 함께 나옵니다.', en: 'The <b>40-second guide video</b> on Home walks through notices → quote·RFP → expert & crew booking → 1:1 inquiry on the real screens, with narration and subtitles.', ja: 'ホーム画面の<b>ガイド動画（40秒）</b>が、実際の画面で公募探し → 見積・RFP → 専門家・短期スタッフ手配 → 1:1お問い合わせの順に案内します。音声と字幕付きです。', zh: '首页的<b>指南视频（40秒）</b>用真实界面依次介绍查找公告 → 报价·RFP → 专家·短期人员预约 → 1:1咨询，配有配音和字幕。' },
      act: { tab: 'home', scroll: 'guide-card', label: { ko: '가이드 영상으로 이동 →', en: 'Go to the guide video →', ja: 'ガイド動画へ移動 →', zh: '前往指南视频 →' } } },
    { id: 'quote', tab: 'quote', q: ['견적·RFP', 'Quote · RFP', '見積・RFP', '报价·RFP'],
      keys: ['견적', '예산', 'rfp', '과업', '제안요청서', '비용', '얼마', 'quote', 'budget'],
      msg: { ko: '<b>견적·RFP</b> 탭에서 프로젝트 유형(웹·앱 구축, 브랜딩·캠페인 패키지 포함 19종)과 규모를 고르면 표준 견적 범위가 바로 나오고, 제안요청서·과업지시서·비교견적서 3부도 만들 수 있어요.', en: 'On the <b>Quote · RFP</b> tab choose a project type (19 types including web/app build and branding campaign package) and size to get a price range instantly, and draft a 3-part RFP package.', ja: '<b>見積・RFP</b>タブでプロジェクト類型（ウェブ・アプリ構築、ブランディング・キャンペーンを含む19種）と規模を選ぶと標準見積範囲がすぐ出て、RFP 3部も作成できます。', zh: '在<b>报价·RFP</b>页选择项目类型（含网页·应用构建、品牌·活动套餐共19种）与规模，即可得到标准报价区间，还能生成三份RFP文件。' },
      act: { tab: 'quote', label: { ko: '견적·RFP 열기 →', en: 'Open Quote · RFP →', ja: '見積・RFPを開く →', zh: '打开报价·RFP →' } } },
    { id: 'match', tab: 'match', q: ['제작사 매칭', 'Maker matching', '制作会社マッチング', '制作公司匹配'],
      keys: ['매칭', '제작사', '채팅', '업체', 'maker', 'chat'],
      msg: { ko: '<b>매칭·채팅</b> 탭에서 제작사 카드를 별점·응답·인증으로 비교하고 1:1 견적 채팅을 열 수 있어요.', en: 'On the <b>Match · Chat</b> tab compare maker cards by rating, response time and badges, and open a 1:1 quote chat.', ja: '<b>マッチング・チャット</b>タブで制作会社カードを評価・応答・認証で比較し、1:1見積チャットを開けます。', zh: '在<b>匹配·聊天</b>页可按评分、响应速度和认证比较制作公司卡片，并打开1:1报价聊天。' },
      act: { tab: 'match', label: { ko: '매칭·채팅 열기 →', en: 'Open Match · Chat →', ja: 'マッチング・チャットを開く →', zh: '打开匹配·聊天 →' } } },
    { id: 'a11y', tab: null, q: [], keys: ['글자', '고대비', '접근성', '배리어프리', '밑줄', '모션', '확대', 'accessib', 'contrast', 'font'],
      msg: { ko: '오른쪽 위 <b>접근성 설정(사람 모양 아이콘)</b>에서 글자 크기(100·112·125%), 고대비 모드, 링크 밑줄 강조, 모션 줄이기를 켤 수 있어요. 헤더의 <b>KO·EN·JA·ZH</b>로 언어도 바뀝니다.', en: 'Use the <b>accessibility button</b> at the top right for text size (100·112·125%), high contrast, underlined links and reduced motion. The <b>KO·EN·JA·ZH</b> selector in the header switches language.', ja: '右上の<b>アクセシビリティ設定</b>から文字サイズ（100·112·125%）・ハイコントラスト・リンク下線・動きを減らすを切り替えられます。ヘッダーの<b>KO·EN·JA·ZH</b>で言語も変わります。', zh: '右上角的<b>无障碍设置</b>可调整字号（100·112·125%）、高对比、链接下划线和减少动效。页头的<b>KO·EN·JA·ZH</b>可切换语言。' },
      act: { a11y: true, label: { ko: '접근성 설정 열기 →', en: 'Open accessibility settings →', ja: 'アクセシビリティ設定を開く →', zh: '打开无障碍设置 →' } } }
  ];
  const AH_FALLBACK = { ko: '아직 그 질문은 잘 모르겠어요. 아래 빠른 질문을 눌러 보시거나 "공고, 렌탈, 전문가 섭외, 단기 스태프, 1:1 문의, 가이드 영상"처럼 적어 주세요.', en: 'I could not match that question yet. Try one of the quick questions below, or type words like "notice, rental, expert, crew, 1:1 inquiry, guide video".', ja: 'その質問にはまだお答えできません。下のクイック質問を押すか、「公募・レンタル・専門家・短期スタッフ・1:1問い合わせ・ガイド動画」のように入力してください。', zh: '暂未匹配到该问题。请点击下方快捷问题，或输入“公告、租赁、专家、短期人员、1:1咨询、指南视频”等关键词。' };
  let ahOpen = false;
  function ahLang() { return (currentLang === 'en' || currentLang === 'ja' || currentLang === 'zh') ? currentLang : 'ko'; }
  function ahPick(o) { const l = ahLang(); return (o && (o[l] || o.ko)) || ''; }
  function ahPickQ(it) { const i = ahLang() === 'en' ? 1 : ahLang() === 'ja' ? 2 : ahLang() === 'zh' ? 3 : 0; return (it.q && (it.q[i] || it.q[0])) || ''; }
  function renderAiHelperQuick() {
    const box = $('ai-helper-quick');
    if (!box) return;
    box.innerHTML = AH_INTENTS.filter((it) => it.quick).map((it) =>
      '<button type="button" class="ah-q" data-ah-intent="' + it.id + '">' + esc(ahPickQ(it)) + '</button>'
    ).join('');
  }
  const AH_ACTIONS = [];
  function ahAdd(who, html, actions) {
    const log = $('ai-helper-log');
    if (!log) return;
    const div = document.createElement('div');
    div.className = 'ah-msg ' + (who === 'me' ? 'me' : 'bot');
    const idxs = (actions || []).map((a) => { AH_ACTIONS.push(a); return AH_ACTIONS.length - 1; });
    div.innerHTML = '<div class="ah-bubble">' + html + '</div>' +
      (idxs.length ? '<div class="ah-actions">' + idxs.map((i, n) => '<button type="button" class="btn btn-ghost btn-sm ah-act" data-ah-act="' + i + '">' + esc(actions[n].label) + '</button>').join('') + '</div>' : '');
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    div.querySelectorAll('[data-ah-act]').forEach((btn) => btn.addEventListener('click', () => runAhAction(btn.dataset.ahAct)));
  }
  function runAhAction(idx) {
    const a = AH_ACTIONS[Number(idx)];
    if (!a) return;
    if (a.a11y) { openA11yPanel(); return; }
    if (a.cat) { boardCat = a.cat; boardDeadline = 'open'; const dl = $('board-deadline'); if (dl) dl.value = 'open'; boardSearch = ''; const bs = $('board-search'); if (bs) bs.value = ''; renderBoardCatChips(); renderBoard(); }
    if (a.tab) setTab(a.tab === 'guide' ? 'home' : a.tab);
    if (a.scroll) { setTimeout(() => { const el = $(a.scroll); if (el) { try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} const v = el.querySelector('video'); if (v) { try { v.focus(); } catch (e) {} } } }, 180); }
    closeAiHelper();
  }
  function ahAnswer(intent) {
    const a = intent.act;
    const actions = a ? [{ label: ahPick(a.label), tab: a.tab, cat: a.cat, scroll: a.scroll, a11y: a.a11y }] : [];
    ahAdd('bot', ahPick(intent.msg), actions);
  }
  function ahAskIntent(id) {
    const it = AH_INTENTS.find((x) => x.id === id);
    if (!it) return;
    ahAdd('me', esc(ahPickQ(it)));
    ahAnswer(it);
  }
  function ahMatchText(text) {
    const t = String(text || '').toLowerCase();
    let best = null, bestScore = 0;
    AH_INTENTS.forEach((it) => {
      let sc = 0;
      (it.keys || []).forEach((k) => { if (t.indexOf(String(k).toLowerCase()) >= 0) sc += String(k).length; });
      if (sc > bestScore) { best = it; bestScore = sc; }
    });
    return best;
  }
  function ahReset() {
    const log = $('ai-helper-log');
    if (!log) return;
    log.innerHTML = '';
    ahAdd('bot', ahPick({ ko: '안녕하세요! 루멘매치 <b>AI 도우미</b>예요. 아래 빠른 질문을 누르거나 궁금한 낱말을 적어 주세요.', en: 'Hello! I am the LumenMatch <b>AI helper</b>. Tap a quick question below or type a keyword.', ja: 'こんにちは！LumenMatchの<b>AIアシスタント</b>です。下のクイック質問を押すか、キーワードを入力してください。', zh: '您好！我是LumenMatch的<b>AI助手</b>。请点击下方快捷问题或输入关键词。' }));
  }
  function openAiHelper() {
    const p = $('ai-helper-panel'), btn = $('ai-helper-toggle');
    if (!p) return;
    if (!p.hidden && ahOpen) return;
    p.hidden = false; ahOpen = true;
    if (btn) btn.setAttribute('aria-expanded', 'true');
    if (!$('ai-helper-log').children.length) ahReset();
    requestAnimationFrame(() => p.classList.add('open'));
    setTimeout(() => { const i = $('ai-helper-input'); if (i) { try { i.focus({ preventScroll: true }); } catch (e) {} } }, 120);
  }
  function closeAiHelper() {
    const p = $('ai-helper-panel'), btn = $('ai-helper-toggle');
    if (!p || !ahOpen) return;
    ahOpen = false; p.classList.remove('open'); p.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  /* 가이드 영상 폴백 — MP4를 불러올 수 없는 화면(피클 미니앱 등)에서는 포스터 + 브라우저 링크로 대체 */
  function initGuideVideo() {
    const v = $('guide-video'), fb = $('guide-fallback');
    if (!v || !fb) return;
    const showFb = () => { if (!fb.hidden) return; fb.hidden = false; v.hidden = true; };
    v.addEventListener('error', showFb, true);
    const src = v.querySelector('source');
    if (src) src.addEventListener('error', showFb);
    setTimeout(() => { if (v.readyState === 0 && (v.error || v.networkState === 3)) showFb(); }, 2500);
  }
  function initAiHelper() {
    renderAiHelperQuick();
    const t = $('ai-helper-toggle'); if (t) t.addEventListener('click', () => { if (ahOpen) closeAiHelper(); else openAiHelper(); });
    const c = $('ai-helper-close'); if (c) c.addEventListener('click', closeAiHelper);
    const q = $('ai-helper-quick');
    if (q) q.addEventListener('click', (e) => { const b = e.target.closest('[data-ah-intent]'); if (b) ahAskIntent(b.dataset.ahIntent); });
    const f = $('ai-helper-form');
    if (f) f.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('ai-helper-input'); const text = inp ? inp.value.trim() : '';
      if (!text) { if (inp) inp.focus(); return; }
      ahAdd('me', esc(text));
      if (inp) inp.value = '';
      const it = ahMatchText(text);
      if (it) ahAnswer(it);
      else ahAdd('bot', esc(ahPick(AH_FALLBACK)), []);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
