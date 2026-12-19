/* =========================================================
   LumenMatch 루멘매치 — 프론트 인터랙션 프로토타입
   외부 라이브러리 0 · localStorage 저장 · 2026-12-20
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 저장소 ---------- */
  const STORE_KEY = 'lumenmatch_state_v3';
  const defaults = { quotes: [], requests: [], bookmarks: [], activeRequestId: null, scenario: 'base' };
  let store = loadStore();

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(defaults));
      const parsed = JSON.parse(raw);
      return Object.assign(JSON.parse(JSON.stringify(defaults)), parsed);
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
  /* 만원 단위 → 표시 */
  function won(man) {
    man = Math.round(man);
    if (man >= 10000) {
      const eok = Math.floor(man / 10000);
      const rest = man % 10000;
      return '₩ ' + fmtNum(eok) + '억' + (rest ? ' ' + fmtNum(rest) + '만' : '');
    }
    return '₩ ' + fmtNum(man) + '만';
  }
  function manLabel(man) { // 표 등에서 쓰는 짧은 형식
    man = Math.round(man);
    if (man >= 10000) {
      const eok = (man / 10000);
      return (Math.round(eok * 100) / 100) + '억';
    }
    return fmtNum(man) + '만';
  }
  function nowLabel() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* =========================================================
     1) 견적 시뮬레이터 설정
     ========================================================= */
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
  // 전국 17개 시·도 + 해외. 가격 계수는 기존 5단계 체계를 그대로 유지한다
  // (서울 1.0 / 경기·인천 1.05 / 광역시·도 1.10 / 제주 1.14 / 해외 1.20).
  // group은 제작사 매칭 시 같은 권역(근접 지역) 가산점에만 쓰인다.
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
  // 전국 226개 기초자치단체 + 세종특별자치시(단일) + 제주 행정시 2개 = 229개, 빠짐없이 수록.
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
  // v0.2 이전 localStorage에 저장된 권역 코드 호환(견적 기록·의뢰 메타 표시용)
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
    // v0.2 저장 의뢰 호환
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
    const el = document.getElementById(selectId);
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
    const el = document.getElementById(id);
    el.innerHTML = Object.keys(obj).map((k) => '<option value="' + k + '">' + esc(obj[k].name) + '</option>').join('');
  }
  populateSelect('q-type', PROJECT_TYPES);
  populateSelect('q-method', METHODS);
  populateSelect('q-interaction', INTERACTIONS);
  populateSelect('q-duration', DURATIONS);
  populateSelect('q-region', REGIONS);
  populateSelect('q-urgency', URGENCY);

  function readQuoteInput() {
    return {
      type: document.getElementById('q-type').value,
      area: Number(document.getElementById('q-area').value) || 300,
      screens: Number(document.getElementById('q-screens').value) || 1,
      method: document.getElementById('q-method').value,
      interaction: document.getElementById('q-interaction').value,
      duration: document.getElementById('q-duration').value,
      region: document.getElementById('q-region').value,
      district: document.getElementById('q-district').value,
      urgency: document.getElementById('q-urgency').value,
      hardware: document.getElementById('q-hardware').checked
    };
  }

  function calcQuote(inp) {
    const t = PROJECT_TYPES[inp.type];
    const area = Math.min(5000, Math.max(10, inp.area));
    const screens = Math.min(6, Math.max(1, inp.screens));
    const areaF = 0.6 + 0.4 * Math.sqrt(area / 200);
    const screenF = 1 + (screens - 1) * 0.12;
    const methodF = METHODS[inp.method].f;
    const interF = INTERACTIONS[inp.interaction].f;
    const durF = DURATIONS[inp.duration].f;
    const regF = regionFactor(inp.region);
    const urgF = URGENCY[inp.urgency].f;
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
      hardware: inp.hardware, area, screens,
      input: Object.assign({}, inp)
    };
  }

  let currentQuote = null;
  function renderQuote(res) {
    const q = res || calcQuote(readQuoteInput());
    currentQuote = q;
    document.getElementById('q-screens-out').textContent = q.screens + '면';
    document.getElementById('q-type-hint').textContent = PROJECT_TYPES[q.type].note;
    document.getElementById('q-result-type').textContent = q.shortName;
    document.getElementById('q-low').textContent = won(q.low);
    document.getElementById('q-high').textContent = won(q.high);
    document.getElementById('q-mid').textContent = won(q.mid);
    document.getElementById('q-weeks').textContent = '약 ' + q.weeks + '주';
    document.getElementById('q-breakdown').innerHTML = q.breakdown.map((b) =>
      '<div class="bar-row"><span class="bar-label">' + esc(b.label) + '</span>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + b.pct + '%"></div></div>' +
      '<span class="bar-val">' + b.pct + '% · ' + won(b.amount) + '</span></div>'
    ).join('');
    const f = q.factors;
    document.getElementById('q-formula').innerHTML =
      '계산식: 기본 ' + fmtNum(f[0][1]) + '만 × 면적 ' + f[1][1] + ' × 화면 ' + f[2][1] + ' × 방식 ' + f[3][1] +
      ' × 인터랙션 ' + f[4][1] + ' × 기간 ' + f[5][1] + ' × 지역 ' + f[6][1] + ' × 일정 ' + f[7][1] +
      (q.hardware ? ' × 장비 포함 1.35' : '') + ' = <b>' + fmtNum(q.mid) + '만원</b> (범위 ±15~20%)';
    // hero amount
    const hero = document.getElementById('hero-quote-amount');
    if (hero) hero.textContent = won(q.low) + '~' + won(q.high);
    return q;
  }

  function pushQuote(q) {
    store.quotes.unshift({
      id: uid('q'), ts: nowLabel(), typeName: q.typeName, low: q.low, high: q.high, mid: q.mid, weeks: q.weeks,
      area: q.area, screens: q.screens, input: q.input
    });
    if (store.quotes.length > 20) store.quotes = store.quotes.slice(0, 20);
    saveStore();
    renderQuoteHistory();
    updateHomeStats();
  }
  function renderQuoteHistory() {
    const box = document.getElementById('quote-history');
    document.getElementById('quote-history-count').textContent = store.quotes.length + '건';
    if (!store.quotes.length) {
      box.innerHTML = '<p class="muted">아직 계산한 견적이 없습니다. 조건을 고르고 “견적 계산”을 눌러 보세요.</p>';
      return;
    }
    box.innerHTML = store.quotes.slice(0, 8).map((q) =>
      '<div class="history-item"><span>' + esc(q.ts) + ' · <b>' + esc(q.typeName) + '</b> · ' +
      fmtNum(q.area) + '㎡ · ' + q.screens + '면 · 약 ' + q.weeks + '주</span>' +
      '<span>' + won(q.low) + ' ~ <b>' + won(q.high) + '</b></span></div>'
    ).join('');
  }

  /* =========================================================
     2) 제작사(데모) 데이터 · 매칭
     ========================================================= */
  const MAKERS = [
    { id: 'm1', name: '스튜디오 루멘', region: '서울', district: '마포구', min: 5000, since: 2019, projects: 48, response: 96, rating: 4.9, tags: ['미디어파사드', '전시관', '3D', '프로젝션'], badges: ['사업자 검증', '포트폴리오 검증', '표준계약 사용'] },
    { id: 'm2', name: '프로젝션랩', region: '서울', district: '성동구', min: 3000, since: 2018, projects: 34, response: 94, rating: 4.8, tags: ['미디어파사드', '인터랙티브', '프로젝션'], badges: ['사업자 검증', '표준계약 사용'] },
    { id: 'm3', name: '모먼트 스튜디오', region: '서울', district: '강남구', min: 1500, since: 2020, projects: 62, response: 97, rating: 4.8, tags: ['팝업', '행사', '브랜드체험'], badges: ['사업자 검증', '포트폴리오 검증'] },
    { id: 'm4', name: '비주얼웍스', region: '경기', district: '성남시', min: 4000, since: 2017, projects: 41, response: 92, rating: 4.7, tags: ['전시관', '4D', '특수영상', '3D'], badges: ['사업자 검증', '포트폴리오 검증'] },
    { id: 'm5', name: '인터랙트랩', region: '대전', district: '유성구', min: 1200, since: 2021, projects: 29, response: 98, rating: 4.9, tags: ['인터랙티브', '키오스크', '전시관'], badges: ['사업자 검증', '표준계약 사용'] },
    { id: 'm6', name: '딥스테이지', region: '부산', district: '해운대구', min: 6000, since: 2018, projects: 22, response: 90, rating: 4.8, tags: ['미디어파사드', '3D', '프로젝션'], badges: ['사업자 검증', '포트폴리오 검증'] },
    { id: 'm7', name: '파노라마랩', region: '서울', district: '송파구', min: 800, since: 2022, projects: 57, response: 95, rating: 4.6, tags: ['사이니지', '행사', '영상', '팝업'], badges: ['사업자 검증'] },
    { id: 'm8', name: '빛결 스튜디오', region: '광주', district: '동구', min: 2500, since: 2020, projects: 18, response: 93, rating: 4.7, tags: ['전시관', '미디어파사드', '3D'], badges: ['사업자 검증', '표준계약 사용'] },
    { id: 'm9', name: '펄스 인터랙티브', region: '서울', district: '영등포구', min: 3500, since: 2019, projects: 25, response: 95, rating: 4.8, tags: ['인터랙티브', '4D', '키오스크'], badges: ['사업자 검증', '포트폴리오 검증'] },
    { id: 'm10', name: '스페이스모먼트', region: '경기', district: '수원시', min: 1000, since: 2021, projects: 39, response: 96, rating: 4.6, tags: ['팝업', '행사', '키오스크'], badges: ['사업자 검증'] },
    { id: 'm11', name: '노바픽처스', region: '대구', district: '수성구', min: 3000, since: 2016, projects: 20, response: 89, rating: 4.5, tags: ['4D', '특수영상', '사이니지'], badges: ['사업자 검증'] },
    { id: 'm12', name: '오션미디어', region: '제주', district: '제주시', min: 2000, since: 2020, projects: 15, response: 91, rating: 4.7, tags: ['미디어파사드', '행사', '사이니지'], badges: ['사업자 검증', '표준계약 사용'] },
    { id: 'm13', name: '설악 비주얼랩', region: '강원', district: '춘천시', min: 2200, since: 2019, projects: 27, response: 94, rating: 4.8, tags: ['미디어파사드', '전시관', '3D', '프로젝션'], badges: ['사업자 검증', '포트폴리오 검증'] },
    { id: 'm14', name: '빛바다 스튜디오', region: '전남', district: '여수시', min: 2000, since: 2020, projects: 21, response: 93, rating: 4.7, tags: ['미디어파사드', '전시관', '사이니지', '3D'], badges: ['사업자 검증', '표준계약 사용'] }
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

  function renderSpecialtyChips() {
    document.getElementById('filter-specialty').innerHTML = SPECIALTIES.map((s) =>
      '<button type="button" class="filter-chip' + (s === filterSpecialty ? ' active' : '') + '" data-specialty="' + esc(s) + '">' + esc(s) + '</button>'
    ).join('');
    document.querySelectorAll('#filter-specialty .filter-chip').forEach((btn) => {
      btn.addEventListener('click', () => { filterSpecialty = btn.dataset.specialty; renderSpecialtyChips(); renderMakers(); });
    });
  }
  function renderRegionOptions() {
    const sel = document.getElementById('filter-region');
    const regions = ['전체'].concat(domesticRegionNames());
    sel.innerHTML = regions.map((r) => '<option value="' + esc(r) + '">' + (r === '전체' ? '지역 전체' : esc(r)) + '</option>').join('');
    populateDistrictOptions('filter-district', 'all', null);
  }
  function onFilterRegionChange() {
    const sel = document.getElementById('filter-region');
    const code = Object.keys(REGIONS).find((k) => REGIONS[k].name === sel.value) || 'all';
    populateDistrictOptions('filter-district', code, null);
    renderMakers();
  }

  function renderMakers() {
    const req = getActiveRequest();
    const q = req ? req.quote : null;
    const region = document.getElementById('filter-region').value || '전체';
    const district = document.getElementById('filter-district').value || '전체';
    const sort = document.getElementById('filter-sort').value || 'fit';
    let list = MAKERS.filter((m) => (filterSpecialty === '전체' || m.tags.includes(filterSpecialty)) && (region === '전체' || m.region === region) && (district === '전체' || m.district === district));
    list = list.map((m) => Object.assign({}, m, { fit: fitScore(m, q) }));
    list.sort((a, b) => {
      if (sort === 'rating') return b.rating - a.rating;
      if (sort === 'min') return a.min - b.min;
      if (sort === 'count') return b.projects - a.projects;
      return (b.fit || b.rating * 10) - (a.fit || a.rating * 10);
    });
    const grid = document.getElementById('maker-grid');
    if (!list.length) { grid.innerHTML = '<p class="muted">조건에 맞는 제작사가 없습니다. 필터를 바꿔 보세요.</p>'; return; }
    grid.innerHTML = list.map((m) => {
      const fitHtml = m.fit != null ? '<span class="fit-badge">적합도 ' + m.fit + '%</span>' : '<span class="fit-badge">★ ' + m.rating.toFixed(1) + '</span>';
      return '<article class="maker-card">' +
        '<div class="maker-top"><div><h3 class="maker-name">' + esc(m.name) + '</h3><span class="maker-region">' + esc(m.region) + ' · ' + m.since + '년 활동</span></div>' + fitHtml + '</div>' +
        '<div class="tag-row">' + m.tags.map((t) => '<span class="tag' + (q && q.tags.includes(t) ? ' hot' : '') + '">' + esc(t) + '</span>').join('') + '</div>' +
        '<div class="badge-row">' + m.badges.map((b) => '<span class="verify-badge">✓ ' + esc(b) + '</span>').join('') + '</div>' +
        '<div class="maker-stats"><div><span>최소 단가</span><b>' + manLabel(m.min) + '~</b></div><div><span>수행</span><b>' + m.projects + '건</b></div><div><span>응답률</span><b>' + m.response + '%</b></div></div>' +
        '<div class="maker-cta-row">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-maker-detail="' + m.id + '">상세</button>' +
          '<button type="button" class="btn btn-ghost btn-sm btn-block" data-request-maker="' + m.id + '">이 제작사에 제안 요청</button>' +
        '</div>' +
      '</article>';
    }).join('');
    grid.querySelectorAll('[data-request-maker]').forEach((btn) => {
      btn.addEventListener('click', () => requestProposalFromMaker(btn.dataset.requestMaker));
    });
    grid.querySelectorAll('[data-maker-detail]').forEach((btn) => {
      btn.addEventListener('click', () => openMakerSheet(btn.dataset.makerDetail));
    });
  }

  function requestProposalFromMaker(makerId) {
    const req = getActiveRequest();
    if (!req) {
      toast('먼저 표준 견적에서 의뢰를 만들어 주세요.');
      setTab('quote');
      return;
    }
    if (req.proposals.some((p) => p.makerId === makerId)) { toast('이미 제안을 요청한 제작사입니다.'); return; }
    const maker = MAKERS.find((m) => m.id === makerId);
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
    const req = {
      id: uid('r'), ts: nowLabel(), quote: q, proposals: proposals, stage: 1,
      selectedMakerId: null, chosenProposalId: null
    };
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
    const empty = document.getElementById('active-request-empty');
    const box = document.getElementById('active-request');
    const req = getActiveRequest();
    if (!req) { empty.hidden = false; box.hidden = true; box.innerHTML = ''; return; }
    empty.hidden = true; box.hidden = false;
    const q = req.quote;
    const inTypes = Object.keys(PROJECT_TYPES).find((k) => PROJECT_TYPES[k].name === q.typeName);
    const districtLabel = (q.input.district && q.input.district !== '전체') ? ' ' + q.input.district : '';
    const meta = regionLabel(q.input.region) + districtLabel + ' · ' +
      (METHODS[q.input.method] ? METHODS[q.input.method].name : '') + ' · ' +
      (INTERACTIONS[q.input.interaction] ? INTERACTIONS[q.input.interaction].name : '') + ' · ' +
      (DURATIONS[q.input.duration] ? DURATIONS[q.input.duration].name : '') +
      (q.hardware ? ' · 장비 포함' : '');
    const selected = req.proposals.find((p) => p.id === req.chosenProposalId);
    const switched = store.requests.length > 1
      ? '<div class="filter-row" style="margin-bottom:10px"><span class="muted small">내 의뢰 ' + store.requests.length + '건:</span>' +
        store.requests.map((r) => '<button type="button" class="filter-chip' + (r.id === req.id ? ' active' : '') + '" data-switch-req="' + r.id + '">' + esc(r.ts.slice(5)) + ' · ' + esc(r.quote.shortName) + '</button>').join('') + '</div>'
      : '';
    let html = switched +
      '<div class="request-head"><div><h3 class="request-title">' + esc(q.typeName) + ' · ' + fmtNum(q.area) + '㎡ · ' + q.screens + '면</h3>' +
      '<div class="request-meta">' + esc(req.ts) + ' 접수 · 예상 견적 ' + won(q.low) + ' ~ ' + won(q.high) + ' · 약 ' + q.weeks + '주 · ' + esc(meta) + '</div></div>' +
      '<span class="pill ' + (req.stage === 4 ? 'ok' : '') + '">' + STAGES[req.stage] + '</span></div>';
    html += '<div class="stepper">' + STAGES.map((s, i) =>
      '<div class="step' + (i < req.stage ? ' done' : '') + (i === req.stage ? ' current' : '') + '">' + (i + 1) + '. ' + s + '</div>').join('') + '</div>';
    html += '<div class="proposal-grid">' + req.proposals.map((p) => {
      const m = MAKERS.find((x) => x.id === p.makerId);
      const isSel = req.chosenProposalId === p.id;
      return '<div class="proposal-card' + (isSel ? ' selected' : '') + '">' +
        '<h4>' + esc(p.makerName) + '</h4>' +
        '<span class="fit">적합도 ' + p.fit + '% · ' + esc(m ? m.region : '') + '</span>' +
        '<div class="price">' + won(p.price) + '</div>' +
        '<p>예상 기간 약 ' + p.weeks + '주 · ' + esc(p.note) + '</p>' +
        (req.stage === 1
          ? '<button type="button" class="btn btn-ghost btn-sm btn-block" style="margin-top:10px" data-select-proposal="' + p.id + '">이 제작사로 선정</button>'
          : isSel ? '<p style="color:#99f6e4;font-weight:700;margin-top:10px">✓ 선정된 제작사</p>' : '') +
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

  /* =========================================================
     3) 입찰 레이더 (실제 공개 공고·낙찰 요약 — demo)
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
    document.getElementById('radar-type').innerHTML = '<option value="all">유형 전체</option>' + types.map((t) => '<option value="' + esc(t) + '">' + esc(t) + '</option>').join('');
    document.getElementById('radar-region').innerHTML = '<option value="all">지역 전체</option>' + regions.map((r) => '<option value="' + esc(r) + '">' + esc(r) + '</option>').join('');
    populateDistrictOptions('radar-district', 'all', null);
    document.getElementById('radar-type').addEventListener('change', (e) => { radarType = e.target.value; renderRadar(); });
    document.getElementById('radar-region').addEventListener('change', (e) => {
      radarRegion = e.target.value;
      const code = Object.keys(REGIONS).find((k) => REGIONS[k].name === radarRegion) || 'all';
      populateDistrictOptions('radar-district', code, null);
      radarDistrict = '전체';
      renderRadar();
    });
    document.getElementById('radar-district').addEventListener('change', (e) => { radarDistrict = e.target.value; renderRadar(); });
    document.getElementById('radar-only-bookmarked').addEventListener('change', (e) => { radarOnlyBookmarked = e.target.checked; renderRadar(); });
  }

  function renderRadar() {
    const awarded = RADAR.filter((r) => r.award);
    const avg = awarded.reduce((s, r) => s + r.award, 0) / (awarded.length || 1);
    const max = Math.max.apply(null, awarded.map((r) => r.award));
    document.getElementById('radar-count').textContent = RADAR.length;
    document.getElementById('radar-avg').textContent = manLabel(avg);
    document.getElementById('radar-max').textContent = manLabel(max);
    document.getElementById('radar-my').textContent = store.bookmarks.length;

    let list = RADAR.filter((r) =>
      (radarType === 'all' || r.type === radarType) &&
      (radarRegion === 'all' || r.region === radarRegion) &&
      (radarDistrict === '전체' || r.district === radarDistrict) &&
      (!radarOnlyBookmarked || store.bookmarks.includes(r.id))
    );
    const box = document.getElementById('radar-list');
    if (!list.length) { box.innerHTML = '<p class="muted">조건에 맞는 공고가 없습니다. 필터를 바꿔 보세요.</p>'; return; }
    box.innerHTML = list.map((r) => {
      const on = store.bookmarks.includes(r.id);
      const mainAmount = r.award ? manLabel(r.award) : manLabel(r.budget);
      const mainLabel = r.award ? '낙찰금액' : '기초금액';
      const sub = r.award ? ('예산 ' + manLabel(r.budget) + (r.participants ? ' · 참가 ' + r.participants + '곳' : '')) : ('상태 ' + r.state + (r.participants ? ' · 참가 ' + r.participants + '곳' : ''));
      return '<article class="radar-card">' +
        '<div><div class="radar-meta"><span>' + esc(r.org) + '</span><span>' + esc(r.region) + '</span><span>' + esc(r.date) + '</span></div>' +
        '<h3 class="radar-title">' + esc(r.title) + '</h3>' +
        '<p class="muted" style="margin:0;font-size:13px">' + esc(r.note) + '</p>' +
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
    const top = RADAR.filter((r) => r.award).sort((a, b) => b.award - a.award).slice(0, 3);
    document.getElementById('home-radar').innerHTML = top.map((r) =>
      '<li><span>' + esc(r.title) + ' <span class="muted">· ' + esc(r.org) + '</span></span><b>' + manLabel(r.award) + '</b></li>'
    ).join('');
  }

  /* =========================================================
     4) 사업성 시뮬레이터
     ========================================================= */
  const SCENARIOS = {
    conservative: { label: '보수', paid: 8, ratio: 10, feePro: 9.9, feePart: 29.9, projects: 1, avgDeal: 4000, take: 4, fixed: 300 },
    base: { label: '기본', paid: 30, ratio: 20, feePro: 9.9, feePart: 29.9, projects: 3, avgDeal: 8000, take: 4, fixed: 450 },
    stretch: { label: '도전', paid: 80, ratio: 30, feePro: 9.9, feePart: 29.9, projects: 10, avgDeal: 10000, take: 4, fixed: 900 }
  };
  function readBiz() {
    const v = (id) => Number(document.getElementById(id).value) || 0;
    return {
      paid: v('bz-paid'), ratio: v('bz-partner-ratio'), feePro: v('bz-fee-pro'), feePart: v('bz-fee-partner'),
      projects: v('bz-projects'), avgDeal: v('bz-avg-deal'), take: v('bz-take'), fixed: v('bz-fixed')
    };
  }
  function calcBiz(b) {
    const ratio = Math.min(100, Math.max(0, b.ratio)) / 100;
    const sub = b.paid * ((1 - ratio) * b.feePro + ratio * b.feePart);
    const comm = b.projects * b.avgDeal * (b.take / 100);
    const rev = sub + comm;
    const profit = rev - b.fixed;
    const perProject = b.avgDeal * (b.take / 100);
    const bepProjects = perProject > 0 ? Math.max(0, (b.fixed - sub) / perProject) : Infinity;
    const bepPaid = (() => {
      const avgFee = (1 - ratio) * b.feePro + ratio * b.feePart;
      return avgFee > 0 ? Math.max(0, (b.fixed - comm) / avgFee) : Infinity;
    })();
    return { sub, comm, rev, profit, perProject, bepProjects, bepPaid };
  }
  function renderBiz() {
    const b = readBiz();
    const r = calcBiz(b);
    const badge = document.getElementById('bz-badge');
    badge.textContent = r.profit >= 0 ? '흑자' : '적자';
    badge.className = 'pill ' + (r.profit >= 0 ? 'ok' : 'warn');
    const profitEl = document.getElementById('bz-profit');
    profitEl.textContent = (r.profit >= 0 ? '+' : '−') + won(Math.abs(r.profit)).replace('₩ ', '₩ ');
    profitEl.style.color = r.profit >= 0 ? 'var(--mint)' : 'var(--rose)';
    document.getElementById('bz-revenue').textContent = won(r.rev);
    document.getElementById('bz-sub').textContent = won(r.sub);
    document.getElementById('bz-comm').textContent = won(r.comm);
    const max = Math.max(r.rev, b.fixed, 1);
    const rows = [['구독 매출', r.sub, '#38e1ff'], ['성공 수수료', r.comm, '#a78bfa'], ['월 고정비', b.fixed, '#fb7185']];
    document.getElementById('bz-breakdown').innerHTML = rows.map(([label, val, color]) =>
      '<div class="bar-row"><span class="bar-label">' + label + '</span>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + Math.min(100, Math.round((val / max) * 100)) + '%;background:' + color + '"></div></div>' +
      '<span class="bar-val">' + won(val) + '</span></div>').join('');
    const bep = document.getElementById('bz-bep');
    const signupNeeded = Math.ceil(b.paid / 0.1);
    const reality = ' <br>현실 체크: 유료 전환율을 10%로 보면 등록 제작사 약 <b>' + signupNeeded + '명</b>을 먼저 모아야 이 수익이 나옵니다.';
    if (r.profit >= 0) {
      bep.innerHTML = '<b class="ok">✓ 현재 구조는 흑자입니다.</b> 월 고정비 ' + won(b.fixed) + '을 이미 구독·수수료 매출로 충당합니다. ' +
        '현재 수수료만으로 고정비를 덮으려면 월 ' + (r.perProject > 0 ? (b.fixed / r.perProject).toFixed(1) : '∞') + '건이 필요합니다.' + reality;
    } else {
      bep.innerHTML = '<b class="bad">△ 아직 적자입니다.</b> 구독 매출(현재 ' + won(r.sub) + ')만으로 고정비를 덮으려면 유료 제작사 약 <b>' +
        (isFinite(r.bepPaid) ? Math.ceil(r.bepPaid) : '∞') + '명</b>이 더 필요합니다. 성공 수수료를 포함하면 월 프로젝트 약 <b>' +
        (isFinite(r.bepProjects) ? Math.ceil(r.bepProjects * 10) / 10 : '∞') + '건</b>(현재 ' + b.projects + '건)이 BEP입니다.' + reality;
    }
    document.getElementById('bz-annual').innerHTML = '연 환산 매출 <b>' + won(r.rev * 12) + '</b> · 연 환산 손익 <b>' + (r.profit >= 0 ? '+' : '−') + won(Math.abs(r.profit) * 12) + '</b>';

    // 시나리오 표
    const tbody = document.querySelector('#biz-scenario-table tbody');
    tbody.innerHTML = Object.keys(SCENARIOS).map((key) => {
      const s = SCENARIOS[key];
      const sr = calcBiz({ paid: s.paid, ratio: s.ratio, feePro: s.feePro, feePart: s.feePart, projects: s.projects, avgDeal: s.avgDeal, take: s.take, fixed: s.fixed });
      const isCur = store.scenario === key;
      return '<tr class="' + (isCur ? 'current' : '') + '"><td><b>' + s.label + '</b>' + (isCur ? ' (현재)' : '') + '</td>' +
        '<td>' + s.paid + '명</td><td>' + s.projects + '건</td><td>' + manLabel(s.avgDeal) + '</td>' +
        '<td><b>' + won(sr.rev) + '</b></td><td>' + (sr.profit >= 0 ? '▲ ' : '▼ ') + won(Math.abs(sr.profit)) + '</td>' +
        '<td>' + (sr.profit >= 0 ? '도달 ✓' : '미달') + '</td></tr>';
    }).join('');
  }
  function applyScenario(key) {
    const s = SCENARIOS[key];
    document.getElementById('bz-paid').value = s.paid;
    document.getElementById('bz-partner-ratio').value = s.ratio;
    document.getElementById('bz-fee-pro').value = s.feePro;
    document.getElementById('bz-fee-partner').value = s.feePart;
    document.getElementById('bz-projects').value = s.projects;
    document.getElementById('bz-avg-deal').value = s.avgDeal;
    document.getElementById('bz-take').value = s.take;
    document.getElementById('bz-fixed').value = s.fixed;
    store.scenario = key;
    saveStore();
    renderBiz();
    toast(s.label + ' 시나리오를 적용했습니다.');
  }

  /* =========================================================
     5) 홈 통계 · 탭 전환
     ========================================================= */
  function updateHomeStats() {
    const makersEl = document.getElementById('stat-makers');
    if (makersEl) makersEl.textContent = MAKERS.length;
    document.getElementById('stat-my-quotes').textContent = store.quotes.length;
    document.getElementById('stat-my-requests').textContent = store.requests.length;
    document.getElementById('stat-my-bookmarks').textContent = store.bookmarks.length;
    const box = document.getElementById('home-requests');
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
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const on = b.dataset.tabbar === name;
      b.classList.toggle('active', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (name === 'match') { renderSpecialtyChips(); renderMakers(); renderActiveRequest(); }
    if (name === 'radar') renderRadar();
    if (name === 'biz') renderBiz();
    if (name === 'home') updateHomeStats();
    if (name === 'quote') renderQuote();
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* file:// noop */ }
  }

  /* =========================================================
     6) 초기화 & 이벤트 연결
     ========================================================= */
  function init() {
    renderRegionOptions();
    renderSpecialtyChips();
    initRadarFilters();
    // 기본값: 대표 시나리오
    document.getElementById('q-type').value = 'exhibition';
    document.getElementById('q-area').value = 300;
    document.getElementById('q-screens').value = 2;
    document.getElementById('q-method').value = '3d';
    document.getElementById('q-interaction').value = 'sensor';
    document.getElementById('q-duration').value = 'd3';
    document.getElementById('q-region').value = 'seoul';
    populateDistrictOptions('q-district', 'seoul', null);
    document.getElementById('q-urgency').value = 'standard';
    document.getElementById('q-hardware').checked = false;

    ['q-type', 'q-area', 'q-screens', 'q-method', 'q-interaction', 'q-duration', 'q-urgency', 'q-hardware', 'q-district']
      .forEach((id) => {
        const el = document.getElementById(id);
        el.addEventListener('input', () => renderQuote());
        el.addEventListener('change', () => renderQuote());
      });
    document.getElementById('q-region').addEventListener('change', (e) => {
      populateDistrictOptions('q-district', e.target.value, null);
      renderQuote();
    });

    document.getElementById('btn-quote-calc').addEventListener('click', () => {
      const q = renderQuote();
      pushQuote(q);
      toast('표준 견적을 계산하고 기록에 추가했습니다.');
    });
    document.getElementById('btn-quote-reset').addEventListener('click', () => {
      document.getElementById('q-type').value = 'exhibition';
      document.getElementById('q-area').value = 300;
      document.getElementById('q-screens').value = 2;
      document.getElementById('q-method').value = '3d';
      document.getElementById('q-interaction').value = 'sensor';
      document.getElementById('q-duration').value = 'd3';
      document.getElementById('q-region').value = 'seoul';
      populateDistrictOptions('q-district', 'seoul', null);
      document.getElementById('q-urgency').value = 'standard';
      document.getElementById('q-hardware').checked = false;
      renderQuote();
      toast('조건을 초기화했습니다.');
    });
    document.getElementById('btn-create-request').addEventListener('click', createRequest);
    document.getElementById('btn-quote-print').addEventListener('click', () => window.print());

    document.getElementById('filter-region').addEventListener('change', onFilterRegionChange);
    document.getElementById('filter-district').addEventListener('change', renderMakers);
    document.getElementById('filter-sort').addEventListener('change', renderMakers);

    document.querySelectorAll('[data-preset]').forEach((btn) => btn.addEventListener('click', () => applyScenario(btn.dataset.preset)));
    ['bz-paid', 'bz-partner-ratio', 'bz-fee-pro', 'bz-fee-partner', 'bz-projects', 'bz-avg-deal', 'bz-take', 'bz-fixed'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => { store.scenario = null; renderBiz(); });
    });
    document.getElementById('btn-biz-calc').addEventListener('click', () => { renderBiz(); toast('사업성을 다시 계산했습니다.'); });

    document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
    document.querySelectorAll('[data-tab-link]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tabLink)));

    // PWA 앱 셸: 하단 탭바 · 메뉴 바텀시트 · 설치 · 오프라인 상태
    document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tabbar)));
    document.getElementById('btn-menu').addEventListener('click', openMenuSheet);
    document.getElementById('sheet-close').addEventListener('click', closeSheet);
    document.getElementById('sheet-backdrop').addEventListener('click', closeSheet);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
    document.getElementById('btn-install-home').addEventListener('click', promptInstall);
    document.getElementById('btn-install').addEventListener('click', promptInstall);
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    window.addEventListener('hashchange', () => {
      const h = (location.hash || '').replace('#', '');
      if (h && document.getElementById('tab-' + h)) setTab(h);
    });
    updateOnlineStatus();
    updateInstallUI();

    renderQuoteHistory();
    renderHomeRadar();
    updateHomeStats();
    renderQuote();
    renderActiveRequest();
    renderMakers();
    renderRadar();
    // 사업성 폼 기본값 = 기본 시나리오
    if (store.scenario === null) store.scenario = null;
    renderBiz();

    // 해시로 들어오면 해당 탭
    const hash = (location.hash || '').replace('#', '');
    if (hash && document.getElementById('tab-' + hash)) setTab(hash);
  }

  /* =========================================================
     7) PWA — 서비스 워커 · 설치 프롬프트 · 오프라인 · 바텀시트
     ========================================================= */
  let deferredInstallPrompt = null;
  const TAB_META = {
    home: ['🏠', '홈 · 대시보드', '핵심 요약과 내 활동'],
    quote: ['🧮', '표준 견적 60초', '조건만 골라 예산 범위 계산'],
    match: ['🤝', '제작사 매칭', '적합도 순 3곳 제안 비교'],
    radar: ['📡', '입찰 레이더', '실감미디어 공공 낙찰 사례'],
    biz: ['📈', '수익 모델', '구독+수수료 BEP 시뮬레이터'],
    about: ['🛡️', '검증·안내', '냉정한 2회 검증·한계·출처']
  };

  let sheetOpen = false;
  function openSheet(title, html) {
    const sheet = document.getElementById('sheet');
    const back = document.getElementById('sheet-backdrop');
    if (!sheet || !back) return;
    document.getElementById('sheet-title').textContent = title;
    document.getElementById('sheet-body').innerHTML = html;
    back.hidden = false;
    sheet.hidden = false;
    document.body.classList.add('sheet-open');
    sheetOpen = true;
    requestAnimationFrame(() => {
      back.classList.add('show');
      sheet.classList.add('open');
    });
    const focusEl = sheet.querySelector('button, [href]');
    if (focusEl) setTimeout(() => { try { focusEl.focus({ preventScroll: true }); } catch (e) { /* noop */ } }, 140);
  }
  function closeSheet() {
    if (!sheetOpen) return;
    const sheet = document.getElementById('sheet');
    const back = document.getElementById('sheet-backdrop');
    if (!sheet || !back) return;
    sheetOpen = false;
    sheet.classList.remove('open');
    back.classList.remove('show');
    document.body.classList.remove('sheet-open');
    setTimeout(() => {
      if (!sheetOpen) { sheet.hidden = true; back.hidden = true; }
    }, 220);
  }

  function openMenuSheet() {
    const active = (document.querySelector('.tab-panel.active') || {}).id || 'tab-home';
    const cur = active.replace('tab-', '');
    const list = Object.keys(TAB_META).map((k) => {
      const m = TAB_META[k];
      return '<button type="button" class="sheet-menu-item' + (k === cur ? ' active' : '') + '" data-sheet-tab="' + k + '">' +
        '<span class="ico" aria-hidden="true">' + m[0] + '</span>' +
        '<span><span>' + esc(m[1]) + '</span><small>' + esc(m[2]) + '</small></span></button>';
    }).join('');
    const html = '<div class="sheet-menu-list">' + list + '</div>' +
      '<div class="sheet-section-title">앱</div>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-primary btn-sm" id="sheet-install-btn">앱 설치 (홈 화면에 추가)</button></div>' +
      '<button type="button" class="btn btn-ghost btn-sm sheet-danger" id="sheet-clear-btn" style="width:100%;margin-top:8px">저장 데이터 초기화</button>' +
      '<p class="sheet-note">루멘매치 PWA v0.3 · 오프라인 캐시(Service Worker)로 한 번 연 뒤에는 인터넷 없이도 열립니다. 견적·의뢰·관심공고는 이 브라우저의 localStorage에만 저장됩니다.</p>';
    openSheet('앱 메뉴', html);
    const body = document.getElementById('sheet-body');
    body.querySelectorAll('[data-sheet-tab]').forEach((btn) => btn.addEventListener('click', () => {
      const t = btn.dataset.sheetTab;
      closeSheet();
      setTab(t);
    }));
    document.getElementById('sheet-install-btn').addEventListener('click', promptInstall);
    const clearBtn = document.getElementById('sheet-clear-btn');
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
    const fitHtml = fit != null ? '<span class="fit-badge">적합도 ' + fit + '%</span>' : '<span class="fit-badge">★ ' + m.rating.toFixed(1) + '</span>';
    const html = '<div class="maker-detail-head"><div><h4>' + esc(m.name) + '</h4>' +
      '<span class="maker-region">' + esc(m.region) + ' · ' + m.since + '년 활동 · ★ ' + m.rating.toFixed(1) + '</span></div>' + fitHtml + '</div>' +
      '<div class="tag-row">' + m.tags.map((t) => '<span class="tag' + (req && req.quote.tags.includes(t) ? ' hot' : '') + '">' + esc(t) + '</span>').join('') + '</div>' +
      '<div class="badge-row" style="margin-top:8px">' + m.badges.map((b) => '<span class="verify-badge">✓ ' + esc(b) + '</span>').join('') + '</div>' +
      '<div class="maker-stats" style="margin-top:12px"><div><span>최소 단가</span><b>' + manLabel(m.min) + '~</b></div><div><span>수행</span><b>' + m.projects + '건</b></div><div><span>응답률</span><b>' + m.response + '%</b></div></div>' +
      '<div class="maker-detail-block">' + (fit != null
        ? '<b>내 의뢰 기준 적합도 ' + fit + '%</b> — 분야 태그 일치·평점·응답률·지역·예산 적합을 합산한 데모 점수입니다.'
        : '아직 진행 중인 의뢰가 없어 적합도는 의뢰를 만든 뒤 표시됩니다. <b>표준 견적</b>에서 조건을 입력하고 매칭을 요청해 보세요.') +
      '</div>' +
      '<div class="sheet-actions" style="margin-top:14px">' +
        '<button type="button" class="btn btn-primary" data-sheet-request-maker="' + m.id + '">이 제작사에 제안 요청</button>' +
        '<button type="button" class="btn btn-ghost" data-sheet-goto-match="1">매칭 결과 보기</button>' +
      '</div>' +
      '<p class="sheet-note">※ 모든 제작사 정보는 데모용 가상 데이터입니다. 실제 서비스에서는 사업자등록·포트폴리오·수행 이력 검증을 거친 업체만 노출합니다.</p>';
    openSheet('제작사 상세', html);
    const body = document.getElementById('sheet-body');
    body.querySelector('[data-sheet-request-maker]').addEventListener('click', () => { closeSheet(); requestProposalFromMaker(m.id); });
    body.querySelector('[data-sheet-goto-match]').addEventListener('click', () => { closeSheet(); setTab('match'); });
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function updateInstallUI() {
    const installed = isStandalone();
    const btn = document.getElementById('btn-install');
    const homeBtn = document.getElementById('btn-install-home');
    if (btn) btn.hidden = installed || !deferredInstallPrompt;
    if (homeBtn) {
      homeBtn.textContent = installed ? '설치됨 ✓' : (deferredInstallPrompt ? '지금 설치' : '설치 방법');
      homeBtn.disabled = !!installed;
    }
  }
  function openInstallSheet() {
    const canPrompt = !!deferredInstallPrompt;
    const html = (canPrompt ? '<div class="sheet-actions" style="margin-bottom:12px"><button type="button" class="btn btn-primary" id="sheet-install-now">지금 앱 설치하기</button></div>' : '') +
      '<p class="muted" style="margin:0;font-size:14px">주소창 없이 전체 화면 앱으로 열리고, 한 번 열면 오프라인에서도 저장된 화면이 동작합니다.</p>' +
      '<ol class="sheet-steps">' +
        '<li><b>아이폰·아이패드(사파리)</b> — 하단 <b>공유</b> 버튼 → <b>홈 화면에 추가</b> → <b>추가</b></li>' +
        '<li><b>안드로이드(크롬)</b> — 우측 상단 <b>⋮</b> → <b>앱 설치</b> 또는 <b>홈 화면에 추가</b></li>' +
        '<li><b>데스크톱(크롬·엣지)</b> — 주소창 오른쪽 <b>설치</b> 아이콘 → <b>설치</b></li>' +
      '</ol>' +
      '<p class="sheet-note">※ 정식 설치(standalone)와 Service Worker 오프라인 캐시는 HTTPS 또는 localhost에서 동작합니다. 파일을 직접 연 경우(file://)에는 화면은 그대로 동작하지만 설치·오프라인 캐시는 지원되지 않습니다.</p>';
    openSheet('앱 설치 안내', html);
    const now = document.getElementById('sheet-install-now');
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
    const b = document.getElementById('offline-banner');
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
    if (!secure) return; // file:// 등에서는 조용히 건너뜀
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
  registerServiceWorker();

  document.addEventListener('DOMContentLoaded', init);
})();
