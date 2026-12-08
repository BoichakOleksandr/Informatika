// CV website — project scripts. Vanilla JavaScript only, no build step.
// Every feature checks that its markup exists, so one file serves all pages.

'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const desktop = window.matchMedia('(min-width: 900px)');
const phone = window.matchMedia('(max-width: 599px)');

/** Ukrainian plural: plural(5, ['проєкт', 'проєкти', 'проєктів']) → 'проєктів'. */
function plural(n, forms) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

/** Locks page scroll; scrollbar-gutter in CSS keeps the layout from jumping. */
const scrollLock = {
  count: 0,
  lock() {
    this.count += 1;
    document.documentElement.classList.add('is-locked');
  },
  unlock() {
    this.count = Math.max(0, this.count - 1);
    if (this.count === 0) document.documentElement.classList.remove('is-locked');
  },
};

/* -------------------------------------------------------------------------
   1. Theme: system by default, the visitor's choice wins and is remembered.
   The first paint is handled by the inline script in <head>.
   ------------------------------------------------------------------------- */
function initTheme() {
  const root = document.documentElement;
  const toggles = $$('[data-theme-toggle]');
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const themeColor = $('meta[name="theme-color"]');

  const readStored = () => {
    try {
      return localStorage.getItem('theme');
    } catch (error) {
      return null;
    }
  };

  const apply = (theme) => {
    root.setAttribute('data-theme', theme);
    const label = theme === 'dark' ? 'Увімкнути світлу тему' : 'Увімкнути темну тему';
    toggles.forEach((button) => button.setAttribute('aria-label', label));
    if (themeColor) themeColor.setAttribute('content', theme === 'dark' ? '#0F1117' : '#F4F1EA');
  };

  apply(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

  toggles.forEach((button) => {
    button.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      apply(next);
      try {
        localStorage.setItem('theme', next);
      } catch (error) {
        // Private mode or blocked storage: the theme still works for this page.
      }
    });
  });

  // Follow the system only while the visitor hasn't chosen a theme.
  system.addEventListener('change', (event) => {
    if (!readStored()) apply(event.matches ? 'dark' : 'light');
  });

  // Keep other open tabs in sync.
  window.addEventListener('storage', (event) => {
    if (event.key === 'theme' && (event.newValue === 'light' || event.newValue === 'dark')) apply(event.newValue);
  });
}

/* -------------------------------------------------------------------------
   2. Header: a bottom border and a slimmer bar once the page is scrolled.
   ------------------------------------------------------------------------- */
function initHeader() {
  const header = $('[data-header]');
  const sentinel = $('[data-scroll-sentinel]');
  if (!header || !sentinel) return;

  if (!('IntersectionObserver' in window)) {
    const update = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', update, { passive: true });
    update();
    return;
  }

  new IntersectionObserver(([entry]) => {
    header.classList.toggle('is-scrolled', !entry.isIntersecting);
  }).observe(sentinel);
}

/* -------------------------------------------------------------------------
   3. Mobile menu: a modal <dialog>. Esc, the close button and any link close
   it; the page underneath doesn't scroll; focus returns to the burger.
   ------------------------------------------------------------------------- */
function initMenu() {
  const menu = $('[data-menu]');
  const openButton = $('[data-menu-open]');
  if (!menu || !openButton || typeof menu.showModal !== 'function') return;

  const open = () => {
    if (menu.open) return;
    menu.showModal();
    scrollLock.lock();
    openButton.setAttribute('aria-expanded', 'true');
  };

  const close = () => {
    if (menu.open) menu.close();
  };

  openButton.addEventListener('click', open);
  $$('[data-menu-close]', menu).forEach((button) => button.addEventListener('click', close));
  $$('a', menu).forEach((link) => link.addEventListener('click', close));

  // Fires for Esc, the close button and links alike.
  menu.addEventListener('close', () => {
    scrollLock.unlock();
    openButton.setAttribute('aria-expanded', 'false');
    if (!desktop.matches) openButton.focus({ preventScroll: true });
  });

  // Widening the window past 900 px hides the burger, so close the menu too.
  desktop.addEventListener('change', (event) => {
    if (event.matches) close();
  });
}

