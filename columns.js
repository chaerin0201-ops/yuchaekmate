// 기본 칼럼은 HTML로 제공하고, 관리자가 등록한 글만 추가한다.
(() => {
  const list = document.querySelector('#guide-list');
  const topics = document.querySelector('.topics');
  const count = document.querySelector('#guide-count');
  const local = [...list.children];
  const key = link => link.origin + link.pathname.replace(/(?:\.html|\/)$/, '');
  const urls = new Set(local.map(key));
  let active = '전체';
  function filter() {
    let n = 0;
    for (const card of list.children) {
      card.hidden = active !== '전체' && card.dataset.topic !== active;
      if (!card.hidden) n++;
    }
    count.textContent = n + '편';
    for (const b of topics.children) b.setAttribute('aria-pressed', String(b.textContent === active));
  }
  function refresh() {
    const labels = new Set(['전체', ...Array.from(list.children, el => el.dataset.topic)]);
    if (!labels.has(active)) active = '전체';
    topics.replaceChildren();
    for (const label of labels) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => { active = label; filter(); };
      topics.append(b);
    }
    topics.hidden = false;
    filter();
  }
  function attach() {
    window.__snap(window.__col(window.__db, 'column'), snap => {
      const seen = new Set(urls);
      const remote = [];
      snap.forEach(doc => {
        const item = doc.data();
        if (!item.title || !item.url || !/^(https?:\/\/|\/[^/]|column-)/i.test(item.url)) return;
        let url;
        try { url = new URL(item.url, location.origin); } catch { return; }
        if (!['https:', 'http:'].includes(url.protocol) || seen.has(key(url))) return;
        seen.add(key(url));
        const link = document.createElement('a');
        link.href = url.href;
        link.dataset.topic = item.category || '기타';
        for (const [tag, value] of [['span',link.dataset.topic],['h3',item.title],['p',item.desc],['small',item.date]]) {
          const el = document.createElement(tag);
          el.textContent = value || '';
          link.append(el);
        }
        remote.push(link);
      });
      list.replaceChildren(...local, ...remote);
      refresh();
    }, () => { /* 연결에 실패해도 기본 칼럼은 계속 표시한다. */ });
  }
  refresh();
  if (window.__fbReady) attach();
  else window.addEventListener('fb-ready', attach, {once:true});
})();
