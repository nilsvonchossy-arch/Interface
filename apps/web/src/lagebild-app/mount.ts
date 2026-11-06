// Lagebild-Player in Cortex: ersetzt main.ts aus dem Lagebild-Repo. Baut den Player in ein Element der Seite,
// statt die Lagebild-App als fremde Seite einzubetten. Daten kommen aus Cortex (packages/lagebild), Globus-Texturen
// und Weltkarte aus public/lagebild/. Ohne Themen-Editor, Archiv und Service Worker: das macht Cortex selbst.
// Nur im Browser laden (WebGL, Web Audio).

import './lagebild.css';
import { Atmo, EpisodeAudio, SystemVoice } from './audio';
import { Card, categoryColor, detailsHTML, formatLabel, marketsHTML, plainHeadline } from './card';
import { Subtitle } from './fx';
import { loadWorld110, loadWorld50 } from './geo/world';
import { Globe } from './globe';
import { symbolSVG } from './icons';
import { Player } from './player';
import { estimateScript } from './shared/script';
import { fallbackSymbol } from './shared/symbols';
import { isPlayable, type Briefing } from './shared/types';
import { $, dateParts, esc, setRoot } from './util';
import { Viz } from './viz';

const ICON = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4h2.5v16H5zM20 4.5v15L8.5 12z"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 4H19v16h-2.5zM4 4.5v15L15.5 12z"/></svg>',
  voice:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  sliders:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  expand:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  shrink:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  close:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

/** Aufbau wie index.html der Lagebild-App, ohne Themen, Archiv und GitHub */
const TEMPLATE = `
  <canvas id="earth" aria-hidden="true"></canvas>
  <canvas id="globe" aria-hidden="true"></canvas>
  <div class="fx vignette"></div>
  <div id="pin" aria-hidden="true">
    <span class="pin-row"><span class="flag" id="pinFlag"></span><span id="pinName"></span></span>
    <span class="pin-fig" id="pinFig"><b id="pinFigNum"></b><small id="pinFigLabel"></small></span>
  </div>
  <header class="hud">
    <div class="progress" id="progress"></div>
    <div class="meta">
      <div class="stamp-date"><span id="metaDate"></span><span class="brand" id="metaEp">Lagebild</span></div>
      <div class="tools">
        <button class="iconbtn" id="voiceBtn" type="button" aria-pressed="true" aria-label="Stimme an oder aus"></button>
        <button class="iconbtn" id="setBtn" type="button" aria-label="Wiedergabe einstellen"></button>
        <button class="iconbtn" id="fullBtn" type="button" aria-label="Großansicht" aria-pressed="false"></button>
      </div>
    </div>
  </header>
  <div class="hud" id="caption" aria-live="polite">
    <div class="role" id="capRole"></div>
    <p class="ctext" id="capText"></p>
  </div>
  <div class="hud" id="viz" data-state="hidden" aria-hidden="true"></div>
  <div class="hud" id="stage">
    <div id="title"><div class="t-date" id="tDate"></div><div class="t-sub" id="tSub"></div></div>
  </div>
  <div class="hud cardwrap">
    <article class="card" id="card" data-state="hidden" aria-live="polite" role="button" tabindex="0" aria-label="Zur Meldung springen">
      <div class="c-top"><span class="c-flag" id="cFlag"></span><span class="c-place" id="cPlace"></span><span class="c-count" id="cCount"></span></div>
      <h2 class="c-line" id="cLine"></h2>
      <div class="mkt" id="cMarkets" hidden></div>
      <span class="c-more" aria-hidden="true">Details</span>
    </article>
  </div>
  <nav class="hud controls" aria-label="Wiedergabe">
    <button class="ctl" id="prevBtn" type="button" aria-label="Vorherige Meldung"></button>
    <button class="ctl main" id="playPause" type="button" aria-label="Abspielen"></button>
    <button class="ctl" id="nextBtn" type="button" aria-label="Nächste Meldung"></button>
  </nav>
  <section class="overlay" id="start">
    <div class="panel">
      <div class="kicker" id="sKicker">Lagebild</div>
      <h2 class="p-title" id="sTitle">Lade Lagebild …</h2>
      <p class="p-sub" id="sSub"></p>
      <ol class="p-list" id="sList"></ol>
      <div class="p-actions"><button class="btn primary" id="playBtn" type="button" disabled></button></div>
      <p class="fine" id="sFine"></p>
    </div>
  </section>
  <section class="overlay" id="end" hidden>
    <div class="panel">
      <div class="kicker" id="eKicker">Folge beendet</div>
      <h2 class="p-title">Alle Meldungen mit Quellen</h2>
      <div class="det-list" id="eList"></div>
      <div class="p-actions">
        <button class="btn primary" id="againBtn" type="button"></button>
        <button class="btn" id="menuBtn" type="button">Übersicht</button>
      </div>
    </div>
  </section>
  <section id="sheet" class="sheet" hidden>
    <div class="sheet-in" role="dialog" aria-modal="true" aria-labelledby="lbSheetTitle">
      <div class="sheet-head"><h2 id="lbSheetTitle">Wiedergabe</h2><button class="iconbtn" id="sheetClose" type="button" aria-label="Schließen"></button></div>
      <div class="grp">
        <div class="list">
          <div class="row"><span>Musik im Hintergrund</span><button class="switch" id="atmoSw" type="button" role="switch" aria-checked="true" aria-label="Musik im Hintergrund"></button></div>
          <label class="row" for="lbRate"><span>Sprechtempo <span id="rateVal"></span></span><input type="range" id="lbRate" min="0.8" max="1.3" step="0.05"></label>
          <label class="row" for="voiceSel"><span>Systemstimme</span><select id="voiceSel"></select></label>
        </div>
        <p class="note" id="voiceNote"></p>
      </div>
      <p class="note">Globus: NASA Earth Observatory (Blue Marble, Black Marble), gemeinfrei. Grenzen: Natural Earth.</p>
    </div>
  </section>`;

