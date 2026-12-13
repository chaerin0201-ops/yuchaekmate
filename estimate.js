(() => {
  const form = document.querySelector('#estimate form');
  const count = form.querySelector('select');
  const full = form.elements.full;
  const link = form.querySelector('a');
  const extras = form.querySelector('.fine');
  const fees = [...form.querySelectorAll('[type=checkbox]')];
  function update() {
    const selected = fees.filter(el => el.checked);
    const total = selected.reduce((sum,el)=>sum+Number(el.value)*(el.name==='court'?Number(count.value):1),0);
    count.disabled = !form.elements.court.checked;
    const from = selected.some(el => ['writing','settle','criminal'].includes(el.name));
    form.querySelector('output').textContent = total ? '기본 비용 ' + total.toLocaleString('ko-KR')+'만 원'+(from?'부터':'') : '업무를 선택해 주세요';
    const notes = [];
    if (full.checked) notes.push('1심 착수금 기준입니다. 원고는 인정 위자료, 피고는 방어·감액액의 5%가 성공보수로 별도 부과됩니다. 형사 대응은 별도 견적입니다.');
    if (form.elements.settle.checked) notes.push('합의금액의 10%가 성과보수로 별도 부과됩니다.');
    notes.push('공개 요금 기준의 참고액입니다. 업무 중복 여부와 추가 비용은 상담에서 확인합니다.');
    extras.textContent = notes.join(' ');
    link.hidden = !total;
    const keys = selected.map(el=>el.name);
    if (keys.includes('court')) keys.push('n'+count.value);
    link.href = 'yuchaekmate_apply_consult#'+keys.join(',');
  }
  form.onchange = e => {
    if (e.target === full && full.checked) {
      for (const el of fees) if (el!==full) el.checked=false;
    } else if (e.target !== full) full.checked=false;
    window.trackSiteEvent?.('quote_open');
    update();
  };
  link.onclick = () => window.trackSiteEvent?.('quote_consult');
  window.addEventListener('pageshow',update);
  update();
})();
