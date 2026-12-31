// BTworld 정보 사이트. 데이터는 data.js의 window.BT(tools/make_site.js가 게임 데이터에서 만듦).
(function () {
  const D = window.BT;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => (n === null || n === undefined || n === '' ? '-' : Number(n).toLocaleString('ko-KR'));
  const GRADES = ['일반', '고급', '희귀', '영웅', '전설'];
  const gcls = (g) => 'g' + (GRADES.indexOf(g) + 1);
  const range = (a, b) => (a === b ? num(a) : `${num(a)}~${num(b)}`);

  const itemById = Object.fromEntries(D.items.map((i) => [i.id, i]));
  const monById = Object.fromEntries(D.monsters.map((m) => [m.id, m]));
  const mapById = Object.fromEntries(D.maps.map((m) => [m.id, m]));
  const skillById = Object.fromEntries(D.skills.map((s) => [s.id, s]));
  const slotName = Object.fromEntries(D.slots.map((s) => [s.id, s.name]));
  const itemName = (id) => (itemById[id] ? itemById[id].grades[0].name : id);
  const stageLevel = (st) => (st ? `${(st - 1) * 10 + 1}렙` : '-');
  const stageRange = (st) => `${(st - 1) * 10 + 1}~${st * 10}렙`;
  const questOf = (id) => D.quests.find((q) => q.id === id);

  // 아이템이 나오는 곳
  const sources = {};
  for (const m of D.monsters) for (const d of m.drops) (sources[d.item] = sources[d.item] || []).push({ kind: 'monster', m, rate: d.rate });
  for (const b of D.bosses) if (b.reward) for (const d of b.reward.drops) (sources[d.item] = sources[d.item] || []).push({ kind: 'boss', m: b, rate: d.rate });
  for (const r of D.raids || []) for (const d of r.raidReward.drops) (sources[d.item] = sources[d.item] || []).push({ kind: 'raid', m: r, rate: d.rate });

  // ---------- 공통 조각 ----------
  const statText = (s) => {
    const out = [];
    if (s.물리공격최대) out.push(['물리공격', range(s.물리공격최소, s.물리공격최대)]);
    if (s.마법공격최대) out.push(['마법공격', range(s.마법공격최소, s.마법공격최대)]);
    if (s.공격거리) out.push(['공격거리', s.공격거리]);
    if (s.물리방어) out.push(['물리방어', s.물리방어]);
    if (s.마법방어) out.push(['마법방어', s.마법방어]);
    if (s.체력) out.push(['체력', s.체력]); // 벨트(U105)
    if (s.마력) out.push(['마력', s.마력]);
    return out;
  };
  const kv = (pairs) => `<div class="kv">${pairs.map(([k, v]) => `<div><span>${esc(k)}</span><b>${v}</b></div>`).join('')}</div>`;
  const table = (head, rows, numCols = []) => `<div class="tbl-wrap"><table><thead><tr>${head.map((h, i) => `<th${numCols.includes(i) ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${numCols.includes(i) ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const gradeBar = (rates, withLegend = true) => {
    const parts = [];
    let rest = 100;
    for (const g of ['고급', '희귀', '영웅', '전설']) if (rates[g]) { parts.push([g, rates[g]]); rest -= rates[g]; }
    if (rest > 0) parts.unshift(['일반', rest]);
    const bar = `<div class="bar">${parts.map(([g, r]) => `<i style="width:${r}%;background:${D.grades[g]}" title="${g} ${r}%"></i>`).join('')}</div>`;
    const legend = withLegend ? `<div class="legend">${parts.map(([g, r]) => `<span><span class="dot" style="background:${D.grades[g]}"></span>${g} ${r}%</span>`).join('')}</div>` : '';
    return bar + legend;
  };
  const icon = (src, big) => `<div class="ico${big ? ' big' : ''}">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ''}</div>`;

  // ---------- 상세 창 ----------
  const modal = $('modal');
  const openModal = (html) => {
    $('modal-body').innerHTML = html;
    modal.hidden = false;
    modal.querySelector('.modal-box').scrollTop = 0;
    document.body.style.overflow = 'hidden';
  };
  const closeModal = () => { modal.hidden = true; document.body.style.overflow = ''; };
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('.modal-x')) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open]');
    if (!t) return;
    const [kind, id] = t.dataset.open.split(':');
    if (kind === 'item') openModal(itemDetail(itemById[id]));
    else if (kind === 'mon') openModal(monDetail(monById[id]));
    else if (kind === 'boss') openModal(bossDetail(D.bosses.find((b) => b.id === id)));
    else if (kind === 'raid') openModal(bossDetail(D.raids.find((b) => b.id === id)));
    else if (kind === 'skill') openModal(skillDetail(skillById[id]));
  });

  const itemDetail = (it) => {
    const opts = [...new Set(it.grades.flatMap((g) => Object.keys(g.options)))];
    const withOpt = it.grades.filter((g) => Object.keys(g.options).length);
    const src = (sources[it.id] || []).map((s) => s.kind === 'monster'
      ? `<li><a href="#" data-open="mon:${s.m.id}">${esc(s.m.name)}</a> <span class="small">(${esc((mapById[s.m.map] || {}).name || '')}, ${s.rate}%)</span></li>`
      : s.kind === 'raid' ? `<li>보스레이드 <a href="#" data-open="raid:${s.m.id}">${esc(s.m.name)}</a> <span class="small">(성공 보상 ${s.rate}%, 전설까지)</span></li>`
      : `<li>월드보스 <a href="#" data-open="boss:${s.m.id}">${esc(s.m.name)}</a> <span class="small">(참여 보상 ${s.rate}%)</span></li>`).join('');
    return `<div class="dhead">${icon(it.icon, true).replace('ico big', 'ico')}<div><h3>${esc(it.grades[0].name)}</h3>
      <div class="tags"><span class="tag">${esc(slotName[it.slot] || it.slot)}</span>${it.hands ? `<span class="tag">${esc(it.hands)}</span>` : ''}<span class="tag">필요 ${stageLevel(it.stage)}</span></div></div></div>
      <div class="dsec"><h4>등급별 기본 능력치</h4>${table(['등급', '이름', '능력치', '추가 옵션', '판매가'], it.grades.map((g) => [
        `<span class="${gcls(g.grade)}">${g.grade}</span>`, `<span class="${gcls(g.grade)}">${esc(g.name)}</span>`,
        statText(g.stats).map(([k, v]) => `${k} ${v}`).concat(g.special ? [`특수: ${esc(g.special)} 면역`] : []).join('<br>') || '-', `${D.optionCounts[g.grade] || 0}개`, num(g.price) + ' 금화']), [4])}</div>
      ${opts.length ? `<div class="dsec"><h4>추가 옵션 최대 값</h4>${table(['옵션', ...withOpt.map((g) => `<span class="${gcls(g.grade)}">${g.grade}</span>`)],
        opts.map((o) => [esc(o), ...withOpt.map((g) => (g.options[o] ? ((D.decimalOptions || []).includes(o) ? `${(g.options[o] / 10).toFixed(1)}%` : num(g.options[o])) : '-'))]), withOpt.map((_, i) => i + 1))}
        <p class="small">아이템을 얻을 때 등급의 개수만큼, 위 옵션 중에서 겹치지 않게 골라 붙습니다. 값은 1(% 옵션은 0.1%)부터 그 등급의 최대 값 사이입니다. 전설은 월드보스에서만 나옵니다(벨트, 목걸이, 반지는 보스레이드에서 전설까지).</p></div>` : ''}
      <div class="dsec"><h4>나오는 곳</h4>${src ? `<ul class="plain">${src}</ul>` : '<p class="small">월드보스 공헌도 보상(1~5위 전설)</p>'}</div>`;
  };

  const skillNames = (ids) => ids.map((id) => (skillById[id] ? skillById[id].name : id)).join(', ');
  const dropList = (drops) => drops.map((d) => `<a href="#" data-open="item:${d.item}">${esc(itemName(d.item))}</a> ${d.rate}%`).join('<br>');

  const monDetail = (m) => `<div class="dhead">${icon(m.icon).replace('"ico"', '"ico"')}<div><h3>${esc(m.name)}</h3>
      <div class="tags"><span class="tag">Lv ${range(m.level, m.maxLevel)}</span><span class="tag">${esc((mapById[m.map] || {}).name || '')}</span>${m.aggro ? '<span class="tag red">선공</span>' : '<span class="tag">비선공</span>'}</div></div></div>
    <div class="dsec"><h4>능력치 (Lv ${m.level} 기준)</h4>${kv([
      ['체력', num(m.hp)], ['물리공격', range(m.physMin, m.physMax)], ['마법공격', m.magicMax ? range(m.magicMin, m.magicMax) : '-'],
      ['물리방어', num(m.def)], ['마법방어', num(m.mdef)], ['마력', m.mp ? `${num(m.mp)} (턴마다 +${m.mpRegen})` : '-'],
      ['공격속도', num(m.speed)], ['시전속도', num(m.cast)], ['공격거리', num(m.range)], ['이동속도', num(m.move)],
      ...(m.crit || []).map(([k, v]) => [k, num(v)]),
      ['발견거리', range(m.findMin, m.findMax)], ['스킬', m.skills.length ? esc(skillNames(m.skills)) : '-']])}</div>
    <div class="dsec"><h4>보상</h4>${kv([['경험치', num(m.exp)], ['금화', `${num(m.gold)}~${num(Math.round(m.gold * D.goldMaxRate))}`]])}</div>
    <div class="dsec"><h4>드롭</h4>${m.drops.length ? `<p style="margin:0 0 8px">${dropList(m.drops)}</p>` : '<p class="small">없음</p>'}
      <div class="small">아이템이 나왔을 때의 등급 확률</div>${gradeBar(m.gradeRates)}</div>
    <p class="small">레벨이 기본(${m.level})보다 높으면 체력, 공격력, 방어력, 경험치, 금화가 레벨 성장 계수만큼 늘어납니다(몬스터 탭 아래 표).</p>`;

  const raidRewardHtml = (r) => `<div class="dsec"><h4>성공 보상(끝까지 연결된 사람 모두, 각자)</h4>${kv([['경험치', num(r.exp)], ['금화', num(r.gold)]])}
    <p style="margin:10px 0 6px">${dropList(r.drops)}</p><div class="small">장비 등급 확률(전설 포함)</div>${gradeBar(r.gradeRates)}
    <p class="small" style="margin:8px 0 0">${r.scrollTier}등급 옵션변경서 ${[['blue', '희귀'], ['purple', '영웅'], ['yellow', '전설']].filter(([c]) => r.scrolls[c]).map(([c, n]) => `${n} ${r.scrolls[c]}장`).join(', ')}</p></div>`;

  const bossDetail = (b) => {
    const r = b.reward;
    return `<div class="dhead">${icon(b.icon)}<div><h3>${esc(b.name)}</h3>
      <div class="tags"><span class="tag">Lv ${b.level}</span><span class="tag">${b.raidReward ? '레이드보스' : '월드보스'}</span><span class="tag">입장 ${b.raidReward ? `${(b.stage - 1) * 10}렙 퀘스트` : stageRange(b.stage)}</span></div></div></div>
      <div class="dsec"><h4>능력치</h4>${kv([
        ['체력', num(b.hp)], ['물리공격', range(b.physMin, b.physMax)], ['마법공격', b.magicMax ? range(b.magicMin, b.magicMax) : '-'],
        ['물리방어', num(b.def)], ['마법방어', num(b.mdef)], ['공격속도', num(b.speed)], ['공격거리', num(b.range)], ['이동속도', num(b.move)],
        ...(b.crit || []).map(([k, v]) => [k, num(v)]),
        ['전투시작거리', num(b.startDistance)], ['턴수', num(b.turns)], ['스킬', b.skills.length ? esc(skillNames(b.skills)) : '-']])}</div>
      ${r ? `<div class="dsec"><h4>참여 보상</h4>${kv([['경험치', num(r.exp)], ['금화', num(r.gold)]])}
        <p style="margin:10px 0 6px">${dropList(r.drops)}</p><div class="small">장비 등급 확률</div>${gradeBar(r.gradeRates)}</div>` : ''}
      ${b.raidReward ? raidRewardHtml(b.raidReward) : ''}`;
  };

  const skillKind = { buff: '버프', magic: '공격마법', survive: '생존마법', special: '특수스킬' }; // U98 분류(2026-12-11)
  const REL = { 맞으면: '맞으면', 공격하면: '공격하면', 자리이동: '전진·후퇴하면' };
  const skillEffect = (s) => {
    if (s.interrupt) return `${skillEffect({ ...s, interrupt: false })}. 먼저 나가면 상대의 그 턴 행동이 나가지 않음(무효화)`;
    if ((s.release || []).length) return `${skillEffect({ ...s, release: null })} (${s.release.map((r) => (r === '해제물약' ? '디버프해제물약으로 풀림' : `${REL[r] || r} 풀림`)).join(', ')})`;
    if (s.all) return `파티 모두에게: ${skillEffect({ ...s, all: false })}`;
    if (s.kind === 'magic' && s.dot) return `${s.duration}턴 동안 턴이 끝날 때마다 마법공격 x ${s.power} x ${D.magicCoef}, 공격거리 ${s.range}`;
    if (s.kind === 'magic') return `공격 = 마법공격 x ${s.power} x ${D.magicCoef}, 공격거리 ${s.range}`;
    if (s.effect === '돌격') return `거리 ${s.minDistance} 이상에서 거리 ${s.targetDistance}까지 달려가 물리 공격 1회(치명 ${s.critRate}%, 치명피해 +${s.critDmgUp}%)`;
    if (s.effect === '체력회복') return `체력 ${s.amount} 회복`;
    if (s.effect === '턴마다체력회복') return `${s.duration}턴 동안 턴마다 체력 ${s.amount} 회복`;
    if (s.effect === '턴마다마력회복') return `${s.duration}턴 동안 턴마다 마력 ${s.amount} 회복${s.useBelow ? ` (마력 ${s.useBelow}% 미만일 때 씀)` : ''}`;
    if (s.effect === '강화') return `${s.duration}턴 동안 ${s.stat} +${s.amount}`;
    return s.effect || '';
  };
  const skillDetail = (s) => `<div class="dhead">${icon(s.icon)}<div><h3>${esc(s.name)}</h3><div class="tags"><span class="tag">${skillKind[s.kind] || s.kind}</span></div></div></div>
    <div class="dsec"><h4>효과</h4><p style="margin:0">${esc(skillEffect(s))}</p></div>
    <div class="dsec"><h4>사용</h4>${kv([['마력소모', num(s.mp)], ['쿨타임', `${s.cooldown}턴`], ['시전속도', `+${s.castSpeed}`]])}</div>
    <div class="dsec"><h4>필요 장비(${s.needSets.length > 1 ? '아래 세트 중 하나를 ' : ''}모두 입어야 함, 등급 무관)</h4>${s.needSets.map((n) => `<p style="margin:0 0 6px"><b>${esc(n.name)}</b>: ${n.items.map((id) => `<a href="#" data-open="item:${id}">${esc(itemName(id))}</a>`).join(', ')}</p>`).join('')}</div>`;

  // ---------- 페이지 ----------
  const pages = {};
  const state = { slot: 'all', stage: 'all', q: '', map: 'all', mq: '', guide: null };

  pages.home = () => {
    const latest = D.notes[0];
    return `<section class="hero">
      <div class="hero-art"><img src="${esc(D.hero)}" alt="BTworld 캐릭터"></div>
      <div><span class="badge">클로즈테스트 v${esc(D.version)}</span>
        <h1>BTworld</h1>
        <p>바탕화면에 도트 캐릭터를 띄워 두고 키우는 방치형 RPG입니다. 일하는 동안 캐릭터가 사냥하고, 모두 함께 월드보스를 잡습니다.</p>
        <blockquote class="story"><span class="story-title">-스토리 요약-</span>평화로운 BT월드에 갑자기 나타난 변태마법사… 그로인해 날뛰기 시작하는 동물들 때문에 사람들은 공포에 떨기 시작했다. 그때 한 소년이 나타나 정리하기 시작하는데… 과연 소년은 어디까지 성장할 것인가</blockquote>
        <div class="dl"><a class="btn" href="${esc(D.download)}">⬇ 다운로드 (${esc(D.exeName)})</a><a class="btn ghost" href="${esc(D.releases)}">이전 버전</a></div>
        <p class="small" style="margin:10px 0 0">Windows 10/11 · 설치 없이 바로 실행 · 약 110MB</p></div>
    </section>
    <div class="stats">
      <div class="stat"><b>${D.maxLevel}</b><span>최대 레벨</span></div>
      <div class="stat"><b>${D.maps.length}</b><span>사냥터</span></div>
      <div class="stat"><b>${D.monsters.length}</b><span>몬스터</span></div>
      <div class="stat"><b>${D.bosses.length}</b><span>월드보스</span></div>
      <div class="stat"><b>${(D.raids || []).length}</b><span>레이드보스</span></div>
    </div>
    <div class="cols">
      <div class="panel"><h3>처음 실행할 때</h3>
        <ol class="steps"><li>받은 exe를 원하는 폴더에 두고 두 번 클릭합니다.</li>
        <li>"Windows의 PC 보호" 창이 뜨면 <b>추가 정보</b> → <b>실행</b>을 누릅니다(서명하지 않은 프로그램이라 뜨는 창입니다).</li>
        <li>바탕화면에 캐릭터가 나타납니다. 캐릭터를 <b>우클릭</b>하면 메뉴가 열립니다.</li>
        <li>월드보스와 퀘스트는 아이디를 등록해야 하고 인터넷이 필요합니다. 혼자 사냥은 인터넷 없이 됩니다.</li>
        <li>메뉴 창이 비어 보이면 <b>캐릭터 우클릭 → 도움말 → 그래픽 가속 끄기</b>를 누릅니다(오래된 컴퓨터).</li></ol></div>
      <div class="panel"><h3>최근 업데이트</h3>${latest ? `<div class="note-item" style="margin:0"><div class="d">${esc(latest.date)}</div><h3>${esc(latest.title)}</h3><ul class="plain">${latest.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}
        <p style="margin:10px 0 0"><a href="#notes">업데이트 내역 전체 보기 →</a></p></div>
    </div>`;
  };

  pages.guide = () => {
    const tab = state.guide || D.guide[0].id;
    const g = D.guide.find((x) => x.id === tab) || D.guide[0];
    return `<h2>게임 가이드</h2><p class="sub">게임 안 도움말과 같은 내용입니다.</p>
      <div class="chips guide-tabs">${D.guide.map((x) => `<button class="chip-btn${x.id === g.id ? ' on' : ''}" data-guide="${x.id}">${esc(x.title)}</button>`).join('')}</div>
      <div class="panel guide">${g.html}</div>`;
  };

  pages.items = () => {
    const stages = [...new Set(D.items.map((i) => i.stage).filter(Boolean))].sort((a, b) => a - b);
    const q = state.q.trim();
    const list = D.items.filter((i) => (state.slot === 'all' || i.slot === state.slot) && (state.stage === 'all' || String(i.stage) === state.stage)
      && (!q || i.grades.some((g) => g.name.includes(q))));
    return `<h2>장비</h2><p class="sub">장비 ${D.items.length}종. 누르면 등급별 능력치, 옵션, 나오는 곳을 봅니다.</p>
      <div class="filters">
        <div class="chips">${[['all', '전체'], ...D.slots.map((s) => [s.id, s.name])].map(([id, n]) => `<button class="chip-btn${state.slot === id ? ' on' : ''}" data-slot="${id}">${n}</button>`).join('')}</div>
        <span class="sep"></span>
        <div class="chips">${[['all', '모든 레벨'], ...stages.map((s) => [String(s), stageLevel(s)])].map(([id, n]) => `<button class="chip-btn${state.stage === id ? ' on' : ''}" data-stage="${id}">${n}</button>`).join('')}</div>
        <input class="search" id="q" type="search" placeholder="이름 검색" value="${esc(state.q)}">
      </div>
      <div class="grid">${list.map((i) => {
        const top = i.grades[i.grades.length - 1];
        return `<button class="card" data-open="item:${i.id}">${icon(i.icon)}<div><div class="t">${esc(i.grades[0].name)}</div>
          <div class="m">${statText(i.grades[0].stats).map(([k, v]) => `${k} ${v}`).join(' · ')}</div>
          <div class="tags"><span class="tag">${esc(slotName[i.slot])}</span>${i.hands ? `<span class="tag">${esc(i.hands)}</span>` : ''}<span class="tag">${stageLevel(i.stage)}</span><span class="tag ${gcls(top.grade)}">${top.grade}까지</span></div></div></button>`;
      }).join('') || '<p class="small">맞는 장비가 없습니다.</p>'}</div>`;
  };

  pages.monsters = () => {
    const q = state.mq.trim();
    const list = D.monsters.filter((m) => (state.map === 'all' || m.map === state.map) && (!q || m.name.includes(q)));
    const g = D.growth;
    return `<h2>몬스터</h2><p class="sub">필드 몬스터 ${D.monsters.length}종. 누르면 능력치와 드롭을 봅니다.</p>
      <div class="filters"><div class="chips">${[['all', '전체'], ...D.maps.map((m) => [m.id, m.name])].map(([id, n]) => `<button class="chip-btn${state.map === id ? ' on' : ''}" data-map="${id}">${esc(n)}</button>`).join('')}</div>
        <input class="search" id="mq" type="search" placeholder="이름 검색" value="${esc(state.mq)}"></div>
      <div class="grid">${list.map((m) => `<button class="card" data-open="mon:${m.id}">${icon(m.icon, true)}<div><div class="t">${esc(m.name)}</div>
        <div class="m">Lv ${range(m.level, m.maxLevel)} · 체력 ${num(m.hp)} · 공격 ${m.magicMax ? `마법 ${range(m.magicMin, m.magicMax)}` : range(m.physMin, m.physMax)}</div>
        <div class="tags"><span class="tag">${esc((mapById[m.map] || {}).name)}</span>${m.aggro ? '<span class="tag red">선공</span>' : ''}${m.skills.length ? `<span class="tag">${esc(skillNames(m.skills))}</span>` : ''}</div></div></button>`).join('') || '<p class="small">맞는 몬스터가 없습니다.</p>'}</div>
      <div class="panel" style="margin-top:20px"><h3>레벨 성장 계수</h3><p class="small" style="margin-top:0">몬스터는 기본 레벨 ~ 최대 레벨 사이에서 레벨이 정해집니다. 기본보다 높은 만큼 아래 배율을 곱합니다. 금화는 표의 값 ~ ${D.goldMaxRate}배 사이에서 나옵니다.</p>
        ${table(['기본보다', '공격력', '방어력', '체력', '마력', '경험치', '금화'], Object.keys(g).map((k) => [`+${k}렙`, g[k].공격력, g[k].물리방어, g[k].체력, g[k].마력, g[k].경험치, g[k].금화].map((v, i) => (i ? `x${v}` : v))), [1, 2, 3, 4, 5, 6])}</div>`;
  };

  pages.maps = () => `<h2>사냥터</h2><p class="sub">사냥터는 10레벨 단위로 열립니다. 새 사냥터가 열리면 정해진 퀘스트를 진행해서 입장권을 받아야 들어갈 수 있습니다.</p>
    ${D.maps.map((mp) => {
      const mons = D.monsters.filter((m) => m.map === mp.id);
      const bs = D.bosses.filter((b) => b.stage === mp.stage);
      return `<div class="panel map"><div><h3>${esc(mp.name)}</h3><div class="tags"><span class="tag">${mp.minLevel}~${mp.maxLevel}렙</span></div>
        <p class="small">${mp.quest ? '입장권이 있어야 들어갑니다.' : '처음부터 들어갑니다.'}</p>
        ${(mp.zones || []).map((z) => `<p class="small">지역디버프 <b>${esc(z.name)}</b>: ${esc(z.desc)}</p>`).join('')}
        ${bs.length ? `<p class="small" style="margin:0">이 구간 월드보스: ${bs.map((b) => `<a href="#" data-open="boss:${b.id}">${esc(b.name)}</a>`).join(', ')}</p>` : ''}</div>
        <div class="mons">${mons.map((m) => `<button class="mon" data-open="mon:${m.id}"><img src="${esc(m.icon)}" alt="" loading="lazy">${esc(m.name)}<span class="small">Lv ${range(m.level, m.maxLevel)}</span></button>`).join('')}</div></div>`;
    }).join('')}`;

  pages.bosses = () => {
    const s = D.schedule;
    return `<h2>월드보스</h2><p class="sub">모두가 같은 보스의 체력을 함께 깎습니다. 아이디 등록과 인터넷이 필요합니다.</p>
      <div class="panel"><h3>일정</h3><ul class="plain">
        <li>매시 정각부터 ${s.fightMinutes}분까지 전투, 한 시간에 한 번 참여합니다.</li>
        <li>전투가 끝나면 바로 참여 보상을 받고, ${s.fightMinutes + s.settleMinutes}분부터 공헌도 보상을 받습니다.</li>
        <li>쓰러져도 손해는 없습니다. 참여할 때 입은 장비로 싸우고, 전투 중에는 장비를 바꿀 수 없습니다.</li></ul></div>
      <div class="panel" style="margin-top:16px"><h3>공헌도 보상(피해량 순위)</h3><ul class="plain">${(D.rankRewards || []).map((r) => {
        const gear = [r.전설 ? `전설 장비 ${r.전설}개` : '', r.영웅 ? `영웅 장비 ${r.영웅}개` : ''].filter(Boolean);
        const sc = [['blue', '희귀'], ['purple', '영웅'], ['yellow', '전설']].filter(([c]) => (r.scrolls || {})[c]).map(([c, n]) => `${n} ${r.scrolls[c]}장`);
        return `<li><b>${r.to == null ? `${r.from}위부터` : `${r.from}~${r.to}위`}</b>: ${[...gear, sc.length ? `옵션변경서(${sc.join(', ')})` : ''].filter(Boolean).join(' + ')}</li>`;
      }).join('')}
        <li class="small">장비는 그 보스가 떨어뜨리는 장비 중 랜덤입니다. 변경서 등급은 보스 장비 구간입니다(20렙 보스 1등급 ~ 60렙 보스 5등급, 10렙 황소는 변경서 없음).</li></ul></div>
      <div class="grid" style="margin-top:16px">${D.bosses.map((b) => `<button class="card" data-open="boss:${b.id}">${icon(b.icon, true)}<div><div class="t">${esc(b.name)}</div>
        <div class="m">Lv ${b.level} · 체력 ${num(b.hp)} · 턴수 ${b.turns}</div>
        <div class="tags"><span class="tag">입장 ${stageRange(b.stage)}</span><span class="tag">공격 ${b.magicMax ? `마법 ${range(b.magicMin, b.magicMax)}` : range(b.physMin, b.physMax)}</span></div></div></button>`).join('')}</div>
      ${raidSection()}`;
  };
  const raidSection = () => {
    const R = D.raidRules || {};
    return `<h2 style="margin-top:32px">보스레이드</h2><p class="sub">최대 ${R.maxPlayers}명이 한 방에서 턴제로 레이드보스를 잡습니다. 우클릭 메뉴의 보스 &gt; 보스레이드로 엽니다(아이디 등록과 인터넷 필요, 참여 횟수 제한 없음).</p>
      <div class="panel"><h3>규칙</h3><ul class="plain">
        <li>방을 만들거나 방 목록에서 참가합니다. 목록은 새로고침을 누를 때만 바뀝니다(${R.listCooldownSeconds}초에 한 번). 방장이 시작하면 인원이 덜 차도 시작합니다.</li>
        <li>턴마다 모두 행동을 고르면 바로 진행하고, ${R.actionSeconds}초가 지나도 안 고른 사람은 자동 행동으로 진행합니다. 보스를 포함해 속도가 빠른 순서로 처리합니다.</li>
        <li>보스는 가장 가까운 사람에게 다가갑니다. 일반 공격은 거리 안에서 랜덤 1명, 스킬은 거리 안 인원이 대상 수보다 많을 때만 랜덤으로 고릅니다. 이름이 '올'로 시작하는 마법은 파티 모두에게 걸립니다.</li>
        <li>대기실에서는 장비와 스킬을 바꿀 수 있고, 전투가 시작되면 끝날 때까지 바꿀 수 없습니다. 창을 닫거나 연결이 끊기면 다시 들어갈 수 없고 보상도 없습니다(캐릭터는 자동으로 싸움).</li>
        <li>보스를 잡으면 끝까지 연결된 사람 모두가 각자 보상을 받습니다(쓰러진 사람도). 모두 쓰러지거나 최대 턴이 지나면 실패입니다.</li>
        <li>대기실과 전투 중에 채팅을 할 수 있습니다(${R.chatGapSeconds}초에 한 번, ${R.chatMax}자).</li></ul></div>
      <div class="grid" style="margin-top:16px">${(D.raids || []).map((b) => `<button class="card" data-open="raid:${b.id}">${icon(b.icon, true)}<div><div class="t">${esc(b.name)}</div>
        <div class="m">Lv ${b.level} · 체력 ${num(b.hp)} · 최대 ${b.turns}턴</div>
        <div class="tags"><span class="tag">${(b.stage - 1) * 10}렙 퀘스트</span><span class="tag">보상 ${esc(b.raidReward.drops.map((d) => itemName(d.item)).join(', '))}</span></div></div></button>`).join('')}</div>`;
  };

  pages.skills = () => `<h2>스킬</h2><p class="sub">31렙부터 씁니다. 정해진 장비 세트 중 하나를 모두 입어야 씁니다(등급 무관). 공격마법의 공격 = 마법공격 x 스킬 공격력 x 마력공격계수(${D.magicCoef}), 방어는 상대의 마법방어입니다.</p>
    <div class="grid">${D.skills.filter((s) => !s.monsterOnly).map((s) => `<button class="card" data-open="skill:${s.id}">${icon(s.icon)}<div><div class="t">${esc(s.name)}</div>
      <div class="m">${esc(skillEffect(s))}</div>
      <div class="tags"><span class="tag">${skillKind[s.kind] || s.kind}</span><span class="tag">마력 ${s.mp}</span><span class="tag">쿨타임 ${s.cooldown}턴</span></div></div></button>`).join('')}</div>`;

  pages.etc = () => `<h2>물약 · 레벨</h2><p class="sub">상점에서 파는 물약과 레벨업에 필요한 경험치입니다.</p>
    <div class="panel"><h3>물약</h3>${table(['이름', '효과', '가격'], D.potions.map((p) => [esc(p.name), p.restore === 'debuff' ? '해제물약으로 풀리는 디버프 중 하나를 랜덤으로 지움' : `${p.restore === 'mp' ? '마력' : '체력'} ${p.min}~${p.max} 회복(랜덤)`, num(p.price) + ' 금화']), [2])}</div>
    <div class="panel"><h3>레벨 경험치</h3><p class="small" style="margin-top:0">레벨업으로는 능력치가 거의 오르지 않습니다. 강해지려면 장비를 모읍니다. 쓰러지면 그 레벨 필요 경험치의 1/5을 잃습니다.</p>
      ${table(['레벨', '다음 레벨까지', '누적'], D.exp.map((e) => [e.level, e.need === null ? '최대' : num(e.need), num(e.total)]), [0, 1, 2])}</div>`;

  pages.notes = () => `<h2>업데이트</h2><p class="sub">클로즈테스트 업데이트 내역입니다.</p>
    <div class="panel">${D.notes.map((n) => `<div class="note-item"><div class="d">${esc(n.date)}</div><h3>${esc(n.title)}</h3><ul class="plain">${n.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')}</div>`;

  const NAV = [['home', '홈'], ['guide', '게임 가이드'], ['items', '장비'], ['monsters', '몬스터'], ['maps', '사냥터'], ['bosses', '월드보스 · 레이드'], ['skills', '스킬'], ['etc', '물약 · 레벨'], ['notes', '업데이트']];

  const render = () => {
    const name = (location.hash.slice(1) || 'home');
    const key = pages[name] ? name : 'home';
    $('nav').innerHTML = NAV.map(([id, n]) => `<a href="#${id}"${id === key ? ' class="on"' : ''}>${n}</a>`).join('');
    $('page').innerHTML = pages[key]();
    document.title = key === 'home' ? 'BTworld' : `${NAV.find((x) => x[0] === key)[1]} - BTworld`;
  };
  const rerender = (focusId) => {
    const pos = focusId && $(focusId) ? $(focusId).selectionStart : null;
    $('page').innerHTML = pages[(location.hash.slice(1) || 'home')] ? pages[location.hash.slice(1) || 'home']() : pages.home();
    if (focusId && $(focusId)) { $(focusId).focus(); if (pos !== null) $(focusId).setSelectionRange(pos, pos); }
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-slot],[data-stage],[data-map],[data-guide]');
    if (b) {
      if (b.dataset.slot) state.slot = b.dataset.slot;
      if (b.dataset.stage) state.stage = b.dataset.stage;
      if (b.dataset.map) state.map = b.dataset.map;
      if (b.dataset.guide) state.guide = b.dataset.guide;
      rerender();
    }
    if (e.target.closest('a[data-open]')) e.preventDefault();
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'q') { state.q = e.target.value; rerender('q'); }
    if (e.target.id === 'mq') { state.mq = e.target.value; rerender('mq'); }
  });
  window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });
  $('built').textContent = `v${D.version} 데이터 · ${D.builtAt} 기준`;
  render();
})();
