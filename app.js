/* =========================================================
   LumenMatch 루멘매치 v1.0 — 프론트 인터랙션 (라이트 UX)
   5대 발주처 · 60초 견적 · RFP 3부 · 1:1 견적 채팅 · 평가위원 신청서 · 크레딧/보상
   외부 라이브러리 0 · localStorage 저장 · 2026-12-20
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
    credits: 3, ledger: [], rewards: { referral: false, review: false, profile: false },
    rfpDraft: null,
    profile: { name: '', affil: '', title: '', field: '', email: '', phone: '', edu: '', career: '', perf: '', cert: '' },
    profileSavedTs: null,
    evaluatorFreeUsed: 0,
    evalApps: [], currentEvalId: null,
    chats: {},
    scenario: 'base'
  };
  let store = loadStore();

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const base = JSON.parse(JSON.stringify(defaults));
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      const s = Object.assign(base, parsed);
      s.rewards = Object.assign({}, defaults.rewards, parsed.rewards || {});
      s.profile = Object.assign({}, defaults.profile, parsed.profile || {});
      if (!Array.isArray(s.ledger)) s.ledger = [];
      if (!Array.isArray(s.evalApps)) s.evalApps = [];
      if (!s.chats || typeof s.chats !== 'object') s.chats = {};
      if (typeof s.credits !== 'number' || isNaN(s.credits)) s.credits = 3;
      return s;
    } catch (e) {
      return JSON.parse(JSON.stringify(defaults));
    }
  }
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* noop */ }
  }
  function ensureWelcomeLedger() {
    if (!store.ledger.length) {
      store.ledger.unshift({ id: uid('l'), ts: nowLabel(), kind: 'grant', label: '가입 축하 크레딧', amount: 3, balance: store.credits });
      saveStore();
    }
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
     1) 5대 발주처 — 적응형 프리셋
     ========================================================= */
  const CLIENT_TYPES = {
    gov: {
      id: 'gov', name: '관공서', icon: '🏛', tag: '지자체·부처',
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
      id: 'pubinst', name: '공공기관', icon: '🏢', tag: '공기업·준정부·출연연',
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
      id: 'related', name: '유관기관', icon: '🤝', tag: '재단·진흥원·협회',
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
      id: 'corp', name: '기업체', icon: '🏬', tag: '대기업·중견기업',
      desc: '대기업·중견기업 — 품의·NDA·구매 프로세스 연동',
      contract: '기업 품의 / NDA 후 협상',
      altContract: '협력사 견적 비교 (2~3개사)',
      docs: ['견적비교표', '회사소개·포트폴리오', '비밀유지계약서(NDA)', '품의서 요약'],
      badge: '기업 NDA 인증',
      rfpPreset: '기업 품의용 제안요청서',
      evalWeight: '기술 60 : 가격 40',
      criteria: [['사업 이해도', 15], ['추진 전략·창의성', 15], ['수행 실적', 10], ['수행 인력·조직', 10], ['일정 준수', 10], ['가격 평가', 40]],
      defaultOrg: '○○주식회사',
      tip: '구매 품의에 필요한 견적비교표·품의서 요약을 먼저 만들고, NDA 체결 후 상세 자료를 공유하는 흐름이 빠릅니다.'
    },
    private: {
      id: 'private', name: '사기업', icon: '🛍', tag: '스타트업·소상공인·브랜드',
      desc: '스타트업·소상공인·개인 브랜드 — 팝업·단납기 신속 견적',
      contract: '팝업 단납기 (신속 견적)',
      altContract: '단기 도급계약 (일정 확정 후 발주)',
      docs: ['견적서', '일정표(단납기)', '레퍼런스 3건', '계약조건 요약'],
      badge: '신속응답 인증',
      rfpPreset: '팝업·단납기 미니 RFP',
      evalWeight: '기술 50 : 가격 30 : 일정 20',
      criteria: [['사업 이해도', 15], ['추진 전략·창의성', 20], ['수행 실적', 15], ['일정 준수', 20], ['가격 평가', 30]],
      defaultOrg: '○○브랜드',
      tip: '오픈일이 정해진 팝업·체험 공간은 일정(단납기)이 가장 중요합니다. 빠르게 응답하는 제작사와 1:1 견적 채팅으로 일정부터 확인하세요.'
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
  const TYPE_ICONS = { exhibition: '🖼', mediafacade: '🏙', popup: '🛍', kiosk: '🖥', event: '🎤', '4d': '🎢', signage: '📺' };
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
    }
  };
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
      '  - 최근 3년 이내 유사 실감미디어·전시·팝업 콘텐츠 수행 실적 1건 이상',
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
      : '[무료 초안 · 워터마크 — 정식 결재용 패키지는 내보내기(2크레딧)]';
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
      : '<span class="doc-watermark">무료 초안 · 워터마크 — 정식 결재용 패키지는 내보내기(2크레딧)</span>') +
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
    setRfpStatus('무료 초안이 생성되었습니다(3부). 정식 결재용 패키지 내보내기는 2크레딧이 차감됩니다.', 'ok');
    toast('RFP 3부 기본 초안을 생성했습니다 (무료).');
    return store.rfpDraft;
  }
  function exportRfpPackage() {
    if (!store.rfpDraft) generateRfpDraft();
    const d = store.rfpDraft;
    if (d.exported) {
      setRfpStatus('이미 정식 결재용 패키지로 내보낸 초안입니다. (추가 차감 없음)', 'ok');
      toast('이미 정식 패키지로 내보낸 초안입니다.');
      return;
    }
    const r = chargeCredits(2, 'RFP 정식 결재용 패키지 내보내기 (3부 통합)');
    if (!r.ok) {
      setRfpStatus('크레딧이 부족합니다. 수익·보상 탭에서 리워드 미션으로 크레딧을 받은 뒤 다시 시도해 주세요. (필요 2 · 보유 ' + store.credits + ')', 'warn');
      toast('크레딧이 부족합니다. 리워드에서 크레딧을 받아 보세요.');
      return;
    }
    d.exported = true;
    d.exportedTs = nowLabel();
    saveStore();
    renderRfpOutput();
    updateRfpExportUI();
    setRfpStatus('정식 결재용 패키지로 내보냈습니다 (–2크레딧 · 잔액 ' + store.credits + '). 워터마크가 제거된 3부 통합본이 적용되었습니다.', 'ok');
    toast('RFP 정식 패키지 내보내기 완료 · 2크레딧 차감');
  }
  function buildFullRfpText() {
    const d = store.rfpDraft;
    if (!d) return '';
    const sep = '\n\n' + '='.repeat(52) + '\n\n';
    return [d.docs.rfp, d.docs.task, d.docs.compare].join(sep) + '\n\n' + rfpWatermarkLine(!!d.exported);
  }

  /* =========================================================
     4) 크레딧 · 리워드
     ========================================================= */
  const REWARD_MISSIONS = [
    { id: 'referral', icon: '🔗', title: '제작사·발주처에게 루멘매치 공유하기', desc: '추천 링크 공유 보상', reward: 2 },
    { id: 'review', icon: '⭐', title: '제작사 리뷰 작성하기', desc: '매칭 제작사 평가 남기기', reward: 1 },
    { id: 'profile', icon: '🧑‍💼', title: '평가위원 프로필 완성하기', desc: '성명·분야·학력·경력·실적 입력', reward: 1 }
  ];
  function chargeCredits(amount, label) {
    if (store.credits < amount) return { ok: false, need: amount - store.credits };
    store.credits -= amount;
    store.ledger.unshift({ id: uid('l'), ts: nowLabel(), kind: 'charge', label: label, amount: -amount, balance: store.credits });
    saveStore();
    updateCreditsUI();
    return { ok: true, balance: store.credits };
  }
  function grantCredits(amount, label) {
    store.credits += amount;
    store.ledger.unshift({ id: uid('l'), ts: nowLabel(), kind: 'reward', label: label, amount: amount, balance: store.credits });
    saveStore();
    updateCreditsUI();
    return store.credits;
  }
  function updateCreditsUI() {
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('header-credit-num', store.credits);
    set('home-credits', store.credits);
    set('stat-credits', store.credits);
    set('biz-credits', store.credits);
    renderLedger();
  }
  function renderLedger() {
    const box = $('biz-ledger');
    if (!box) return;
    const cnt = $('ledger-count');
    if (cnt) cnt.textContent = store.ledger.length + '건';
    if (!store.ledger.length) {
      box.innerHTML = '<p class="muted">아직 내역이 없습니다.</p>';
      return;
    }
    box.innerHTML = store.ledger.slice(0, 20).map((l) =>
      '<div class="ledger-row"><span>' + esc(l.ts) + ' · <b>' + esc(l.label) + '</b></span>' +
      '<span class="lr-amt ' + (l.amount >= 0 ? 'plus' : 'minus') + '">' + (l.amount >= 0 ? '+' : '−') + Math.abs(l.amount) + '크레딧 · 잔액 ' + l.balance + '</span></div>'
    ).join('');
  }
  function renderRewardList() {
    const box = $('reward-list');
    if (!box) return;
    box.innerHTML = REWARD_MISSIONS.map((m) => {
      const done = !!store.rewards[m.id];
      return '<div class="reward-item" data-reward-item="' + m.id + '">' +
        '<span class="ri-icon" aria-hidden="true">' + m.icon + '</span>' +
        '<span class="ri-text"><strong>' + esc(m.title) + '</strong><span>' + esc(m.desc) + ' · +' + m.reward + '크레딧</span></span>' +
        '<button type="button" class="btn ' + (done ? 'btn-ghost' : 'btn-primary') + ' btn-sm" data-claim-reward="' + m.id + '"' + (done ? ' disabled' : '') + '>' + (done ? '수령 완료' : '+' + m.reward + ' 받기') + '</button>' +
        '</div>';
    }).join('');
    box.querySelectorAll('[data-claim-reward]').forEach((b) => b.addEventListener('click', () => claimReward(b.dataset.claimReward)));
    const remaining = REWARD_MISSIONS.filter((m) => !store.rewards[m.id]).length;
    const badge = $('home-reward-badge');
    if (badge) badge.textContent = remaining ? '리워드 미션 ' + remaining + '개 남음' : '리워드 미션 모두 완료';
  }
  function claimReward(id) {
    const m = REWARD_MISSIONS.find((x) => x.id === id);
    if (!m) return;
    if (store.rewards[id]) { toast('이미 수령한 리워드입니다.'); return; }
    if (id === 'profile') {
      const p = store.profile;
      if (!p.name || !p.field || !p.edu || !p.career || !p.perf) {
        toast('평가위원 프로필(성명·분야·학력·경력·실적)을 먼저 저장해 주세요.');
        setTab('evaluator');
        return;
      }
    }
    store.rewards[id] = true;
    grantCredits(m.reward, '리워드 · ' + m.title);
    renderRewardList();
    toast('리워드 +' + m.reward + '크레딧 지급 완료!');
  }

  /* =========================================================
     5) 제작사(데모) 데이터 · 매칭 · 스폰서드 · 1:1 채팅
     ========================================================= */
  const MAKERS = [
    { id: 'm1', name: '스튜디오 루멘', region: '서울', district: '마포구', min: 5000, since: 2019, projects: 48, response: 96, responseMin: 10, reviews: 31, rating: 4.9, sponsored: true, tags: ['미디어파사드', '전시관', '3D', '프로젝션'], badges: ['사업자 검증', '포트폴리오 검증', '표준계약 사용'], certs: ['공공입찰 인증', '공공기관 납품 인증', '기업 NDA 인증'] },
    { id: 'm2', name: '프로젝션랩', region: '서울', district: '성동구', min: 3000, since: 2018, projects: 34, response: 94, responseMin: 15, reviews: 24, rating: 4.8, sponsored: false, tags: ['미디어파사드', '인터랙티브', '프로젝션'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공입찰 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm3', name: '모먼트 스튜디오', region: '서울', district: '강남구', min: 1500, since: 2020, projects: 62, response: 97, responseMin: 8, reviews: 38, rating: 4.8, sponsored: true, tags: ['팝업', '행사', '브랜드체험'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['유관기관 실적 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm4', name: '비주얼웍스', region: '경기', district: '성남시', min: 4000, since: 2017, projects: 41, response: 92, responseMin: 20, reviews: 19, rating: 4.7, sponsored: false, tags: ['전시관', '4D', '특수영상', '3D'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공입찰 인증', '공공기관 납품 인증', '기업 NDA 인증'] },
    { id: 'm5', name: '인터랙트랩', region: '대전', district: '유성구', min: 1200, since: 2021, projects: 29, response: 98, responseMin: 5, reviews: 16, rating: 4.9, sponsored: false, tags: ['인터랙티브', '키오스크', '전시관'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공기관 납품 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm6', name: '딥스테이지', region: '부산', district: '해운대구', min: 6000, since: 2018, projects: 22, response: 90, responseMin: 25, reviews: 12, rating: 4.8, sponsored: false, tags: ['미디어파사드', '3D', '프로젝션'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공입찰 인증', '공공기관 납품 인증'] },
    { id: 'm7', name: '파노라마랩', region: '서울', district: '송파구', min: 800, since: 2022, projects: 57, response: 95, responseMin: 10, reviews: 27, rating: 4.6, sponsored: true, tags: ['사이니지', '행사', '영상', '팝업'], badges: ['사업자 검증'], certs: ['유관기관 실적 인증', '신속응답 인증', '기업 NDA 인증'] },
    { id: 'm8', name: '빛결 스튜디오', region: '광주', district: '동구', min: 2500, since: 2020, projects: 18, response: 93, responseMin: 18, reviews: 9, rating: 4.7, sponsored: false, tags: ['전시관', '미디어파사드', '3D'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공입찰 인증', '유관기관 실적 인증'] },
    { id: 'm9', name: '펄스 인터랙티브', region: '서울', district: '영등포구', min: 3500, since: 2019, projects: 25, response: 95, responseMin: 12, reviews: 15, rating: 4.8, sponsored: false, tags: ['인터랙티브', '4D', '키오스크'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공기관 납품 인증', '기업 NDA 인증', '신속응답 인증'] },
    { id: 'm10', name: '스페이스모먼트', region: '경기', district: '수원시', min: 1000, since: 2021, projects: 39, response: 96, responseMin: 12, reviews: 22, rating: 4.6, sponsored: false, tags: ['팝업', '행사', '키오스크'], badges: ['사업자 검증'], certs: ['유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm11', name: '노바픽처스', region: '대구', district: '수성구', min: 3000, since: 2016, projects: 20, response: 89, responseMin: 30, reviews: 8, rating: 4.5, sponsored: false, tags: ['4D', '특수영상', '사이니지'], badges: ['사업자 검증'], certs: ['공공입찰 인증', '기업 NDA 인증'] },
    { id: 'm12', name: '오션미디어', region: '제주', district: '제주시', min: 2000, since: 2020, projects: 15, response: 91, responseMin: 22, reviews: 7, rating: 4.7, sponsored: false, tags: ['미디어파사드', '행사', '사이니지'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공기관 납품 인증', '유관기관 실적 인증', '신속응답 인증'] },
    { id: 'm13', name: '설악 비주얼랩', region: '강원', district: '춘천시', min: 2200, since: 2019, projects: 27, response: 94, responseMin: 16, reviews: 14, rating: 4.8, sponsored: false, tags: ['미디어파사드', '전시관', '3D', '프로젝션'], badges: ['사업자 검증', '포트폴리오 검증'], certs: ['공공입찰 인증', '유관기관 실적 인증', '공공기관 납품 인증'] },
    { id: 'm14', name: '빛바다 스튜디오', region: '전남', district: '여수시', min: 2000, since: 2020, projects: 21, response: 93, responseMin: 15, reviews: 11, rating: 4.7, sponsored: false, tags: ['미디어파사드', '전시관', '사이니지', '3D'], badges: ['사업자 검증', '표준계약 사용'], certs: ['공공입찰 인증', '유관기관 실적 인증', '신속응답 인증'] }
  ];
  const SPECIALTIES = ['전체', '미디어파사드', '전시관', '팝업', '인터랙티브', '4D', '키오스크', '행사', '사이니지'];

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
    return '<article class="maker-card' + (opts.sponsored ? ' sponsored-card' : '') + '" data-maker-id="' + m.id + '">' +
      sponsorTop +
      '<div class="maker-top"><span class="maker-avatar" aria-hidden="true">' + esc(initials(m.name)) + '</span>' +
      '<div class="maker-id"><h3 class="maker-name">' + esc(m.name) + '</h3><span class="maker-region">' + esc(m.region) + ' ' + esc(m.district) + ' · ' + m.since + '년 활동 · ★ ' + m.rating.toFixed(1) + ' (' + m.reviews + ')</span></div>' + fitHtml + '</div>' +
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
      '<div><div class="sc-top"><span class="sponsored-badge">스폰서드</span><span class="pill amber">AD</span><span class="ad-disclosure">제작사 네이티브 광고 · 추천 슬롯 (광고 수익 모델 예시)</span></div>' +
      '<h3>' + esc(pick.name) + ' <span class="pill soft">' + esc(pick.region) + ' ' + esc(pick.district) + '</span></h3>' +
      '<div class="sc-sub">★ ' + pick.rating.toFixed(1) + ' (' + pick.reviews + ') · 평균 ' + pick.responseMin + '분 응답 · 수행 ' + pick.projects + '건 · 최소 ' + manLabel(pick.min) + '~ · ' + esc(ct.name) + ' 추천 인증 ' + esc(ct.badge) + '</div>' +
      '<div class="sc-stats">' + pick.certs.map((c) => '<span>✓ ' + esc(c) + '</span>').join('') + (fit != null ? ' <span>적합도 <b>' + fit + '%</b></span>' : '') + '</div>' +
      '<p class="ad-disclosure" style="margin:8px 0 0">이 슬롯은 제작사가 월 광고비를 지불하는 스폰서드 추천 슬롯의 예시입니다(수익·보상 탭에서 시뮬레이션).</p></div>' +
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
      const fee = Math.round(selected.price * 0.04);
      html += '<div class="bep-box" style="margin-top:12px"><b class="ok">납품 완료 — 거래 성사(모의)!</b> 선정: ' + esc(selected.makerName) + ' · 계약 ' + won(selected.price) + ' · 플랫폼 성공 수수료 4% 예시 <b>' + won(fee) + '</b></div>';
    }
    html += '<div class="request-actions">' +
      '<button type="button" class="btn btn-ghost btn-sm" data-tab-link="quote">새 의뢰 만들기</button>' +
      (req.stage < 4 ? '<button type="button" class="btn btn-ghost btn-sm" data-delete-req="' + req.id + '">이 의뢰 삭제</button>' : '') +
      '</div>';
    html += '<p class="escrow-note">※ 프로토타입에서는 결제·에스크로·전자계약을 실제로 처리하지 않습니다. 정식 오픈 시 PG·에스크로·표준계약 연동을 검토하며, 초기에는 거래 당사자 간 직접 정산 + 플랫폼 기록 방식이 규제 부담이 낮습니다.</p>';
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
      return '네, 설치 지역 기준으로 현장 실측 답사를 무료로 진행합니다. 희망하시는 날짜 2~3개를 알려주시면 답사 일정을 조율해 드릴게요.';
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
      else { store.bookmarks.push(id); toast('관심 공고에 등록했습니다.'); }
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
  const EVAL_ORG_NAMES = { gov: '관공서', pubinst: '공공기관', related: '유관기관' };
  const EVAL_PRESETS = {
    gov1: { orgType: 'gov', org: '○○시청', noticeNo: '2027-001', notice: '2027년 실감형 콘텐츠 제작·설치 용역 제안서 평가위원 모집', field: '실감미디어·전시연출', due: '2026-12-30', date: '2027-01-08' },
    pub1: { orgType: 'pubinst', org: '○○공사', noticeNo: '2026-PW-114', notice: '미디어파사드 콘텐츠 제작 용역 제안서 평가위원 모집', field: '미디어아트·미디어파사드', due: '2026-12-28', date: '2027-01-05' },
    rel1: { orgType: 'related', org: '○○문화재단', noticeNo: '2026-CF-072', notice: '지역 문화콘텐츠 지원사업 평가위원 모집', field: '전시기획·연출', due: '2026-12-27', date: '2027-01-04' }
  };
  function readProfileForm() {
    return {
      name: val('ep-name').trim(), affil: val('ep-affil').trim(), title: val('ep-title').trim(), field: val('ep-field'),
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
    const org = val('eval-org').trim() || { gov: '○○시청', pubinst: '○○공공기관', related: '○○문화재단' }[orgType];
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
      '',
      '■ 핵심 역량',
      '  - ' + or(p.field) + ' 분야 실무·기획·연출 경험',
      '  - 공공·민간 실감미디어 사업 수행 및 평가 참여 역량',
      '  - ' + (n.orgTypeName === '관공서' ? '지방계약법·제안서 평가 절차 이해' : (n.orgTypeName === '공공기관' ? '공공기관 계약세칙·적격심사 이해' : '유관기관 비교견적·소액계약 이해')),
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
      : '[무료 초안 · 워터마크 — 정식 양식 내보내기는 1크레딧]';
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
      : '<span class="doc-watermark">무료 초안 · 워터마크 — 정식 양식 내보내기는 1크레딧</span>') +
      '<div class="doc-text" id="eval-doc-text">' + esc(app.docs[currentEvalDoc] || '') + '</div>';
  }
  function updateEvalUI() {
    const free = $('eval-free-badge');
    if (free) free.textContent = store.evaluatorFreeUsed ? '무료 1건 사용됨 · 추가 생성 1크레딧' : '무료 1건 사용 가능';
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
    if (store.evaluatorFreeUsed > 0) {
      const r = chargeCredits(1, '평가위원 신청서 추가 생성');
      if (!r.ok) {
        setEvalStatus('무료 1건을 이미 사용했습니다. 추가 생성·정식 양식에는 1크레딧이 필요하며 현재 크레딧이 부족합니다. 수익·보상 탭에서 리워드를 받아 주세요. (보유 ' + store.credits + ')', 'warn');
        toast('크레딧이 부족합니다. 리워드에서 크레딧을 받아 보세요.');
        return null;
      }
    } else {
      store.evaluatorFreeUsed = 1;
    }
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
    setEvalStatus(store.evaluatorFreeUsed === 1 && store.ledger[0] && store.ledger[0].kind !== 'charge' ? '신청서 4종 초안을 생성했습니다.' : '신청서 4종 초안을 생성했습니다. 정식 양식 내보내기는 1크레딧입니다.', 'ok');
    toast('평가위원 신청서 4종 초안을 생성했습니다.');
    return app;
  }
  function exportEvalDoc() {
    let app = currentEvalApp();
    if (!app) { app = generateEvalApp(); if (!app) return; }
    if (app.exported) {
      setEvalStatus('이미 정식 양식으로 내보낸 신청서입니다. (추가 차감 없음)', 'ok');
      toast('이미 정식 양식으로 내보낸 신청서입니다.');
      return;
    }
    const r = chargeCredits(1, '평가위원 정식 양식 내보내기 (4종)');
    if (!r.ok) {
      setEvalStatus('크레딧이 부족합니다. 수익·보상 탭에서 리워드 미션으로 크레딧을 받은 뒤 다시 시도해 주세요. (필요 1 · 보유 ' + store.credits + ')', 'warn');
      toast('크레딧이 부족합니다. 리워드에서 크레딧을 받아 보세요.');
      return;
    }
    app.exported = true;
    app.exportedTs = nowLabel();
    saveStore();
    renderEvalOutput();
    renderEvalHistory();
    updateEvalUI();
    setEvalStatus('정식 양식으로 내보냈습니다 (–1크레딧 · 잔액 ' + store.credits + '). 워터마크가 제거된 4종 양식이 적용되었습니다.', 'ok');
    toast('평가위원 정식 양식 내보내기 완료 · 1크레딧 차감');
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
    conservative: { label: '보수', rfp: 10, rfpPrice: 3.9, evalCnt: 8, evalPrice: 2.9, adSlots: 2, adPrice: 120, creditPacks: 4, creditPrice: 9.9, fixed: 300, rewardRate: 30 },
    base: { label: '기본', rfp: 30, rfpPrice: 3.9, evalCnt: 20, evalPrice: 2.9, adSlots: 4, adPrice: 150, creditPacks: 15, creditPrice: 9.9, fixed: 450, rewardRate: 30 },
    stretch: { label: '도전', rfp: 80, rfpPrice: 3.9, evalCnt: 50, evalPrice: 2.9, adSlots: 8, adPrice: 180, creditPacks: 45, creditPrice: 9.9, fixed: 900, rewardRate: 30 }
  };
  function readBiz() {
    const v = (id) => Number(val(id)) || 0;
    return {
      rfp: v('bz-rfp-cnt'), rfpPrice: v('bz-rfp-price'), evalCnt: v('bz-eval-cnt'), evalPrice: v('bz-eval-price'),
      adSlots: v('bz-ad-slots'), adPrice: v('bz-ad-price'), creditPacks: v('bz-credit-packs'), creditPrice: v('bz-credit-price'),
      fixed: v('bz-fixed'), rewardRate: v('bz-reward-rate')
    };
  }
  function calcBiz(b) {
    const exportRev = b.rfp * b.rfpPrice + b.evalCnt * b.evalPrice;
    const adRev = b.adSlots * b.adPrice;
    const creditRev = b.creditPacks * b.creditPrice;
    const rev = exportRev + adRev + creditRev;
    const rewardCost = creditRev * (Math.min(100, Math.max(0, b.rewardRate)) / 100);
    const cost = b.fixed + rewardCost;
    const profit = rev - cost;
    const units = b.rfp + b.evalCnt;
    const avgUnit = units > 0 ? exportRev / units : 0;
    const bepUnits = avgUnit > 0 ? Math.ceil(cost / avgUnit) : Infinity;
    return { exportRev, adRev, creditRev, rev, rewardCost, cost, profit, units, avgUnit, bepUnits };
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
    set('bz-export', won(r.exportRev));
    set('bz-adrev', won(r.adRev));
    set('bz-creditrev', won(r.creditRev));
    const max = Math.max(r.rev, r.cost, 1);
    const rows = [['건당 과금', r.exportRev, 'var(--primary)'], ['스폰서드 광고', r.adRev, 'var(--indigo)'], ['크레딧 충전', r.creditRev, 'var(--teal)'], ['고정비+리워드', r.cost, 'var(--rose)']];
    $('bz-breakdown').innerHTML = rows.map(([label, v, color]) =>
      '<div class="bar-row"><span class="bar-label">' + label + '</span>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + Math.min(100, Math.round((v / max) * 100)) + '%;background:' + color + '"></div></div>' +
      '<span class="bar-val">' + won(v) + '</span></div>').join('');
    const bep = $('bz-bep');
    if (r.profit >= 0) {
      bep.innerHTML = '<b class="ok">✓ 현재 구조는 흑자입니다.</b> 월 매출 ' + won(r.rev) + ' − (고정비 ' + won(b.fixed) + ' + 리워드 원가 ' + won(r.rewardCost) + '). 건당 과금 단가만으로 고정비·리워드 원가를 덮으려면 월 약 <b>' + (isFinite(r.bepUnits) ? r.bepUnits : '∞') + '건</b>의 내보내기가 필요합니다(현재 ' + r.units + '건).';
    } else {
      bep.innerHTML = '<b class="bad">△ 아직 적자입니다.</b> 월 비용 ' + won(r.cost) + ' 대비 매출 ' + won(r.rev) + '. 건당 과금 평균 단가 기준 BEP는 월 약 <b>' + (isFinite(r.bepUnits) ? r.bepUnits : '∞') + '건</b>(현재 ' + r.units + '건)입니다.' +
        ' 또는 스폰서드 슬롯 ' + (b.adPrice > 0 ? Math.ceil(Math.max(0, r.cost - r.rev) / b.adPrice) + '개' : '∞') + ' 추가가 필요합니다.';
    }
    $('bz-annual').innerHTML = '연 환산 매출 <b>' + won(r.rev * 12) + '</b> · 연 환산 손익 <b>' + (r.profit >= 0 ? '+' : '−') + won(Math.abs(r.profit) * 12) + '</b>';
    const tbody = document.querySelector('#biz-scenario-table tbody');
    if (tbody) {
      tbody.innerHTML = Object.keys(SCENARIOS).map((key) => {
        const s = SCENARIOS[key];
        const sr = calcBiz({ rfp: s.rfp, rfpPrice: s.rfpPrice, evalCnt: s.evalCnt, evalPrice: s.evalPrice, adSlots: s.adSlots, adPrice: s.adPrice, creditPacks: s.creditPacks, creditPrice: s.creditPrice, fixed: s.fixed, rewardRate: s.rewardRate });
        const isCur = store.scenario === key;
        return '<tr class="' + (isCur ? 'current' : '') + '"><td><b>' + s.label + '</b>' + (isCur ? ' (현재)' : '') + '</td>' +
          '<td>' + s.rfp + '건</td><td>' + s.evalCnt + '건</td><td>' + s.adSlots + '개</td><td>' + s.creditPacks + '건</td>' +
          '<td><b>' + won(sr.rev) + '</b></td><td>' + (sr.profit >= 0 ? '▲ ' : '▼ ') + won(Math.abs(sr.profit)) + '</td>' +
          '<td>' + (sr.profit >= 0 ? '도달 ✓' : '미달') + '</td></tr>';
      }).join('');
    }
  }
  function applyScenario(key) {
    const s = SCENARIOS[key];
    if (!s) return;
    const set = (id, v) => { const el = $(id); if (el) el.value = v; };
    set('bz-rfp-cnt', s.rfp); set('bz-rfp-price', s.rfpPrice); set('bz-eval-cnt', s.evalCnt); set('bz-eval-price', s.evalPrice);
    set('bz-ad-slots', s.adSlots); set('bz-ad-price', s.adPrice); set('bz-credit-packs', s.creditPacks); set('bz-credit-price', s.creditPrice);
    set('bz-fixed', s.fixed); set('bz-reward-rate', s.rewardRate);
    store.scenario = key;
    saveStore();
    renderBiz();
    toast(s.label + ' 시나리오를 적용했습니다.');
  }
  function renderAdSlots() {
    const box = $('ad-slot-list');
    if (!box) return;
    const ct = currentClient();
    const pool = MAKERS.filter((m) => m.sponsored);
    box.innerHTML = pool.map((m, i) =>
      '<div class="ad-slot-item"><span><span class="sponsored-badge">스폰서드</span> ' + (i + 1) + '순위 추천 슬롯 · <b>' + esc(m.name) + '</b> (' + esc(m.region) + ' ' + esc(m.district) + ') · 추천 인증 ' + esc(ct.badge) + '</span>' +
      '<span class="pill amber">월 150만원 (데모)</span></div>'
    ).join('') + '<p class="muted small" style="margin:8px 0 0">네이티브 광고 모델: 매칭·채팅 탭 상단 스폰서드 추천 슬롯 1개 + 카드 상단 배지. ‘스폰서드’·‘AD’ 표기를 항상 노출하며, 실제 서비스에서는 광고 표시·심사 정책을 별도 검토해야 합니다.</p>';
  }

  /* =========================================================
     9) 홈 통계 · 탭 전환
     ========================================================= */
  function updateHomeStats() {
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('stat-my-quotes', store.quotes.length);
    set('stat-my-requests', store.requests.length);
    set('stat-my-evals', store.evalApps.length);
    set('stat-credits', store.credits);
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
    if (name === 'about') renderRadar();
    if (name === 'biz') { renderBiz(); renderRewardList(); renderLedger(); }
    if (name === 'home') updateHomeStats();
    if (name === 'quote') renderQuote();
    if (name === 'evaluator') { populateProfileForm(); renderEvalOutput(); renderEvalHistory(); updateEvalUI(); }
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
    home: ['🏠', '홈', '5대 발주처 스위처 · 4대 액션 · 내 크레딧'],
    quote: ['🧮', '견적·RFP', '60초 표준 견적 + RFP 3부 자동 생성'],
    match: ['🤝', '매칭·채팅', '제작사 카드 · 스폰서드 슬롯 · 1:1 견적 채팅'],
    evaluator: ['🧑‍⚖️', '평가위원', '평가위원 신청서 4종 자동 생성'],
    biz: ['📈', '수익·보상', '3중 하이브리드 수익 모델 · 크레딧/리워드'],
    about: ['🛡️', '검증·안내', '냉정한 검증·한계·출처·입찰 레이더']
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
      '<div class="sheet-section-title">앱</div>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-primary btn-sm" id="sheet-install-btn">앱 설치 (홈 화면에 추가)</button></div>' +
      '<button type="button" class="btn btn-ghost btn-sm sheet-danger" id="sheet-clear-btn" style="width:100%;margin-top:8px">저장 데이터 초기화</button>' +
      '<p class="sheet-note">루멘매치 PWA v1.0 · 오프라인 캐시(Service Worker)로 한 번 연 뒤에는 인터넷 없이도 열립니다. 견적·의뢰·채팅·프로필·크레딧은 이 브라우저의 localStorage에만 저장됩니다.</p>';
    openSheet('앱 메뉴', html);
    const body = $('sheet-body');
    body.querySelectorAll('[data-sheet-tab]').forEach((btn) => btn.addEventListener('click', () => {
      const t = btn.dataset.sheetTab;
      closeSheet();
      setTab(t);
    }));
    $('sheet-install-btn').addEventListener('click', promptInstall);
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
     11) 초기화 & 이벤트 연결
     ========================================================= */
  function init() {
    ensureWelcomeLedger();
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
    $('btn-quote-print').addEventListener('click', () => window.print());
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
    $('btn-rfp-print').addEventListener('click', () => window.print());

    // 매칭
    $('filter-region').addEventListener('change', onFilterRegionChange);
    $('filter-district').addEventListener('change', renderMakers);
    $('filter-sort').addEventListener('change', renderMakers);

    // 평가위원
    $('btn-profile-save').addEventListener('click', saveProfile);
    $('btn-profile-reset').addEventListener('click', () => {
      ['ep-name', 'ep-affil', 'ep-title', 'ep-email', 'ep-phone', 'ep-edu', 'ep-career', 'ep-perf', 'ep-cert'].forEach((id) => { const el = $(id); if (el) el.value = ''; });
      const f = $('ep-field'); if (f) f.value = '';
      toast('입력란을 비웠습니다. 저장을 눌러야 반영됩니다.');
    });
    $('eval-preset').addEventListener('change', (e) => { if (e.target.value !== 'custom') applyEvalPreset(e.target.value); });
    $('eval-org-type').addEventListener('change', () => {
      const org = $('eval-org');
      if (org && !org.value.trim()) {
        const map = { gov: '예: ○○시청', pubinst: '예: ○○공사', related: '예: ○○○문화재단' };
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
    $('btn-eval-print').addEventListener('click', () => window.print());

    // 수익·보상
    ['bz-rfp-cnt', 'bz-rfp-price', 'bz-eval-cnt', 'bz-eval-price', 'bz-ad-slots', 'bz-ad-price', 'bz-credit-packs', 'bz-credit-price', 'bz-fixed', 'bz-reward-rate'].forEach((id) => {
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
    document.querySelectorAll('[data-tab-link]').forEach((b) => {
      if (b.closest('#home-requests') || b.closest('#active-request')) return;
      b.addEventListener('click', (e) => { e.preventDefault(); setTab(b.dataset.tabLink); });
    });
    const actRfp = $('act-rfp');
    if (actRfp) actRfp.addEventListener('click', gotoRfpStudio);

    // 시트 · PWA
    $('btn-menu').addEventListener('click', openMenuSheet);
    $('sheet-close').addEventListener('click', closeSheet);
    $('sheet-backdrop').addEventListener('click', closeSheet);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); closeChat(); } });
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
    renderRewardList();
    renderAdSlots();
    renderLedger();
    updateCreditsUI();
    if (store.rfpDraft) { renderRfpOutput(); updateRfpExportUI(); }
    renderClientUI();

    const hash = (location.hash || '').replace('#', '');
    if (hash && $('tab-' + hash)) setTab(hash);

    registerServiceWorker();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
