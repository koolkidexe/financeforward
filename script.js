(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  // Hide dated notices once their last day is over.
  $$('[data-until]').forEach((el) => {
    if (new Date() > new Date(el.dataset.until + 'T23:59:59')) el.remove();
  });
  if ($('.notices') && !$('.notices p')) $('.notices').remove();

  // Until the logo file is added, show the name on its own.
  const logo = $('.brand img');
  const dropLogo = () => logo.remove();
  if (logo.complete && !logo.naturalWidth) dropLogo();
  else logo.addEventListener('error', dropLogo);

  // Mobile menu
  const btn = $('.menu-btn');
  const nav = $('#nav');
  const setMenu = (open) => {
    nav.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
    btn.textContent = open ? 'Close' : 'Menu';
  };
  btn.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    setMenu(open);
    // The links come before the button in the page, so send focus to the first one.
    if (open) nav.querySelector('a').focus();
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.site-header')) setMenu(false); });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); btn.focus(); }
  });
  $('.site-header').addEventListener('focusout', (e) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setMenu(false);
  });

  if ($('#simulator')) {
    // Compound interest simulator. Earnings are added monthly; the share not
    // reinvested is paid out as cash and stops earning.
    const simulate = ({ monthly, rate, keep, years }) => {
      const points = [{ balance: 0, paid: 0, cash: 0 }];
      let balance = 0;
      let cash = 0;
      for (let m = 1; m <= years * 12; m += 1) {
        const earned = balance * (rate / 1200);
        balance += earned * (keep / 100) + monthly;
        cash += earned * (1 - keep / 100);
        if (m % 12 === 0) points.push({ balance, paid: monthly * m, cash });
      }
      return points;
    };
    // Three significant figures: an estimate should not look exact to the cent.
    const dollars = (n) => '$' + Number(n.toPrecision(3)).toLocaleString('en-US');
    const exact = (n) => '$' + n.toLocaleString('en-US');
    const axisMoney = (n) => (n >= 1e6 ? `$${n / 1e6}M` : n >= 1e3 ? `$${n / 1e3}k` : `$${n}`);
    const niceTop = (n) => {
      const ten = 10 ** Math.floor(Math.log10(n));
      return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => x * ten >= n) * ten;
    };
    const inputs = { monthly: $('#s-monthly'), rate: $('#s-rate'), keep: $('#s-keep'), years: $('#s-years') };
    const units = { monthly: (v) => '$' + v, rate: (v) => v + '%', keep: (v) => v + '%', years: (v) => String(v) };
    const plot = $('.plot');
    const cross = $('.cross');
    const tip = $('.tip');
    const starts = $$('.starts button');
    let points = [];
    let top = 1;
    let speak;

    const drawSim = () => {
      const v = {};
      Object.entries(inputs).forEach(([key, el]) => {
        v[key] = Number(el.value);
        const text = units[key](v[key]);
        el.previousElementSibling.textContent = text;
        el.setAttribute('aria-valuetext', text);
        el.style.setProperty('--fill', `${((v[key] - el.min) / (el.max - el.min)) * 100}%`);
      });
      points = simulate(v);
      const end = points.at(-1);
      // Scale against 7% fully reinvested, so a lower return looks lower instead of refilling the chart.
      const usual = simulate({ ...v, rate: 7, keep: 100 }).at(-1).balance;
      top = niceTop(Math.max(end.balance, usual));
      const path = (key) => `M0 400 L${points.map((p, i) =>
        `${((i / v.years) * 1000).toFixed(1)} ${(400 - (p[key] / top) * 400).toFixed(1)}`).join(' L')} L1000 400 Z`;
      $('.plot .growth').setAttribute('d', path('balance'));
      $('.plot .paid').setAttribute('d', path('paid'));
      $('.plot .grid').innerHTML = [0.5, 1].map((f) => `<line x1="0" x2="1000" y1="${400 - f * 400}" y2="${400 - f * 400}"/>`).join('');
      $('.ylabels').innerHTML = [0.5, 1].map((f) => `<span style="top:${100 - f * 100}%">${axisMoney(top * f)}</span>`).join('');
      const step = v.years > 25 ? 10 : v.years > 10 ? 5 : v.years > 5 ? 2 : 1;
      let ticks = '';
      for (let y = 0; y < v.years - step * 0.3; y += step) ticks += `<span style="left:${(y / v.years) * 100}%">${y ? y : 'Year 0'}</span>`;
      $('.xlabels').innerHTML = ticks;

      const growth = end.balance - end.paid;
      $('#sim-total').textContent = dollars(end.balance);
      $('#sim-when').textContent = `after ${v.years} years`;
      $('#sim-paid').textContent = exact(end.paid);
      $('#sim-growth').textContent = dollars(growth);
      $('#sim-cash').textContent = dollars(end.cash);
      $('.key-cash').hidden = end.cash < 1;
      starts.forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.years) === v.years));
      hideTip();
      clearTimeout(speak);
      speak = setTimeout(() => {
        $('#sim-status').textContent = `${dollars(end.balance)} after ${v.years} years. You put in ${exact(end.paid)}. Growth ${dollars(growth)}.`;
      }, 700);
    };
    const hideTip = () => { tip.hidden = true; cross.setAttribute('hidden', ''); };
    const showTip = (e) => {
      const box = plot.getBoundingClientRect();
      const years = points.length - 1;
      const year = Math.round(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * years);
      const p = points[year];
      const x = year / years;
      cross.setAttribute('x1', x * 1000);
      cross.setAttribute('x2', x * 1000);
      cross.removeAttribute('hidden');
      tip.innerHTML = `<b>${dollars(p.balance)}</b>Year ${year}, ${exact(p.paid)} put in`;
      tip.hidden = false;
      const left = x * box.width;
      tip.style.left = `${left + 12 + tip.offsetWidth > box.width ? left - 12 - tip.offsetWidth : left + 12}px`;
      // Sit just above the curve, inside the plot.
      tip.style.top = `${Math.max(0, box.height * (1 - p.balance / top) - tip.offsetHeight - 10)}px`;
    };
    Object.values(inputs).forEach((el) => el.addEventListener('input', drawSim));
    starts.forEach((b) => b.addEventListener('click', () => { inputs.years.value = b.dataset.years; drawSim(); }));
    plot.addEventListener('pointermove', showTip);
    plot.addEventListener('pointerdown', showTip);
    plot.addEventListener('pointerleave', hideTip);
    drawSim();
  }

  if ($('#contact')) {
    // Links can pick the matching role in the form: data-role on this page,
    // or index.html?role=... from another page.
    const role = $('#f-role');
    const asked = new URLSearchParams(location.search).get('role');
    if ([...role.options].some((o) => o.value === asked)) role.value = asked;
    $$('a[data-role]').forEach((a) => a.addEventListener('click', () => { role.value = a.dataset.role; }));

    // Contact form. Says "sent" only when the server accepts it.
    const form = $('form[name="contact"]');
    const status = $('.status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const send = form.querySelector('button');
      send.disabled = true;
      status.textContent = 'Sending…';
      try {
        const res = await fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(new FormData(form)).toString(),
        });
        if (!res.ok) throw new Error(res.status);
        form.reset();
        status.textContent = 'Thanks. Your message was sent, and we’ll write back by email.';
      } catch {
        status.textContent = 'That didn’t go through, and your message is still here. Please try again, or email finforwardct@gmail.com.';
      }
      send.disabled = false;
    });
  }

  // Ask panel. Questions go to our own Netlify function, which holds the API key.
  const ask = $('#ask');
  const askOpen = $('.ask-open');
  const askLog = $('.ask-log');
  const askForm = $('.ask-form');
  const askInput = $('#ask-input');
  const history = [];
  let asking = false;

  const showAsk = (open) => {
    ask.hidden = !open;
    askOpen.hidden = open;
    askOpen.setAttribute('aria-expanded', open);
    (open ? askInput : askOpen).focus();
  };
  askOpen.hidden = false;
  askOpen.addEventListener('click', () => showAsk(true));
  $('.ask-close').addEventListener('click', () => showAsk(false));
  ask.addEventListener('keydown', (e) => { if (e.key === 'Escape') showAsk(false); });

  // Small screens: keep the button off the opening screen and the contact form (see .tucked).
  const inView = new Set();
  const tuck = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)));
    askOpen.classList.toggle('tucked', inView.size > 0);
  });
  $$('.hero, .involved, .closing').forEach((el) => tuck.observe(el));

  const addLine = (cls, text) => {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = text;
    askLog.append(p);
    return p;
  };

  const askQuestion = async (question) => {
    if (asking || !question) return;
    asking = true;
    $('.ask-ideas')?.remove();
    const q = addLine('ask-q', question);
    const a = addLine('ask-a', 'Looking…');
    askLog.scrollTop = askLog.scrollHeight;
    askInput.focus();
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history: history.slice(-6) }),
      });
      if (!res.ok) throw new Error(res.status);
      const { answer } = await res.json();
      if (!answer) throw new Error('empty');
      a.textContent = answer;
      history.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
    } catch (err) {
      a.textContent = err.message === '429'
        ? 'A lot of questions are coming in. Please try again in a minute.'
        : 'I can’t answer right now. Please email finforwardct@gmail.com or call 860-869-4928.';
    }
    // Start at the question, so a long answer is read from the top.
    askLog.scrollTop = q.offsetTop - askLog.offsetTop;
    asking = false;
  };
  askForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (asking) return;
    const question = askInput.value.trim();
    askInput.value = '';
    askQuestion(question);
  });
  $$('.ask-ideas button').forEach((b) => b.addEventListener('click', () => askQuestion(b.textContent)));
})();