/* -------------------------------------------------------------------------
   4. "Back to top": appears after 600 px, hides near the footer.
   ------------------------------------------------------------------------- */
function initToTop() {
  const button = $('[data-to-top]');
  const footer = $('.footer');
  if (!button) return;

  let footerVisible = false;
  const update = () => {
    button.classList.toggle('is-visible', window.scrollY > 600 && !footerVisible);
  };

  if (footer && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      footerVisible = entry.isIntersecting;
      update();
    }).observe(footer);
  }

  window.addEventListener('scroll', update, { passive: true });
  update();

  button.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    const logo = $('.header .logo');
    if (logo) logo.focus({ preventScroll: true });
  });
}

/* -------------------------------------------------------------------------
   5. Numbers that count up once they scroll into view.
   The final value is already in the HTML (for screen readers and no-JS).
   ------------------------------------------------------------------------- */
function animateNumber(element, duration = 900) {
  const target = Number(element.dataset.count);
  const suffix = element.dataset.suffix || '';
  if (!Number.isFinite(target) || reducedMotion.matches) return;

  // Freeze the width so the layout doesn't wobble while digits change.
  element.style.minWidth = `${element.getBoundingClientRect().width}px`;
  const start = performance.now();
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  const frame = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    element.textContent = `${Math.round(target * ease(progress))}${suffix}`;
    if (progress < 1) requestAnimationFrame(frame);
  };
  element.textContent = `0${suffix}`;
  requestAnimationFrame(frame);
}

function onFirstView(elements, callback, options = { threshold: 0.4 }) {
  if (!elements.length) return;
  if (!('IntersectionObserver' in window)) {
    elements.forEach(callback);
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      callback(entry.target);
    });
  }, options);
  elements.forEach((element) => observer.observe(element));
}

function initCounters() {
  onFirstView($$('.stat__num[data-count]'), (element) => animateNumber(element));
}

/* -------------------------------------------------------------------------
   6. Skill bars and rings fill once, the first time they are seen.
   Their values live in the HTML; CSS keeps them empty only while .js is on.
   ------------------------------------------------------------------------- */
function initReveal() {
  onFirstView($$('[data-reveal]'), (element) => {
    element.classList.add('is-visible');
    const label = $('[data-count]', element) || $('[data-count]', element.parentElement);
    if (label) animateNumber(label);
  }, { threshold: 0.6 });
}

/* -------------------------------------------------------------------------
   7. Tabs on the Skills page: ← → switch, Home/End jump, Tab goes to panel.
   ------------------------------------------------------------------------- */
function initTabs() {
  $$('[data-tabs]').forEach((widget) => {
    const tabs = $$('[role="tab"]', widget);
    if (!tabs.length) return;

    const select = (tab, focus = true) => {
      tabs.forEach((item) => {
        const selected = item === tab;
        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;
        const panel = document.getElementById(item.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
      if (focus) tab.focus();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', (event) => {
        let next = null;
        if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
        if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
        if (event.key === 'Home') next = tabs[0];
        if (event.key === 'End') next = tabs[tabs.length - 1];
        if (!next) return;
        event.preventDefault();
        select(next);
      });
    });
  });
}

/* -------------------------------------------------------------------------
   8. Projects: filter chips (counts come from the cards), sorting,
   "show more" on phones and an empty state.
   ------------------------------------------------------------------------- */
