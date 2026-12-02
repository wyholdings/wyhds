(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const fee = { member: 80000, guest: 110000 };
  const groupName = { member: '회원', guest: '비회원' };
  const won = value => new Intl.NumberFormat('ko-KR').format(value) + '원';
  const panels = ['participant', 'office'];
  let registration = null;
  let selected = 'member';

  function show(mode, focus = true) {
    if (!panels.includes(mode)) return;
    panels.forEach(name => { $(name).hidden = name !== mode; });
    document.querySelectorAll('.modes [data-mode]').forEach(button => {
      if (button.dataset.mode === mode) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    if (focus) $(mode + '-title').focus();
  }

  function addRegistration(group) {
    if (registration) return false;
    registration = { id: 'DEMO-001', name: '김하늘', group, fee: fee[group], paid: false };
    selected = group;
    return true;
  }

  function render() {
    $('fee').textContent = won(fee[selected]);
    $('type-field').disabled = Boolean(registration);
    $('register').disabled = Boolean(registration);
    $('receipt').hidden = !registration;
    $('load-sample').disabled = Boolean(registration);
    $('total').textContent = registration ? '1명' : '0명';
    $('paid').textContent = registration?.paid ? '1명' : '0명';
    $('amount').textContent = won(registration?.paid ? registration.fee : 0);
    $('download').disabled = !registration?.paid;
    $('records').replaceChildren();
    const paidOnly = $('paid-only').checked;
    const visible = registration && (!paidOnly || registration.paid);
    $('empty').hidden = Boolean(visible);
    $('empty').textContent = paidOnly ? '납부 완료한 신청자가 아직 없습니다.' : '참가자 체험에서 신청하거나 샘플 신청을 불러오세요.';
    if (!registration) return;
    $('receipt-title').textContent = registration.paid ? '납부 확인 완료' : '신청 완료 · 입금 대기';
    $('receipt-copy').textContent = registration.id + ' · ' + groupName[registration.group] + ' · ' + won(registration.fee);
    if (!visible) return;
    const row = document.createElement('div');
    row.className = 'record';
    const who = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = registration.name;
    const id = document.createElement('small');
    id.textContent = registration.id;
    who.append(name, id);
    const price = document.createElement('span');
    price.textContent = groupName[registration.group] + ' · ' + won(registration.fee);
    const badge = document.createElement('span');
    badge.className = registration.paid ? 'badge done' : 'badge';
    badge.textContent = registration.paid ? '납부 완료' : '입금 대기';
    row.append(who, price, badge);
    if (!registration.paid) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = '입금 확인';
      button.addEventListener('click', () => {
        if (registration.paid) return;
        registration.paid = true;
        render();
        $('status').textContent = 'DEMO-001의 납부가 확인됐습니다. 미확인 입금 1건은 그대로 보류 중입니다.';
        $('download').focus();
      });
      row.append(button);
    }
    $('records').append(row);
  }

  document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => show(button.dataset.mode));
  });
  document.querySelectorAll('input[name="group"]').forEach(radio => {
    radio.addEventListener('change', () => { if (radio.checked && !registration) { selected = radio.value; render(); } });
  });
  $('register').addEventListener('click', () => {
    if (addRegistration(selected)) { render(); $('receipt-title').focus(); }
  });
  $('load-sample').addEventListener('click', () => {
    if (addRegistration(selected)) {
      $('paid-only').checked = false;
      render();
      $('status').textContent = '샘플 신청 1건을 불러왔습니다.';
      $('records').querySelector('button')?.focus();
    }
  });
  $('paid-only').addEventListener('change', render);
  $('reset').addEventListener('click', () => {
    registration = null;
    selected = 'member';
    document.querySelector('input[value="member"]').checked = true;
    $('paid-only').checked = false;
    $('status').textContent = '';
    render();
    show('participant');
  });
  $('download').addEventListener('click', () => {
    if (!registration?.paid) return;
    const rows = [
      ['등록번호', '참가자명', '등록 구분', '납부 상태', '납부액(원)'],
      [registration.id, registration.name, groupName[registration.group], '납부 완료', registration.fee]
    ];
    try {
      const bytes = window.WYDemoXlsx.create(rows);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const a = document.createElement('a');
      a.href = url; a.download = '학술대회-데모-납부자명단.xlsx';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      $('status').textContent = '확인된 납부자 1명만 엑셀로 내보냈습니다.';
    } catch {
      $('status').textContent = '엑셀 파일을 만들지 못했습니다. 다시 시도해 주세요.';
    }
  });
  render();
})();
