(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const fee = { member: 80000, guest: 110000 };
  const groupName = { member: '회원', guest: '비회원' };
  const labels = { pending: '입금 대기', paid: '납부 완료', cancelled: '신청 취소' };
  const won = value => new Intl.NumberFormat('ko-KR').format(value) + '원';
  let rows;
  let selected;
  const demoId = 'DEMO-104';
  const panels = ['participant', 'office'];
  function fixtures() {
    return [
      { id:'DEMO-101', name:'이서준', team:'가상 데이터연구실', group:'member', fee:80000, status:'paid', matchingTransfer:false },
      { id:'DEMO-102', name:'박서윤', team:'가상 응용연구팀', group:'guest', fee:110000, status:'pending', matchingTransfer:true },
      { id:'DEMO-103', name:'정유진', team:'가상 융합연구소', group:'member', fee:80000, status:'cancelled', matchingTransfer:false }
    ];
  }
  const own = () => rows.find(row => row.id === demoId);
  function show(mode, focus = true) {
    if (!panels.includes(mode)) return;
    panels.forEach(name => { $(name).hidden = name !== mode; });
    document.querySelectorAll('.modes [data-mode]').forEach(button => {
      if (button.dataset.mode === mode) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    if (focus) $(mode + '-title').focus();
  }

  function addRegistration() {
    if (own()) return false;
    rows.unshift({ id:demoId, name:'김하늘', team:'가상연구기관', group:selected, fee:fee[selected], status:'pending', matchingTransfer:true });
    return true;
  }
  function node(tag, txt, className) {
    const el = document.createElement(tag);
    el.textContent = txt;
    if (className) el.className = className;
    return el;
  }
  function render() {
    const receipt = own();
    const paid = rows.filter(row => row.status === 'paid');
    $('fee').textContent = won(fee[selected]);
    $('type-field').disabled = Boolean(receipt);
    $('register').disabled = Boolean(receipt);
    $('receipt').hidden = !receipt;
    $('load-sample').disabled = Boolean(receipt);
    $('total').textContent = rows.length + '명';
    $('paid').textContent = paid.length + '명';
    $('pending').textContent = rows.filter(row => row.status === 'pending').length + '명';
    $('amount').textContent = won(paid.reduce((total, row) => total + row.fee, 0));
    $('download').disabled = paid.length === 0;
    $('records').replaceChildren();
    const filter = $('status-filter').value;
    const visible = rows.filter(row => filter === 'all' || row.status === filter);
    $('empty').hidden = visible.length > 0;
    if (receipt) {
      $('receipt-title').textContent = receipt.status === 'paid' ? '납부 확인 완료' : '신청 완료 · 입금 대기';
      $('receipt-copy').textContent = receipt.id + ' · ' + groupName[receipt.group] + ' · ' + won(receipt.fee);
    }
    for (const entry of visible) {
      const row = document.createElement('div');
      row.className = 'record';
      const who = document.createElement('div');
      who.append(node('strong',entry.name),node('small',entry.id+' · '+entry.team));
      const price = node('span',groupName[entry.group]+' · '+won(entry.fee));
      const badge = node('span',labels[entry.status],'badge'+(entry.status === 'paid'?' done':entry.status === 'cancelled'?' cancelled':''));
      row.append(who,price,badge);
      if (entry.status === 'pending' && entry.matchingTransfer) {
        const action = document.createElement('div');
        const button = node('button','입금 확인','secondary');
        button.type = 'button';
        button.setAttribute('aria-label',entry.id+' 입금 확인');
        button.addEventListener('click', () => {
          if (entry.status !== 'pending' || !entry.matchingTransfer) return;
          entry.status = 'paid';
          render();
          $('status').textContent = entry.id+' 납부 완료. 불일치 내역은 그대로 보류 중입니다.';
          $('status').focus();
        });
        action.append(node('small','등록번호·금액 일치','bank-note'),button);
        row.append(action);
      }
      $('records').append(row);
    }
  }
  function reset() {
    rows = fixtures();
    selected = 'member';
    document.querySelector('input[value="member"]').checked = true;
    $('status-filter').value = 'all';
    $('exception-details').open = false;
    $('status').textContent = '';
    render();
  }
  document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => show(button.dataset.mode)));
  document.querySelectorAll('[data-track]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-track]').forEach(candidate => {
      const active = candidate === button;
      candidate.setAttribute('aria-pressed',String(active));
      $('track-'+candidate.dataset.track).hidden = !active;
    });
  }));
  document.querySelectorAll('input[name="group"]').forEach(radio => radio.addEventListener('change', () => {
    if (radio.checked && !own()) { selected = radio.value; render(); }
  }));
  $('register').addEventListener('click', () => { if (addRegistration()) { render(); $('receipt-title').focus(); } });
  $('load-sample').addEventListener('click', () => {
    if (!addRegistration()) return;
    $('status-filter').value = 'all';
    render();
    $('status').textContent = '샘플 신청 '+demoId+'을 불러왔습니다.';
    $('records').querySelector('button')?.focus();
  });
  $('status-filter').addEventListener('change', render);
  $('reset').addEventListener('click', () => { reset(); show('participant'); });
  $('download').addEventListener('click', () => {
    const paid = rows.filter(row => row.status === 'paid');
    if (!paid.length) return;
    const data = [
      ['등록번호','참가자명','등록 구분','납부 상태','납부액(원)'],
      ...paid.map(entry => [entry.id,entry.name,groupName[entry.group],labels.paid,entry.fee])
    ];
    try {
      const bytes = window.WYDemoXlsx.create(data);
      const url = URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
      const a = document.createElement('a');
      a.href = url; a.download = '학술대회-데모-납부자명단.xlsx';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url),2000);
      $('status').textContent = '확인된 납부자 '+paid.length+'명만 엑셀로 내보냈습니다.';
    } catch {
      $('status').textContent = '엑셀 파일을 만들지 못했습니다. 다시 시도해 주세요.';
    }
  });
  reset();
})();
