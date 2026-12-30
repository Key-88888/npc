/* Антракт. Один короткий разбор за день, без нового сюжетного выпуска. */
(function () {
  'use strict';
  var BANK = window.NPC_REPEATS;
  var STEPS = [7, 14, 30], COUNT = 6;
  var SAMPLE = [['sro', 0], ['vse', 1], ['guilt', 2], ['lest', 1], ['fact', 0], ['hook', 1]];
  var WEEKS = ['Гараж', 'Ярмарка', 'Лента', 'Мастерская', 'Симпатия', 'Будущее'];

  function plus(ts, days) {
    var d = new Date(ts);
    d.setDate(d.getDate() + days);
    d.setHours(7, 0, 0, 0);
    return d.getTime();
  }
  function stamp(ts) {
    var d = new Date(ts);
    return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2);
  }
  function nextMorning(api, after, now) {
    var due = api.unlockAt(after);
    if (due > now) return due;
    return new Date(now).getDay() === 0 ? api.unlockAt(now) : Math.max(due, plus(now, 0));
  }
  /* Календарь строится из названных игроком строк, без автоподсказок.
     Для старых записей без даты можно показать «Назван», но нельзя доказать интервал. */
  function history(U, api) {
    var s = U.S().ext || {}, hits = {};
    if (U.opt().preview) return hits;
    [1, 2, 3, 4, 5, 8].concat(api.CASE_DAYS).forEach(function (n) {
      var d = n === 1 ? s.qs2 : s['d' + n];
      if (!d || !d.rows || !(n === 1 ? s.day1Done : d.fin)) return;
      var at = n === 1 ? s.day1Done : d.finTs;
      var sc = n === 1 ? api.SCENES.q2 : n < 9 ? api.SCENES['d' + n] : api.caseFactory(n)(s);
      sc.rows(U, true).forEach(function (row, i) {
        if (d.rows[i] !== 'named') return;
        var pair = Array.isArray(row[2]);
        (pair ? row[2] : [row[2]]).forEach(function (name) {
          if (pair && (!d.parts || !d.parts[i] || d.parts[i].indexOf(name) < 0)) return;
          var key = api.TECH_BEAST[name];
          if (!key) return;
          var times = hits[key] || (hits[key] = []);
          if (typeof at === 'number' && at > 0) times.push(at);
        });
      });
    });
    return hits;
  }
  function levels(U, api) {
    var s = U.S().ext || {}, out = {}, hits = history(U, api);
    Object.keys(hits).forEach(function (key) { out[key] = 2; });
    ((s.interlude && s.interlude.log) || []).forEach(function (entry) {
      if (entry.verified && !U.opt().preview) out[entry.key] = 3;
    });
    return out;
  }
  function material(job) { return BANK[job.key][job.stage]; }
  function used(log, job) {
    return log.some(function (e) { return job.key === e.key && job.stage === e.stage; });
  }
  function plan(hits) {
    var jobs = [];
    Object.keys(hits).forEach(function (key) {
      var dates = hits[key];
      if (dates.length < 2) return;
      STEPS.forEach(function (days, stage) {
        jobs.push({ key: key, stage: stage, first: dates[0], due: plus(dates[1], days), personal: true });
      });
    });
    return jobs.sort(function (a, b) { return a.due - b.due; });
  }
  /* К финалу несколько сроков могут уже пройти. Чередуем форматы,
     оставляем место для честной строки и для недостатка данных. */
  function choose(jobs, log, now) {
    var kind = log.length === 1 ? 'pause' : log.length === 3 ? 'clean' : 'target';
    function matches(job) {
      return material(job).answer === (kind === 'target' ? job.key : kind);
    }
    function fresh(job) { return !log.some(function (e) { return job.key === e.key; }); }
    var available = jobs.filter(function (job) {
      return job.due <= now && !used(log, job) && !log.some(function (e) {
        return e.personal && e.key === job.key && e.stage > job.stage;
      });
    });
    var sample = SAMPLE.map(function (p) { return { key: p[0], stage: p[1], personal: false }; })
      .filter(function (job) { return !used(log, job); });
    var candidates = available.filter(matches);
    return candidates.find(fresh) || candidates[0] || sample.filter(matches).find(fresh) ||
      sample.find(matches) || available.find(fresh) || available[0] || sample[0];
  }
  function status(U, api) {
    var s = U.S().ext || {}, il = s.interlude || {}, log = il.log || [];
    var done = api.finishedDay(s) === 42, enabled = !s.sw || s.sw[5] !== false;
    var now = Date.now(), preview = !!U.opt().preview, jobs = plan(history(U, api));
    var last = log.length ? log[log.length - 1].at : done && (s.d42.finTs || s.d42Ts || 1);
    var next = done && log.length < COUNT ? nextMorning(api, last, now) : 0;
    var open = !!next && enabled && (preview || now >= next);
    var job = done && log.length < COUNT ? il.active || choose(jobs, log, Math.max(now, next)) : null;
    return { log: log, jobs: jobs, next: next, open: open, done: done, preview: preview, enabled: enabled,
      job: job, card: job && material(job), now: now };
  }
  function info(st) {
    if (st.log.length === COUNT) return 'Все шесть разборов на месте. Их можно перечитать.';
    if (!st.enabled) return 'Повторы на паузе. Включить их можно в Закулисье.';
    if (!st.done) return 'Первый повтор откроется после финала сезона.';
    if (st.preview) return 'В пробе доступны все шесть подряд. Примеры не меняют основную игру.';
    if (st.open) return 'Можно открыть короткий разбор на сегодня.';
    return (new Date(st.now).getDay() === 0 ? 'Сегодня воскресенье, отдыхаем. ' : '') +
      (st.log.length ? 'Следующий' : 'Первый') + ' повтор откроется ' + stamp(st.next) + ' в 07:00 по времени устройства.';
  }
  function archiveLink(U, api) {
    var n = api.finishedDay(U.S().ext || {});
    return '<a class="il-link il-folder" href="#s=archive"><span><strong>Архив</strong><small>Перечитать пройденное · ' + n + ' из 42</small></span><i aria-hidden="true">→</i></a>';
  }
  function links(U, api) {
    var st = status(U, api);
    return '<div class="il-links"><a class="il-link il-ticket" href="#s=interlude"><span><strong>Антракт · ' +
      st.log.length + ' из 6</strong><small>' + info(st) + '</small></span><i aria-hidden="true">→</i></a>' + archiveLink(U, api) + '</div>';
  }
  function calendar(U, api) {
    var st = status(U, api), entries = st.jobs.filter(function (job) { return !job.stage; });
    var completed = st.log.filter(function (x) { return x.personal; });
    var dates = entries.map(function (job) {
      var row = st.jobs.filter(function (j) { return job.key === j.key; });
      return '<li><b>' + api.TRAY[api.TECH_NAME[job.key]] + '</b>' + row.map(function (j) {
        return '<span>' + stamp(j.due) + (used(completed, j) ? ' ✓' : '') + '</span>';
      }).join('') + '</li>';
    }).join('');
    return '<section class="il-panel"><h2 class="rus">Когда возвращаются приёмы</h2><p>Дважды верно названный в чате приём может вернуться через 7, 14 и 30 дней. Даты считаются от второго раза. В антракт попадут шесть примеров из разных форматов.</p>' +
      (dates ? '<ul class="il-dates"><li><b>Приём</b><span>+7</span><span>+14</span><span>+30</span></li>' + dates +
        '</ul><p>Это самые ранние даты. Если сроков несколько, за день откроется один пример. Галочка отмечает пройденный.</p>' :
        '<p>Здесь появятся даты, когда в двух ответах совпадёт приём. Если записей мало, будут тренировочные примеры.</p>') +
      '<p>' + info(st) + '</p>' + (st.done ? '<a href="#s=interlude">К антракту →</a>' : '') + '</section>';
  }
  function button(action, label, attrs, cls) {
    return '<button type="button" class="il-btn ' + (cls || '') + '" data-il="' + action + '" ' + (attrs || '') + '>' + label + '</button>';
  }
  function heading(label, title, icon) {
    return '<header class="il-head"><div><div class="mono">' + label + '</div><h1 class="rus">' + title +
      '</h1></div><svg aria-hidden="true" viewBox="0 0 96 84" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round">' +
      (icon === 'archive' ? '<path d="M7 67V10h31l9 10h40v47Z" fill="#75deca"/><path d="M14 48 22 17l55 5 1 36Z" fill="#fff3db"/><path d="M8 36h83l-8 40H15Z" fill="#fbd06e"/><path d="M34 48h30v11H34Z" fill="#fff3db"/>' :
        '<g transform="rotate(-10 48 42)"><path d="M6 13h84v20a9 9 0 0 0 0 18v20H6V51a9 9 0 0 0 0-18Z" fill="#ffd46a"/><path d="M68 14v56" stroke-dasharray="4 4"/><path d="M29 27h8v30h-8zm15 0h8v30h-8z" fill="currentColor"/></g>') +
      '</svg></header>';
  }
  function label(api, key) {
    return key === 'pause' ? 'Пока мало данных' : key === 'clean' ? 'Без подвоха' : api.TRAY[api.TECH_NAME[key]];
  }
  function options(api, job) {
    var keys = Object.keys(BANK), k = keys.indexOf(job.key), offset = 1 + job.stage;
    var choices = [job.key, keys[(k + offset) % keys.length], keys[(k + offset + 4) % keys.length]];
    var split = (k + job.stage) % 3;
    return choices.slice(split).concat(choices.slice(0, split), ['clean', 'pause']).map(function (v) {
      return button('answer', label(api, v), 'data-answer="' + v + '"');
    }).join('');
  }
  function lobby(U, api, st) {
    var items = '', reads = '', i, outlined = false;
    for (i = 0; i < COUNT; i++) {
      var verified = st.log[i] && st.log[i].verified;
      var cls = i < st.log.length ? 'filled' : st.open && i === st.log.length ? 'current' : '';
      if (verified) { cls += ' verified'; outlined = true; }
      items += '<li class="' + cls + '" aria-label="Повтор ' + (i + 1) +
        (verified ? ', проверено в двух форматах' : '') + '">' + (i + 1) + '</li>';
      if (i < st.log.length) {
        var entry = st.log[i], card = material(entry);
        reads += button('read', '<small>' + (i + 1) + ' · ' + U.esc(card.format) + '</small><strong>' +
          U.esc(card.title) + '</strong>', 'data-index="' + i + '"', 'il-row');
      }
    }
    return heading('Сезон 1 · после финала', 'Антракт') +
      '<section class="il-panel"><h2 class="rus">' + (st.log.length === COUNT ? 'Занавес' : 'Знакомая фраза?') + '</h2>' +
      '<p>' + (st.log.length === COUNT ? 'У каждого ответа остался свой разбор. А что скажешь теперь?' :
        'Одна фраза из жизни за пределами чата. Есть ли в ней давление? Можно взять паузу, если не хватает фактов.') + '</p>' +
      '<ol class="il-track" aria-label="Пройдено ' + st.log.length + ' из 6">' + items + '</ol>' +
      (outlined ? '<p class="il-note">С обводкой — приём, который удалось узнать и в чате, и в другом формате.</p>' : '') +
      '<p role="status">' + info(st) + '</p>' +
      (st.open ? button('start', st.job === (U.S().ext.interlude || {}).active ? 'Продолжить' : 'Открыть повтор ' + (st.log.length + 1), '', 'il-main') : '') +
      (!st.preview && st.log.length < COUNT ? '<p class="il-note">По одному в день. Воскресенье свободно. Пропущенное останется здесь.</p>' : '') +
      '<a href="#s=backstage">График и выключатель →</a></section>' +
      archiveLink(U, api) + (reads ? '<h2 class="rus">Мои разборы</h2><div class="il-list">' + reads + '</div>' : '') +
      '<a class="il-back" href="#s=home">← К итогам сезона</a>';
  }
  function task(U, api, job, i, feedback, retry, st) {
    var card = material(job), e = U.esc;
    var html = heading('Антракт · ' + (i + 1) + ' из 6', e(card.title)) +
      '<div class="il-paper"><span class="mono">' + e(card.format) + '</span><blockquote>' + e(card.text) + '</blockquote></div>';
    if (!feedback) {
      html += '<h2 class="rus">Что здесь происходит?</h2>' + (retry ? '<p>Можно попробовать ещё раз. Первый ответ уже записан.</p>' : '') +
        '<div class="il-choices">' + options(api, job) + '</div>' +
        (!job.personal ? '<p class="il-note">Тренировочный пример. Ступени в Бестиарии останутся как есть.</p>' : '');
    } else {
      html += '<section class="il-panel" aria-live="polite"><div class="mono">Твой первый ответ · ' +
        e(label(api, job.answer)) + '</div><h2 class="rus">' + (job.ok ? 'Верно. ' : '') +
        e(label(api, card.answer)) + '</h2><p>' + e(card.why) + '</p><p class="il-reply"><b>Можно ответить так</b>«' +
        e(card.reply) + '»</p>' + (job.verified ? '<p class="il-earned">Проверено в двух форматах · в чате и здесь</p>' : '') +
        (job.practice ? '<p>Ещё одна попытка · ' + e(label(api, job.practice)) + (job.practice === card.answer ? '. Теперь верно.' : '.') + '</p>' : '') +
        (st.enabled && !job.ok && job.practice !== card.answer ? button('retry', 'Попробовать ещё раз') : '') + '</section>';
    }
    return html + button('close', feedback && st.open && !st.preview ? 'К сегодняшнему повтору →' : '← К антракту', '', feedback ? 'il-main' : '');
  }

  var wake;
  function show(U, api) {
    var s = U.S().ext, il = s.interlude || { log: [] }, st = status(U, api);
    var index = il.read, entry = st.log[index], retry = entry && il.retry && st.enabled;
    var body = entry ? task(U, api, entry, index, !retry, retry, st) :
      il.active && !il.folded && st.open ? task(U, api, il.active, st.log.length, false, false) : lobby(U, api, st);
    var el = api.mount(U, 'scr-interlude', 'interlude', '<div class="wrap il-wrap">' + body + '</div>');
    clearTimeout(wake);
    if (!entry && !st.preview && st.enabled && st.next) {
      var midnight = new Date(st.now); midnight.setHours(24, 0, 0, 0);
      wake = U.later(function () {
        if (U.S().scr === 'interlude') show(U, api);
      }, Math.min(midnight.getTime(), st.open ? Infinity : st.next) - st.now);
    }
    if (!el._wired) {
      el._wired = true;
      el.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-il]');
        if (!b || U.S().scr !== 'interlude') return;
        var state = U.S().ext, current = status(U, api), action = b.getAttribute('data-il');
        var data = state.interlude || (state.interlude = { log: [] });
        var prior = data.log[data.read], val = b.getAttribute('data-answer');
        if (action === 'read') {
          var n = Number(b.getAttribute('data-index'));
          if (!data.log[n]) return;
          data.read = n; delete data.retry;
        } else if (action === 'close') {
          delete data.read; delete data.retry;
          if (data.active) data.folded = true;
        } else if (action === 'start' && current.open && !prior) {
          data.active = current.job; delete data.folded;
        } else if (action === 'retry' && prior && !prior.ok && current.enabled) {
          data.retry = true;
        } else if (action === 'answer' && current.enabled && (BANK[val] || val === 'clean' || val === 'pause')) {
          if (prior && data.retry) {
            prior.practice = val; delete data.retry;
          } else if (!prior && data.active && current.open && !data.folded) {
            var j = data.active, correct = val === current.card.answer;
            data.read = data.log.length;
            data.log.push({ key: j.key, stage: j.stage, at: current.now, personal: j.personal,
              answer: val, ok: correct, verified: !!(correct && j.personal && val === j.key &&
                !current.preview && current.now >= plus(j.first, 7) && current.now >= j.due) });
            delete data.active;
          }
        }
        U.buzz(8); show(U, api); U.persist();
      });
    }
    return el;
  }

  function browse(U, api, week, day) {
    var e = U.esc, count = api.finishedDay(U.S().ext || {}), rows = '', html, i;
    var entry = day && api.archive(U, day);
    if (entry) {
      html = button('back', '← Неделя ' + week, 'data-week="' + week + '"', 'il-back') +
        heading('День ' + day + ' · ' + e(entry.kind), e(entry.title), 'archive') +
        (entry.intro ? '<p>' + e(entry.intro) + '</p>' : '') +
        '<ol class="il-thread">' + entry.rows.map(function (row) {
          return '<li><b>' + e(row.who) + '</b><p>' + e(row.text) + '</p>' +
            (row.tag ? '<small>' + e(row.tag) + '</small>' : '') + '</li>';
        }).join('') + '</ol><section class="il-panel">' +
        (entry.choice ? '<h2 class="rus">Твой выбор</h2><p>' + e(entry.choice) + '</p>' : '') +
        (entry.result ? '<h2 class="rus">Что вышло</h2><p>' + e(entry.result) + '</p>' : '') +
        (entry.rules.length ? '<h2 class="rus">Сейчас в Кодексе или Кармане</h2>' +
          entry.rules.map(function (rule) { return '<p class="il-reply">' + e(rule) + '</p>'; }).join('') : '') +
        '</section>' + button('back', '← К выпускам недели', 'data-week="' + week + '"');
    } else if (week) {
      for (i = week * 7 - 6; i <= week * 7; i++) {
        var title = api.archiveTitle(U, i);
        if (title) rows += button('entry', '<small>День ' + i + '</small><strong>' + e(title) + '</strong>', 'data-day="' + i + '"', 'il-row');
      }
      html = button('back', '← Все недели', '', 'il-back') + heading('Архив · неделя ' + week, WEEKS[week - 1], 'archive') +
        '<div class="il-list">' + rows + '</div>';
    } else {
      WEEKS.forEach(function (name, j) {
        var total = 0;
        for (var n = 7 * j + 1; n <= 7 * (j + 1); n++) if (api.archiveTitle(U, n)) total++;
        if (total) rows += button('week', '<small>Неделя ' + (j + 1) + ' · ' + total + ' из 7</small><strong>' + name +
          '</strong>', 'data-week="' + (j + 1) + '"', 'il-row');
      });
      html = heading('Первый сезон', 'Архив', 'archive') +
        '<p>Здесь можно заново прочитать разговоры и вспомнить свой выбор. Решения останутся в силе.</p>' +
        (U.opt().preview ? '<p class="il-note">В пробе предыдущие недели заполнены примерами.</p>' : '') +
        '<div class="il-list">' + rows + '</div>';
    }
    html += '<nav class="il-nav"><a href="#s=home">К делу</a>' + (count === 42 ? '<a href="#s=interlude">Антракт →</a>' : '') + '</nav>';
    var el = api.mount(U, 'scr-archive', 'archive', '<div class="wrap il-wrap">' + html + '</div>');
    if (!el._wired) {
      el._wired = true;
      el.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-il]');
        if (!b || U.S().scr !== 'archive') return;
        var day = Number(b.getAttribute('data-day')), week = Number(b.getAttribute('data-week')) || Math.ceil(day / 7);
        browse(U, api, week, day);
      });
    }
    return el;
  }
  window.NPC_INTERLUDE = { show: show, browse: browse, status: status, levels: levels, calendar: calendar,
    links: links, archiveLink: archiveLink };
}());
