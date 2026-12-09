// D-D fusion animation for the fusion page.
// Two deuterons accelerate toward each other, push against their electrostatic
// repulsion, fuse, then split into one of the two equally likely branches:
//   D + D -> T (1.01 MeV) + p (3.02 MeV)
//   D + D -> 3He (0.82 MeV) + n (2.45 MeV)
// Momentum is conserved, so the light product leaves 3x faster than the heavy one.
(function () {
    var fig = document.querySelector('.dd');
    if (!fig) return;
    var svg = fig.querySelector('.dd-stage');
    var eqs = fig.querySelectorAll('.dd-eq');
    var NS = 'http://www.w3.org/2000/svg';
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var R = 10;              // nucleon radius (px)
    var CYCLE = 6.6;         // seconds per reaction
    var T_GAP = 1.5, T_FUSE = 1.85, T_SPLIT = 2.2, T_FADE = 5.9;

    // Products per branch: [heavy, light]. P = proton, N = neutron.
    var BRANCHES = [
        [{ name: 'Tritium', mev: '1.01 MeV', parts: 'PNN' }, { name: 'Proton', mev: '3.02 MeV', parts: 'P' }],
        [{ name: '\u00b3He', mev: '0.82 MeV', parts: 'PPN' }, { name: 'Neutron', mev: '2.45 MeV', parts: 'N' }]
    ];

    function el(tag, attrs, parent) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        (parent || svg).appendChild(e);
        return e;
    }
    function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
    function prog(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
    function easeIn(x) { return x * x * x; }
    function easeInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function easeOut(x) { return 1 - Math.pow(1 - x, 3); }

    // Nucleon offsets within a nucleus of n nucleons, rotated by angle a.
    function layout(n, a) {
        var pts = n === 1 ? [[0, 0]]
            : n === 2 ? [[-0.55, 0], [0.55, 0]]
            : n === 3 ? [[0, -0.62], [-0.58, 0.36], [0.58, 0.36]]
            : [[-0.55, -0.5], [0.55, -0.5], [-0.55, 0.5], [0.55, 0.5]];
        var c = Math.cos(a), s = Math.sin(a);
        return pts.map(function (p) {
            var x = p[0] * R * 1.6, y = p[1] * R * 1.6;
            return [x * c - y * s, x * s + y * c];
        });
    }

    var space = fig.querySelector('.dd-space');
    var W = 0, H = 0, CY = 0;
    function resize() {
        var r = svg.getBoundingClientRect();
        W = r.width; H = r.height;
        CY = space.offsetTop + space.offsetHeight * 0.47;   // reaction sits in the open area above the key
        svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    }

    // Scene elements (rebuilt each cycle so the branch can change).
    var layer, branch = 0, angle = 0;
    function nucleon(kind, parent) {
        return el('circle', kind === 'P'
            ? { r: R, fill: '#cfcfd2', stroke: 'rgba(26,26,27,0.25)', 'stroke-width': 1 }
            : { r: R, fill: '#1a1a1b' }, parent);
    }
    function label(parent) {
        var t = el('text', { 'font-size': 13, 'text-anchor': 'middle' }, parent);
        var a = el('tspan', {}, t), b = el('tspan', { 'font-size': 11, 'fill-opacity': 0.6, dx: 6 }, t);
        return { t: t, a: a, b: b };
    }
    var S;
    function build() {
        if (layer) layer.remove();
        layer = el('g', {});
        var flash = el('circle', { r: 0, fill: 'none', stroke: '#1a1a1b', 'stroke-width': 1.5, opacity: 0 }, layer);
        var glow = el('circle', { r: 0, fill: '#1a1a1b', opacity: 0 }, layer);
        var trails = [el('line', { stroke: '#1a1a1b', 'stroke-width': 1, 'stroke-dasharray': '2 5', opacity: 0 }, layer),
                      el('line', { stroke: '#1a1a1b', 'stroke-width': 1, 'stroke-dasharray': '2 5', opacity: 0 }, layer)];
        var dLabels = [label(layer), label(layer)];
        dLabels.forEach(function (l) { l.a.textContent = 'D'; });
        var d = [[nucleon('P', layer), nucleon('N', layer)], [nucleon('N', layer), nucleon('P', layer)]];
        var prods = BRANCHES[branch].map(function (p) {
            var g = p.parts.split('').map(function (k) { return nucleon(k, layer); });
            var l = label(layer); l.a.textContent = p.name; l.b.textContent = p.mev;
            return { nodes: g, label: l };
        });
        S = { flash: flash, glow: glow, trails: trails, dLabels: dLabels, d: d, prods: prods };
        eqs.forEach(function (e, i) { e.classList.toggle('is-active', i === branch); });
    }

    function place(nodes, cx, cy, a, jitter, t) {
        var pts = layout(nodes.length, a);
        nodes.forEach(function (n, i) {
            var jx = jitter ? Math.sin(t * 37 + i * 2.1) * jitter : 0;
            var jy = jitter ? Math.cos(t * 41 + i * 1.7) * jitter : 0;
            n.setAttribute('cx', cx + pts[i][0] + jx);
            n.setAttribute('cy', cy + pts[i][1] + jy);
        });
    }
    function show(e, o) { e.setAttribute('opacity', o); }
    function setLabel(l, x, y, o, free) { if (!free) x = clamp(x, 64, W - 64); l.t.setAttribute('x', x); l.t.setAttribute('y', y); show(l.t, o); }

    function frame(t) {
        var cx = W / 2, cy = CY;
        var fadeOut = 1 - prog(t, T_FADE, T_FADE + 0.5);
        var fadeIn = prog(t, 0, 0.35);

        // 1. Approach: accelerate in, then creep against the Coulomb barrier.
        var far = W / 2 + 30, gap = 3.2 * R, touch = 1.1 * R;
        var x;
        if (t < T_GAP) x = far - (far - gap) * easeIn(prog(t, 0, T_GAP));
        else x = gap - (gap - touch) * easeInOut(prog(t, T_GAP, T_FUSE));
        var tremble = t > T_GAP && t < T_FUSE ? 1.2 : 0;
        var spin = t * 2.2;
        var before = t < T_FUSE;
        var merged = t >= T_FUSE && t < T_SPLIT;
        S.d.forEach(function (nodes, i) {
            nodes.forEach(function (n) { show(n, before || merged ? fadeIn : 0); });
            if (before) place(nodes, cx + (i ? x : -x), cy, i ? -spin : spin, tremble, t);
        });
        if (merged) place([S.d[0][0], S.d[1][1], S.d[0][1], S.d[1][0]], cx, cy, t * 6, 2, t);
        S.dLabels.forEach(function (l, i) {
            setLabel(l, cx + (i ? x : -x), cy - 2.4 * R, before ? fadeIn * (1 - prog(t, 0.9, 1.35)) : 0, true);
        });

        // 2. Fusion flash.
        var f = prog(t, T_FUSE, T_FUSE + 0.7);
        S.flash.setAttribute('cx', cx); S.flash.setAttribute('cy', cy);
        S.flash.setAttribute('r', 2 * R + easeOut(f) * Math.min(W, 2 * CY) * 0.45);
        show(S.flash, t >= T_FUSE ? (1 - f) * 0.5 : 0);
        var g = prog(t, T_FUSE, T_FUSE + 0.45);
        S.glow.setAttribute('cx', cx); S.glow.setAttribute('cy', cy);
        S.glow.setAttribute('r', 2.2 * R + g * 2 * R);
        show(S.glow, t >= T_FUSE ? (1 - g) * 0.12 : 0);

        // 3. Split: heavy and light products fly apart along opposite directions.
        var after = t >= T_SPLIT;
        var dt = Math.max(0, t - T_SPLIT);
        var vLight = (W / 2 + 60) / 4;              // slow enough to read the labels
        var speeds = [vLight / 3, vLight];          // momentum: m_heavy = 3 * m_light
        var dir = [[-Math.cos(angle), -Math.sin(angle)], [Math.cos(angle), Math.sin(angle)]];
        S.prods.forEach(function (p, i) {
            var d = speeds[i] * dt;
            var px = cx + dir[i][0] * d, py = cy + dir[i][1] * d;
            p.nodes.forEach(function (n) { show(n, after ? fadeOut : 0); });
            if (after) place(p.nodes, px, py, t * (i ? 3 : -1.5), 0, t);
            var lo = after ? prog(t, T_SPLIT + 0.15, T_SPLIT + 0.5) * fadeOut : 0;
            var edge = Math.min(px, W - px, py, H - py);   // fade the label as the particle leaves
            lo *= clamp((edge + R) / 50, 0, 1);
            setLabel(p.label, px, clamp(py + (py < cy ? 3.2 * R : -2.6 * R), 16, H - 8), lo);
            var tr = S.trails[i];
            tr.setAttribute('x1', cx); tr.setAttribute('y1', cy);
            tr.setAttribute('x2', px); tr.setAttribute('y2', py);
            show(tr, after ? 0.35 * fadeOut : 0);
        });
    }

    var start = null, raf = null, cycle = -1;
    function tick(now) {
        if (start === null) start = now;
        var elapsed = (now - start) / 1000;
        var c = Math.floor(elapsed / CYCLE);
        if (c !== cycle) {
            cycle = c; branch = c % 2;
            resize();
            angle = (branch ? 1 : -1) * (0.25 + Math.random() * 0.35);
            build();
        }
        frame(elapsed - c * CYCLE);
        raf = requestAnimationFrame(tick);
    }
    function play() { if (raf === null) { start = null; cycle = -1; raf = requestAnimationFrame(tick); } }
    function stop() { if (raf !== null) { cancelAnimationFrame(raf); raf = null; } }

    resize();
    window.addEventListener('resize', resize);
    if (reduced) {
        // Static frame: the reaction mid-split, both branches listed.
        branch = 0; angle = -0.4; build(); frame(T_SPLIT + 0.55);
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
