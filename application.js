// 접수 원본은 Firestore에 한 번 저장한다. 이메일은 접수 후의 보조 알림이다.
(() => {
  const active = new WeakSet();

  function notify(form, message, error = false) {
    let note = form.querySelector('.receipt-note');
    if (!note) {
      note = document.createElement('div');
      note.className = 'receipt-note';
      note.setAttribute('role', 'status');
      note.style.cssText = 'padding:14px 16px;background:#fff7eb;color:#381d22;font-size:14px;line-height:1.6;word-break:keep-all;border:1px solid #bb9965';
      if (form.matches('.consult-bar')) {
        note.style.cssText += ';position:absolute;bottom:100%;left:50%;transform:translateX(-50%);width:min(450px,94vw)';
      }
      form.append(note);
    }
    note.hidden = !message;
    note.textContent = message;
    if (error && !form.matches('.consult-bar')) note.scrollIntoView({block:'nearest'});
  }

  function track(name) {
    try { (window.logLandingEvent || window.trackSiteEvent)?.(name); } catch {}
  }

  window.saveApplication = async function(form, collection, data, onDone, email) {
    if (active.has(form)) return;
    const button = form.querySelector('button[type=submit]');
    const label = button.textContent;
    const controls = [...form.elements].filter(el => !el.disabled);
    active.add(form);
    controls.forEach(el => el.disabled = true);
    form.setAttribute('aria-busy', 'true');
    button.textContent = '접수 확인 중…';
    notify(form, '');
    track('form_attempt');
    // 지연 중인 쓰기는 나중에 성공할 수 있으므로 두 번째 쓰기를 만들지 않는다.
    const slow = setTimeout(() => {
      notify(form, '저장 확인이 늦어지고 있습니다. 이 창을 유지하고 연결을 확인해 주세요. 전화 문의 050-5674-6192');
      track('form_delayed');
    }, 8000);
    let receipt;
    try {
      if (!window.__fbReady || !window.__db || navigator.onLine === false) throw new Error('offline');
      const ref = await window.__add(window.__col(window.__db, collection), data);
      if (!ref?.id) throw new Error('unconfirmed');
      receipt = ref.id.slice(0, 10);
    } catch {
      track('form_error');
      notify(form, '접수를 확인하지 못했습니다. 입력 내용은 그대로입니다. 연결을 확인한 뒤 다시 신청하거나 050-5674-6192로 연락해 주세요.', true);
      return;
    } finally {
      clearTimeout(slow);
      controls.forEach(el => el.disabled = false);
      form.removeAttribute('aria-busy');
      button.textContent = label;
      active.delete(form);
    }
    track('form_submit');
    const overlay = document.querySelector('#success-overlay h3');
    if (overlay) {
      let ref = document.getElementById('receipt-number');
      if (!ref) {
        ref = document.createElement('p');
        ref.id = 'receipt-number';
        overlay.after(ref);
      }
      ref.textContent = '접수번호 ' + receipt;
    } else {
      notify(form, '상담 신청 완료 · 접수번호 ' + receipt);
      form.addEventListener('input', () => notify(form, ''), {once:true});
    }
    onDone();
    try {
      if (window.emailjs) await email();
      else track('notification_error');
    } catch { track('notification_error'); }
  };
})();
