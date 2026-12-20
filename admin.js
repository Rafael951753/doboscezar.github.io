/* =========================================================
   Panou admin evenimente.
   Nu există parolă în cod: accesul = un token GitHub personal (fine-grained,
   doar pe acest repo, drept „Contents: Read and write"), păstrat doar în
   browserul tău. Scrierea în events.json și a pozelor o verifică GitHub,
   nu site-ul.
   ========================================================= */
(function () {
    var OWNER = 'Rafael951753';
    var REPO = 'doboscezar.github.io';
    var BRANCH = 'main';
    var PATH = 'events.json';
    var PHOTO_DIR = 'evenimente';
    var MAX_SIDE = 1600;
    var API = 'https://api.github.com/repos/' + OWNER + '/' + REPO;
    var KEY = 'dc_admin_token';

    var $ = function (id) { return document.getElementById(id); };
    var loginBox = $('login'), panel = $('panel'), list = $('list'), msg = $('msg'), form = $('add-form');
    var state = { sha: null, events: [] };

    // Starea formularului: null = eveniment nou, altfel evenimentul editat
    var editing = null;
    var draft = { image: '', photos: [] };   // poze deja în repo
    var removed = [];                        // poze din repo de șters la salvare

    /* ---------- token ---------- */
    function getToken() {
        try { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || ''; } catch (e) { return ''; }
    }
    function setToken(t, remember) {
        try {
            sessionStorage.setItem(KEY, t);
            if (remember) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY);
        } catch (e) {}
    }
    function clearToken() {
        try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch (e) {}
    }

    function say(text, kind) {
        msg.textContent = text || '';
        msg.className = 'admin-msg' + (kind ? ' ' + kind : '');
        msg.hidden = !text;
    }

    function headers(extra) {
        var h = { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + getToken(), 'X-GitHub-Api-Version': '2022-11-28' };
        for (var k in (extra || {})) h[k] = extra[k];
        return h;
    }

    /* ---------- base64 (UTF-8) ---------- */
    function b64decode(b64) {
        var bin = atob(b64.replace(/\s/g, ''));
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder('utf-8').decode(bytes);
    }
    function bytesToB64(bytes) {
        var bin = '';
        for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return btoa(bin);
    }
    function b64encode(str) { return bytesToB64(new TextEncoder().encode(str)); }

    function showLogin() { loginBox.hidden = false; panel.hidden = true; }
    function showPanel() { loginBox.hidden = true; panel.hidden = false; }

    /* ---------- GitHub ---------- */
    function checkAccess() {
        return fetch(API, { headers: headers() }).then(function (r) {
            if (r.status === 401 || r.status === 403 || r.status === 404) throw new Error('Token invalid sau fără acces la acest repo.');
            if (!r.ok) throw new Error('Eroare GitHub (' + r.status + ').');
            return r.json();
        }).then(function (repo) {
            if (!repo.permissions || !repo.permissions.push) throw new Error('Tokenul nu are drept de scriere pe acest repo (Contents: Read and write).');
        });
    }

    function load() {
        return fetch(API + '/contents/' + PATH + '?ref=' + BRANCH + '&_=' + Date.now(), { headers: headers(), cache: 'no-store' })
            .then(function (r) {
                if (r.status === 404) return { sha: null, events: [] };
                if (!r.ok) throw new Error('Nu am putut citi evenimentele (' + r.status + ').');
                return r.json().then(function (f) {
                    var data = JSON.parse(b64decode(f.content));
                    return { sha: f.sha, events: Array.isArray(data.events) ? data.events : [] };
                });
            }).then(function (s) { state = s; render(); });
    }

    function saveEvents(events, message) {
        var body = { message: message, content: b64encode(JSON.stringify({ events: events }, null, 2) + '\n'), branch: BRANCH };
        if (state.sha) body.sha = state.sha;
        return fetch(API + '/contents/' + PATH, { method: 'PUT', headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(body) })
            .then(function (r) {
                if (r.status === 409 || r.status === 422) throw new Error('Lista s-a schimbat între timp. Am reîncărcat-o; încearcă din nou.');
                if (!r.ok) throw new Error('Salvarea a eșuat (' + r.status + ').');
                return r.json();
            }).then(function (res) {
                state.sha = res.content.sha;
                state.events = events;
                render();
            });
    }

    // Redimensionează în browser (max 1600 px, JPEG) ca pozele să fie mici și rapide
    function toJpegBytes(file) {
        return createImageBitmap(file).then(function (bmp) {
            var scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
            var c = document.createElement('canvas');
            c.width = Math.round(bmp.width * scale);
            c.height = Math.round(bmp.height * scale);
            c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
            return new Promise(function (res, rej) {
                c.toBlob(function (b) { b ? res(b) : rej(new Error('Nu am putut procesa poza ' + file.name)); }, 'image/jpeg', 0.85);
            });
        }).then(function (blob) { return blob.arrayBuffer(); })
          .then(function (buf) { return new Uint8Array(buf); });
    }

    function uploadPhoto(file, evId, n) {
        var path = PHOTO_DIR + '/' + evId + '/' + Date.now().toString(36) + '-' + n + '.jpg';
        return toJpegBytes(file).then(function (bytes) {
            return fetch(API + '/contents/' + path, {
                method: 'PUT',
                headers: headers({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ message: 'Events: photo ' + evId, content: bytesToB64(bytes), branch: BRANCH })
            });
        }).then(function (r) {
            if (!r.ok) throw new Error('Încărcarea pozei ' + file.name + ' a eșuat (' + r.status + ').');
            return path;
        });
    }

    // Ștergere „best effort" a unui fișier din repo (dacă nu reușește, rămâne doar o poză nefolosită)
    function deleteFile(path) {
        if (path.indexOf(PHOTO_DIR + '/') !== 0 || path.indexOf('..') >= 0) return Promise.resolve();
        return fetch(API + '/contents/' + path + '?ref=' + BRANCH, { headers: headers() })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (f) {
                if (!f || !f.sha) return;
                return fetch(API + '/contents/' + path, {
                    method: 'DELETE',
                    headers: headers({ 'Content-Type': 'application/json' }),
                    body: JSON.stringify({ message: 'Events: remove photo', sha: f.sha, branch: BRANCH })
                });
            }).catch(function () {});
    }
    function deleteFiles(paths) {
        return paths.reduce(function (p, path) { return p.then(function () { return deleteFile(path); }); }, Promise.resolve());
    }

    function eventFiles(ev) { return [ev.image].concat(ev.photos || []).filter(Boolean); }

    /* ---------- listă ---------- */
    function sorted(events) {
        return events.slice().sort(function (a, b) { return String(b.date + (b.time || '')).localeCompare(String(a.date + (a.time || ''))); });
    }

    function render() {
        list.textContent = '';
        $('count').textContent = String(state.events.length);
        if (!state.events.length) {
            var p = document.createElement('p');
            p.className = 'admin-empty';
            p.textContent = 'Nu există evenimente. Adaugă primul mai sus.';
            list.appendChild(p);
            return;
        }
        sorted(state.events).forEach(function (ev) {
            var row = document.createElement('div');
            row.className = 'admin-row';
            var info = document.createElement('div');
            var t = document.createElement('strong');
            t.textContent = ev.title_ro;
            var m = document.createElement('span');
            var nPhotos = (ev.image ? 1 : 0) + (ev.photos ? ev.photos.length : 0);
            m.textContent = ev.date + (ev.time ? ' · ' + ev.time : '') + (ev.location ? ' · ' + ev.location : '') + ' · ' + nPhotos + ' poze';
            info.appendChild(t);
            info.appendChild(m);
            var actions = document.createElement('div');
            actions.className = 'admin-row-actions';
            var edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'btn btn-ghost admin-del';
            edit.textContent = 'Editează';
            edit.addEventListener('click', function () { startEdit(ev); });
            var del = document.createElement('button');
            del.type = 'button';
            del.className = 'btn btn-ghost admin-del';
            del.textContent = 'Șterge';
            del.addEventListener('click', function () { remove(ev); });
            actions.appendChild(edit);
            actions.appendChild(del);
            row.appendChild(info);
            row.appendChild(actions);
            list.appendChild(row);
        });
    }

    function remove(ev) {
        if (!window.confirm('Ștergi evenimentul „' + ev.title_ro + '” din ' + ev.date + ' (și pozele lui)?')) return;
        if (editing && editing.id === ev.id) resetForm();
        say('Se șterge…');
        saveEvents(state.events.filter(function (e) { return e.id !== ev.id; }), 'Events: remove ' + ev.title_ro)
            .then(function () { return deleteFiles(eventFiles(ev)); })
            .then(function () { say('Eveniment șters. Dispare de pe site în 1–2 minute.', 'ok'); })
            .catch(function (e) { say(e.message, 'err'); load().catch(function () {}); });
    }

    /* ---------- formular (adăugare / editare) ---------- */
    function thumb(src, label, onRemove) {
        var box = document.createElement('div');
        box.className = 'admin-thumb';
        var img = document.createElement('img');
        img.src = src;
        img.alt = '';
        var x = document.createElement('button');
        x.type = 'button';
        x.setAttribute('aria-label', label);
        x.textContent = '×';
        x.addEventListener('click', onRemove);
        box.appendChild(img);
        box.appendChild(x);
        return box;
    }

    function renderPhotos() {
        var mainBox = $('main-current'), box = $('photos-current');
        mainBox.textContent = '';
        box.textContent = '';
        if (draft.image) {
            mainBox.appendChild(thumb(draft.image, 'Elimină poza principală', function () {
                removed.push(draft.image); draft.image = ''; renderPhotos();
            }));
        }
        draft.photos.forEach(function (p, i) {
            box.appendChild(thumb(p, 'Elimină poza', function () {
                removed.push(p); draft.photos.splice(i, 1); renderPhotos();
            }));
        });
    }

    function resetForm() {
        editing = null;
        draft = { image: '', photos: [] };
        removed = [];
        form.reset();
        $('form-title').textContent = 'Adaugă eveniment';
        $('submit-btn').textContent = 'Adaugă';
        $('cancel-edit').hidden = true;
        renderPhotos();
    }

    function startEdit(ev) {
        editing = ev;
        draft = { image: ev.image || '', photos: (ev.photos || []).slice() };
        removed = [];
        form.reset();
        ['date', 'time', 'title_ro', 'title_en', 'location', 'description_ro', 'description_en', 'link'].forEach(function (n) {
            form.elements[n].value = ev[n] || '';
        });
        $('form-title').textContent = 'Editează: ' + ev.title_ro;
        $('submit-btn').textContent = 'Salvează modificările';
        $('cancel-edit').hidden = false;
        renderPhotos();
        say('');
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    $('cancel-edit').addEventListener('click', function () { resetForm(); say(''); });

    function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = function (n) { return form.elements[n].value.trim(); };
        var ev = {
            id: editing ? editing.id : newId(),
            date: v('date'),
            time: v('time'),
            title_ro: v('title_ro'),
            title_en: v('title_en'),
            location: v('location'),
            description_ro: v('description_ro'),
            description_en: v('description_en'),
            link: v('link')
        };
        if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.date)) return say('Alege o dată validă.', 'err');
        if (!ev.title_ro) return say('Titlul în română este obligatoriu.', 'err');
        if (ev.link && !/^https?:\/\//i.test(ev.link)) return say('Linkul trebuie să înceapă cu http:// sau https://', 'err');

        var mainFile = $('main-photo').files[0] || null;
        var newFiles = Array.prototype.slice.call($('more-photos').files);
        var toRemove = removed.slice();
        var image = draft.image;
        var photos = draft.photos.slice();
        var uploaded = [];
        var btn = $('submit-btn');
        btn.disabled = true;

        var steps = Promise.resolve();
        if (mainFile) {
            steps = steps.then(function () {
                say('Se încarcă poza principală…');
                return uploadPhoto(mainFile, ev.id, 0);
            }).then(function (path) {
                uploaded.push(path);
                if (image) toRemove.push(image);
                image = path;
            });
        }
        newFiles.forEach(function (f, i) {
            steps = steps.then(function () {
                say('Se încarcă pozele… (' + (i + 1) + '/' + newFiles.length + ')');
                return uploadPhoto(f, ev.id, i + 1);
            }).then(function (path) { uploaded.push(path); photos.push(path); });
        });

        steps.then(function () {
            ev.image = image;
            ev.photos = photos;
            Object.keys(ev).forEach(function (k) { if (ev[k] === '' || (Array.isArray(ev[k]) && !ev[k].length)) delete ev[k]; });
            say('Se salvează…');
            var events = editing
                ? state.events.map(function (x) { return x.id === ev.id ? ev : x; })
                : state.events.concat([ev]);
            return saveEvents(events, (editing ? 'Events: update ' : 'Events: add ') + ev.title_ro);
        }).then(function () { return deleteFiles(toRemove); })
          .then(function () {
              var wasEditing = !!editing;
              resetForm();
              say((wasEditing ? 'Modificările au fost salvate' : 'Eveniment adăugat') + '. Apar pe site în 1–2 minute.', 'ok');
          })
          .catch(function (er) {
              say(er.message, 'err');
              // pozele încărcate dar nesalvate în listă ar rămâne orfane: le curățăm
              deleteFiles(uploaded).then(function () { return load(); }).catch(function () {});
          })
          .then(function () { btn.disabled = false; });
    });

    /* ---------- autentificare ---------- */
    $('login-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var t = $('token').value.trim();
        if (!t) return;
        setToken(t, $('remember').checked);
        $('token').value = '';
        say('Se verifică tokenul…');
        checkAccess().then(load).then(function () { showPanel(); say(''); })
            .catch(function (er) { clearToken(); showLogin(); say(er.message, 'err'); });
    });

    $('logout').addEventListener('click', function () {
        clearToken(); state = { sha: null, events: [] }; resetForm(); showLogin(); say('Te-ai deconectat.', 'ok');
    });

    if (getToken()) {
        checkAccess().then(load).then(function () { showPanel(); })
            .catch(function (er) { clearToken(); showLogin(); say(er.message, 'err'); });
    } else {
        showLogin();
    }
})();
