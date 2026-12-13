// 홈페이지 방문 집계. landing_events 컬렉션에 익명 기록만 남긴다 (랜딩 /start와 같은 곳).
//
// 이름·연락처·IP는 저장하지 않는다. sid는 탭을 닫으면 사라지는 임의 번호로,
// 한 사람이 여러 페이지를 본 것을 방문 1회로 묶는 데만 쓴다.
// /start 계열 랜딩은 자체 추적이 있으므로 이 파일을 넣지 않는다 (이중 집계 방지).
(function () {
  if (!/(^|\.)yucheckmate\.com$/.test(location.hostname)) return;
  var ua = navigator.userAgent;
  if (navigator.webdriver || /bot|crawl|spider|slurp|facebookexternalhit|headless|lighthouse|preview/i.test(ua)) return;

  var ENDPOINT = 'https://firestore.googleapis.com/v1/projects/uckeckmate-9c10c/databases/(default)/documents/landing_events';

  function source() {
    var host = '';
    try { host = new URL(document.referrer).hostname; } catch (e) {}
    if (/(^|\.)yucheckmate\.com$/.test(host)) return '내부 이동';
    if (/Instagram|FBAN|FBAV/.test(ua) || /[?&]fbclid=/.test(location.search) || /(instagram|facebook)\.com$/.test(host)) return '인스타·페이스북';
    if (/blog\.naver\.com$/.test(host)) return '네이버 블로그';
    if (/naver\.com$/.test(host)) return '네이버';
    if (/(^|\.)google\./.test(host)) return '구글';
    if (/daum\.net$/.test(host)) return '다음';
    if (/lawtalk\.co\.kr$/.test(host)) return '로톡';
    if (/kakao\.com$/.test(host)) return '카카오';
    return host ? '기타 유입' : '직접 접속';
  }

  // 첫 페이지의 유입 경로를 방문이 끝날 때까지 유지한다.
  var sid, src;
  try {
    sid = sessionStorage.getItem('ycm_sid');
    src = sessionStorage.getItem('ycm_src');
    if (!sid) {
      sid = Math.random().toString(36).slice(2, 12);
      src = source();
      sessionStorage.setItem('ycm_sid', sid);
      sessionStorage.setItem('ycm_src', src);
    }
  } catch (e) {
    sid = sid || Math.random().toString(36).slice(2, 12);
    src = src || source();
  }

  var page = location.pathname.replace(/^\/|\/$|\.html$/g, '') || 'home';
  var sent = {};

  function log(name) {
    if (sent[name] && !/^(form_|notification_)/.test(name)) return;
    sent[name] = true;
    var now = new Date();
    try {
      fetch(ENDPOINT, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ fields: {
          event: { stringValue: name },
          page: { stringValue: page },
          createdAt: { stringValue: now.toISOString() },
          local: { stringValue: now.toLocaleString('ko-KR') },
          w: { integerValue: String(window.innerWidth) },
          src: { stringValue: src },
          sid: { stringValue: sid }
        } })
      }).catch(function () {});
    } catch (e) {}
  }

  const allowed = ['form_attempt','form_delayed','form_error','form_submit','notification_error','check_start','check_complete','quote_open','quote_consult'];
  window.trackSiteEvent = name => { if (allowed.includes(name)) log(name); };
  log('page_view');

  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a, button, #float-kakao');
    if (!el) return;
    var href = el.getAttribute('href') || '';
    if (/^tel:/.test(href)) log('click_call');
    else if (el.matches('#float-kakao, #kakao-link') || /open\.kakao\.com/.test(href)) log('click_kakao');
    else if (/lawtalk\.co\.kr/.test(href)) log('click_lawtalk');
    else if (/blog\.naver\.com/.test(href)) log('click_blog');
  }, true);
})();
