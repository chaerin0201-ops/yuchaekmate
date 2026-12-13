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
    const is = domain => host === domain || host.endsWith('.' + domain);
    if (is('yucheckmate.com')) return '내부 이동';
    // 매체명만 기록한다. URL, 검색어, 임의 캠페인 값은 보내지 않는다.
    const tags = new Map([
      ['naver_blog','네이버 블로그'], ['naver_place','네이버 플레이스'],
      ['naver_cafe','네이버 카페'], ['google_business','구글 비즈니스'],
      ['lawtalk','로톡'], ['kakao','카카오'], ['youtube','유튜브'],
      ['instagram','인스타·페이스북'], ['threads','스레드']
    ]);
    const tag = new URLSearchParams(location.search).get('utm_source');
    if (tags.has(tag)) return tags.get(tag);
    if (/Instagram|FBAN|FBAV/.test(ua) || /[?&]fbclid=/.test(location.search) || is('instagram.com') || is('facebook.com')) return '인스타·페이스북';
    if (is('blog.naver.com')) return '네이버 블로그';
    if (is('cafe.naver.com')) return '네이버 카페';
    if (is('place.naver.com') || is('map.naver.com')) return '네이버 플레이스';
    if (is('naver.com') || is('naver.me')) return '네이버';
    if (/^(?:www\.)?google\.(?:[a-z]{2,3}|(?:co|com)\.[a-z]{2})$/.test(host) || is('com.google.android.googlequicksearchbox')) return '구글';
    if (is('bing.com')) return '빙';
    if (is('daum.net')) return '다음';
    if (is('lawtalk.co.kr')) return '로톡';
    if (is('kakao.com')) return '카카오';
    if (is('youtube.com') || is('youtu.be')) return '유튜브';
    if (is('threads.net') || is('threads.com')) return '스레드';
    if (is('chatgpt.com') || is('perplexity.ai') || is('claude.ai')) return 'AI 검색';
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
