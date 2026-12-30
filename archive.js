/* Архив читает законченный эпизод. Все строки здесь — обычный текст.
   Экранирование выполняет экран архива при выводе в HTML. */
(function () {
  'use strict';

  var TITLES = { 1: 'Суббота', 2: 'Должок', 3: 'Краски', 4: 'Стена', 5: 'Сосед', 8: 'Ярмарка' };
  // В первых четырёх Делах вводные хранятся прямо в разметке игровых экранов.
  var INTRO = {
    2: 'Даня завёл отдельный чат: гараж надо покрасить, иначе колонке там стыдно стоять. Красить зовут всех, кто «в деле». То есть тебя.',
    3: 'Лёва в магазине, в руках две банки: серая и бирюзовая. Чат разделился ровно пополам, и последний голос — твой. Это уже все знают. И у каждого есть что тебе сказать.',
    4: 'День покраски. Краска есть, валики есть, а стена — голый серый бетон. И новый спор: сначала положить грунт — слой, на котором держится краска, — или красить сразу. Вчера всё решилось на тебе, так что сегодня опять ждут твоего слова. Чат уже кипит.',
    5: 'Утро после покраски. На воротах гаража — записка: после девяти музыку выключать, иначе сосед идёт к председателю. Кому-то придётся постучать и договориться, а это всегда неловко: взрослый, чужой, злой. Добровольцев нет. Сегодня тебя не уговаривают и не стыдят — сегодня спрашивают, не страшно ли. После такого вопроса почему-то очень хочется что-нибудь доказать.'
  };
  function list(a) { return Array.isArray(a) ? a : []; }
  function str(t) { return typeof t === 'string' ? t : ''; }
  function get(o, k) { return o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined; }
  function byId(a, id) { return str(id) && list(a).find(function (x) { return x && x.id === id; }); }
  function row(page, who, text, tag) {
    if (!str(text)) return;
    var r = { who: str(who), text: text };
    if (str(tag)) r.tag = tag;
    page.rows.push(r);
  }
  function complete(s, n) {
    return !!(s && Number.isInteger(n) && n >= 1 && n <= 42 &&
      (n === 1 ? s.day1Done : (s['d' + n] || {}).fin));
  }
  function title(U, api, n) {
    var s = U.S().ext;
    if (!complete(s, n)) return null;
    var z = api.ZROUNDS[n], f = api.REVIEWS[n];
    return TITLES[n] || (z && z.h) || (f && str(get(f.introH, s['d' + n].mode))) ||
      (api.SCENES['d' + n] || {}).title || 'День ' + n;
  }

  // Сценарии получают только сохранённые решения к этому дню. Не передаём им
  // ник, черновики, личное письмо, служебные пометки или живой объект слота.
  function historyOf(S, api, n) {
    var s = S.ext, story = { basis: S.basis, ext: {} };
    for (var i = 2; i <= n; i++) {
      if (!complete(s, i)) continue;
      var d = s['d' + i], copy = story.ext['d' + i] = {};
      if (/^[abc]$/.test(str(d.move))) copy.move = d.move;
      if (/^[abc]$/.test(str(d.duty))) copy.duty = d.duty;
      if (['ask', 'pause', 'pin'].indexOf(d.source) >= 0) copy.source = d.source;
      if (d.mode === 'fork' || d.mode === 'rev') copy.mode = d.mode;
      if (str(get(api.R7.done, d.rev)) || d.rev === 'pocket') copy.rev = d.rev;
      if (['a', 'b', 'scope', 'both'].indexOf(d.ground) >= 0) copy.ground = d.ground;
      if (!api.ZROUNDS[i] || api.ZROUNDS[i].plots.indexOf(d.plot) < 0) continue;
      copy.plot = d.plot;
      copy.known = list(d.known).filter(function (t) { return api.ZTECH.indexOf(t) >= 0; });
      var picks = list(d.picks);
      if (picks.length === 3 && picks.every(function (p) {
        return p && api.ZTECH.indexOf(p.t) >= 0 && (p.g === 'o' || p.g === 'd');
      })) copy.picks = picks.map(function (p) { return { t: p.t, g: p.g }; });
    }
    return { S: function () { return story; } };
  }

  // В cx.crumbs остаются копии карточек. Смотрим оригинал, даже если его
  // после финала убрали в корзину. Собственные записи живут только в cx.
  function visible(c) {
    return c && ['keep', 'fit', 'mine', 'pocket'].indexOf(c.status) >= 0 && str(c.text);
  }
  function currentRule(S, id, n) {
    var s = S.ext, c = complete(s, 1) && byId(S.cands, id);
    for (var i = 2; !c && i < n; i++) if (complete(s, i)) c = byId(s['d' + i].cr, id);
    if (!c) {
      c = byId((s.cx || {}).crumbs, id);
      if (!c || c.fromCand) return '';
    }
    return visible(c) || '';
  }
  function costs(page, items, branch) {
    list(items).forEach(function (item, i) {
      row(page, item[0], i === 2 && branch ? branch.c : item[1]);
    });
  }
  function label(api, sc, name) { return api.sceneTray(sc, name); }
  function transcript(page, U, api, sc, d, branch) {
    // У q2 один массив ходов на все ветки. При чтении его не переключаем.
    var rows = sc.rows(U, true), mv = byId(sc.moves, d.move);
    var src = byId(sc.sources, d.source);
    var duty = sc.duties && get(sc.duties, 'abc'.indexOf(d.duty));
    if (src) {
      row(page, 'Твоя проверка', src.label);
      row(page, src.by, src.text);
    }
    if (duty) row(page, 'Твоя смена', duty);
    var pairs = [];
    rows.forEach(function (r, i) {
      var names = r[2], tag;
      if (Array.isArray(names)) {
        var saved = list(get(d.parts, i));
        if (saved.length === names.length && names.every(function (t) { return saved.indexOf(t) >= 0; })) names = saved;
        tag = names.map(function (t) { return label(api, sc, t); }).join(' + ');
        names.forEach(function (t) { pairs.push([label(api, sc, t), get((r[4] || {}).parts, t)]); });
      } else tag = label(api, sc, names);
      row(page, r[0], r[1], tag);
    });
    if (d.asked && sc.ask) {
      row(page, 'Твой вопрос', 'Спросить Даню, кто там будет');
      row(page, 'Даня', api.ASK_DANYA);
    }
    if (mv && (!sc.sources || src) && (!sc.duties || duty)) {
      page.choice = (branch && branch.text) || mv.text;
      row(page, 'Ты', page.choice);
      mv.say.forEach(function (r) { row(page, r[0] + (r[2] ? ' · в личке' : ''), r[1]); });
      costs(page, mv.cost, branch);
      var finish = api.earlyEnd[sc.lday];
      if (finish) {
        var after = finish(U);
        page.result = after[0] + ' · «' + after[1] + '»';
      } else if (sc.summary) page.result = sc.summary;
    }
    var checked = d.chk && rows[d.chk.r];
    if (checked) {
      var claim = checked[3];
      if (claim && (!src || src.text !== claim.proof)) row(page, 'Закреп · ' + claim.by, claim.proof);
      row(page, 'Проверка', !claim ? (checked[4] || {}).none :
        (claim.truth === true ? claim.yes : claim.truth === false ? claim.no : claim.unk));
    }
    pairs.forEach(function (p) { row(page, p[0], p[1]); });
    if (sc.cleanReview) row(page, 'Без подвоха', sc.cleanReview);
    var f = sc.follow;
    if (f && str(get(f.answers, d.followPick))) {
      f.messages.forEach(function (t) { row(page, 'Лёва · в личке', t); });
      row(page, 'Твоя отметка', label(api, sc, d.followPick));
      row(page, 'Разбор', f.answers[d.followPick]);
    }
  }
  function lens(page, api, a, l) {
    if (!a || !l || !l.fin) return;
    row(page, 'Лупа · ' + a.app, a.head);
    var marks = { hit: 'Найдено', name: 'Приём назван иначе', clean: 'Без подвоха',
      miss: 'Пропуск', fa: 'Ложная тревога', pm: 'Здесь нужна была пауза' };
    a.zones.forEach(function (zone, i) {
      var mark = str(get(marks, get(l.done, i)));
      row(page, a.kind, zone.t, [mark, zone.tech && api.zLabel(zone.tech)].filter(Boolean).join(' · '));
    });
    row(page, 'Итог Лупы', l.res);
  }

  function quest(page, U, api, S, data) {
    var s = S.ext, played = list(S.moves), pressure = [];
    page.kind = 'Квест';
    page.intro = data.sceneIntro;
    row(page, 'Тимур', data.open);
    played.forEach(function (id) {
      var c = get(data.cards, id);
      if (!c) return;
      if (id !== 'ok') pressure.push(c);
      row(page, 'Ты', c.line, label(api, {}, c.name));
      row(page, 'Тимур', pressure.length === 3 ? data.gaveUp : c.said);
    });
    if (pressure.length === 3) {
      [data.cards.ok].concat(pressure).forEach(function (c) {
        row(page, 'Тимур · час спустя', c.line, label(api, {}, c.name));
      });
    }
    if (list(S.caught).length >= 4) row(page, 'Тимур', data.realQ);
    var answer = byId(data.pillars, S.basis);
    if (answer) {
      row(page, 'Ты', answer.move);
      row(page, 'Тимур', answer.say);
      costs(page, answer.cost);
      page.choice = answer.move;
    }
    if (s.qs2 && answer) {
      var branch = S.basis === 'pragm' ? api.Q2_PRAGM : api.Q2_DEF;
      transcript(page, U, api, api.SCENES.q2, s.qs2, get(branch, s.qs2.move));
    }
    lens(page, api, api.LUPA_Q, s.qlp);
    var invite = byId(data.invites, (S.honest || {}).pick);
    if (invite) {
      row(page, 'Твоё приглашение', invite.text);
      row(page, 'Тимур', invite.say);
      row(page, 'Разбор', invite.cap);
      page.choice = invite.text;
      page.result = invite.end;
    } else page.result = 'Последнее приглашение в этом сохранении не записано.';
  }

  function ambush(page, U, api, d, n) {
    var z = api.ZROUNDS[n], s = U.S().ext, round = s['d' + n], plot = api.PLOTS[round.plot];
    page.kind = 'Засада';
    page.intro = (z.lead ? z.lead(U) + ' ' : '') + z.intro;
    if (n === 6) row(page, 'Тимур', z.pre[(s.d5 || {}).move]);
    row(page, 'Тимур', z.open[0]);
    if (n > 6 && Array.isArray(d.known)) {
      var known = list(round.known).map(function (t) { return '«' + api.zLabel(t) + '»'; });
      row(page, 'Тимур', known.length ? known.join(', ') + '. вот эти я теперь хоть в стихах узнаю' : 'на этот раз я готов');
    }
    row(page, 'Тимур', z.open[1]);
    if (!plot) return;
    page.choice = '«' + plot.title + '» — ' + plot.goal + '.';
    row(page, plot.title, plot.kick);
    if (!round.picks || !Number.isInteger(d.day) || d.day < 0) return;
    round.day = d.day;
    round.episode = n;
    var verdict = api.zVerdict(round.picks, round.known);
    api.zOrder(round.plot, round.picks, d.day).forEach(function (r, i) {
      var tag = r.kind === 'honest' ? 'Без подвоха' : api.zLabel(r.t) + (r.g === 'o' ? ' · в лоб' : ' · с подходом');
      row(page, plot.head, r.text, tag);
      row(page, 'Тимур', api.zReply(round, i));
    });
    page.result = 'Тимур поймал ' + verdict.caughtN + ' из 3. ' +
      { ok: 'Честной строке поверил.', doubt: 'В честной строке засомневался.', wrong: 'Заодно вычеркнул и честную строку.' }[verdict.honest];
  }

  function finale(page, U, api, S, d, n, data) {
    var z = api.REVIEWS[n], fork = d.mode === 'fork', s = U.S().ext, prev = s['d' + (n - 1)];
    if (!fork && d.mode !== 'rev') return;
    page.kind = fork ? 'Развилка' : 'Ревизия';
    page.intro = (z.lead ? z.lead(U) + ' ' : '') + z.intro[d.mode];
    var part = { episode: n === 7 ? undefined : n, mode: d.mode, day: d.day };
    // После стадии scene движок берёт живые карточки из Кодекса. На экране
    // архива вместо этого показываем только разрешённые текущие формулировки.
    var from = Number.isInteger(d.day) && d.day >= 1 && d.day < n && complete(S.ext, d.day);
    api.d7Msgs(U, part, fork && from ? 'scene' : 'intro').forEach(function (m, i) {
      if (i === 0 && !(prev && prev.picks)) return;
      if (i === 1 && n >= 21 && !(prev && prev.plot)) return;
      row(page, m.who, m.t);
    });
    if (fork) {
      var g = d.ground, pair = list(d.pair), picks = list(d.scopes);
      if (n !== 42) pair.slice(0, 2).forEach(function (id, i) {
        row(page, (i ? 'Второе' : 'Первое') + ' правило · сейчас', currentRule(S, id, n));
      });
      var choice = n === 42
        ? { a: 'Положу первую строчку сверху.', b: 'Сверху будет вторая.', scope: 'Подпишу, когда какую читать.', both: 'Мои две будут рядом.' }
        : { a: 'Главнее первое', b: 'Главнее второе', scope: 'Смотря где', both: 'Пока живу с обоими. Буду решать на месте.' };
      page.choice = str(get(choice, g));
      if (g === 'scope' && n !== 42 && str(api.SCOPES[picks[0]]) && str(api.SCOPES[picks[1]])) {
        page.choice = 'Первое — ' + api.SCOPES[picks[0]] + '. Второе — ' + api.SCOPES[picks[1]] + '.';
      }
      row(page, 'Ты', page.choice);
      var reaction = get(z.next || api.D7REACT, g);
      row(page, 'Алина', reaction);
      page.result = str(get({ a: 'Первое правило получило перевес.', b: 'Второе правило получило перевес.',
        scope: 'У каждого правила своё место.', both: 'Оба правила остаются рядом.' }, g));
    } else {
      if (from && n !== 42) {
        var old = s['d' + d.day];
        if (d.day === 1) {
          var first = byId(data.pillars, S.basis);
          if (first) row(page, 'Твой ответ · день 1', first.move);
        } else if (old && old.move && api.earlyEnd[d.day]) {
          var memory = api.earlyEnd[d.day](U);
          row(page, memory[0], memory[1]);
        } else if (old && old.move && api.CASE_DAYS.indexOf(d.day) >= 0) {
          var sc = scene(api, s, d.day), mv = byId(sc.moves, old.move);
          if (mv && old.source && (!sc.duties || old.duty)) row(page, 'Твой ответ · день ' + d.day, mv.text);
        }
      }
      if (n !== 42) row(page, 'Правило сейчас', currentRule(S, d.crumb, n));
      row(page, 'Ревизия', get(api.R7.ask, d.ask));
      page.choice = d.rev === 'pocket' ? (d.ask === 'out' ? 'В Карман' : 'Оставлю в Кармане') : str(get(api.R7.btn, d.rev));
      page.result = str(get(z.done || api.R7.done, d.rev));
    }
    if (n === 42) {
      var last = api.cliff43(U);
      row(page, last[0], last[1]);
      page.result = (page.result ? page.result + ' ' : '') + 'Коробку закрыли. Письмо остаётся личным.';
    }
  }

  function scene(api, s, n) {
    return n >= 9 ? api.caseFactory(n)(s) : api.SCENES['d' + n];
  }
  function archive(U, api, n) {
    var name = title(U, api, n);
    if (!name) return null;
    var S = U.S(), s = S.ext, d = s['d' + n], local = historyOf(S, api, n), sc;
    var page = { title: name, kind: 'Дело', intro: '', rows: [], choice: '', result: '', rules: [] };
    if (n === 1) quest(page, local, api, S, U.DATA);
    else if (api.ZROUNDS[n]) ambush(page, local, api, d, n);
    else if (api.REVIEWS[n]) finale(page, local, api, S, d, n, U.DATA);
    else {
      sc = scene(api, local.S().ext, n);
      page.intro = INTRO[n] || (n === 8 ? api.D8INTRO : sc.intro);
      transcript(page, local, api, sc, d);
    }
    if (n > 1) lens(page, api, api.LUPA[n - 1], get(s.lpH, n + ':' + (n - 1)));
    var next = sc && page.choice && get(sc.cliff, d.move);
    if (next) row(page, next[0], next[1]);
    list(n === 1 ? S.cands : d.cr).forEach(function (c) {
      if (visible(c)) page.rules.push((c.status === 'pocket' ? 'В Кармане · ' : 'В Кодексе · ') + c.text);
    });
    if (!page.choice) page.choice = 'Ответ в этом сохранении не записан.';
    if (!page.result) page.result = 'Подробности итога не сохранились.';
    return page;
  }
  archive.title = title;
  window.NPC_ARCHIVE = archive;
}());