interface Settings {
  speak: boolean;
  music: boolean;
  rate: number;
  systemVoice: string;
}
const DEFAULTS: Settings = { speak: true, music: true, rate: 1, systemVoice: '' };
const KEY = 'lagebild.settings';

function loadSettings(): Settings {
  try {
    const raw = (JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}) as Partial<Settings>;
    return { ...DEFAULTS, ...raw };
  } catch {
    return { ...DEFAULTS };
  }
}

export interface LagebildEvents {
  /** Meldung, die gerade läuft (null: Begrüßung, Märkte, Schluss oder Stillstand) */
  scene?(storyId: string | null): void;
  /** Abspielen oder Pause */
  state?(playing: boolean, paused: boolean): void;
  /** Karte angetippt: Meldung in Cortex zeigen */
  openStory?(storyId: string): void;
  /** Großansicht umschalten (Cortex vergrößert den Rahmen) */
  expand?(on: boolean): void;
}

export interface LagebildApp {
  /** Andere Folge laden. base: Ordner für Audio und Archivbilder der Folge (leer = keine) */
  show(briefing: unknown, base: string, label?: string): boolean;
  setExpanded(on: boolean): void;
  play(): void;
  destroy(): void;
}

export const playable = (b: unknown): boolean => isPlayable(b as { schema?: unknown; script?: unknown });

/**
 * Player in `root` aufbauen. `assets` ist der Pfad zu Texturen und Weltkarte (Standard /lagebild/).
 * Es gibt immer nur einen Player zugleich (die Module suchen ihre Elemente im aktuellen root).
 */