function initProjects() {
  const root = $('[data-projects]');
  if (!root) return;

  const grid = $('[data-grid]', root);
  const cards = $$('[data-project]', grid);
  const chips = $$('[data-filter]', root);
  const sort = $('[data-sort]', root);
  const empty = $('[data-empty]', root);
  const more = $('[data-more]', root);
  const results = $('[data-results]', root);
  const PAGE = 3;

  const state = { filter: 'all', expanded: false };
  const categoriesOf = (card) => (card.dataset.categories || '').split(/\s+/).filter(Boolean);
  const matches = (card) => state.filter === 'all' || categoriesOf(card).includes(state.filter);

  // "All" is the number of cards, not the sum: a card can sit in two categories.
  chips.forEach((chip) => {
    const key = chip.dataset.filter;
    const count = key === 'all' ? cards.length : cards.filter((card) => categoriesOf(card).includes(key)).length;
    const badge = $('.chip__count', chip);
    if (badge) badge.textContent = String(count);
  });
  const total = $('[data-total]');
  if (total) total.textContent = String(cards.length).padStart(2, '0');

  const render = (announce = false) => {
    const matching = cards.filter(matches);
    const limit = phone.matches && !state.expanded ? PAGE : Infinity;

    cards.forEach((card) => {
      card.hidden = true;
    });
    matching.forEach((card, index) => {
      card.hidden = index >= limit;
    });

    empty.hidden = matching.length > 0;
    const shown = Math.min(matching.length, limit);
    const rest = matching.length - shown;
    more.hidden = rest <= 0;
    if (rest > 0) {
      $('[data-more-count]', more).textContent = String(Math.min(PAGE, rest));
      $('[data-more-meta]', more).textContent = `${shown} / ${matching.length}`;
    }

    if (announce && results) {
      results.textContent = matching.length
        ? `Показано ${matching.length} ${plural(matching.length, ['проєкт', 'проєкти', 'проєктів'])}`
        : 'У цій категорії поки немає проєктів';
    }
  };

  const setFilter = (key) => {
    state.filter = key;
    state.expanded = false;
    chips.forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.filter === key)));
    render(true);
  };

  chips.forEach((chip) => chip.addEventListener('click', () => setFilter(chip.dataset.filter)));

  const reset = $('[data-reset]', root);
  if (reset) {
    reset.addEventListener('click', () => {
      setFilter('all');
      const allChip = chips.find((chip) => chip.dataset.filter === 'all');
      if (allChip) allChip.focus();
    });
  }

  if (sort) {
    const collator = new Intl.Collator('uk');
    sort.addEventListener('change', () => {
      const sorted = cards.slice().sort((a, b) => {
        if (sort.value === 'name') return collator.compare(a.dataset.title, b.dataset.title);
        const diff = Number(a.dataset.year) - Number(b.dataset.year);
        const byYear = sort.value === 'old' ? diff : -diff;
        return byYear || cards.indexOf(a) - cards.indexOf(b);
      });
      sorted.forEach((card) => grid.append(card));
      render();
    });
  }

  if (more) {
    more.addEventListener('click', () => {
      const firstHidden = cards.filter(matches).find((card) => card.hidden);
      state.expanded = true;
      render();
      if (firstHidden) {
        const button = $('button, a', firstHidden);
        if (button) button.focus();
      }
    });
  }

  phone.addEventListener('change', () => render());
  render();

  initProjectModal(root, () => $$('[data-project]', grid).filter((card) => !card.hidden && matches(card)));
}

/* -------------------------------------------------------------------------
   9. Project dialog: <dialog> + showModal(), one <template> for all projects,
   text inserted with textContent only (see SECURITY.md).
   ------------------------------------------------------------------------- */
