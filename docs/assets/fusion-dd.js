// D-D fusion animation for the fusion page.
// Two deuterons accelerate toward each other, slow against their electrostatic
// repulsion, fuse, then split into one of the two equally likely branches:
//   D + D -> T (1.01 MeV) + p (3.02 MeV)
//   D + D -> 3He (0.82 MeV) + n (2.45 MeV)
// Momentum is conserved, so the light product leaves 3x faster than the heavy one.
// Neutrons fly into a detector: they bounce around and slow down (thermalize) in a
// moderator, then are absorbed by the detector tube and counted, which is the proof
// that fusion happened. Proton branches produce no neutron, so nothing is counted.
// The same four nucleons are used for the whole cycle and every change of
// arrangement is eased, so nothing snaps from one frame to the next.
(function () {
    var fig = document.querySelector('.dd');
    if (!fig) return;
    var svg = fig.querySelector('.dd-stage');
    var space = fig.querySelector('.dd-space');
    var eqs = fig.querySelectorAll('.dd-eq');
    var NS = 'http://www.w3.org/2000/svg';
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var R = 10;                                   // nucleon radius (px)
    var CYCLE = 7.8;                              // seconds per reaction
    var T_FUSE = 1.9, T_SPLIT = 2.35, T_FADE = 7.0, FADE = 0.6;
    var WALK = 1.0;                               // seconds spent slowing inside the moderator
    var BLEND_FUSE = 0.3, BLEND_SPLIT = 0.35;     // easing into each new arrangement

    // Nucleons: 0,1 = first deuteron (p, n); 2,3 = second deuteron (n, p).
    var KINDS = ['P', 'N', 'N', 'P'];
    // Per branch: which nucleons form the heavy and light product, plus labels.
    var BRANCHES = [
        { heavy: [0, 1, 2], light: [3], names: ['Tritium', 'Proton'], mev: ['1.01 MeV', '3.02 MeV'] },
        { heavy: [0, 3, 1], light: [2], names: ['³He', 'Neutron'], mev: ['0.82 MeV', '2.45 MeV'] }
    ];

    function el(tag, attrs, parent) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        (parent || svg).appendChild(e);
        return e;
    }
    function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
    function prog(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
    function smooth(x) { return x * x * (3 - 2 * x); }
    function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
    function lerp(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }

    // Offsets of n nucleons packed in a nucleus, rotated by angle a.
    var SHAPES = {
        1: [[0, 0]],
        2: [[-0.55, 0], [0.55, 0]],
        3: [[0, -0.62], [-0.58, 0.36], [0.58, 0.36]],
        4: [[-0.55, -0.5], [0.55, 0.5], [0.55, -0.5], [-0.55, 0.5]]
    };
    function shape(n, a) {
        var c = Math.cos(a), s = Math.sin(a);
        return SHAPES[n].map(function (p) {
            var x = p[0] * R * 1.6, y = p[1] * R * 1.6;
            return [x * c - y * s, x * s + y * c];
        });
    }

    // Stage size; the reaction sits in the open area above the key.
    var W = 0, H = 0, CX = 0, CY = 0;
    var MW = 54, MH = 72, DX = 0, DY = 0;         // detector (moderator) size and centre
    function resize() {
        var r = svg.getBoundingClientRect();
        W = r.width; H = r.height;
        CX = W / 2;
        CY = space.offsetTop + space.offsetHeight * 0.47;
        var narrow = W < 520;
        MW = narrow ? 44 : 54; MH = narrow ? 58 : 72;
        DX = W - (narrow ? 14 : 24) - MW / 2;
        DY = CY + (narrow ? 50 : 56);                   // below the line the nuclei collide on
        svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
        placeDetector();
    }

    // Scene, built once. The detector sits behind everything else.
    var det = el('g', {});
    var modBox = el('rect', { rx: 6, fill: '#e6e6e8', stroke: 'rgba(26,26,27,0.18)', 'stroke-width': 1 }, det);
    var tube = el('rect', { width: 14, height: 46, rx: 7, fill: '#fff', stroke: '#1a1a1b', 'stroke-width': 1 }, det);
    var tubeGlow = el('rect', { width: 14, height: 46, rx: 7, fill: '#1a1a1b', opacity: 0 }, det);
    var ping = el('circle', { fill: 'none', stroke: '#1a1a1b', 'stroke-width': 1, opacity: 0 }, det);
    var detName = el('text', { 'font-size': 11, 'text-anchor': 'end', 'fill-opacity': 0.6 }, det);
    detName.textContent = 'Neutron detector';
    var detCount = el('text', { 'font-size': 13, 'text-anchor': 'end' }, det);
    var count = 0;
    function setCount() { detCount.textContent = count + (count === 1 ? ' neutron' : ' neutrons') + ' counted'; }
    setCount();
    function placeDetector() {
        modBox.setAttribute('x', DX - MW / 2); modBox.setAttribute('y', DY - MH / 2);
        modBox.setAttribute('width', MW); modBox.setAttribute('height', MH);
        var th = MH - 26;
        [tube, tubeGlow].forEach(function (e) { e.setAttribute('x', DX - 7); e.setAttribute('y', DY - th / 2); e.setAttribute('height', th); });
        ping.setAttribute('cx', DX); ping.setAttribute('cy', DY);
        detName.setAttribute('x', DX + MW / 2); detName.setAttribute('y', DY + MH / 2 + 16);
        detCount.setAttribute('x', DX + MW / 2); detCount.setAttribute('y', DY + MH / 2 + 32);
    }
    var flash = el('circle', { fill: 'none', stroke: '#1a1a1b', 'stroke-width': 1.5, opacity: 0 });
    var glow = el('circle', { fill: '#1a1a1b', opacity: 0 });
    var trails = [0, 1].map(function () {
        return el('line', { stroke: '#1a1a1b', 'stroke-width': 1, 'stroke-dasharray': '2 5', opacity: 0 });
    });
    function label() {
        var t = el('text', { 'font-size': 13, 'text-anchor': 'middle', opacity: 0 });
        return { t: t, a: el('tspan', {}, t), b: el('tspan', { 'font-size': 11, 'fill-opacity': 0.6, dx: 6 }, t) };
    }
    var dLabels = [label(), label()];
    dLabels.forEach(function (l) { l.a.textContent = 'D'; });
    var pLabels = [label(), label()];
    var nodes = KINDS.map(function (k) {
        return el('circle', k === 'P'
            ? { r: R, fill: '#cfcfd2', stroke: 'rgba(26,26,27,0.25)', 'stroke-width': 1, opacity: 0 }
            : { r: R, fill: '#1a1a1b', opacity: 0 });
    });

    var branch = 0, angle = -0.4;
    var entry = null, tEntry = 0, walk = [], counted = false;
    function startCycle(b) {
        branch = b;
        counted = false;
        if (b === 1) {
            // Aim the neutron at the moderator's open face, then plan a slowing,
            // bouncing path through the moderator that ends at the detector tube.
            entry = [DX - MW / 2, DY + (Math.random() - 0.5) * 24];
            angle = Math.atan2(entry[1] - CY, entry[0] - CX);
            var dEntry = Math.hypot(entry[0] - CX, entry[1] - CY), v = (W / 2 + 60) / 4, lo = 0, hi = 30;
            for (var k = 0; k < 40; k++) { var mid = (lo + hi) / 2; (travel(mid, v) < dEntry ? lo = mid : hi = mid); }
            tEntry = lo;
            var bx = MW / 2 - 6, by = MH / 2 - 6;
            walk = [entry,
                [DX + bx * (0.2 + Math.random() * 0.5), DY - by * (0.3 + Math.random() * 0.6)],
                [DX - bx * (0.3 + Math.random() * 0.5), DY + by * (0.2 + Math.random() * 0.6)],
                [DX + bx * (0.4 + Math.random() * 0.4), DY + by * (0.1 + Math.random() * 0.4)],
                [DX, DY]];
        } else {
            entry = null;
            angle = -(0.45 + Math.random() * 0.3);
        }
        var B = BRANCHES[b];
        pLabels.forEach(function (l, i) { l.a.textContent = B.names[i]; l.b.textContent = B.mev[i]; });
        eqs.forEach(function (e, i) { e.classList.toggle('is-active', i === b); });
    }

    // Phase A: the two deuterons approach. Speed rises, then eases off as they
    // close in against the repulsion, reaching zero speed exactly at contact.
    function approachX(t) {
        var far = W / 2 + 40, touch = 1.1 * R;
        var u = prog(t, 0, T_FUSE);
        return far - (far - touch) * (1 - Math.pow(1 - u * u, 2));
    }
    function posApproach(t) {
        var x = approachX(t), spin = t * 1.4;
        var a = shape(2, spin), b = shape(2, -spin);
        return [[CX - x + a[0][0], CY + a[0][1]], [CX - x + a[1][0], CY + a[1][1]],
                [CX + x + b[0][0], CY + b[0][1]], [CX + x + b[1][0], CY + b[1][1]]];
    }
    // Phase B: the fused nucleus, gently turning and breathing.
    function posFused(t) {
        var s = shape(4, t * 2.2), k = 1 + 0.04 * Math.sin(t * 9);
        return s.map(function (p) { return [CX + p[0] * k, CY + p[1] * k]; });
    }
    // Phase C: products fly apart. They ease up to speed instead of starting
    // at full speed; the light one travels 3x as far as the heavy one.
    var TAU = 0.18;
    function travel(dt, v) { return v * (dt - TAU * (1 - Math.exp(-dt / TAU))); }
    function productCentres(t) {
        var dt = Math.max(0, t - T_SPLIT);
        var vLight = (W / 2 + 60) / 4;
        var c = Math.cos(angle), s = Math.sin(angle);
        var dh = travel(dt, vLight / 3), dl = travel(dt, vLight);
        var light = [CX + c * dl, CY + s * dl];
        var w = walkProgress(t);
        if (w > 0) light = along(walk, easeOut(Math.min(w, 1)));   // decelerating: thermalizing
        return [[CX - c * dh, CY - s * dh], light];
    }
    function along(pts, u) {
        var lens = [], total = 0;
        for (var i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
        var d = u * total;
        for (var j = 0; j < lens.length; j++) {
            if (d <= lens[j] || j === lens.length - 1) return lerp(pts[j], pts[j + 1], lens[j] ? clamp(d / lens[j], 0, 1) : 1);
            d -= lens[j];
        }
    }
    // Neutron state after it reaches the detector: 0 = in flight, 0..1 = slowing, >1 = absorbed.
    function walkProgress(t) {
        if (!entry) return 0;
        var tw = t - T_SPLIT - tEntry;
        return tw <= 0 ? 0 : tw / WALK;
    }
    function posProducts(t) {
        var B = BRANCHES[branch], ctr = productCentres(t), out = [];
        var hs = shape(3, -t * 1.2);
        B.heavy.forEach(function (n, i) { out[n] = [ctr[0][0] + hs[i][0], ctr[0][1] + hs[i][1]]; });
        out[B.light[0]] = ctr[1];
        return out;
    }

    function show(e, o) { e.setAttribute('opacity', o.toFixed(3)); }
    function setLabel(l, x, y, o, free) {
        if (!free) x = clamp(x, 64, W - 64);
        l.t.setAttribute('x', x.toFixed(1)); l.t.setAttribute('y', y.toFixed(1)); show(l.t, o);
    }

    function frame(t) {
        var fadeIn = smooth(prog(t, 0, 0.4));
        var fadeOut = 1 - smooth(prog(t, T_FADE, T_FADE + FADE));

        // Nucleon positions, eased between arrangements.
        var pos;
        if (t < T_FUSE) pos = posApproach(t);
        else if (t < T_SPLIT) {
            var from = posApproach(T_FUSE), to = posFused(t), k = smooth(prog(t, T_FUSE, T_FUSE + BLEND_FUSE));
            pos = to.map(function (p, i) { return lerp(from[i], p, k); });
        } else {
            var f2 = posFused(T_SPLIT), t2 = posProducts(t), k2 = smooth(prog(t, T_SPLIT, T_SPLIT + BLEND_SPLIT));
            pos = t2.map(function (p, i) { return lerp(f2[i], p, k2); });
        }
        var o = t < T_SPLIT ? fadeIn : fadeOut;
        var w = walkProgress(t), lightNode = BRANCHES[branch].light[0];
        nodes.forEach(function (n, i) {
            n.setAttribute('cx', pos[i][0].toFixed(2));
            n.setAttribute('cy', pos[i][1].toFixed(2));
            var absorbed = entry && i === lightNode ? 1 - smooth(prog(w, 0.92, 1.05)) : 1;
            show(n, o * absorbed);
        });

        // Detection: the tube flashes, a ring pings out, and the count goes up.
        if (entry && w >= 1 && !counted) { counted = true; count++; setCount(); }
        var since = entry ? (w - 1) * WALK : -1;            // seconds since absorption
        var fl = since >= 0 ? prog(since, 0, 0.9) : 1;
        show(tubeGlow, since >= 0 ? (1 - smooth(fl)) * 0.85 : 0);
        ping.setAttribute('r', (14 + easeOut(fl) * 46).toFixed(1));
        show(ping, since >= 0 ? (1 - smooth(fl)) * 0.6 : 0);

        // "D" labels ride above each deuteron and fade before contact.
        var x = approachX(t), dl = fadeIn * (1 - smooth(prog(t, 0.9, 1.4)));
        setLabel(dLabels[0], CX - x, CY - 2.4 * R, t < T_FUSE ? dl : 0, true);
        setLabel(dLabels[1], CX + x, CY - 2.4 * R, t < T_FUSE ? dl : 0, true);

        // Fusion flash: an expanding ring and a soft glow.
        var f = prog(t, T_FUSE, T_FUSE + 0.9);
        flash.setAttribute('cx', CX); flash.setAttribute('cy', CY);
        flash.setAttribute('r', (2 * R + easeOut(f) * Math.min(W, 2 * CY) * 0.45).toFixed(1));
        show(flash, t >= T_FUSE ? (1 - smooth(f)) * 0.5 : 0);
        var g = prog(t, T_FUSE - 0.05, T_FUSE + 0.6);
        glow.setAttribute('cx', CX); glow.setAttribute('cy', CY);
        glow.setAttribute('r', (2.2 * R + easeOut(g) * 2.2 * R).toFixed(1));
        show(glow, t >= T_FUSE - 0.05 ? Math.sin(Math.PI * g) * 0.12 : 0);

        // Product labels and trails.
        var ctr = productCentres(t);
        ctr.forEach(function (c, i) {
            var lo = t >= T_SPLIT ? smooth(prog(t, T_SPLIT + 0.45, T_SPLIT + 0.85)) * fadeOut : 0;
            var edge = Math.min(c[0], W - c[0], c[1], H - c[1]);
            lo *= smooth(clamp((edge + R) / 60, 0, 1));          // fade as the particle leaves
            if (i === 1 && entry) lo *= 1 - smooth(clamp((t - T_SPLIT - tEntry + 0.35) / 0.35, 0, 1));
            if (i === 1 && entry && walkProgress(t) > 0) c = entry;   // trail ends where it entered
            var up = (i ? Math.sin(angle) : -Math.sin(angle)) < 0;   // label on the outer side of travel
            setLabel(pLabels[i], c[0], clamp(c[1] + (up ? -2.6 * R : 3.2 * R), 16, H - 8), lo);
            var tr = trails[i];
            tr.setAttribute('x1', CX); tr.setAttribute('y1', CY);
            tr.setAttribute('x2', c[0].toFixed(1)); tr.setAttribute('y2', c[1].toFixed(1));
            show(tr, t >= T_SPLIT ? 0.35 * fadeOut * smooth(prog(t, T_SPLIT, T_SPLIT + 0.3)) : 0);
        });
    }

    var start = null, raf = null, cycle = -1;
    function tick(now) {
        if (start === null) start = now;
        var elapsed = (now - start) / 1000;
        var c = Math.floor(elapsed / CYCLE);
        if (c !== cycle) { cycle = c; resize(); startCycle(c % 2); }
        frame(elapsed - c * CYCLE);
        raf = requestAnimationFrame(tick);
    }
    function play() { if (raf === null) { start = null; cycle = -1; raf = requestAnimationFrame(tick); } }
    function stop() { if (raf !== null) { cancelAnimationFrame(raf); raf = null; } }

    resize();
    window.addEventListener('resize', resize);
    if (reduced) {
        // Static frame: the reaction mid-split, both branches listed.
        startCycle(0); angle = -0.4; frame(T_SPLIT + 1.2);
        eqs.forEach(function (e) { e.classList.add('is-active'); });
        return;
    }
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
            entries[0].isIntersecting ? play() : stop();
        }, { threshold: 0.2 }).observe(fig);
    } else {
        play();
    }
})();
