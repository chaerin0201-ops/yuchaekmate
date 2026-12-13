(() => {
  const form = document.querySelector('#check-form');
  const questions = form.querySelector('#questions');
  const next = form.querySelector('#next');
  const back = form.querySelector('#back');
  const steps = ['상황 선택','사건 정보','보유 자료','점검 결과'];
  const roles = {plaintiff:'소송을 준비합니다', defendant:'청구를 받았습니다', settle:'합의를 검토합니다'};
  const evidence = {
    chat:['문자·카카오톡','대화 상대와 날짜, 앞뒤 맥락이 보이는지 확인하세요.'],
    photo:['사진·영상','촬영 날짜와 장소, 자료를 받은 경위를 적어두세요.'],
    bill:['결제·숙박 내역','결제자와 사용 날짜를 구분해 정리하세요.'],
    voice:['녹취·인정 내용','누가 언제 어떤 말을 했는지 원본과 대조하세요.'],
    paper:['소장·내용증명·합의안','문서를 받은 날짜와 상대방의 요구 사항을 정리하세요.'],
    none:['아직 자료가 없습니다','기억나는 날짜와 확인된 사실부터 메모하세요.']
  };
  let step = 0;
  let state = {};
  function group(title, key, options, multi = false) {
    return `<fieldset><legend>${title}</legend><div class="choices">${Object.entries(options).map(([value,label]) =>
      `<label><input type="${multi?'checkbox':'radio'}" name="${key}" value="${value}" ${state[key]?.includes(value)?'checked':''} ${multi?'':'required'}>${label}</label>`
    ).join('')}</div></fieldset>`;
  }
  function amountSummary() {
    const entries = window.awardEntries || [];
    const keys = ['sv','aw','ch'].filter(k => state[k][0] !== 'unknown');
    const values = entries.filter(row => keys.every(k => row[k] === state[k][0]) && row.a > 0)
      .map(row => row.a/10000).sort((a,b) => a-b);
    // 작은 표본은 구간을 표시하지 않는다. 유사 조건을 임의로 완화하지 않는다.
    let text = '선택한 조건에 맞는 자료가 10건 미만이어서 금액을 표시하지 않습니다.';
    if (!entries.length) text = '금액 자료를 불러오지 못했습니다.';
    else if (!keys.length) text = '금액을 비교하려면 사건 정보에서 한 가지 이상 조건을 지정하세요.';
    else if (values.length >= 10) {
      const percentile = p => values[Math.floor((values.length-1)*p)].toLocaleString('ko-KR');
      text = `<strong>${percentile(.25)}만 ~ ${percentile(.75)}만 원</strong> · 일치하는 ${values.length}건의 가운데 50%`;
    }
    return `<h3>위자료 인정액 참고 구간</h3><p>${text}</p>
      <p class="fine">수록 자료 ${entries.length}건은 모두 위자료가 인정된 사례입니다. 관계 형태, 기혼 인식 여부, 자녀 수 중 ‘모름’을 제외한 조건이 일치하는 자료의 25·75백분위입니다. 기각 사례가 없어 승소 가능성이나 내 사건의 금액을 예측할 수 없습니다.</p>`;
  }
  function result() {
    const role = state.role[0];
    const checklist = [
      ['주요 날짜 정리', state.dates[0] === 'ready','사건 경과를 날짜 순서로 적고 추정한 날짜는 따로 표시하세요.'],
      ['보유 자료 분류', !state.files.includes('none'),'자료가 없다면 구두로 설명할 내용을 정리하세요.'],
      ['자료 출처 정리', state.origin[0] === 'ready' && !state.files.includes('none'),'각 자료를 언제, 누구에게서 받았는지 확인하세요.'],
      ['상담 목표 정리', state.goal[0] === 'ready','상담에서 가장 먼저 확인할 질문 한 가지를 적으세요.']
    ];
    const count = checklist.filter(([,ok])=>ok).length;
    const advice = {
      plaintiff:'확인한 사실과 추측을 구분하고, 기혼 사실을 알았다고 보는 근거를 정리하세요.',
      defendant:'받은 문서와 수령일을 확인하고, 상대방의 주장마다 동의하는 부분과 다른 부분을 구분하세요.',
      settle:'합의안에서 금액, 지급일, 연락 방식 중 조정이 필요한 부분을 표시하세요.'
    };
    const topic = role === 'plaintiff' && state.files.includes('none') ? 'evidence' : role;
    const cta = {plaintiff:'소송 준비 상담',defendant:'피고 대응 상담',settle:'합의 조건 상담',evidence:'증거 정리 상담'};
    return `<div class="check-result"><h2 tabindex="-1">상담 준비 ${count} / 4</h2>
      <progress max="4" value="${count}" aria-label="완료한 항목"></progress>
      <p>${advice[role]}</p><ul>${checklist.map(([name,ok,tip])=>`<li>${ok?'완료':'확인 필요'} · ${name}${ok?'':' — '+tip}</li>`).join('')}</ul>
      <h3>자료별 점검 사항</h3><ul>${state.files.map(key=>`<li>${evidence[key][1]}</li>`).join('')}</ul>
      ${amountSummary()}
      <div class="actions"><a class="wine" href="yuchaekmate_apply_consult#${topic}">${cta[topic]} 신청 →</a>
      <a href="yuchaekmate_pricing#estimate">비용 계산</a></div>
      <a class="guide-link" href="yuchaekmate_report#sample">서면 분석이 필요하다면 리포트 예시 보기 →</a></div>`;
  }
  function render(focus = true) {
    document.getElementById('steps').innerHTML = steps.map((title,i)=>
      `<span class="${i<=step?'filled':''}" ${i===step?'aria-current="step"':''}>0${i+1} ${title}</span>`).join('');
    const role = state.role?.[0];
    const dates = {plaintiff:'주요 사건의 날짜를 정리했나요?',defendant:'문서를 받은 날짜와 경과를 정리했나요?',settle:'합의를 제안받거나 논의한 날짜를 정리했나요?'};
    const ready = {ready:'정리했습니다',later:'아직입니다'};
    if (step === 0) questions.innerHTML = group('현재 어떤 상황이신가요?', 'role', roles)
      + '<p class="fine">연락처 없이 무료로 이용할 수 있습니다. 결과에서 필요한 준비 항목과 참고 금액을 안내합니다.</p>';
    if (step === 1) questions.innerHTML = group(dates[role], 'dates', ready)
      + group('문제가 된 관계의 형태는 무엇인가요?', 'sv', {contact:'연락·감정 교류',dates:'지속적인 만남',sexual:'성관계',cohab:'동거',unknown:'모름'})
      + group(role==='defendant'?'상대방이 기혼임을 알고 있었나요?':'교제 상대가 배우자의 기혼 사실을 알고 있었나요?', 'aw', {yes:'알고 있었음',no:'몰랐음',unknown:'모름'})
      + group('해당 부부의 자녀는 몇 명인가요?', 'ch', {none:'없음',one:'1명',multi:'2명 이상',unknown:'모름'});
    if (step === 2) questions.innerHTML = group('어떤 자료가 있나요? (중복 선택)', 'files',
      Object.fromEntries(Object.entries(evidence).map(([key,v])=>[key,v[0]])),true)
      + group('자료를 받은 경위를 정리했나요?', 'origin', ready)
      + group('상담에서 확인하고 싶은 질문을 정리했나요?', 'goal', ready);
    if (step === 2) toggleOrigin();
    if (step === 3) questions.innerHTML = result();
    back.hidden = step === 0;
    next.textContent = ['다음 단계 →','보유 자료 점검 →','점검 결과 보기 →','다시 시작'][step];
    if (focus) {
      questions.tabIndex = -1;
      questions.focus({preventScroll:true});
      document.getElementById('steps').scrollIntoView({block:'start'});
    }
  }
  function toggleOrigin() {
    const skipped = form.querySelector('[name=files][value=none]').checked;
    const field = form.querySelector('[name=origin]').closest('fieldset');
    field.disabled = field.hidden = skipped;
  }
  form.addEventListener('change', e => {
    if (e.target.name !== 'files') return;
    const files = [...form.querySelectorAll('[name=files]')];
    for (const el of files) {
      if (e.target.checked && (el.value === 'none') !== (e.target.value === 'none')) el.checked = false;
      el.setCustomValidity('');
    }
    toggleOrigin();
  });
  function remember() {
    const data = new FormData(form);
    for (const el of form.querySelectorAll('input')) state[el.name] = data.getAll(el.name);
  }
  back.onclick = () => { remember(); step--; render(); };
  form.onsubmit = e => {
    e.preventDefault();
    remember();
    if (step===2 && !state.files.length) {
      const first = form.querySelector('[name=files]');
      first.setCustomValidity('자료가 없으면 ‘아직 자료가 없습니다’를 선택하세요.');
      first.reportValidity();
      return;
    }
    if (step===0) window.trackSiteEvent?.('check_start');
    if (step===2) window.trackSiteEvent?.('check_complete');
    if (step===3) state = {};
    step = (step+1)%4;
    render();
  };
  if (Object.hasOwn(roles,location.hash.slice(1))) state.role=[location.hash.slice(1)];
  render(false);
})();