function initProjectModal(root, visibleCards) {
  const modal = $('[data-modal]');
  const template = $('#project-template');
  const dataScript = $('#projects-data');
  if (!modal || !template || !dataScript || typeof modal.showModal !== 'function') return;

  let data = {};
  try {
    data = JSON.parse(dataScript.textContent);
  } catch (error) {
    return;
  }

  const hero = $('[data-modal-hero]', modal);
  const media = $('[data-modal-media]', modal);
  const counter = $('[data-modal-counter]', modal);
  const body = $('[data-modal-body]', modal);
  let order = [];
  let current = -1;
  let opener = null;

  const fillList = (list, items, build) => {
    list.replaceChildren(...items.map(build));
  };

  const render = (focusTarget) => {
    const card = order[current];
    const id = card.dataset.project;
    const project = data[id];
    if (!project) return;

    const fragment = template.content.cloneNode(true);
    const slot = (name) => $(`[data-slot="${name}"]`, fragment);

    fillList(slot('tags'), (project.featured ? ['★ Обраний'] : []).concat(project.tags), (text, index) => {
      const li = document.createElement('li');
      li.className = project.featured && index === 0 ? 'tag tag--sun' : 'tag';
      li.textContent = text;
      return li;
    });
    slot('title').textContent = project.title;
    slot('description').textContent = project.description;
    slot('year').textContent = String(project.year);
    slot('role').textContent = project.role;
    slot('duration').textContent = project.duration;

    const doneList = slot('done');
    const sample = $('[data-slot-item]', doneList);
    fillList(doneList, project.done, (text) => {
      const li = sample.cloneNode(true);
      li.removeAttribute('data-slot-item');
      $('span', li).textContent = text;
      return li;
    });

    fillList(slot('stack'), project.stack, (text) => {
      const li = document.createElement('li');
      li.className = 'chip chip--static';
      li.textContent = text;
      return li;
    });

    const demo = slot('demo');
    demo.href = project.demo;
    slot('demoLabel').textContent = project.demoLabel;
    const code = slot('code');
    if (project.code) code.href = project.code;
    else code.remove();

    const prev = $('[data-modal-prev]', fragment);
    const next = $('[data-modal-next]', fragment);
    prev.disabled = current === 0;
    next.disabled = current === order.length - 1;
    prev.addEventListener('click', () => go(-1, 'prev'));
    next.addEventListener('click', () => go(1, 'next'));

    body.replaceChildren(fragment);
    modal.setAttribute('aria-labelledby', 'modal-title');

    // Same illustration as the card, shown whole on the wide hero.
    const art = $('.project__media svg', card);
    const artCopy = art ? art.cloneNode(true) : null;
    if (artCopy) artCopy.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    media.replaceChildren(...(artCopy ? [artCopy] : []));
    hero.className = `modal__hero ${$('.project__media', card).className.replace('project__media', '').trim()}`;
    counter.textContent = `${current + 1} / ${order.length}`;

    if (focusTarget === 'prev' || focusTarget === 'next') {
      const wanted = focusTarget === 'prev' ? $('[data-modal-prev]', body) : $('[data-modal-next]', body);
      const other = focusTarget === 'prev' ? $('[data-modal-next]', body) : $('[data-modal-prev]', body);
      (wanted.disabled ? other : wanted).focus();
    }
  };

  const go = (step, focusTarget) => {
    const target = current + step;
    if (target < 0 || target >= order.length) return;
    current = target;
    render(focusTarget);
    modal.scrollTop = 0;
  };

  const open = (id, trigger) => {
    order = visibleCards();
    current = order.findIndex((card) => card.dataset.project === id);
    if (current === -1) {
      order = $$('[data-project]', root);
      current = order.findIndex((card) => card.dataset.project === id);
    }
    if (current === -1) return;
    opener = trigger || null;
    render();
    if (!modal.open) {
      modal.showModal();
      scrollLock.lock();
    }
    $('[data-modal-close]', modal).focus();
  };

  root.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-open-project]');
    if (trigger) open(trigger.dataset.openProject, trigger);
  });

  $('[data-modal-close]', modal).addEventListener('click', () => modal.close());

  // A click on the backdrop lands on the <dialog> element itself.
  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.close();
  });

  modal.addEventListener('close', () => {
    scrollLock.unlock();
    const card = order[current];
    const fallback = card ? $('[data-open-project]', card) : null;
    const target = opener && opener.isConnected && !opener.closest('[hidden]') ? opener : fallback;
    if (target) target.focus();
  });

  // Links like projects.html#weatherly open the matching project.
  const fromHash = decodeURIComponent(window.location.hash.slice(1));
  if (fromHash && data[fromHash]) {
    const card = $(`[data-project="${CSS.escape(fromHash)}"]`, root);
    open(fromHash, card ? $('[data-open-project]', card) : null);
  }
}

/* -------------------------------------------------------------------------
   10. Hobby cards flip on click, Enter and Space (they're real buttons).
   ------------------------------------------------------------------------- */
function initFlipCards() {
  $$('[data-flip]').forEach((button) => {
    button.addEventListener('click', () => {
      const pressed = button.getAttribute('aria-pressed') === 'true';
      button.setAttribute('aria-pressed', String(!pressed));
    });
  });
}

/* -------------------------------------------------------------------------
   11. Contact form: validation after blur or submit (never on page load),
   a live character counter, a fake send and a toast.
   ------------------------------------------------------------------------- */