export function mountLagebild(root: HTMLElement, events: LagebildEvents = {}, assets = '/lagebild/'): LagebildApp {
  root.classList.add('lb');
  root.innerHTML = TEMPLATE;
  setRoot(root);

  const S = loadSettings();
  const save = (): void => {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch {
      /* privater Modus */
    }
  };

  const globe = new Globe($<HTMLCanvasElement>('#globe'), $('#pin'), $<HTMLCanvasElement>('#earth'));
  const card = new Card();
  const sub = new Subtitle($('#caption'), $('#capRole'), $('#capText'));
  const atmo = new Atmo();
  atmo.enabled = S.music;
  const episodeAudio = new EpisodeAudio();
  const sys = new SystemVoice();
  let label = '';
  let expanded = false;
  let lastStory: string | null | undefined;

  function measure(): void {
    const W = root.clientWidth;
    const H = root.clientHeight;
    if (!W || !H) return;
    root.classList.toggle('wide', W >= 900 && W > H * 1.15);
    const wide = root.classList.contains('wide');
    const app = root.getBoundingClientRect();
    const st = $('#stage').getBoundingClientRect();
    const cr = card.visible ? $('#card').getBoundingClientRect() : null;
    const stage = { left: st.left - app.left, top: st.top - app.top, width: st.width, height: Math.max(120, st.height) };
    let menu, brief;
    if (wide) {
      const panel = $('#start .panel').getBoundingClientRect();
      const left = Math.max(320, panel.left - app.left - 24);
      menu = { cx: left / 2, cy: H * 0.5, R: Math.min(left * 0.4, H * 0.36) };
      brief = {
        cx: stage.left + stage.width / 2,
        cy: stage.top + stage.height / 2,
        R: Math.min(stage.width * 0.44, stage.height * 0.43),
      };
    } else {
      menu = { cx: W / 2, cy: H * 0.29, R: Math.min(W * 0.4, H * 0.22) };
      brief = { cx: W / 2, cy: stage.top + stage.height * 0.5, R: Math.min(W * 0.43, stage.height * 0.47) };
    }
    globe.setLayout({
      width: W,
      height: H,
      menu,
      brief,
      card: cr ? { top: cr.top - app.top, left: cr.left - app.left, width: cr.width, height: cr.height } : null,
    });
  }

  const player = new Player(globe, card, sub, episodeAudio, sys, atmo, new Viz(), () => S, {
    progress: setProgress,
    state: updateControls,
    layout: measure,
    finished: () => {
      renderEnd();
      $('#end').hidden = false;
    },
  });

  function setProgress(i: number, frac: number): void {
    root.querySelectorAll<HTMLElement>('#progress .seg i').forEach((el, k) => {
      el.style.width = `${k < i ? 100 : k === i ? Math.round(frac * 100) : 0}%`;
    });
  }

  function updateControls(): void {
    const on = player.playing && !player.paused;
    const b = $('#playPause');
    b.innerHTML = on ? ICON.pause : ICON.play;
    b.setAttribute('aria-label', on ? 'Pausieren' : 'Abspielen');
    $<HTMLButtonElement>('#prevBtn').disabled = !player.playing;
    $<HTMLButtonElement>('#nextBtn').disabled = !player.playing;
    root.dataset.mode = player.playing ? 'brief' : 'menu';
    if (player.playing) {
      $('#start').hidden = true;
      $('#end').hidden = true;
    }
    const story = player.playing ? (player.scenes[player.sceneIdx]?.story?.id ?? null) : null;
    if (story !== lastStory) {
      lastStory = story;
      events.scene?.(story);
    }
    events.state?.(player.playing, player.paused);
  }

  const minutes = (b: Briefing): number => Math.max(1, Math.round((b.audio?.dur ?? estimateScript(b.script)) / 60));

  function renderStart(b: Briefing): void {
    const d = dateParts(b.date);
    const n = b.stories.length;
    $('#metaDate').textContent = `${d.weekday.slice(0, 2)}, ${d.day}. ${d.monthName.slice(0, 3)}.`;
    $('#metaEp').textContent = label || `Folge ${b.episode}`;
    $('#progress').innerHTML = '<span class="seg"><i></i></span>'.repeat(player.segments);
    $('#sKicker').textContent = `Lagebild · ${label || `Folge ${b.episode}`}`;
    $('#sTitle').textContent = `${d.weekday}, ${d.day}. ${d.monthName}`;
    $('#sSub').textContent = n
      ? `${n} ${n === 1 ? 'Meldung' : 'Meldungen'}${b.markets ? ' und Märkte' : ''} · ca. ${minutes(b)} Min.${b.audio ? '' : ' · Systemstimme'}`
      : 'Heute keine Meldungen.';
    $('#sList').innerHTML = n
      ? b.stories
          .map(
            (s) =>
              `<li style="--c:${categoryColor(b.categories, s.category)}"><span class="p-ico" aria-hidden="true">${symbolSVG(s.symbol ?? fallbackSymbol(s.category))}</span><span class="p-res">${esc(s.topic)} · ${esc(formatLabel(s))}</span><span class="p-head">${esc(plainHeadline(s.headline))}</span></li>`,
          )
          .join('')
      : '<li class="empty">Für deine Themen gab es heute keine Meldung.</li>';
    const pb = $<HTMLButtonElement>('#playBtn');
    pb.innerHTML = `${ICON.play} Folge abspielen`;
    pb.disabled = !n;
    const made = new Date(b.generated);
    $('#sFine').textContent =
      b.note ??
      `Erstellt am ${made.toLocaleDateString('de-DE')} um ${made.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr. Jede Meldung beruht nur auf der verlinkten Quelle; Tippen auf die Karte zeigt die Meldung mit allen Fakten.`;
    setProgress(0, 0);
  }

  function renderEnd(): void {
    const b = player.briefing;
    if (!b) return;
    $('#eKicker').textContent = `${label || `Folge ${b.episode}`} beendet`;
    $('#eList').innerHTML =
      b.stories.map((s) => detailsHTML(s, b.categories)).join('') +
      (b.markets
        ? `<article class="det" style="--acc:${categoryColor(b.categories, 'wirtschaft')}"><div class="det-top"><span class="tag">Märkte</span></div><div class="mkt">${marketsHTML(b.markets)}</div><a class="src" href="${esc(b.markets.source.url)}" target="_blank" rel="noopener">Quelle <span class="sep"></span> <b>${esc(b.markets.source.name)}</b> ↗</a></article>`
        : '');
    $('#againBtn').innerHTML = `${ICON.play} Nochmal abspielen`;
  }

  /* ---------- Einstellungen ---------- */
  function renderVoices(): void {
    const sel = $<HTMLSelectElement>('#voiceSel');
    const note = $('#voiceNote');
    if (!sys.ok) {
      sel.innerHTML = '<option>Nicht verfügbar</option>';
      sel.disabled = true;
      note.textContent = 'Dieser Browser bietet keine Systemstimme.';
      return;
    }
    sel.disabled = false;
    sel.innerHTML =
      '<option value="">Automatisch (beste deutsche Stimme)</option>' +
      sys.voices.map((v) => `<option value="${esc(v.voiceURI)}">${esc(v.name)} · ${esc(v.lang)}</option>`).join('');
    sel.value = sys.voices.some((v) => v.voiceURI === S.systemVoice) ? S.systemVoice : '';
    note.textContent =
      'Wird nur benutzt, wenn es für einen Tag keine Audiodatei gibt (Archiv älter als 14 Tage, Tag ohne fertige Vertonung).';
  }

  function setVoiceBtn(): void {
    const b = $('#voiceBtn');
    b.innerHTML = S.speak ? ICON.voice : ICON.mute;
    b.setAttribute('aria-pressed', String(S.speak));
    b.setAttribute('aria-label', S.speak ? 'Stimme ausschalten' : 'Stimme einschalten');
  }

  function setExpanded(on: boolean): void {
    expanded = on;
    const b = $('#fullBtn');
    b.innerHTML = on ? ICON.shrink : ICON.expand;
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Großansicht beenden' : 'Großansicht');
  }

  let lastFocus: HTMLElement | null = null;
  const openSheet = (): void => {
    lastFocus = document.activeElement as HTMLElement | null;
    $('#sheet').hidden = false;
    $<HTMLButtonElement>('#sheetClose').focus();
  };
  const closeSheet = (): void => {
    $('#sheet').hidden = true;
    lastFocus?.focus();
  };

  /** Karte angetippt: anhalten und die Meldung in Cortex zeigen */
  const openStory = (): void => {
    const id = card.story?.id;
    if (!id) return;
    if (player.playing && !player.paused) player.togglePause();
    events.openStory?.(id);
  };

  /* ---------- Verdrahtung ---------- */
  const ac = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(sel: string, type: K, fn: (e: HTMLElementEventMap[K]) => void): void =>
    $(sel).addEventListener(type, fn, { signal: ac.signal });

  $('#prevBtn').innerHTML = ICON.prev;
  $('#nextBtn').innerHTML = ICON.next;
  $('#setBtn').innerHTML = ICON.sliders;
  $('#sheetClose').innerHTML = ICON.close;
  setVoiceBtn();
  setExpanded(false);
  updateControls();

  on('#playBtn', 'click', () => player.start());
  on('#againBtn', 'click', () => player.start());
  on('#menuBtn', 'click', () => {
    $('#end').hidden = true;
    $('#start').hidden = false;
  });
  on('#playPause', 'click', () => player.togglePause());
  on('#nextBtn', 'click', () => player.nextScene());
  on('#prevBtn', 'click', () => player.prevScene());
  on('#card', 'click', openStory);
  on('#card', 'keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openStory();
    }
  });
  on('#setBtn', 'click', openSheet);
  on('#sheetClose', 'click', closeSheet);
  on('#sheet', 'click', (e) => {
    if (e.target === e.currentTarget) closeSheet();
  });
  on('#fullBtn', 'click', () => {
    setExpanded(!expanded);
    events.expand?.(expanded);
  });
  on('#voiceBtn', 'click', () => {
    S.speak = !S.speak;
    save();
    setVoiceBtn();
    player.applySettings();
  });
  on('#voiceSel', 'change', (e) => {
    S.systemVoice = (e.target as HTMLSelectElement).value;
    save();
  });
  const rate = $<HTMLInputElement>('#lbRate');
  const showRate = (): void => {
    $('#rateVal').textContent = `${S.rate.toLocaleString('de-DE', { minimumFractionDigits: 2 })}×`;
  };
  rate.value = String(S.rate);
  showRate();
  on('#lbRate', 'input', () => {
    S.rate = parseFloat(rate.value);
    showRate();
    save();
  });
  on('#lbRate', 'change', () => player.applySettings());
  const sw = $('#atmoSw');
  sw.setAttribute('aria-checked', String(S.music));
  on('#atmoSw', 'click', () => {
    S.music = !S.music;
    atmo.enabled = S.music;
    save();
    sw.setAttribute('aria-checked', String(S.music));
    atmo.unlock();
    player.applySettings();
  });

  // Tasten nur, solange der Player den Fokus hat (Cortex hat eigene Kürzel)
  root.addEventListener(
    'keydown',
    (e) => {
      if (!$('#sheet').hidden) {
        if (e.key === 'Escape') closeSheet();
        return;
      }
      if (e.key === 'Escape' && expanded) {
        setExpanded(false);
        events.expand?.(false);
        return;
      }
      if ((e.target as HTMLElement).closest?.('button,select,input,a,[role="button"]')) return;
      if (e.key === ' ') {
        e.preventDefault();
        player.togglePause();
      }
      if (e.key === 'ArrowRight') player.nextScene();
      if (e.key === 'ArrowLeft') player.prevScene();
    },
    { signal: ac.signal },
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      // Mit Audiodatei läuft die Folge im Hintergrund weiter; die Systemstimme kann das nicht
      if (document.hidden) {
        if (player.playing && !player.paused && !player.hasFile) player.togglePause();
      } else if (player.playing) player.resync();
    },
    { signal: ac.signal },
  );

  const ro = new ResizeObserver(measure);
  ro.observe(root);
  // Globus nur zeichnen, solange er zu sehen ist
  const io = new IntersectionObserver((entries) => globe.setActive(entries.some((e) => e.isIntersecting)));
  io.observe(root);
  const roCard = new ResizeObserver(() => {
    if (card.visible) measure();
  });
  roCard.observe($('#card'));
  measure();

  if (sys.ok) {
    sys.load();
    speechSynthesis.addEventListener(
      'voiceschanged',
      () => {
        sys.load();
        renderVoices();
      },
      { signal: ac.signal },
    );
  }
  renderVoices();

  // Weltkarte und Satellitenbilder; die genauere Karte für Nahaufnahmen später
  let destroyed = false;
  globe.loadEarth({
    day: `${assets}earth/earth-day.jpg`,
    night: `${assets}earth/earth-night.jpg`,
    clouds: `${assets}earth/earth-clouds.jpg`,
  });
  void loadWorld110()
    .then((w) => {
      if (destroyed) return;
      globe.setWorld(w);
      setTimeout(() => {
        if (!destroyed)
          void loadWorld50()
            .then((d) => !destroyed && globe.setWorld(d, true))
            .catch(() => undefined);
      }, 1500);
    })
    .catch(() => {
      if (!destroyed) $('#sFine').textContent = 'Die Weltkarte konnte nicht geladen werden.';
    });

  return {
    show(b: unknown, base: string, l = '') {
      if (!playable(b)) return false;
      label = l;
      player.dataBase = base;
      player.load(b as Briefing);
      renderStart(b as Briefing);
      $('#end').hidden = true;
      $('#start').hidden = false;
      updateControls();
      return true;
    },
    setExpanded(onOff: boolean) {
      setExpanded(onOff);
      requestAnimationFrame(measure);
    },
    play() {
      player.start();
    },
    destroy() {
      destroyed = true;
      player.stop();
      sys.cancel();
      episodeAudio.pause();
      episodeAudio.el.removeAttribute('src');
      atmo.off();
      globe.destroy();
      ac.abort();
      ro.disconnect();
      roCard.disconnect();
      io.disconnect();
      root.innerHTML = '';
      root.classList.remove('lb', 'wide');
      setRoot(null);
    },
  };
}
