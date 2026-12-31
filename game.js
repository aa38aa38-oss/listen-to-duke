/* 《聽 Duke 的》遊戲流程 */
(function () {
  'use strict';
  const S = window.STORY, LEVELS = [S, window.STORY2, window.STORY3], A = window.ART, $ = (s) => document.querySelector(s);
  const NAME = { Y: '予安', W: '灰狼', D: 'Duke', M: '小米', Z: '阿哲' };
  let L = S, moments = S.moments, callname = '灰狼'; // 現在這一關、這一關的題目、予安怎麼叫他
  const panel = $('#panel'), phone = $('#phone'), cover = $('#cover');
  const fast = /[?&]fast/.test(location.search); // 測試用：不等待、不逐字
  const sleep = (ms) => new Promise((r) => setTimeout(r, fast ? 0 : ms));
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('duke.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('duke.' + k, JSON.stringify(v)); } catch (e) {} } };
  const NUM = ['', '一', '二', '三'], key = (k) => (L.no === 1 ? k : k + L.no); // 每一關各自存
  let limit = store.get('limit', true), sound = store.get('sound', true);
  let st, pose;

  /* ── 聲音 ── */
  let ac, bus;
  function note(f, t, len, vol, type) {
    if (!ac || !sound) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(bus); o.start(t); o.stop(t + len);
  }
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); bus = ac.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 1500; bus.connect(ac.destination);
  }
  const sfx = {
    tap() { if (ac) note(520, ac.currentTime, .08, .05); },
    key() { if (ac) [76, 81, 84].forEach((n, i) => note(midi(n), ac.currentTime + i * .08, .5, .08)); },
    send() { if (ac) [69, 76].forEach((n, i) => note(midi(n), ac.currentTime + i * .06, .2, .07)); },
    flash() { if (ac) { [1760, 1320, 880, 440].forEach((f, i) => note(f, ac.currentTime + i * .05, .5, .07, 'sine')); note(90, ac.currentTime, .35, .16, 'square'); } },
    buzz() { if (ac) [0, .16].forEach((d) => note(110, ac.currentTime + d, .11, .13, 'square')); }
  };

  /* ── 背景音樂：title 開頭、lv1 lv2 lv3 三關、end 結局（music/ 裡的檔案） ── */
  // 只用一個播放器換歌：手機只准「玩家點過的播放器」出聲
  const bgm = new Audio(); bgm.loop = true; bgm.preload = 'auto';
  let song = '', ramp = 0; window.__bgm = bgm;
  const tryPlay = () => { if (song && sound && !document.hidden && bgm.paused) bgm.play().catch(() => {}); }; // 還沒點過畫面會被擋，下次點就會播
  function fade(to, then) { // iPhone 不能調音量，會直接換歌
    clearInterval(ramp); const from = bgm.volume; let k = 0;
    ramp = setInterval(() => { k = Math.min(1, k + .08); bgm.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k === 1) { clearInterval(ramp); if (then) then(); } }, 50);
  }
  function music(n) {
    if (song === n) return; song = n;
    const go = () => { bgm.src = `music/${n}.m4a`; tryPlay(); fade(1); };
    if (bgm.paused) go(); else fade(0, go);
  }
  document.addEventListener('pointerup', () => { wake(); tryPlay(); });
  document.addEventListener('click', tryPlay);
  document.addEventListener('visibilitychange', () => { document.hidden ? bgm.pause() : tryPlay(); if (ac) document.hidden ? ac.suspend() : ac.resume(); });

  /* ── 畫面 ── */
  $('#scene').innerHTML = A.scene();
  function draw(who, p) {
    const el = $('#' + who), n = who === 'yuan' ? A.yuan(p) : A.wolf(p, st && st.off, L.noEar);
    el.classList.remove('gone');
    el.firstChild.style.transform = A.lean(p[2], who === 'yuan' ? -1 : 1);
    el.querySelectorAll('.pose').forEach((im) => im.classList.toggle('on', im.dataset.p === n));
    if (eye[who].pose !== n) { // 換姿勢：等新圖出來，眼神再跟上
      const i = A.EYES[who].list.indexOf(n.replace('_n', '')), e = A.EYES[who];
      Object.assign(eye[who], { pose: n, i, ready: performance.now() + 240, tmp: '', base: { away: 'side', shy: '', cross: p[0] === 'avert' ? 'side' : '', bagaway: 'side' }[n] || '' });
      if (i >= 0) el.querySelectorAll('.eye').forEach((v) => v.setAttribute('viewBox', `${i * e.w} 0 ${e.w} ${e.h}`));
      eyeDraw(who); setTimeout(() => eyeDraw(who), 250);
    }
  }

  /* ── 眼神：base 是現在的眼神，tmp 是眨眼、偷看這種一下下的 ── */
  const eye = { yuan: { base: '', tmp: '' }, wolf: { base: '', tmp: '' } };
  let watching = false; // 玩家正在觀察時，只眨眼，不亂看，才不會誤導
  function eyeDraw(who) {
    const s = eye[who], k = s.i >= 0 && performance.now() >= s.ready ? s.tmp || s.base : '';
    document.querySelectorAll(`#${who} .eye`).forEach((v) => v.classList.toggle('on', v.dataset.e === k));
    $(`#${who} .twinkle`).classList.toggle('on', s.i >= 0 && s.base === 'star');
  }
  function look(who, k) { eye[who].base = k || ''; eyeDraw(who); }
  function flick(who, k, ms) { const s = eye[who], t = (s.t = {}); s.tmp = k; eyeDraw(who); setTimeout(() => { if (s.t === t) { s.tmp = ''; eyeDraw(who); } }, ms); }
  function idle(who) {
    setTimeout(() => {
      if (!document.hidden && !eye[who].tmp) {
        const nervous = who === 'wolf' && /nerv|shy|ear/.test(eye[who].pose || ''), r = Math.random();
        if (!watching && !eye[who].base && r < (nervous ? .55 : .25)) flick(who, 'side', 650 + Math.random() * 600);
        else { flick(who, 'blink', 130); if (r > .85) setTimeout(() => flick(who, 'blink', 120), 260); }
      }
      idle(who);
    }, 1700 + Math.random() * 2300);
  }
  // 一句眼神的旁白：自己會過去，點一下可以跳過
  async function glance(text, ms) {
    panel.className = 'tap N'; panel.innerHTML = `<div class="talk N"><p class="txt gaze">${text}</p></div>`;
    await Promise.race([sleep(ms), new Promise((r) => (onTap = r))]); onTap = null;
  }
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  function act(y, w, prop, e) {
    if (y === 'gone') $('#yuan').classList.add('gone');
    else if (y) { pose.y = y; draw('yuan', y); }
    if (w) { pose.w = w; draw('wolf', w); }
    for (const q of [].concat(prop || [])) {
      if (/^(cake|radio|lantern)$/.test(q)) $('#' + q).style.display = '';
      else if (q === 'none') props();
      else guest(q === 'alone' ? '' : q === 'crash' ? 'duke_crash' : q.replace(':', '_'));
    }
    if (e) { if (e.y) look('yuan', e.y); if (e.w) look('wolf', e.w); }
  }
  function guest(n) { // 客人站在兩個人中間，Duke 就先躲起來
    document.querySelectorAll('#guest .pose').forEach((im) => im.classList.toggle('on', im.dataset.p === n));
    // 予安不在的時候，Duke 坐在她的位子上
    $('#guest').setAttribute('transform', /^du_/.test(n) && $('#yuan').classList.contains('gone') ? 'translate(94 -14) translate(200 366) scale(1.1) translate(-200 -366)' : '');
    $('#spy').style.display = n ? 'none' : '';
  }
  const props = () => { $('#cake').style.display = $('#radio').style.display = $('#lantern').style.display = 'none'; guest(''); };
  const ui = (k, d) => (L.ui && L.ui[k]) || d; // 第三關沒有耳機，介面的字不一樣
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
  let skip = false; // 看過的開場和忘情燈，可以整段跳過
  function skippable() { $('#skip').hidden = false; $('#skip').onclick = () => { skip = true; if (typing) typing(); if (onTap) { const f = onTap; onTap = null; f(); } }; }
  function unskip() { skip = false; $('#skip').hidden = true; }
  async function say(who, text, y, w, prop, e) {
    if (skip) return;
    act(y, w, prop, e); text = text.replace('{name}', callname);
    const du = ($('#guest .pose.on') || { dataset: { p: '' } }).dataset.p.match(/^du_(true|blush|tear)/); // 畫面上的 Duke 是什麼表情，頭像就一樣
    const mood = du ? du[1] : /不是我教的|只有我們|沒有聲音了|耳機拿來/.test(text) ? 'touch' : /歹勢|不太好|奇怪|自己|關掉/.test(text) ? 'oops' : /！/.test(text) ? 'shout' : 'cool';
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
    if (!skip) await new Promise((r) => (onTap = r));
  }
  const line = (l) => say(...l);
  const lines = async (a) => { for (const l of Array.isArray(a[0]) ? a : [a]) await line(l); };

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
    let found = false; watching = true;
    while (seen.length < 2 && !found) {
      const left = 2 - seen.length;
      panel.className = '';
      panel.innerHTML = `<h2>她心裡在想什麼？點一個地方偷看</h2>
        ${seen.length ? `<ul class="seen">${seen.map((k) => `<li><b>${SHORT[k]}：</b>${look[k]}</li>`).join('')}</ul>` : `<p class="sub">${first ? '點畫面上的「她的表情？」，看看她的臉。' : `有一個地方看得出她真正的心情。找到了，再決定${L.no === 3 ? '怎麼做' : '怎麼教灰狼'}。`}</p>`}
        ${first ? '' : `<p class="sub">還可以偷看 ${left} 次</p><div class="foot"><button class="btn" data-skip>${ui('skip', '不看了，直接傳提示')}</button></div>`}`;
      const k = await new Promise((r) => {
        if (!first) panel.querySelector('[data-skip]').onclick = () => r(null);
        document.querySelectorAll('.spot').forEach((s) => { s.onclick = () => r(s.dataset.spot); s.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); r(s.dataset.spot); } }; });
      });
      if (!k) break;
      seen.push(k); found = k === m.key; found ? sfx.key() : sfx.tap();
      const s = document.querySelector(`[data-spot=${k}]`); s.classList.add('done'); s.onclick = null; s.removeAttribute('tabindex');
    }
    $('#spots').innerHTML = ''; watching = false;
    if (seen.length) {
      panel.className = 'tap';
      panel.innerHTML = `<ul class="seen">${seen.map((k) => `<li><b>${SHORT[k]}：</b>${look[k]}</li>`).join('')}</ul>
        ${found ? `<div class="key">看對了！${src.insight}</div>${limit ? `<p class="sub">${ui('bonus', '獎勵：想提示的時間多 5 秒。')}</p>` : ''}` : '<p class="sub">好像還漏掉了什麼……先憑感覺吧。</p>'}<span class="next">${ui('go', '點一下，傳提示 ▾')}</span>`;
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
        <p class="hint">${found ? '她的心情：' + (m.isCold ? m.cold : m).insight : ui('ask', '要叫灰狼怎麼做？')}</p>
        <div class="cards">${shuffle(m.cards).map((c) => `<button class="card${c.oil ? ' oil' : ''}" data-i="${m.cards.indexOf(c)}"><b>${c.t}</b><span>${c.d}</span></button>`).join('')}</div>
        <button class="breath">${ui('breath', ['他很緊張：先叫他深呼吸', '他還算穩：再深呼吸一次'])[shy ? 0 : 1]}${limit ? '（花 3 秒）' : ''}</button>`;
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
    $('#dots').innerHTML = moments.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('');
    $('#dusk').setAttribute('opacity', [0, 0, .03, .07, .12, .18, .25, .36][i] * [0, 1, .8, 0][L.no]);
    props(); hud();
    look('yuan', ''); look('wolf', '');
    const wiped = store.get(key('wipes'), 0), tut = L.no === 1 && !wiped, dj = wiped && L.dejavu[Math.min(3, wiped)][i];
    if (dj) for (const l of dj) await line([l[0], l[1].replace('{n}', wiped + 1), ...l.slice(2)]);
    for (const l of m.lines) await line(l);
    if (tut && i === 1) await say('D', '這次換你自己看！有三個地方，最多偷看兩個，找出她真正的心情。');
    if (m.isCold) act(m.cold.pose, ['down', 'cup', 'mid']);
    if (tut && i === 0) await say('D', '先不要急著出招！人的嘴巴會客氣，表情不會。來，先偷看她的表情！');
    if (st.c > -3) st.warned = false;
    else if (i >= 2 && !st.warned) { st.warned = true; sfx.buzz(); await line(ui('warn', ['D', '兄弟，她快要走了！再讓她不舒服，約會就結束了。先看清楚她的心情！'])); }
    const found = await observe(m, tut && i === 0);
    if (tut && i === 0) await say('D', '看到沒？她真的想知道。那現在選一張提示，教灰狼怎麼回她。他太緊張，先叫他深呼吸也可以！');
    const r = await choose(m, found);
    let c = r.card, late = !c;
    if (late) c = m.silence !== undefined ? Object.assign({}, m.cards[m.silence], { t: ui('quiet', '（你沒傳，他就安靜著）') }) : LATE;
    if (m.isCold && c.cold) c = Object.assign({}, c, c.cold);
    if (c.special && st.c < 2) c = Object.assign({}, c, c.alt);
    const shy = st.n <= 0;
    const gain = c.c > 0 && shy ? Math.max(1, c.c - 1) : c.c;
    if ((L.no === 1 && i === 0 && c === m.cards[0]) || /暉/.test(c.say[0])) { st.named = true; if (L.no > 1) callname = '暉朗'; }
    if (late) await say('N', ui('late', '時間到了。你的提示沒有傳出去。'));
    if (c.off) { st.off = true; await say('N', '灰狼聽完，慢慢伸手，把耳機拿了下來。', null, ['soft', 'off', 'mid']); }
    const said = c.say[shy ? 1 : 0], quiet = /^（/.test(said);
    const wp = c.off ? ['soft', 'rest', 'in'] : [shy ? 'nerv' : c.c > 0 ? 'soft' : 'calm', shy ? 'grip' : 'rest', c.c > 0 ? 'in' : 'mid'];
    if (!quiet && !c.off && !late) { // 他先看她，再開口
      act(null, wp);
      if (shy) { flick('wolf', 'side', 500); setTimeout(() => flick('wolf', 'side', 450), 800); } else { flick('wolf', 'blink', 140); setTimeout(() => look('wolf', 'star'), 300); }
      await glance(any(shy ? S.gaze.shy : S.gaze.wolf), 1500);
    }
    await say(quiet ? 'N' : 'W', quiet ? said.slice(1, -1) : said, null, wp);
    st.c += gain; st.n = Math.max(-2, Math.min(4, st.n + c.n)); hud(gain);
    // 她先用眼神反應，再說話（閉眼笑的姿勢，先睜著眼睛看他）
    act(/happy|hold/.test(A.yuan(c.yp)) ? ['smile', 'cup', c.yp[2]] : c.yp);
    flick('yuan', 'blink', 140);
    setTimeout(() => { look('yuan', c.c >= 2 ? 'star' : c.c < 0 ? 'side' : ''); if (c.c === 1) flick('yuan', 'side', 420); if (c.c >= 2) look('wolf', 'star'); if (c.c < 0) flick('wolf', 'side', 900); }, fast ? 0 : 420);
    await glance(any(c.c >= 2 ? S.gaze.up2 : c.c > 0 ? S.gaze.up1 : c.c < 0 ? S.gaze.down : S.gaze.zero), 1700);
    if (c.c >= 2) setTimeout(() => { look('wolf', ''); flick('wolf', 'side', 1300); }, 1400); // 對看一下，他先害羞躲開
    await say('Y', c.y, c.yp);
    if (c.after) await lines(c.after);
    if (tut && i === 0) await say('D', '看桌上那一條！那是她的心情。越滿，她越開心。空了，她就會走！');
    st.h += c.h; if (c.oil) st.oil++; if (c.k) st.k += c.k; if (found) st.found++;
    st.log.push({ i, title: m.title, sent: c.t, found, insight: (m.isCold ? m.cold : m).insight, d: gain, yh: c.yh, wh: c.wh });
    if (i >= 2 && gain < 0 && st.c <= -5) return false;
    if (c.k) { sfx.key(); await say('N', `${heartUp()} ${heartRow()}`); }
    if (m.chat) await chat(m.chat);
    return true;
  }

  /* ── 灰狼的心：三關裡，他想清楚了幾次（集滿 L3 的 need，最後才有第三個答案） ── */
  const NEED = LEVELS[2].need;
  const hearts = () => st.k + LEVELS.slice(0, L.no - 1).reduce((n, x) => n + ((store.get('lv' + x.no, null) || {}).k || 0), 0);
  const heartRow = () => { const n = Math.min(NEED, hearts()); return '♥\uFE0E'.repeat(n) + '♡\uFE0E'.repeat(NEED - n); };
  const heartUp = () => (hearts() >= NEED ? '灰狼的心，已經很清楚了。' : '灰狼好像更懂自己的心了。');

  /* ── 灰狼的訊息 ── */
  async function chat(q) {
    guest(''); await say('N', q.lead, 'gone', ['down', 'rest', 'mid']);
    $('#hud').hidden = true; phone.hidden = false; phone.innerHTML = '<header>灰狼</header><div class="chat" data-native></div>'; sfx.buzz();
    panel.className = ''; panel.innerHTML = '<h2>你是 Duke，要怎麼回灰狼？</h2><p class="sub">不限時，予安也看不到。你怎麼回，會影響灰狼懂不懂自己的心。</p>';
    const box = phone.querySelector('.chat'); let last = null; // 像 LINE：灰狼在左邊，Duke（你）在右邊，換人說話才再寫一次名字
    const bub = async (t, me) => {
      await sleep(me ? 100 : 650);
      const face = `<img src="img/${me ? 'duke_face_cool' : 'wolf_face'}.webp" alt="${me ? 'Duke' : '灰狼'}">`;
      box.insertAdjacentHTML('beforeend', `<div class="msg${me ? ' me' : ''}">${face}<div>${last === !!me ? '' : `<span class="nm">${me ? 'Duke（你）' : '灰狼'}</span>`}<p class="bub">${t}</p></div>${me ? '<small>已讀</small>' : ''}</div>`);
      last = !!me; box.scrollTop = box.scrollHeight;
    };
    for (const t of q.msgs) await bub(t);
    panel.insertAdjacentHTML('beforeend', `<div class="opts">${q.opts.map((o, i) => `<button class="btn" data-i="${i}">${o.t}</button>`).join('')}</div>`);
    const o = await new Promise((r) => panel.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => r(q.opts[b.dataset.i]))));
    sfx.send(); panel.querySelector('.opts').remove(); panel.querySelector('.sub').textContent = '';
    st.c = Math.max(-4, st.c + o.c); st.n = Math.max(-2, Math.min(4, st.n + o.n)); st.h += o.h; const got = o === q.opts[2]; if (got) st.k++; // 她不在場，不會因為這題離開
    await bub(o.t, true); for (const t of o.r) await bub(t);
    if (got) sfx.key();
    panel.className = 'tap';
    panel.innerHTML = `<h2>${got ? heartUp() : '灰狼沒有再想下去。'}</h2>
      <p class="hearts"><span>灰狼的心</span><b class="${got ? 'up' : ''}" aria-label="${Math.min(NEED, hearts())} 個，一共 ${NEED} 個">${heartRow()}</b></p>
      <p class="sub">${o.n > 0 ? '他也放鬆了一點。' : o.n < 0 ? '他變得更緊張了。' : '他的心情沒有變。'}</p><span class="next">收起手機 ▾</span>`;
    await new Promise((r) => (onTap = r));
    phone.hidden = true;
  }

  /* ── 他們沒說出口的話（三關的結果頁都用） ── */
  function memories() {
    const by = st.log.slice().sort((a, b) => b.d - a.d);
    const pick = [...new Set([by[0], by[by.length - 1], st.log[st.log.length - 1], ...by])].slice(0, 3).sort((a, b) => a.i - b.i);
    return `<h2>他們沒說出口的話</h2><p class="sub">你看對了 ${st.found} 次訊號，一共 ${st.log.length} 次。</p>
      ${pick.map((m) => `<section class="mem"><h3>${m.title}</h3><p class="sub">${ui('sent', '你傳的提示')}：${m.sent}<br>${m.found ? '你看對了：' : '你漏看了：'}${m.insight}</p>
        <p class="voice y"><b>予安心裡想</b>${m.yh}</p><p class="voice w"><b>灰狼心裡想</b>${m.wh}</p></section>`).join('')}`;
  }

  /* ── 結局收集 ── */
  const FINAL = ['love', 'self', 'duke'];
  const gallery = () => { const got = store.get('final', []); return `<div class="cgs">${FINAL.map((x) => got.includes(x) ? `<figure><img src="img/${LEVELS[2].endings[x].cg}.webp" alt=""><figcaption>${LEVELS[2].endings[x].name}</figcaption></figure>` : '<figure class="no"><b>？</b><figcaption>還沒看過</figcaption></figure>').join('')}</div>`; };

  /* ── 第三關的最後一題：他的心，想往哪裡走 ── */
  async function finale(left) {
    const H = L.heart, E = L.endings;
    const knows = hearts() >= NEED; // 三關裡聽懂夠多次，他才想得清楚
    $('#hud').hidden = true; look('yuan', ''); look('wolf', '');
    await lines(left ? H.leftLines : H.lines);
    panel.className = '';
    const b = (k, ok, lock) => `<button class="btn" data-k="${k}"${ok ? '' : ' disabled'}>${ok ? `${H[k][0]}<small>${H[k][1]}</small>` : lock}</button>`;
    panel.innerHTML = `<div class="ask"><h2>${H.title}</h2><button class="tipb" aria-expanded="false" aria-controls="tip">看提示</button></div><p class="sub">${H.sub}</p><div class="opts heart">${b('love', !left, H.lockLove)}${b('self', true)}${b('duke', knows, H.lockDuke)}</div>`;
    // 提示預設關著，想看的人自己打開
    const tip = (left ? '予安已經回家了，今天沒辦法告白。' : st.c >= 8 ? '她的心情：很開心，全滿了！<br>現在告白，她會答應。'
      : `她的心情：${moodName()}，還差${st.c >= 5 ? '一點' : '很多'}才全滿。<br>現在告白，她會拒絕。`) + `<br>灰狼的心：<b class="hh">${heartRow()}</b>${knows ? ' 他想清楚了。' : ' 還沒全亮。'}`;
    $('#tip').innerHTML = tip;
    panel.querySelector('.tipb').onclick = (e) => {
      const b = e.currentTarget, on = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', on); b.textContent = on ? '關提示' : '看提示'; sfx.tap();
      $('#tip').hidden = !on;
    };
    const want = await new Promise((r) => panel.querySelectorAll('[data-k]').forEach((x) => (x.onclick = () => r(x.dataset.k))));
    sfx.key(); $('#tip').hidden = true;
    const no = want === 'love' && st.c < 8, k = no ? 'self' : want, e = E[k];
    st.end = k; st.no = no; music('end');
    await lines(left ? e.left : no ? e.no : e.lines);
    if (e.scene2) { // 換到熱炒店
      const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
      await sleep(350); A.place(e.place); $('#clock').textContent = '22:00'; $('#spy').style.display = 'none';
      await lines(e.scene2);
    }
    // 結局的插圖，先單獨看
    const cg = $('#cg'); cg.innerHTML = `<img src="img/${e.cg}.webp" alt="">`; cg.hidden = false; sfx.key();
    await say('N', e.after);
    const got = store.get('final', []); if (!got.includes(k)) got.push(k); store.set('final', got);
    store.set('lv3', { end: k, c: st.c, h: st.h, k: st.k, n: st.n, found: st.found, no, left });
    const hint = got.length === 3 ? '三種結局，你都看過了。謝謝你，陪他們走到這裡。'
      : !got.includes('duke') && !knows ? '還有一個答案，灰狼沒有想清楚。他傳訊息給你的時候，慢慢聽他說，集滿三顆心（現在 ' + heartRow() + '）。三關都可以重玩。'
      : !got.includes('love') && no ? '想要「兩盞水燈」，她的心情要到「很開心」。' : '最後一題選不一樣的答案，會有不一樣的結局。';
    cover.className = 'on'; $('#app').inert = true;
    cover.innerHTML = `<div class="report" data-native><p class="tag">${e.tag}</p><h1>${e.name}</h1><img class="cg" src="img/${e.cg}.webp" alt="">
      <p class="lesson">${e.after}</p>
      <div class="dq">${ava(e.face)}<p>${e.duke}</p></div>
      <h2>為什麼是這個結局？</h2><p class="why">${left && e.whyLeft || no && e.whyNo || e.why}</p>
      ${memories()}
      <h2>結局收集（${got.length}／3）</h2>${gallery()}<p class="sub">${hint}</p>
      <h2>接下來呢？</h2><div class="pick"><button class="btn go" id="again">再玩一次第三關<small>Duke 會用忘情燈，讓他們忘記今天</small></button>
      <button class="btn" id="home">回到標題<small>可以重玩第一關、第二關</small></button></div></div>`;
    const go = await new Promise((r) => { $('#again').onclick = () => r('again'); $('#home').onclick = () => r('home'); });
    cg.hidden = true; cg.innerHTML = ''; A.place(L.place);
    return [go, k];
  }

  /* ── 結尾：兩份心聲 ── */
  async function ending(left) {
    const k = left ? 'leave' : st.c >= 8 ? 'good' : 'polite', e = L.endings[k];
    st.end = k; $('#hud').hidden = true;
    for (const l of (k === 'good' && !st.named ? e.unnamed : e.lines)) await line(l);
    await say('N', left ? '她先走了。這次約會，提早結束。' : `約會結束了。第${NUM[L.no]}關，完成！`);
    const got = store.get(key('ends'), []); if (!got.includes(k)) got.push(k); store.set(key('ends'), got);
    const by = st.log.slice().sort((a, b) => b.d - a.d);
    const self = L.self[st.h >= 5 ? 0 : st.h >= 0 ? 1 : 2];
    const les = st.oil >= 3 ? 'oil' : st.h < 0 ? 'honest' : st.found < st.log.length / 2 ? 'look' : 'good';
    const worst = by[by.length - 1];
    const why = left ? `她的心情空了，所以在第 ${st.log.length} 題後先離開。最讓她不舒服的是「${worst.title}」那一題，你傳的提示是：${worst.sent}。`
      : `${moments.length} 題都完成了，第${NUM[L.no]}關到這裡結束。她最後的心情：${moodName()}。` + (k === 'good' ? '所以她主動約了下次！' : '心情條全滿，她就會主動約下次。');
    cover.className = 'on'; $('#app').inert = true;
    cover.innerHTML = `<div class="report" data-native><p class="tag">${left ? '約會提早結束' : `第${NUM[L.no]}關完成`}（${e.tag}）</p><h1>${e.name}</h1>
      <div class="dq">${ava(e.face || (k === 'good' ? 'shout' : 'oops'))}<p>${e.duke}</p></div>
      <h2>為什麼是這個結果？</h2><p class="why">${why}</p>
      ${memories()}
      <section class="mem"><h3>回家路上</h3><p class="voice w"><b>灰狼問自己：我喜歡她嗎？</b>${self}</p><p class="voice w">${L.extra}</p></section>
      <h2>今天學到的事</h2><p class="lesson">${S.lessons[les]}</p>
      <h2>第${NUM[L.no]}關，你看過的結果</h2><div class="ends">${['good', 'polite', 'leave'].map((x) => `<span class="${got.includes(x) ? 'got' : ''}">${got.includes(x) ? L.endings[x].name : '？？？'}</span>`).join('')}</div>
      <h2>接下來呢？</h2><div class="pick"><button class="btn go" id="again">再玩一次<small>Duke 會用忘情燈，讓他們忘記今天</small></button>
      <button class="btn" id="next">前往下一關<small>${e.next}</small></button></div></div>`;
    store.set('lv' + L.no, { end: k, c: st.c, h: st.h, k: st.k, n: st.n, found: st.found, named: !!st.named, off: st.off });
    const go = await new Promise((r) => {
      $('#again').onclick = () => r('again');
      $('#next').onclick = () => r('next');
    });
    return [go, k];
  }

  /* ── 再玩一次：Duke 牌忘情燈 ── */
  async function wipe(k) {
    const n = store.get(key('wipes'), 0) + 1, W = L.wipe, list = n === 1 ? W.first : n === 2 ? W.second : W.more;
    const lamp = $('#lamp'), pose = (p) => lamp.querySelectorAll('.pose').forEach((im) => im.classList.toggle('on', im.dataset.p === p));
    cover.className = ''; cover.innerHTML = ''; $('#app').inert = false; props(); $('#dusk').setAttribute('opacity', 0);
    if (n > 1) skippable();
    if (k === 'good') act(['smile', 'bag', 'in'], ['soft', 'rest', 'mid']);
    await line(L.back[k]);
    st.off = false; // 耳機戴回去
    act(['wide', 'rest', 'mid'], ['nerv', 'grip', 'mid']);
    $('#spy').style.display = 'none'; lamp.classList.add('on');
    for (const s of list) {
      if (skip) break;
      if (s.lamp) pose(s.lamp);
      if (s.flash) await flash(pose);
      else await line([s.l[0], s.l[1].replace('{n}', n + 1), ...s.l.slice(2)]);
    }
    if (skip) await flash(pose);
    store.set(key('wipes'), n); unskip();
    lamp.classList.remove('on'); pose(''); $('#spy').style.display = '';
  }
  async function flash(pose) {
    pose('flash'); $('#lamp').classList.add('lit'); panel.className = ''; panel.innerHTML = '<div class="talk"><p class="boom">啪！</p></div>';
    await sleep(420); sfx.flash();
    const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    await sleep(380); // 全白的時候，換成呆住的樣子
    act(['calm', 'cup', 'mid'], ['calm', 'cup', 'mid']); $('#lamp').classList.remove('lit');
    await sleep(700);
    for (const w of ['yuan', 'wolf']) { flick(w, 'blink', 170); setTimeout(() => flick(w, 'blink', 170), 420); }
    await sleep(700);
  }

  function title() {
    music('title');
    const old = store.get('lv1', null), top = store.get('lv2', null) ? 3 : 2; // 玩到哪一關
    cover.className = 'on'; $('#app').inert = true;
    cover.innerHTML = `<div class="title"><header><h1>聽 Duke 的</h1><p>指導灰狼談戀愛</p></header>
      <svg viewBox="-110 -112 220 250" preserveAspectRatio="xMidYMax meet"><g stroke="#ffd34d" stroke-width="7" opacity=".28">${Array.from({ length: 24 }, (_, i) => `<path d="M0,20 L0,-420" transform="rotate(${i * 15} 0 20)"/>`).join('')}</g>${A.big()}</svg>
      <div class="box"><p>你是浪漫Duke，自稱情場公爵。今天要用耳機，教超內向的灰狼約會。</p>${old ? `<button class="btn go" data-lv="${top}">第${NUM[top]}關：${LEVELS[top - 1].short}</button><div class="three">${[1, 2, 3].filter((n) => n < top).map((n) => `<button class="btn" data-lv="${n}">第${NUM[n]}關</button>`).join('')}<button class="btn" id="ends">結局 ${store.get('final', []).length}/3</button></div>` : '<button class="btn go" data-lv="1">開始約會</button>'}</div></div>`;
    return new Promise((r) => {
      cover.querySelectorAll('[data-lv]').forEach((b) => (b.onclick = () => r(+b.dataset.lv)));
      if (old) $('#ends').onclick = () => {
        cover.innerHTML = `<div class="report" data-native><h1>結局收集</h1><p class="sub">第三關的最後，灰狼會自己選一條路。</p>${gallery()}<div class="pick"><button class="btn go" id="back">回到標題</button></div></div>`;
        $('#back').onclick = () => r(title());
      };
    });
  }

  /* ── 轉場：圓形收起來 → 這一關的插畫和名字 → 圓形打開。點一下可以快一點 ── */
  async function travel(no, ready) {
    const T = LEVELS[no - 1], el = $('#travel'), img = new Image(); let hurry = null;
    const wait = (ms) => Promise.race([sleep(ms), new Promise((r) => (hurry = r))]);
    img.src = `img/go_${no}.webp`; img.alt = ''; img.style.objectPosition = ['', '38% 52%', '58% 61%', '100% 40%'][no]; // 直的看左右、橫的看上下，三個人都要在畫面裡
    el.innerHTML = '<div class="far"></div><div class="pic"></div><div class="name"><span></span><b></b><i></i></div>';
    el.querySelector('.far').style.backgroundImage = `url(img/go_${no}.webp)`; // 直的手機比圖高，下面用同一張圖的模糊版補滿
    el.querySelector('.pic').append(img);
    el.querySelector('span').textContent = `第${NUM[no]}關`; el.querySelector('b').textContent = T.short; el.querySelector('i').textContent = T.when;
    el.className = 'in'; el.hidden = false; el.onclick = () => { if (hurry) hurry(); };
    await sleep(650); // 全黑了，才在後面換場景
    ready();
    await Promise.race([img.decode().catch(() => {}), sleep(2500)]); // 網路慢也不會卡住
    el.className = 'show'; sfx.key();
    await wait(3400);
    el.className = 'out'; await sleep(750);
    el.hidden = true; el.innerHTML = ''; el.onclick = null;
  }

  /* ── 開始一關：第二關會接著第一關的結果 ── */
  function setup(no) {
    L = LEVELS[no - 1]; A.place(L.place);
    const p = no > 1 && store.get('lv' + (no - 1), null), end = p ? p.end : 'polite';
    moments = L.moments.filter((m) => !m.when || m.when.includes(end));
    callname = p && (p.named || p.end === 'good') ? '暉朗' : '灰狼';
    st = { c: p ? { good: 2, polite: 0, leave: -2 }[end] : 0, n: end === 'good' && p ? 1 : -1, h: 0, oil: 0, k: 0, found: 0, off: false, named: callname === '暉朗', log: [] };
    pose = {}; window.__st = st; window.__moments = moments;
    $('#dusk').setAttribute('opacity', 0); props(); $('#clock').textContent = moments[0].time; $('#dots').innerHTML = ''; $('#hud').hidden = true;
    act(['calm', 'cup', 'mid'], ['nerv', 'grip', 'mid']);
  }

  function toggles() {
    $('#bLimit').textContent = limit ? '限時：開' : '限時：關'; $('#bSound').textContent = sound ? '聲音：開' : '聲音：關';
  }
  $('#bLimit').onclick = () => { limit = !limit; store.set('limit', limit); toggles(); };
  $('#bSound').onclick = () => { sound = !sound; store.set('sound', sound); toggles(); sound ? tryPlay() : bgm.pause(); };

  async function main() {
    toggles();
    ['bookstore', 'duke_book', 'river', 'duke_fish', 'stirfry', 'end_love', 'end_self', 'end_duke', 'duke_face_touch', 'duke_face_lone', 'wolf_face', 'go_1', 'go_2', 'go_3'].forEach((n) => { new Image().src = `img/${n}.webp`; }); // 先載好，換關才不會閃
    idle('yuan'); idle('wolf'); setup(1);
    let no = await title(), intro = true, fresh = true; // fresh：剛從標題進來，開頭音樂先放完開場
    for (;;) {
      const open = () => { setup(no); if (!intro || !fresh) music('lv' + no); cover.className = ''; cover.innerHTML = ''; panel.className = ''; panel.innerHTML = ''; if (intro && no === 1) { act('gone'); $('#scene').classList.add('past'); } };
      if (intro) await travel(no, open); else open(); // 忘情燈重玩，不用轉場
      $('#app').inert = false;
      if (intro) {
        if (store.get('lv' + no, null)) skippable(); // 玩過這一關，開場可以跳過
        // 第一關的前五句是三年前的回憶
        for (const [k, l] of L.intro.entries()) { if (k === 5) { $('#scene').classList.remove('past'); music('lv' + no); } await line(l); }
        $('#scene').classList.remove('past'); unskip();
      }
      music('lv' + no); fresh = false;
      let ok = true;
      for (let i = 0; ok && i < moments.length; i++) ok = await moment(moments[i], i);
      const [go, k] = await (L.heart ? finale(!ok) : ending(!ok));
      intro = go !== 'again';
      if (go === 'next') no++; else if (go === 'home') { setup(1); no = await title(); fresh = true; } else { music('lv' + no); await wipe(k); }
    }
  }
  main();
})();