const MESSAGES = {
  name: {
    valueMissing: 'Вкажіть, як до вас звертатися',
    tooShort: 'Ім\'я має містити хоча б 2 символи',
  },
  email: {
    valueMissing: 'Вкажіть email, щоб я міг відповісти',
    noAt: 'Схоже, в адресі бракує «@»',
    typeMismatch: 'Перевірте адресу: має бути щось на зразок name@mail.com',
  },
  message: {
    valueMissing: 'Напишіть повідомлення',
    tooShort: 'Напишіть хоча б 20 символів',
  },
  consent: {
    valueMissing: 'Потрібна ваша згода',
  },
};

function validationMessage(control) {
  const texts = MESSAGES[control.name] || {};
  const value = control.type === 'checkbox' ? '' : control.value.trim();

  if (control.type === 'checkbox') return control.checked ? '' : texts.valueMissing;
  if (control.required && !value) return texts.valueMissing || 'Заповніть це поле';
  if (control.minLength > 0 && value.length < control.minLength) return texts.tooShort || 'Занадто коротко';
  if (control.type === 'email') {
    if (!value.includes('@')) return texts.noAt;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return texts.typeMismatch;
  }
  return '';
}

function initForm() {
  const form = $('[data-form]');
  if (!form) return;

  const fields = $$('[data-field]', form)
    .map((wrapper) => ({ wrapper, control: $('input, textarea', wrapper), error: $('.field__error', wrapper) }))
    .filter((field) => field.control && field.error);

  const touched = new Set();

  const showError = (field, message) => {
    field.wrapper.classList.toggle('is-invalid', Boolean(message));
    field.control.setAttribute('aria-invalid', String(Boolean(message)));
    field.error.hidden = !message;
    field.error.textContent = message;
    if (message) {
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('class', 'icon');
      icon.setAttribute('width', '16');
      icon.setAttribute('height', '16');
      icon.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', 'assets/icons/sprite.svg#alert');
      icon.append(use);
      field.error.prepend(icon);
    }
  };

  const check = (field) => {
    const message = validationMessage(field.control);
    showError(field, message);
    return !message;
  };

  fields.forEach((field) => {
    field.control.setAttribute('aria-invalid', 'false');
    field.control.addEventListener('blur', () => {
      // An empty field you just tabbed through isn't an error yet.
      const empty = field.control.type === 'checkbox' ? !field.control.checked : !field.control.value.trim();
      if (empty && !form.dataset.submitted) return;
      touched.add(field.control);
      check(field);
    });
    const recheck = () => {
      if (touched.has(field.control)) check(field);
    };
    field.control.addEventListener('input', recheck);
    field.control.addEventListener('change', recheck);
  });

  // Character counter
  const textarea = $('textarea[maxlength]', form);
  const counter = $('[data-counter]', form);
  const counterLive = $('[data-counter-live]', form);
  let liveTimer = 0;
  const updateCounter = () => {
    if (!textarea || !counter) return;
    const max = textarea.maxLength;
    const length = textarea.value.length;
    counter.textContent = length >= max ? `${length} / ${max} · ліміт` : `${length} / ${max}`;
    counter.classList.toggle('is-near', length >= max - 50 && length < max);
    counter.classList.toggle('is-limit', length >= max);
    // Announce after a pause, not on every keystroke.
    window.clearTimeout(liveTimer);
    liveTimer = window.setTimeout(() => {
      if (counterLive) counterLive.textContent = length >= max - 50 ? `Залишилось символів: ${max - length}` : '';
    }, 800);
  };
  if (textarea) textarea.addEventListener('input', updateCounter);

  const submit = $('[data-submit]', form);
  const submitText = $('[data-submit-text]', form);
  let sending = false;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (sending) return;
    form.dataset.submitted = 'true';

    const invalid = fields.filter((field) => {
      touched.add(field.control);
      return !check(field);
    });
    if (invalid.length) {
      invalid[0].control.focus();
      return;
    }

    // Nothing is really sent — this imitates a request.
    sending = true;
    submit.disabled = true;
    submit.classList.add('is-busy');
    submit.setAttribute('aria-busy', 'true');
    submitText.textContent = 'Надсилаємо…';

    window.setTimeout(() => {
      form.reset();
      // reset() doesn't fire "input", so the counter needs a manual refresh.
      updateCounter();
      touched.clear();
      delete form.dataset.submitted;
      fields.forEach((field) => showError(field, ''));
      sending = false;
      submit.disabled = false;
      submit.classList.remove('is-busy');
      submit.removeAttribute('aria-busy');
      submitText.textContent = 'Надіслати повідомлення';
      showToast();
    }, 1200);
  });
}

