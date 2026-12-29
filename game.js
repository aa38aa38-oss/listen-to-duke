/* 《聽 Duke 的》遊戲流程 */
(function () {
  'use strict';
  const S = window.STORY, A = window.ART, $ = (s) => document.querySelector(s);
  const NAME = { Y: '予安', W: '灰狼', D: 'Duke' };
  const panel = $('#panel'), phone = $('#phone'), cover = $('#cover');
  const fast = /[?&]fast/.test(location.search); // 測試用：不等待、不逐字
  const sleep = (ms) => new Promise((r) => setTimeout(r, fast ? 0 : ms));
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('duke.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('duke.' + k, JSON.stringify(v)); } catch (e) {} } };
  let limit = store.get('limit', true), sound = store.get('sound', true);
  let st, pose;

  /* ── 聲音 ── */
  let ac, bus, beat = 0;
  function note(f, t, len, vol, type) {
    if (!ac || !sound) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(bus); o.start(t); o.stop(t + len);
  }
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const CH = [[41, 57, 60, 64, 67], [40, 55, 59, 62, 66], [38, 53, 57, 60, 64], [43, 53, 57, 59, 64]];
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); bus = ac.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 1500; bus.connect(ac.destination);
    setInterval(() => {
      if (document.hidden || !sound || ac.state !== 'running') return;
      const c = CH[(beat >> 3) % 4], t = ac.currentTime + .05, i = beat % 8;
      if (i === 0) note(midi(c[0]), t, 2.6, .09, 'sine');
      if (i !== 5) note(midi(c[1 + [0, 2, 1, 3, 2, 0, 3, 1][i]]), t + (i % 2 ? .05 : 0), 1.3, .035);
      beat++;
    }, 380);
  }
  const sfx = {
    tap() { if (ac) note(520, ac.currentTime, .08, .05); },
    key() { if (ac) [76, 81, 84].forEach((n, i) => note(midi(n), ac.currentTime + i * .08, .5, .08)); },
    send() { if (ac) [69, 76].forEach((n, i) => note(midi(n), ac.currentTime + i * .06, .2, .07)); },
    buzz() { if (ac) [0, .16].forEach((d) => note(110, ac.currentTime + d, .11, .13, 'square')); }
  };
  document.addEventListener('pointerup', wake);
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

  /* ── 畫面 ── */
  $('#scene').innerHTML = A.scene();
  function draw(who, p) {
    const el = $('#' + who), n = who === 'yuan' ? A.yuan(p) : A.wolf(p, st && st.off);
    el.classList.remove('gone');
    el.firstChild.style.transform = A.lean(p[2], who === 'yuan' ? -1 : 1);
    el.querySelectorAll('.pose').forEach((im) => im.classList.toggle('on', im.dataset.p === n));
  }
  function act(y, w, prop) {
    if (y === 'gone') $('#yuan').classList.add('gone');
    else if (y) { pose.y = y; draw('yuan', y); }
    if (w) { pose.w = w; draw('wolf', w); }
    if (prop === 'cake') $('#cake').style.display = '';
  }
  const ava = (mood) => `<div class="ava">${A.face(mood)}</div>`;

  /* ── 對話 ── */
  let typing = null, onTap = null;
  $('#app').addEventListener('click', (e) => {
    if (e.target.closest('button,.spot')) return;
    if (typing) typing(); else if (onTap) { const f = onTap; onTap = null; sfx.tap(); f(); }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button,.spot')) { e.preventDefault(); if (typing) typing(); else if (onTap) { const f = onTap; onTap = null; f(); } }
  });
  async function say(who, text, y, w, prop) {
    act(y, w, prop);
    const mood = /歹勢|不太好|奇怪|自己|關掉/.test(text) ? 'oops' : /！/.test(text) ? 'shout' : 'cool';
    panel.className = 'tap ' + who;
    panel.innerHTML = `<div class="talk ${who}">${who === 'D' ? ava(mood) : ''}<div>${NAME[who] ? `<span class="who">${NAME[who]}</span>` : ''}<p class="txt"></p></div></div>`;
    const p = panel.querySelector('.txt');
    // 先放好整句再逐字顯示，換行才不會跳
    p.innerHTML = '<span></span><span style="opacity:0"></span>';
    const [on, off] = p.children; let i = fast ? text.length : 0, live = true;
    const put = () => { on.textContent = text.slice(0, i); off.textContent = text.slice(i); };
    typing = () => { i = text.length; live = false; put(); };
    put();
    while (live && i < text.length) { i++; put(); await sleep(/[，。？！…]/.test(text[i - 1]) ? 110 : 34); }
    typing = null;
    panel.insertAdjacentHTML('beforeend', '<span class="next">點一下繼續 ▾</span>');
    await new Promise((r) => (onTap = r));
  }
  const line = (l) => say(l[0], l[1], l[2], l[3], l[4]);

  /* ── 看訊號 ── */
  const LABEL = { face: '看她的表情', hands: '看她的手在做什麼', body: '看她靠近還是後退' };
  const TAG = { face: '她的表情？', hands: '她的手在做什麼？', body: '靠近或後退？' };
  const SHORT = { face: '她的表情', hands: '她的手', body: '她的姿勢' };
  const spot = (k, x, y) => { // 文字放在不會蓋住臉、也不會互相重疊的位置
    const w = TAG[k].length * 13 + 16, [tx, ty] = k === 'hands' ? [-18 - w / 2, 0] : [k === 'face' ? 6 : -1, k === 'face' ? 27 : 25];
    return `<g class="spot" data-spot="${k}" role="button" tabindex="0" aria-label="${LABEL[k]}" transform="translate(${x} ${y})">${k === 'hands' ? `<rect x="${-18 - w}" y="-22" width="${w + 18}" height="44" fill="transparent"/>` : ''}<circle r="29" fill="transparent"/><circle class="ring" r="13"/><circle class="core" r="6"/><rect class="tag" x="${tx - w / 2}" y="${ty - 11}" width="${w}" height="22" rx="11"/><text class="tagt" x="${tx}" y="${ty + 4.5}">${TAG[k]}</text></g>`;
  };

  /* ── 桌上的狀態：灰狼緊不緊張、她的心情 ── */
  // -5 她會離開（空），8 她會先約下次（滿）
  const moodName = () => st.c <= -3 ? '想離開' : st.c < 0 ? '不太自在' : st.c < 3 ? '普通' : st.c < 8 ? '開心' : '很開心';
  function hud(d) {
    const el = $('#hud'), lv = Math.max(0, Math.min(1, (st.c + 5) / 13));
    if (!el.firstChild) el.innerHTML = '<span class="hw"></span><span class="hy"><b>她的心情</b><i class="meter"><i></i></i><em></em><strong></strong></span>';
    el.hidden = false;
    el.querySelector('.hw').textContent = '灰狼：' + (st.n <= 0 ? '很緊張' : st.n < 2 ? '有點緊張' : '放鬆');
    el.querySelector('.hw').classList.toggle('bad', st.n <= 0);
    el.querySelector('.meter i').style.transform = `scaleX(${lv})`;
    el.querySelector('.hy').className = 'hy' + (st.c <= -3 ? ' bad' : '');
    el.querySelector('em').textContent = moodName();
    const s = el.querySelector('strong');
    s.textContent = d > 0 ? '▲' : d < 0 ? '▼' : ''; s.className = d > 0 ? 'up' : 'down'; s.setAttribute('aria-label', d > 0 ? '變好' : d < 0 ? '變差' : '');
  }
  async function observe(m, first) {
    const src = m.isCold ? m.cold : m, look = src.look, seen = [];
    const yx = A.HEAD.yuan, h = A.HAND[A.yuan(pose.y)];
    const at = { face: [yx + 46, 188], hands: [yx + h[0], h[1]], body: [yx + 48, h[1] > 270 ? 242 : 264] };
    // 第一題由 Duke 帶著做，只亮關鍵的那一個點
    $('#spots').innerHTML = (first ? [m.key] : Object.keys(at)).map((k) => spot(k, ...at[k])).join('');
    let found = false;
    while (seen.length < 2 && !found) {
      const left = 2 - seen.length;
      panel.className = '';
      panel.innerHTML = `<h2>她心裡在想什麼？點一個地方偷看</h2>
        ${seen.length ? `<ul class="seen">${seen.map((k) => `<li><b>${SHORT[k]}：</b>${look[k]}</li>`).join('')}</ul>` : `<p class="sub">${first ? '點畫面上的「她的表情？」，看看她的臉。' : '有一個地方看得出她真正的心情。找到了，再決定怎麼教灰狼。'}</p>`}
        ${first ? '' : `<p class="sub">還可以偷看 ${left} 次</p><div class="foot"><button class="btn" data-skip>不看了，直接傳提示</button></div>`}`;
      const k = await new Promise((r) => {
        if (!first) panel.querySelector('[data-skip]').onclick = () => r(null);
        document.querySelectorAll('.spot').forEach((s) => { s.onclick = () => r(s.dataset.spot); s.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); r(s.dataset.spot); } }; });
      });
      if (!k) break;
      seen.push(k); found = k === m.key; found ? sfx.key() : sfx.tap();
      const s = document.querySelector(`[data-spot=${k}]`); s.classList.add('done'); s.onclick = null; s.removeAttribute('tabindex');
    }
    $('#spots').innerHTML = '';
    if (seen.length) {
      panel.className = 'tap';
      panel.innerHTML = `<ul class="seen">${seen.map((k) => `<li><b>${SHORT[k]}：</b>${look[k]}</li>`).join('')}</ul>
        ${found ? `<div class="key">看對了！${src.insight}</div>${limit ? '<p class="sub">獎勵：想提示的時間多 5 秒。</p>' : ''}` : '<p class="sub">好像還漏掉了什麼……先憑感覺吧。</p>'}<span class="next">點一下，傳提示 ▾</span>`;
      await new Promise((r) => (onTap = r));
    }
    return found;
  }

  /* ── 傳提示 ── */
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function choose(m, found) {
    return new Promise((done) => {
      const total = (found ? 15 : 10) * (fast ? .1 : 1); let left = total, prev = performance.now(), raf, breathed = false, over = false;
      const shy = st.n <= 0;
      panel.className = '';
      panel.innerHTML = `${limit ? '<div class="bar"><i></i></div>' : ''}
        <p class="hint">${found ? '她的心情：' + (m.isCold ? m.cold : m).insight : '要叫灰狼怎麼做？'}</p>
        <div class="cards">${shuffle(m.cards).map((c) => `<button class="card${c.oil ? ' oil' : ''}" data-i="${m.cards.indexOf(c)}"><b>${c.t}</b><span>${c.d}</span></button>`).join('')}</div>
        <button class="breath">${shy ? '他很緊張：先叫他深呼吸' : '他還算穩：再深呼吸一次'}${limit ? '（花 3 秒）' : ''}</button>`;
      const bar = panel.querySelector('.bar'), fill = bar && bar.firstChild;
      const end = (c) => { if (over) return; over = true; cancelAnimationFrame(raf); sfx.send(); done({ card: c, breathed }); };
      panel.querySelectorAll('.card').forEach((b) => (b.onclick = () => end(m.cards[b.dataset.i])));
      panel.querySelector('.breath').onclick = (e) => {
        if (breathed) return; breathed = true; left -= fast ? .3 : 3; st.n = Math.max(1, st.n + 1);
        e.target.disabled = true; e.target.textContent = '他吸了一口氣，肩膀放鬆了';
        act(null, ['calm', 'cup', 'mid']); hud();
      };
      if (!limit) return;
      const tick = (now) => {
        if (over) return;
        left -= Math.min(100, now - prev) / 1000; prev = now; // 切到別的 App 時不會偷跑
        fill.style.transform = `scaleX(${Math.max(0, left / total)})`; bar.classList.toggle('hot', left < 4);
        if (left <= 0) return end(null);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
  }
  const LATE = { t: '（沒有傳出去）', c: -1, n: -1, h: 0, say: ['……', '……'], y: '……嗯？你還好嗎？', yp: ['calm', 'rest', 'mid'], yh: '他看著我，卻什麼都沒說。', wh: '耳機裡沒有聲音。我也沒有聲音。' };

  async function moment(m, i) {
    m = Object.assign({}, m, { isCold: !!m.cold && st.c <= 1 });
    $('#clock').textContent = m.time;
    $('#dots').innerHTML = S.moments.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('');
    $('#dusk').setAttribute('opacity', [0, 0, .03, .07, .12, .18, .25, .36][i]);
    $('#cake').style.display = 'none'; hud();
    for (const l of m.lines) await line(l);
    if (i === 1) await say('D', '這次換你自己看！有三個地方，最多偷看兩個，找出她真正的心情。');
    if (m.isCold) act(m.cold.pose, ['down', 'cup', 'mid']);
    if (i === 0) await say('D', '先不要急著出招！人的嘴巴會客氣，表情不會。來，先偷看她的表情！');
    if (st.c > -3) st.warned = false;
    else if (i >= 2 && !st.warned) { st.warned = true; sfx.buzz(); await say('D', '兄弟，她快要走了！再讓她不舒服，約會就結束了。先看清楚她的心情！'); }
    const found = await observe(m, i === 0);
    if (i === 0) await say('D', '看到沒？她真的想知道。那現在選一張提示，教灰狼怎麼回她。他太緊張，話會講得歪歪的，先叫他深呼吸也可以！');
    const r = await choose(m, found);
    let c = r.card, late = !c;
    if (late) c = m.silence !== undefined ? Object.assign({}, m.cards[m.silence], { t: '（你沒傳，他就安靜著）' }) : LATE;
    if (m.isCold && c.cold) c = Object.assign({}, c, c.cold);
    if (c.special === 'cake' && st.c < 2) c = Object.assign({}, c, c.alt);
    const shy = st.n <= 0;
    const gain = c.c > 0 && shy ? Math.max(1, c.c - 1) : c.c;
    if (i === 0 && c === m.cards[0]) st.named = true;
    if (late) await say('N', '時間到了。你的提示沒有傳出去。');
    if (c.off) { st.off = true; await say('N', '灰狼聽完，慢慢伸手，把耳機拿了下來。', null, ['soft', 'off', 'mid']); }
    const said = c.say[shy ? 1 : 0], quiet = /^（/.test(said);
    const wp = c.off ? ['soft', 'rest', 'in'] : [shy ? 'nerv' : c.c > 0 ? 'soft' : 'calm', shy ? 'grip' : 'rest', c.c > 0 ? 'in' : 'mid'];
    await say(quiet ? 'N' : 'W', quiet ? said.slice(1, -1) : said, null, wp);
    st.c += gain; st.n = Math.max(-2, Math.min(4, st.n + c.n)); hud(gain);
    await say('Y', c.y, c.yp);
    if (c.after) await line(c.after);
    if (i === 0) await say('D', '看桌上那一條！那是她的心情。越滿，她越開心。空了，她就會走！');
    st.h += c.h; if (c.oil) st.oil++; if (found) st.found++;
    st.log.push({ i, title: m.title, sent: c.t, found, insight: (m.isCold ? m.cold : m).insight, d: gain, yh: c.yh, wh: c.wh });
    if (i >= 2 && gain < 0 && st.c <= -5) return false;
    if (m.chat) await chat(m.chat);
    return true;
  }

  /* ── 灰狼的訊息 ── */
  async function chat(q) {
    await say('N', q.lead, 'gone', ['down', 'rest', 'mid']);
    $('#hud').hidden = true; phone.hidden = false; phone.innerHTML = '<header>灰狼</header>'; sfx.buzz();
    panel.className = ''; panel.innerHTML = '<h2>灰狼傳訊息給你</h2><p class="sub">慢慢想，這題不限時。</p>';
    const bub = async (t, me) => { await sleep(me ? 100 : 650); phone.insertAdjacentHTML('beforeend', `<div class="bub${me ? ' me' : ''}">${t}</div>`); };
    for (const t of q.msgs) await bub(t);
    panel.insertAdjacentHTML('beforeend', `<div class="opts">${q.opts.map((o, i) => `<button class="btn" data-i="${i}">${o.t}</button>`).join('')}</div>`);
    const o = await new Promise((r) => panel.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => r(q.opts[b.dataset.i]))));
    sfx.send(); panel.querySelector('.opts').remove(); panel.querySelector('.sub').textContent = '';
    st.c = Math.max(-4, st.c + o.c); st.n = Math.max(-2, Math.min(4, st.n + o.n)); st.h += o.h; // 她不在場，不會因為這題離開
    await bub(o.t, true); for (const t of o.r) await bub(t);
    panel.className = 'tap'; panel.insertAdjacentHTML('beforeend', '<span class="next">收起手機 ▾</span>');
    await new Promise((r) => (onTap = r));
    phone.hidden = true;
  }

  /* ── 結尾：兩份心聲 ── */
  async function ending(left) {
    const k = left ? 'leave' : st.c >= 8 ? 'good' : 'polite', e = S.endings[k];
    st.end = k; $('#hud').hidden = true;
    for (const l of (k === 'good' && !st.named ? e.unnamed : e.lines)) await line(l);
    await say('N', left ? '她先走了。這次約會，提早結束。' : '約會結束了。第一章，完成！');
    const got = store.get('ends', []); if (!got.includes(k)) got.push(k); store.set('ends', got);
    const by = st.log.slice().sort((a, b) => b.d - a.d);
    const pick = [...new Set([by[0], by[by.length - 1], st.log[st.log.length - 1], ...by])].slice(0, 3).sort((a, b) => a.i - b.i);
    const self = st.h >= 5 ? '我還不敢說這是喜歡。但是我想再見到她。這個，是真的。' : st.h >= 0 ? '我還是不確定。只是回家的路上，一直想到她笑的樣子。' : '今天說了好多話。可是想一想，好像沒有幾句是我自己的。';
    const les = st.oil >= 3 ? 'oil' : st.h < 0 ? 'honest' : st.found < st.log.length / 2 ? 'look' : 'good';
    const worst = by[by.length - 1];
    const why = left ? `她的心情空了，所以在第 ${st.log.length} 題後先離開。最讓她不舒服的是「${worst.title}」那一題，你傳的提示是：${worst.sent}。`
      : `${S.moments.length} 題都完成了，第一章到這裡結束。她最後的心情：${moodName()}。` + (k === 'good' ? '所以她先約了下次！' : '心情條全滿，她就會先約下次。');
    cover.className = 'on'; $('#app').inert = true;
    cover.innerHTML = `<div class="report" data-native><p class="tag">${left ? '約會提早結束' : '第一章完成'}（${e.tag}）</p><h1>${e.name}</h1>
      <div class="dq">${ava(k === 'good' ? 'shout' : 'oops')}<p>${e.duke}</p></div>
      <h2>為什麼是這個結局？</h2><p class="why">${why}</p>
      <h2>他們沒說出口的話</h2><p class="sub">你看對了 ${st.found} 次訊號，一共 ${st.log.length} 次。</p>
      ${pick.map((m) => `<section class="mem"><h3>${m.title}</h3><p class="sub">你傳的提示：${m.sent}<br>${m.found ? '你看對了：' : '你漏看了：'}${m.insight}</p>
        <p class="voice y"><b>予安心裡想</b>${m.yh}</p><p class="voice w"><b>灰狼心裡想</b>${m.wh}</p></section>`).join('')}
      <section class="mem"><h3>回家路上</h3><p class="voice w"><b>灰狼問自己：我喜歡她嗎？</b>${self}</p></section>
      <h2>今天學到的事</h2><p class="lesson">${S.lessons[les]}</p>
      <h2>看過的結局</h2><div class="ends">${['good', 'polite', 'leave'].map((x) => `<span class="${got.includes(x) ? 'got' : ''}">${got.includes(x) ? S.endings[x].name : '？？？'}</span>`).join('')}</div>
      <p class="sub" style="margin-bottom:14px">${e.next}（還沒做，敬請期待）</p>
      <button class="btn go" id="again">再約會一次</button></div>`;
    await new Promise((r) => ($('#again').onclick = r));
  }

  function title() {
    cover.className = 'on'; $('#app').inert = true;
    cover.innerHTML = `<div class="title"><header><h1>聽 Duke 的</h1><p>第一章：第一次約會</p></header>
      <svg viewBox="-110 -112 220 250" preserveAspectRatio="xMidYMax meet"><g stroke="#ffd34d" stroke-width="7" opacity=".28">${Array.from({ length: 24 }, (_, i) => `<path d="M0,20 L0,-420" transform="rotate(${i * 15} 0 20)"/>`).join('')}</g>${A.big()}</svg>
      <div class="box"><p>你是浪漫Duke，自稱情場公爵。今天要用耳機，教超內向的灰狼約會。</p><button class="btn go" id="start">開始約會</button></div></div>`;
    return new Promise((r) => ($('#start').onclick = r));
  }

  function toggles() {
    $('#bLimit').textContent = limit ? '限時：開' : '限時：關'; $('#bSound').textContent = sound ? '聲音：開' : '聲音：關';
  }
  $('#bLimit').onclick = () => { limit = !limit; store.set('limit', limit); toggles(); };
  $('#bSound').onclick = () => { sound = !sound; store.set('sound', sound); toggles(); };

  async function main() {
    toggles();
    let first = true;
    for (;;) {
      st = { c: 0, n: -1, h: 0, oil: 0, found: 0, off: false, log: [] }; pose = {}; window.__st = st;
      $('#dusk').setAttribute('opacity', 0); $('#cake').style.display = 'none'; $('#clock').textContent = '15:00'; $('#dots').innerHTML = ''; $('#hud').hidden = true;
      act(['calm', 'cup', 'mid'], ['nerv', 'grip', 'mid']);
      if (first) await title();
      cover.className = ''; $('#app').inert = false;
      if (first) {
        // 前五句是三年前的回憶
        act('gone'); $('#scene').classList.add('past');
        for (const [k, l] of S.intro.entries()) { if (k === 5) $('#scene').classList.remove('past'); await line(l); }
      }
      first = false;
      let ok = true;
      for (let i = 0; ok && i < S.moments.length; i++) ok = await moment(S.moments[i], i);
      await ending(!ok);
    }
  }
  main();
})();
