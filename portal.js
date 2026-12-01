// Rahvusvaheliste maanteevedude tabel: mitmikvalikuga filtrid, märkeruudud ja kaart.
// Andmed tulevad failist data.js, linnade koordinaadid failist cities.js.

(function () {
    // ---------- Abifunktsioonid ----------
    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    // Tekst mõlemas keeles; nähtav on ainult valitud keel (vt style.css)
    function bi(et, en) {
        return '<span class="et">' + et + '</span><span class="en">' + en + '</span>';
    }
    function dateKey(d) { // "15.07.2027" -> "2027-07-15" (sorteerimiseks)
        var p = String(d).split('.');
        return p.length === 3 ? p[2] + '-' + p[1] + '-' + p[0] : String(d);
    }

    // ---------- Veergude kirjeldus ----------
    var COLS = [
        { et: 'Väljumine', en: 'Departure', kind: 'date' },
        { et: 'Lähteriik', en: 'Origin country' },
        { et: 'Lähtekoht', en: 'Origin city' },
        { et: 'Sihtriik', en: 'Destination country' },
        { et: 'Sihtkoht', en: 'Destination city' },
        { et: 'Lastiruum (ldm)', en: 'Loading metres (ldm)', kind: 'num' },
        { et: 'Kaal (t)', en: 'Weight (t)', kind: 'num' },
        { et: 'Haagisetüüp', en: 'Trailer type', kind: 'trailer' }
    ];
    var TRAILER_EN = {
        'Bokstreiler': 'Box trailer',
        'Kardintreiler': 'Curtainsider',
        'Eurotreiler': 'Euro trailer (tautliner)',
        'Megatreiler': 'Mega trailer',
        'Termotreiler': 'Reefer (refrigerated) trailer'
    };
    function valueHtml(col, v) {
        if (COLS[col].kind === 'trailer' && TRAILER_EN[v]) return bi(esc(v), esc(TRAILER_EN[v]));
        return esc(v);
    }
    // Filtri väärtus: numbrite puhul on "3" ja "3.0" sama väärtus
    function filterKey(col, v) {
        return COLS[col].kind === 'num' && !isNaN(parseFloat(v)) ? String(parseFloat(v)) : v;
    }
    function compareValues(col, a, b) {
        var kind = COLS[col].kind;
        if (kind === 'date') return dateKey(a) < dateKey(b) ? -1 : dateKey(a) > dateKey(b) ? 1 : 0;
        if (kind === 'num') return parseFloat(a) - parseFloat(b);
        return a.localeCompare(b, 'et');
    }

    // ---------- Andmed ----------
    // Igale reale püsiv võti (rea sisu järgi), et märgid jääksid meelde ka siis,
    // kui data.js-i lisatakse ridu või muudetakse järjekorda.
    var seen = {};
    var rows = dataSet.map(function (r) {
        var c = r.map(function (v) { return String(v).trim(); });
        var base = c.join('|');
        seen[base] = (seen[base] || 0) + 1;
        return { k: base + '#' + seen[base], c: c };
    });

    // ---------- Märgitud veosed (jäävad brauserisse meelde) ----------
    var MARK_KEY = 'tp-marked';
    var marked = new Set();
    try { JSON.parse(localStorage.getItem(MARK_KEY) || '[]').forEach(function (k) { marked.add(k); }); } catch (e) { }
    function saveMarks() {
        try { localStorage.setItem(MARK_KEY, JSON.stringify(Array.from(marked))); } catch (e) { }
    }

    // ---------- Filtrite olek ----------
    var filters = COLS.map(function () { return new Set(); }); // iga veeru valitud väärtused
    var onlyMarked = false;
    var filterUis = [];   // filtrinuppude uuendajad
    var openPanel = null; // praegu avatud filtri paneel

    // ---------- Tabel ----------
    var columns = [{
        data: null,
        orderable: false,
        searchable: false,
        className: 'mark-col',
        title: '<span class="mark-head" title="Märgi / Select">✓</span>',
        render: function (d, type, row) {
            if (type !== 'display') return marked.has(row.k) ? 1 : 0;
            return '<input type="checkbox" class="mark" aria-label="Märgi veos / Select load"' +
                (marked.has(row.k) ? ' checked' : '') + '>';
        }
    }].concat(COLS.map(function (col, i) {
        return {
            title: bi(col.et, col.en),
            data: function (row) { return row.c[i]; },
            render: function (d, type) {
                if (type === 'sort' || type === 'type') {
                    if (col.kind === 'date') return dateKey(d);
                    if (col.kind === 'num') return parseFloat(d);
                    return d;
                }
                if (type === 'filter') return col.kind === 'trailer' ? d + ' ' + (TRAILER_EN[d] || '') : d;
                return valueHtml(i, d);
            }
        };
    }));

    DataTable.ext.search.push(function (settings, searchData, dataIndex, row) {
        if (settings.nTable.id !== 'infoTable') return true;
        if (onlyMarked && !marked.has(row.k)) return false;
        for (var i = 0; i < filters.length; i++) {
            if (filters[i].size && !filters[i].has(filterKey(i, row.c[i]))) return false;
        }
        return true;
    });

    var table = new DataTable('#infoTable', {
        data: rows,
        columns: columns,
        order: [[1, 'asc']],
        pageLength: 25,
        autoWidth: false,
        createdRow: function (tr, row) {
            tr.dataset.k = row.k;
            if (marked.has(row.k)) tr.classList.add('marked');
        },
        language: {
            thousands: ' ',
            search: bi('Otsi:', 'Search:'),
            lengthMenu: bi('Näita', 'Show') + ' _MENU_ ' + bi('rida lehel', 'rows per page'),
            info: bi('Kuvatakse _START_–_END_, kokku _TOTAL_ veost', 'Showing _START_–_END_ of _TOTAL_ loads'),
            infoEmpty: bi('Sobivaid veoseid pole', 'No matching loads'),
            infoFiltered: bi(' (valitud _MAX_ veose seast)', ' (filtered from _MAX_ loads)'),
            zeroRecords: bi('Sobivaid veoseid ei leitud', 'No matching loads found'),
            emptyTable: bi('Andmed puuduvad', 'No data'),
            aria: { orderable: 'Sorteeri / Sort' }
        },
        initComplete: function () {
            var api = this.api();
            COLS.forEach(function (col, i) {
                var header = api.column(i + 1).header();
                buildFilter(i, header.querySelector('.dt-column-header') || header);
            });
        }
    });

    // Märkeruudu klõps
    document.getElementById('infoTable').addEventListener('change', function (e) {
        if (!e.target.classList.contains('mark')) return;
        var tr = e.target.closest('tr');
        var k = tr.dataset.k;
        if (e.target.checked) marked.add(k); else marked.delete(k);
        tr.classList.toggle('marked', e.target.checked);
        afterMarksChanged(false);
    });
    // Klõps märkeruudu lahtris (mitte täpselt kastil) märgib ka
    document.getElementById('infoTable').addEventListener('click', function (e) {
        var td = e.target.closest('td.mark-col');
        if (!td || e.target.classList.contains('mark')) return;
        var cb = td.querySelector('input.mark');
        if (cb) { cb.checked = !cb.checked; cb.dispatchEvent(new Event('change', { bubbles: true })); }
    });

    function afterMarksChanged(redraw) {
        saveMarks();
        document.getElementById('markCount').textContent = marked.size;
        if (redraw || onlyMarked) table.draw(false);
        updateMap();
    }

    // ---------- Tööriistariba ----------
    var onlyBtn = document.getElementById('onlyMarked');
    onlyBtn.addEventListener('click', function () {
        onlyMarked = !onlyMarked;
        onlyBtn.setAttribute('aria-pressed', onlyMarked ? 'true' : 'false');
        table.draw();
    });
    document.getElementById('clearMarks').addEventListener('click', function () {
        if (!marked.size) return;
        marked.clear();
        table.rows().every(function () {
            var tr = this.node();
            if (!tr) return;
            tr.classList.remove('marked');
            var cb = tr.querySelector('input.mark');
            if (cb) cb.checked = false;
        });
        afterMarksChanged(true);
    });
    document.getElementById('clearFilters').addEventListener('click', function () {
        filters.forEach(function (f) { f.clear(); });
        filterUis.forEach(function (ui) { ui.sync(); });
        table.search('');
        table.draw();
    });

    // ---------- Mitmikvalikuga filtrid veergude päises ----------

    function closePanel() {
        if (!openPanel) return;
        openPanel.panel.hidden = true;
        openPanel.btn.setAttribute('aria-expanded', 'false');
        openPanel = null;
    }
    document.addEventListener('click', function (e) {
        if (openPanel && !openPanel.panel.contains(e.target) && !openPanel.btn.contains(e.target)) closePanel();
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && openPanel) { var b = openPanel.btn; closePanel(); b.focus(); }
    });
    window.addEventListener('resize', closePanel);

    function buildFilter(col, host) {
        var values = Array.from(new Set(rows.map(function (r) { return filterKey(col, r.c[col]); })))
            .filter(function (v) { return v !== ''; })
            .sort(function (a, b) { return compareValues(col, a, b); });
        var selected = filters[col];

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mf-btn';
        btn.setAttribute('aria-haspopup', 'true');
        btn.setAttribute('aria-expanded', 'false');
        // Ära lase filtri klõpsul veergu sorteerida
        ['click', 'mousedown', 'keydown', 'keypress', 'keyup'].forEach(function (ev) {
            btn.addEventListener(ev, function (e) { e.stopPropagation(); });
        });
        host.appendChild(btn);

        var panel = document.createElement('div');
        panel.className = 'mf-panel';
        panel.hidden = true;
        panel.innerHTML =
            (values.length > 8
                ? '<input type="search" class="mf-search" data-ph-et="Otsi…" data-ph-en="Search…" placeholder="' +
                (getLang() === 'en' ? 'Search…' : 'Otsi…') + '">'
                : '') +
            '<div class="mf-actions">' +
            '<button type="button" class="mf-all">' + bi('Vali kõik nähtavad', 'Select all shown') + '</button>' +
            '<button type="button" class="mf-none">' + bi('Tühjenda', 'Clear') + '</button>' +
            '</div>' +
            '<div class="mf-list">' +
            values.map(function (v) {
                return '<label class="mf-item"><input type="checkbox" value="' + esc(v) + '"> <span>' +
                    valueHtml(col, v) + '</span></label>';
            }).join('') +
            '</div>';
        document.body.appendChild(panel);

        var boxes = Array.from(panel.querySelectorAll('.mf-list input'));
        var search = panel.querySelector('.mf-search');

        function sync() {
            boxes.forEach(function (b) { b.checked = selected.has(b.value); });
            if (!selected.size) {
                btn.innerHTML = bi('Kõik', 'All') + ' ▾';
                btn.classList.remove('active');
            } else if (selected.size === 1) {
                btn.innerHTML = valueHtml(col, Array.from(selected)[0]) + ' ▾';
                btn.classList.add('active');
            } else {
                btn.innerHTML = bi(selected.size + ' valitud', selected.size + ' selected') + ' ▾';
                btn.classList.add('active');
            }
        }

        panel.addEventListener('change', function (e) {
            if (!e.target.matches('.mf-list input')) return;
            if (e.target.checked) selected.add(e.target.value); else selected.delete(e.target.value);
            sync();
            table.draw();
        });
        panel.querySelector('.mf-all').addEventListener('click', function () {
            boxes.forEach(function (b) { if (!b.parentNode.hidden) selected.add(b.value); });
            sync();
            table.draw();
        });
        panel.querySelector('.mf-none').addEventListener('click', function () {
            selected.clear();
            sync();
            table.draw();
        });
        if (search) {
            search.addEventListener('input', function () {
                var q = search.value.trim().toLowerCase();
                boxes.forEach(function (b) {
                    b.parentNode.hidden = q !== '' && b.parentNode.textContent.toLowerCase().indexOf(q) === -1;
                });
            });
        }

        btn.addEventListener('click', function () {
            if (openPanel && openPanel.panel === panel) { closePanel(); return; }
            closePanel();
            panel.hidden = false;
            var r = btn.getBoundingClientRect();
            var w = panel.offsetWidth;
            var left = Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - w - 8);
            panel.style.left = Math.max(window.scrollX + 8, left) + 'px';
            panel.style.top = (r.bottom + window.scrollY + 4) + 'px';
            btn.setAttribute('aria-expanded', 'true');
            openPanel = { panel: panel, btn: btn };
            (search || boxes[0] || panel).focus();
        });

        sync();
        filterUis.push({ sync: sync });
    }

    // ---------- Kaart (Leaflet + OpenStreetMap) ----------
    var map = null, layer = null;
    var EUROPE = [[36, -5], [62, 30]];

    if (window.L) {
        map = L.map('map', { scrollWheelZoom: false });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 18,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).addTo(map);
        map.fitBounds(EUROPE);
        layer = L.featureGroup().addTo(map);
        map.on('focus', function () { map.scrollWheelZoom.enable(); });
        map.on('blur', function () { map.scrollWheelZoom.disable(); });
    } else {
        document.getElementById('map').innerHTML =
            '<p class="map-hint">' + bi('Kaarti ei õnnestunud laadida.', 'The map could not be loaded.') + '</p>';
    }

    function coordsOf(country, city) {
        return (typeof cityCoords !== 'undefined' && cityCoords[country + '|' + city]) || null;
    }
    function loadText(r) {
        return esc(r.c[0]) + ': <b>' + esc(r.c[2]) + '</b> (' + esc(r.c[1]) + ') → <b>' + esc(r.c[4]) + '</b> (' +
            esc(r.c[3]) + ')<br>' + esc(r.c[5]) + ' ldm, ' + esc(r.c[6]) + ' t, ' + valueHtml(7, r.c[7]);
    }

    function updateMap() {
        var list = rows.filter(function (r) { return marked.has(r.k); });
        document.getElementById('mapHint').hidden = list.length > 0;
        if (!map) return;
        layer.clearLayers();

        var places = {}; // sama linn ainult üks täpp
        var missing = 0;
        list.forEach(function (r) {
            var from = coordsOf(r.c[1], r.c[2]);
            var to = coordsOf(r.c[3], r.c[4]);
            if (!from || !to) { missing++; return; }
            L.polyline([from, to], { color: '#005a9c', weight: 2.5, opacity: 0.75 })
                .bindPopup(loadText(r)).addTo(layer);
            [['from', r.c[1], r.c[2], from], ['to', r.c[3], r.c[4], to]].forEach(function (p) {
                var key = p[0] + '|' + p[1] + '|' + p[2];
                if (!places[key]) places[key] = { kind: p[0], name: p[2], country: p[1], ll: p[3], loads: [] };
                places[key].loads.push(r);
            });
        });

        // Sihtkohad enne, lähtekohad peale (et mõlemad oleksid nähtavad)
        Object.keys(places).sort().reverse().forEach(function (key) {
            var p = places[key];
            var isFrom = p.kind === 'from';
            L.circleMarker(p.ll, {
                radius: 7,
                color: '#ffffff',
                weight: 2,
                fillColor: isFrom ? '#e8590c' : '#2b8a3e',
                fillOpacity: 1
            }).bindTooltip(esc(p.name))
                .bindPopup('<b>' + esc(p.name) + '</b> (' + esc(p.country) + ') – ' +
                    (isFrom ? bi('lähtekoht', 'origin') : bi('sihtkoht', 'destination')) +
                    '<br>' + p.loads.map(loadText).join('<hr>'))
                .addTo(layer);
        });

        var miss = document.getElementById('mapMissing');
        miss.hidden = missing === 0;
        miss.innerHTML = bi(missing + ' märgitud veose linna kaardil ei leitud (lisa see faili cities.js).',
            missing + ' selected load(s) could not be placed on the map (add the city to cities.js).');

        if (layer.getLayers().length) {
            map.fitBounds(layer.getBounds(), { padding: [30, 30], maxZoom: 8 });
        } else {
            map.fitBounds(EUROPE);
        }
    }

    document.getElementById('markCount').textContent = marked.size;
    updateMap();
    // Kaardi suurus võib muutuda, kui lehe paigutus muutub
    window.addEventListener('resize', function () { if (map) map.invalidateSize(); });
})();