function showToast() {
  const region = $('[data-toast-region]');
  const template = $('#toast-template');
  if (!region || !template) return;

  region.replaceChildren();
  const toast = template.content.firstElementChild.cloneNode(true);
  region.append(toast);
  document.body.classList.add('has-toast');

  let timer = 0;
  const hide = () => {
    window.clearTimeout(timer);
    toast.classList.add('is-leaving');
    const done = () => {
      toast.remove();
      if (!region.children.length) document.body.classList.remove('has-toast');
    };
    if (reducedMotion.matches) done();
    else toast.addEventListener('animationend', done, { once: true });
  };

  $('[data-toast-close]', toast).addEventListener('click', hide);
  timer = window.setTimeout(hide, 5000);
}

/* -------------------------------------------------------------------------
   12. Copy email: the Clipboard API needs a secure context (https or
   localhost), so on file:// it falls back to selecting the address.
   ------------------------------------------------------------------------- */
function initCopy() {
  $$('[data-copy]').forEach((button) => {
    const tip = button.parentElement ? $('[data-copy-tip]', button.parentElement) : null;
    const source = button.closest('li') ? $('[data-copy-source]', button.closest('li')) : null;
    let timer = 0;

    const say = (text, ok) => {
      window.clearTimeout(timer);
      if (tip) tip.textContent = text;
      button.classList.toggle('is-done', ok);
      button.setAttribute('aria-label', ok ? 'Скопійовано' : 'Скопіювати email');
      timer = window.setTimeout(() => {
        if (tip) tip.textContent = '';
        button.classList.remove('is-done');
        button.setAttribute('aria-label', 'Скопіювати email');
      }, 2000);
    };

    const selectSource = () => {
      if (!source) return;
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    };

    button.addEventListener('click', async () => {
      try {
        if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(button.dataset.copy);
        say('Скопійовано!', true);
      } catch (error) {
        selectSource();
        say('Не вдалося, скопіюйте вручну', false);
      }
    });
  });
}

/* -------------------------------------------------------------------------
   13. Clock: Kyiv time whatever the visitor's time zone, updated on the
   minute boundary rather than up to 59 seconds late.
   ------------------------------------------------------------------------- */
function kyivFormatter() {
  const options = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  // Older browsers only know the legacy "Europe/Kiev" name.
  for (const timeZone of ['Europe/Kyiv', 'Europe/Kiev']) {
    try {
      return new Intl.DateTimeFormat('uk-UA', { ...options, timeZone });
    } catch (error) {
      // Try the next name.
    }
  }
  return null;
}

function initClock() {
  const clock = $('[data-clock]');
  const format = kyivFormatter();
  if (!clock || !format) return;

  const tick = () => {
    const parts = format.formatToParts(new Date());
    const hour = parts.find((part) => part.type === 'hour').value;
    const minute = parts.find((part) => part.type === 'minute').value;
    clock.textContent = `${hour}:${minute}`;
    clock.setAttribute('datetime', `${hour}:${minute}`);
  };

  tick();
  const msToNextMinute = 60000 - (Date.now() % 60000);
  window.setTimeout(() => {
    tick();
    window.setInterval(tick, 60000);
  }, msToNextMinute + 50);

  // Timers sleep in background tabs: refresh when the tab comes back.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });
}

/* -------------------------------------------------------------------------
   14. "Print CV" on the About page.
   ------------------------------------------------------------------------- */
function initPrint() {
  $$('[data-print]').forEach((button) => button.addEventListener('click', () => window.print()));
}

/* -------------------------------------------------------------------------
   15. Small things: the current year in the footer.
   ------------------------------------------------------------------------- */
function initYear() {
  const year = String(new Date().getFullYear());
  $$('[data-current-year]').forEach((element) => {
    element.textContent = year;
  });
}

initTheme();
initHeader();
initMenu();
initToTop();
initCounters();
initReveal();
initTabs();
initProjects();
initFlipCards();
initForm();
initCopy();
initClock();
initPrint();
initYear();
