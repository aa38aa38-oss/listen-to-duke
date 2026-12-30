/* 人物與場景：Gemini 畫的圖，由 原圖/去背.py 切好放在 img/ */
(function () {
  const Y = ['calm', 'smile', 'happy', 'sad', 'cross', 'hold', 'away', 'wide', 'flat', 'shy', 'bag', 'bagaway'];
  const W = ['nerv', 'calm', 'down', 'soft', 'ear', 'shy', 'off', 'open'];
  // 每張人物圖都是 900x830，頭的中心在 x=450，腰在最下面
  const K = .302, BOTTOM = 374, EDGE = 352;            // EDGE：桌子後緣的高度
  const HEAD = { wolf: 108, yuan: 294 };

  /* 劇本的姿勢 → 用哪張圖 */
  function yuan(p) {
    const [f, a] = p;
    if (a === 'cross' || f === 'avert' && a !== 'bag') return 'cross';
    if (a === 'mouth') return f === 'happy' ? 'happy' : 'hold';
    if (a === 'bag') return /avert|away|flat|down|wide/.test(f) ? 'bagaway' : 'bag';
    return { down: 'sad' }[f] || (Y.includes(f) ? f : 'calm');
  }
  // 第三關沒有耳機：這四個姿勢有「沒耳機」的版本（原圖/第三關/拿掉耳機.py）
  const BARE = ['nerv', 'calm', 'down', 'soft'];
  function wolf(p, off, bare) {
    const [f, a] = p;
    if (bare) { const n = wolf(p[1] === 'ear' ? ['shy', 'ear'] : p); return BARE.includes(n) ? n + '_n' : n; }
    if (off) return a === 'off' || /down|nerv/.test(f) ? 'off' : 'open';
    if (a === 'ear') return f === 'shy' ? 'shy' : 'ear';
    if (a === 'grip' || f === 'nerv') return f === 'down' ? 'down' : f === 'shy' ? 'shy' : 'nerv';
    return W.includes(f) ? f : 'calm';
  }
  const GUEST = ['mi_look', 'mi_smile', 'zhe_hi', 'zhe_laugh', 'duke_crash', 'du_fish', 'du_true', 'du_blush', 'du_tear'];
  // 換場景：背景和 Duke 躲的樣子
  const PLACE = { cafe: ['cafe', 'duke_spy'], book: ['bookstore', 'duke_book'], river: ['river', 'duke_fish'], stirfry: ['stirfry', 'duke_fish'] };
  function place(k) {
    document.querySelectorAll('.bg').forEach((im) => im.setAttribute('href', `img/${PLACE[k][0]}.webp`));
    document.querySelector('.peek').setAttribute('href', `img/${PLACE[k][1]}.webp`);
  }
  const LEAN = { mid: [0, 0, 1], in: [9, 0, 1.035], back: [-9, 0, .965] };
  function lean(l, dir) { const v = LEAN[l] || LEAN.mid; return `translate(${v[0] * dir}px,0) scale(${v[2]})`; }

  /* 眼神：只換眼睛那一小塊（由 原圖/眼神/切眼神.py 切好，每個姿勢一格） */
  const EYES = {
    yuan: { list: ['calm', 'smile', 'sad', 'cross', 'away', 'wide', 'flat', 'shy', 'bag', 'bagaway'], x: 330, y: 180, w: 220, h: 120 },
    wolf: { list: W, x: 370, y: 180, w: 210, h: 120 }
  };
  function eyes(who) {
    const e = EYES[who], x = HEAD[who] - 450 * K + e.x * K, y = BOTTOM - 830 * K + e.y * K;
    const star = (sx, sy, r) => `<path d="M0,-${r} Q0,0 ${r},0 Q0,0 0,${r} Q0,0 -${r},0 Q0,0 0,-${r}" transform="translate(${sx} ${sy})"/>`;
    return ['blink', 'side', 'star'].map((k) => `<svg class="eye" data-e="${k}" x="${x}" y="${y}" width="${e.w * K}" height="${e.h * K}" viewBox="0 0 ${e.w} ${e.h}" preserveAspectRatio="none"><image href="img/eye_${who}_${k}.webp" width="${e.w * e.list.length}" height="${e.h}"/></svg>`).join('')
      + `<g class="twinkle">${star(x + e.w * K + 3, y + 5, 7)}${star(x + e.w * K + 11, y + 15, 4)}${star(x - 3, y + 7, 5)}</g>`;
  }
  function person(who, list) {
    const w = 900 * K, h = 830 * K, x = HEAD[who] - w / 2;
    return `<g id="${who}" class="ch"><g class="lean" style="transform-origin:${HEAD[who]}px ${BOTTOM}px"><g class="breathe">${list.map((n) =>
      `<image class="pose" data-p="${n}" href="img/${who}_${n}.webp" x="${x}" y="${BOTTOM - h}" width="${w}" height="${h}"/>`).join('')}${eyes(who)}</g></g></g>`;
  }
  function scene() {
    const bw = 520, bh = bw * 4 / 3, by = EDGE - bh * .738, bx = 200 - bw / 2;
    const bg = `<image class="bg" href="img/cafe.webp" x="${bx}" y="${by}" width="${bw}" height="${bh}" preserveAspectRatio="none"/>`;
    return `<defs><clipPath id="tbl"><rect x="-400" y="${EDGE}" width="1200" height="400"/></clipPath>
        <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1408" stop-opacity=".42"/><stop offset="1" stop-color="#2a1408" stop-opacity="0"/></linearGradient>
        <radialGradient id="lampglow"><stop offset="0" stop-color="#fff7b0"/><stop offset="1" stop-color="#ffd34d" stop-opacity="0"/></radialGradient></defs>
      <rect x="-600" y="-600" width="1600" height="1600" fill="#6b4a30"/>${bg}
      <g id="spy"><image class="peek" href="img/duke_spy.webp" x="136" y="212" width="142" height="142"/></g>
      <g id="guest">${GUEST.map((n) => `<image class="pose" data-p="${n}" href="img/${n}.webp" x="${200 - 450 * .27}" y="${EDGE + 14 - 830 * .27}" width="${900 * .27}" height="${830 * .27}"/>`).join('')}</g>
      ${person('wolf', W.concat(BARE.map((n) => n + '_n')))}${person('yuan', Y)}
      <g clip-path="url(#tbl)">${bg}<rect x="-400" y="${EDGE}" width="1200" height="16" fill="url(#shade)"/></g>
      <image id="cake" href="img/cake.webp" x="158" y="308" width="84" height="84" style="display:none"/>
      <image id="radio" href="img/radio.webp" x="152" y="292" width="96" height="96" style="display:none"/>
      <image id="lantern" href="img/lantern.webp" x="160" y="296" width="82" height="82" style="display:none"/>
      <g id="lamp"><circle id="glow" cx="131" cy="296" r="70" fill="url(#lampglow)"/>${['lamp', 'shades', 'flash', 'blow'].map((n) => `<image class="pose" data-p="${n}" href="img/duke_${n}.webp" x="70" y="222" width="259" height="194"/>`).join('')}</g>
      <rect id="dusk" x="-600" y="-600" width="1600" height="1600" fill="#ff7430" opacity="0" style="mix-blend-mode:multiply" pointer-events="none"/>
      <g id="spots"></g>`;
  }
  // 看訊號的圓點位置（以頭的中心為準）
  const HAND = { calm: [-8, 292], smile: [-10, 292], sad: [-10, 288], happy: [-16, 262], cross: [-4, 330], hold: [-16, 250], away: [-24, 232], wide: [-2, 278], flat: [-14, 294], shy: [-10, 280], bag: [-2, 322], bagaway: [-14, 306] };

  window.ART = {
    scene, place, yuan, wolf, lean, HAND, HEAD, EYES,
    face: (m) => `<img src="img/duke_face_${m}.webp" alt="Duke">`,
    big: () => `<image href="img/duke_shout.webp" x="-108" y="-72" width="216" height="220" preserveAspectRatio="xMidYMax meet"/>`
  };
})();
