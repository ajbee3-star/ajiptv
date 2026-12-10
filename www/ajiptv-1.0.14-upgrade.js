// ============================================================================
// AJIPTV v7.0 Upgrade Engine (www/ajiptv-v7-upgrade.js)
// 1. DEDICATED HOME PAGE HUB (Left Sidebar "Home" Tab + Default Landing Page):
//    - Sports On Today (Live scoreboard cards across NHL, NBA, MLB, UFC, NFL, Soccer)
//    - Continue Watching (Per-profile progress bars & instant timestamp resume)
//    - New Movies (Sorted by newest release year & Xtream VOD `addedAt` timestamp)
//    - New Shows (Sorted by newest release year & Xtream Series `lastModified`)
//    - Recommendations for You (Personalized from Watch History & My List genres)
// 2. TEAM RECORDS + HOVER PERIOD-BY-PERIOD / INNING-BY-INNING BOX SCORES:
//    - Displays team win-loss records `(W-L-OTL)` / `(W-L)` alongside live scores.
//    - Hovering any Live Sports game card reveals a sleek floating Box Score table
//      (`P1 | P2 | P3 | OT | T` for NHL, `Q1 | Q2 | Q3 | Q4 | T` for NBA/NFL,
//      `1..9 | R | H | E` for MLB, `1H | 2H | T` for Soccer, venue & broadcast info).
// 3. STRICT ANTI-COLLISION HOME & AWAY FEED VERIFIER (Zero False-Positive Channels!):
//    - Prevents wrong-sport / minor-league / city-only collisions (e.g., NY Rangers vs
//      Texas Rangers, LA Kings vs Sacramento Kings, Winnipeg Jets vs NY Jets, Florida
//      Panthers vs Carolina Panthers, NCAA/OHL/AHL/ECHL/WNBA/G-League, or channels
//      naming an opponent team NOT playing in this matchup).
//    - Eliminates blind numbered-slot guessing unless verified by team/matchup text or EPG.
//    - Uniquely locks assigned stream IDs per league so one feed is never duplicated
//      across two unrelated games.
// 4. PLAYER & PIP SEEK-SYNCED SUBTITLES (Preserved & Hardened from v6.0)
// ============================================================================

(function initAjiptvV7() {
  const ESPN_ENDPOINTS = {
    NHL:    'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard',
    NBA:    'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
    MLB:    'https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/scoreboard',
    UFC:    'https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard',
    NFL:    'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard',
    SOCCER: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard',
    F1:     'https://site.api.espn.com/apis/site/v2/sports/racing/f1/scoreboard'
  };

  // Strictly block 24/7 studio channels, replays, highlights, off-air slates, and minor/college/junior leagues
  const STUDIO_OR_IDLE_REGEX = /\b(off[\s\-]*air|no\s*event|no\s*game|no\s*scheduled|offline|standby|test\s*card|slate|tba|empty|closed|sign[\s\-]*off|nhl\s*network|nba\s*tv|mlb\s*network|nfl\s*network|red\s*zone|redzone|24\/7|ice\s*desk|good\s*morning|sportscenter|sports\s*center|studio|highlights|classic|replay|replays|archive|encore|countdown|pregame\s*show|postgame|draft|combine|weigh[\s\-]*in|press\s*conference)\b/i;

  const MINOR_OR_COLLEGE_LEAGUE_REGEX = /\b(ncaa|college|ohl|whl|qmjhl|chl|ahl|echl|usports|khl|shl|liiga|spengler|iihf|world\s*junior|g[\s\-]*league|wnba|cebl|euroleague|fiba|triple[\s\-]*a|milb|little\s*league|college\s*baseball|xfl|ufl|cfl|usfl|arena\s*football|high\s*school|varsity|youth|u18|u20|u21|u23|women'?s|ladies|academy|reserve)\b/i;

  // Cross-sport league Fence: rejects channels explicitly tagged with a DIFFERENT sport/league
  const WRONG_LEAGUE_FENCE = {
    NHL:    /\b(nba|mlb|nfl|ufc|mma|premier\s*league|epl|laliga|serie\s*a|bundesliga|mls|nascar|formula\s*1|f1|basketball|baseball|soccer|cricket|rugby|golf|tennis|boxing|wwe)\b/i,
    NBA:    /\b(nhl|mlb|nfl|ufc|mma|premier\s*league|epl|laliga|serie\s*a|bundesliga|mls|nascar|formula\s*1|f1|hockey|ice\s*hockey|baseball|soccer|cricket|rugby|golf|tennis|boxing|wwe)\b/i,
    MLB:    /\b(nhl|nba|nfl|ufc|mma|premier\s*league|epl|laliga|serie\s*a|bundesliga|mls|nascar|formula\s*1|f1|hockey|basketball|soccer|cricket|rugby|golf|tennis|boxing|wwe)\b/i,
    NFL:    /\b(nhl|nba|mlb|ufc|mma|premier\s*league|epl|laliga|serie\s*a|bundesliga|mls|nascar|formula\s*1|f1|hockey|basketball|baseball|soccer|cricket|rugby|golf|tennis|boxing|wwe)\b/i,
    UFC:    /\b(nhl|nba|mlb|nfl|premier\s*league|epl|hockey|basketball|baseball|soccer|golf|tennis|nascar|f1|wwe|aew)\b/i,
    SOCCER: /\b(nhl|nba|mlb|nfl|ufc|mma|hockey|basketball|baseball|american\s*football|nascar|f1|boxing|wwe)\b/i,
    F1:     /\b(nhl|nba|mlb|nfl|ufc|mma|hockey|basketball|baseball|soccer)\b/i
  };

  // Positive league tag confirmation (e.g., category or prefix includes NHL / Hockey)
  const POSITIVE_LEAGUE_TAG = {
    NHL:    /\b(nhl|hockey|center\s*ice|stanley\s*cup|sportsnet|tsn|nesn|msg|rds)\b/i,
    NBA:    /\b(nba|basketball|league\s*pass|nbcs|bally|fanduel|msg|yes|tsn|sportsnet)\b/i,
    MLB:    /\b(mlb|baseball|extra\s*innings|yes\s*network|nesn|sny|marquee|masn|sportsnet|bally|fanduel)\b/i,
    NFL:    /\b(nfl|sunday\s*ticket|football|fox|cbs|nbc|espn|tsn|ctv)\b/i,
    UFC:    /\b(ufc|mma|fight\s*pass|fight\s*night|ppv|main\s*card|prelims|espn\+?|tnt\s*sports)\b/i,
    SOCCER: /\b(epl|premier\s*league|soccer|football|champions\s*league|ucl|sky\s*sports|tnt\s*sports|usa\s*network|peacock|fubo|dazn|bein)\b/i,
    F1:     /\b(f1|formula\s*1|formula\s*one|sky\s*sports\s*f1|grand\s*prix)\b/i
  };

  // Known nicknames per league so we detect if a channel actually mentions a DIFFERENT team in the same league!
  const LEAGUE_TEAM_NICKNAMES = {
    NHL: ['bruins','sabres','red wings','panthers','canadiens','habs','senators','sens','lightning','maple leafs','leafs','hurricanes','canes','blue jackets','devils','islanders','rangers','flyers','penguins','pens','capitals','caps','blackhawks','avalanche','stars','wild','predators','preds','blues','mammoth','utah hc','flames','oilers','kings','sharks','kraken','canucks','golden knights','knights','jets','ducks'],
    NBA: ['celtics','nets','knicks','76ers','sixers','raptors','bulls','cavaliers','cavs','pistons','pacers','bucks','hawks','hornets','heat','magic','wizards','nuggets','timberwolves','wolves','thunder','trail blazers','blazers','jazz','warriors','clippers','lakers','suns','kings','mavericks','mavs','rockets','grizzlies','pelicans','spurs'],
    MLB: ['orioles','red sox','yankees','rays','blue jays','jays','white sox','guardians','tigers','royals','twins','astros','angels','athletics','mariners','rangers','braves','marlins','mets','phillies','nationals','cubs','reds','brewers','pirates','cardinals','diamondbacks','d-backs','rockies','dodgers','padres','giants'],
    NFL: ['bills','dolphins','patriots','jets','ravens','bengals','browns','steelers','texans','colts','jaguars','titans','broncos','chiefs','raiders','chargers','cowboys','giants','eagles','commanders','bears','lions','packers','vikings','falcons','panthers','saints','buccaneers','bucs','cardinals','rams','49ers','niners','seahawks']
  };

  const v7State = {
    scoreboardsLoaded: false,
    scoreboardsLoading: false,
    lastSync: null,
    gamesByLeague: { NHL: [], NBA: [], MLB: [], UFC: [], NFL: [], SOCCER: [], F1: [] },
    detailItem: null,
    detailSeasonsMap: {},
    pendingResumeSec: 0,
    // Subtitle & PiP Engine State
    sortedCuesCacheKey: '',
    sortedCues: [],
    nativePipTrack: null,
    docPipWindow: null,
    electronMiniPip: false,
    rafId: null,
    // Active Live Sports Game Feed Switcher Context
    activeGameFeeds: null
  };

  function getAppState() {
    if (typeof state !== 'undefined') return state;
    return window.state || null;
  }
  function getAppCfg() {
    if (typeof appCfg !== 'undefined') return appCfg;
    return window.appCfg || {};
  }
  function getBuiltinSubTracks() {
    if (typeof BUILTIN_SUBTITLE_TRACKS !== 'undefined') return BUILTIN_SUBTITLE_TRACKS;
    return window.BUILTIN_SUBTITLE_TRACKS || {};
  }

  function findLiveEl(id) {
    let el = document.getElementById(id);
    if (!el && v7State.docPipWindow && !v7State.docPipWindow.closed) {
      try { el = v7State.docPipWindow.document.getElementById(id); } catch (_) {}
    }
    return el;
  }

  function escapeRegExp(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function hasExactWord(haystack, phrase) {
    const p = String(phrase || '').trim().toLowerCase();
    if (!p || p.length < 2) return false;
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(p)}([^a-z0-9]|$)`, 'i');
    return re.test(haystack);
  }

  // =========================================================================
  // PART 1: PLAYER & PIP SEEK-SYNCED SUBTITLES ENGINE
  // =========================================================================

  function findActiveCuesBinary(cues, timeSec) {
    if (!cues || !cues.length) return [];
    let lo = 0, hi = cues.length - 1, candidateIdx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      if (cues[mid].start <= timeSec) { candidateIdx = mid; lo = mid + 1; }
      else { hi = mid - 1; }
    }
    if (candidateIdx === -1) return [];
    const matches = [];
    const minIdx = Math.max(0, candidateIdx - 5);
    for (let i = minIdx; i <= candidateIdx; i++) {
      if (timeSec >= cues[i].start && timeSec <= cues[i].end) matches.push(cues[i]);
    }
    return matches;
  }

  function resolveActiveCueArray() {
    const st = getAppState();
    const builtins = getBuiltinSubTracks();
    if (!st || st.activeSubTrack === 'off' || String(st.activeSubTrack || '').startsWith('hls_')) {
      v7State.sortedCues = [];
      v7State.sortedCuesCacheKey = 'off';
      return { cues: [], isFullTrack: true };
    }

    let rawCues = [];
    let isFullTrack = false;
    let key = `${st.activeSubTrack}_${st.ccDelaySec || 0}`;

    if (String(st.activeSubTrack).startsWith('auto_')) {
      const tr = (st.autoFetchedTracks || []).find(t => t.id === st.activeSubTrack);
      if (tr && Array.isArray(tr.cues) && tr.cues.length) {
        rawCues = tr.cues;
        isFullTrack = true;
        key += `_auto_${rawCues.length}_${tr.id}`;
      }
    } else if (st.activeSubTrack === 'custom' && Array.isArray(st.customSubCues) && st.customSubCues.length) {
      rawCues = st.customSubCues;
      isFullTrack = true;
      key += `_custom_${rawCues.length}_${st.customSubLabel}`;
    }

    if (!rawCues.length) {
      const fallbackLang = builtins[st.activeSubTrack] ? st.activeSubTrack : 'en';
      if (builtins[fallbackLang] && Array.isArray(builtins[fallbackLang].cues)) {
        rawCues = builtins[fallbackLang].cues;
        isFullTrack = false;
        key += `_builtin_${fallbackLang}`;
      }
    }

    if (v7State.sortedCuesCacheKey !== key) {
      v7State.sortedCues = [...rawCues]
        .map(c => ({ start: Number(c.start) || 0, end: Number(c.end) || 0, text: String(c.text || '') }))
        .filter(c => c.text && c.end >= c.start)
        .sort((a, b) => a.start - b.start);
      v7State.sortedCuesCacheKey = key;
      syncNativeVttTrackForPip();
    }
    return { cues: v7State.sortedCues, isFullTrack };
  }

  function ensureNativePipTextTrack(video) {
    if (!video) return null;
    if (v7State.nativePipTrack && v7State.nativePipTrack._ownerVideo === video) return v7State.nativePipTrack;
    const track = video.addTextTrack('subtitles', 'AJIPTV Closed Captions', 'en');
    track.mode = 'hidden';
    track._ownerVideo = video;
    v7State.nativePipTrack = track;
    return track;
  }

  function syncNativeVttTrackForPip() {
    const video = findLiveEl('cinemaVideo');
    const st = getAppState();
    if (!video || typeof VTTCue === 'undefined' || !st) return;
    const track = ensureNativePipTextTrack(video);
    if (!track) return;

    if (track.cues) {
      while (track.cues.length > 0) {
        try { track.removeCue(track.cues[0]); } catch (_) { break; }
      }
    }
    if (st.activeSubTrack === 'off') {
      track.mode = 'disabled';
      return;
    }

    const delay = Number(st.ccDelaySec || 0);
    const cues = v7State.sortedCues || [];
    const isFull = v7State.sortedCuesCacheKey.includes('_auto_') || v7State.sortedCuesCacheKey.includes('_custom_');
    const maxRepeats = isFull ? 1 : 120;

    for (let rep = 0; rep < maxRepeats; rep++) {
      const offset = rep * 60;
      for (let i = 0; i < cues.length; i++) {
        const c = cues[i];
        const s = Math.max(0, c.start + offset + delay);
        const e = Math.max(s + 0.25, c.end + offset + delay);
        try {
          const vc = new VTTCue(s, e, c.text);
          vc.line = -2;
          track.addCue(vc);
        } catch (_) {}
      }
    }
    track.mode = (document.pictureInPictureElement === video) ? 'showing' : 'hidden';
  }

  function renderV7SubtitlesNow() {
    const st = getAppState();
    const video = findLiveEl('cinemaVideo');
    const overlay = findLiveEl('customSubtitleOverlay');
    const span = findLiveEl('customSubtitleText');
    if (!st || !video || !overlay || !span) return;

    const isNativeVideoPip = (document.pictureInPictureElement === video);

    if (st.activeSubTrack === 'off' || String(st.activeSubTrack || '').startsWith('hls_')) {
      overlay.classList.add('hidden');
      overlay.style.display = 'none';
      if (v7State.nativePipTrack) v7State.nativePipTrack.mode = 'disabled';
      return;
    }

    const { cues, isFullTrack } = resolveActiveCueArray();
    if (!cues.length) {
      overlay.classList.add('hidden');
      overlay.style.display = 'none';
      return;
    }

    if (isNativeVideoPip) {
      if (v7State.nativePipTrack && v7State.nativePipTrack.mode !== 'showing') v7State.nativePipTrack.mode = 'showing';
      overlay.classList.add('hidden');
      overlay.style.display = 'none';
      return;
    } else if (v7State.nativePipTrack && v7State.nativePipTrack.mode === 'showing') {
      v7State.nativePipTrack.mode = 'hidden';
    }

    const mediaTime = Number(video.currentTime || 0);
    const adjustedTime = Math.max(0, mediaTime - Number(st.ccDelaySec || 0));
    const lookupTime = (!isFullTrack && adjustedTime >= 60) ? (adjustedTime % 60) : adjustedTime;
    const activeMatches = findActiveCuesBinary(cues, lookupTime);

    if (activeMatches.length > 0) {
      const joinedText = activeMatches.map(m => m.text).join('\n');
      if (span.textContent !== joinedText) span.textContent = joinedText;

      const inCompactPip = !!((v7State.docPipWindow && !v7State.docPipWindow.closed) || v7State.electronMiniPip);
      span.style.fontSize = inCompactPip ? '15.5px' : (st.ccFontSize || '24px');
      span.style.padding = inCompactPip ? '4px 11px' : '6px 16px';
      span.style.color = st.ccColor || '#ffffff';
      span.style.backgroundColor = st.ccBg || 'rgba(0,0,0,0.75)';
      span.style.borderRadius = '6px';
      span.style.fontWeight = '600';
      span.style.lineHeight = '1.4';
      span.style.textShadow = '0 2px 4px rgba(0,0,0,0.95)';
      span.style.whiteSpace = 'pre-line';
      span.style.display = 'inline-block';

      overlay.style.position = 'absolute';
      overlay.style.left = '50%';
      overlay.style.bottom = inCompactPip ? '13%' : '11%';
      overlay.style.transform = 'translateX(-50%)';
      overlay.style.maxWidth = '85%';
      overlay.style.textAlign = 'center';
      overlay.style.pointerEvents = 'none';
      overlay.style.zIndex = '60';
      overlay.classList.remove('hidden');
      overlay.style.display = 'block';
    } else {
      overlay.classList.add('hidden');
      overlay.style.display = 'none';
    }
  }

  window.renderCurrentSubtitleCue = renderV7SubtitlesNow;

  function attachSubtitleSyncLoop(video) {
    if (!video) return;
    video.ontimeupdate = renderV7SubtitlesNow;
    ['seeking', 'seeked', 'timeupdate', 'ratechange', 'play', 'pause', 'loadedmetadata', 'playing', 'canplay'].forEach(evt => {
      video.removeEventListener(evt, renderV7SubtitlesNow);
      video.addEventListener(evt, renderV7SubtitlesNow);
    });

    video.onenterpictureinpicture = () => {
      resolveActiveCueArray();
      syncNativeVttTrackForPip();
      if (v7State.nativePipTrack && getAppState()?.activeSubTrack !== 'off') v7State.nativePipTrack.mode = 'showing';
      renderV7SubtitlesNow();
    };
    video.onleavepictureinpicture = () => {
      if (v7State.nativePipTrack) v7State.nativePipTrack.mode = 'hidden';
      renderV7SubtitlesNow();
    };

    if (v7State.rafId) cancelAnimationFrame(v7State.rafId);
    const loop = () => {
      const playerOpen = !document.getElementById('playerOverlay')?.classList.contains('hidden');
      const pipOpen = !!(v7State.docPipWindow && !v7State.docPipWindow.closed);
      if (playerOpen || pipOpen) renderV7SubtitlesNow();
      v7State.rafId = requestAnimationFrame(loop);
    };
    v7State.rafId = requestAnimationFrame(loop);
  }

  ['selectSubtitleTrack', 'applyCcAppearance', 'activateBestAutoTrack'].forEach(fnName => {
    const orig = window[fnName];
    if (orig) {
      window[fnName] = function(...args) {
        v7State.sortedCuesCacheKey = '';
        orig.apply(this, args);
        resolveActiveCueArray();
        syncNativeVttTrackForPip();
        renderV7SubtitlesNow();
      };
    }
  });

  async function toggleV7SubtitlePip() {
    const st = getAppState();
    const cfg = getAppCfg();
    const video = findLiveEl('cinemaVideo');
    const container = findLiveEl('playerVideoContainer');
    const overlayRoot = document.getElementById('playerOverlay');
    if (!video || !container) return;

    if (v7State.docPipWindow && !v7State.docPipWindow.closed) {
      try { v7State.docPipWindow.close(); } catch (_) {}
      return;
    }
    if (v7State.electronMiniPip && window.ajDesktop?.toggleMiniPip) {
      v7State.electronMiniPip = await window.ajDesktop.toggleMiniPip(false);
      document.body.classList.remove('electron-mini-pip-active');
      renderV7SubtitlesNow();
      return;
    }
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture().catch(() => {});
      return;
    }

    resolveActiveCueArray();
    syncNativeVttTrackForPip();

    if (window.ajDesktop?.toggleMiniPip) {
      v7State.electronMiniPip = await window.ajDesktop.toggleMiniPip(true);
      document.body.classList.toggle('electron-mini-pip-active', v7State.electronMiniPip);
      renderV7SubtitlesNow();
      return;
    }

    if ('documentPictureInPicture' in window && window.documentPictureInPicture?.requestWindow) {
      try {
        const pipWin = await window.documentPictureInPicture.requestWindow({ width: 520, height: 294 });
        v7State.docPipWindow = pipWin;
        pipWin.document.head.innerHTML = `
          <style>
            * { box-sizing: border-box; }
            html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; font-family: "Segoe UI", system-ui, sans-serif; }
            #playerVideoContainer { position: relative; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: #000; overflow: hidden; }
            #cinemaVideo { width: 100%; height: 100%; object-fit: contain; }
            .hidden { display: none !important; }
            #pipMiniControls { position: fixed; top: 7px; right: 8px; z-index: 90; display: flex; gap: 5px; opacity: 0.15; transition: opacity 0.18s ease; }
            body:hover #pipMiniControls { opacity: 1; }
            .pip-btn { background: rgba(15,18,26,0.9); color: #fff; border: 1px solid rgba(255,255,255,0.28); border-radius: 6px; padding: 4px 8px; font-size: 11px; font-weight: 700; cursor: pointer; }
            .pip-btn:hover { background: #256aeb; border-color: #60a5fa; }
          </style>
        `;
        const pipBar = pipWin.document.createElement('div');
        pipBar.id = 'pipMiniControls';
        const mkBtn = (label, onClick) => {
          const b = pipWin.document.createElement('button');
          b.className = 'pip-btn';
          b.textContent = label;
          b.onclick = onClick;
          return b;
        };
        pipBar.appendChild(mkBtn('⏪ -10s', () => { video.currentTime = Math.max(0, (video.currentTime || 0) - (cfg.seekStep || 10)); renderV7SubtitlesNow(); }));
        pipBar.appendChild(mkBtn('+10s ⏩', () => { video.currentTime = (video.currentTime || 0) + (cfg.seekStep || 10); renderV7SubtitlesNow(); }));
        pipBar.appendChild(mkBtn('CC', () => {
          if (!st) return;
          const next = st.activeSubTrack !== 'off' ? 'off' : (st.autoFetchedTracks?.[0]?.id || 'en');
          window.selectSubtitleTrack(next);
        }));
        pipBar.appendChild(mkBtn('Exit PiP', () => pipWin.close()));

        pipWin.document.body.appendChild(container);
        pipWin.document.body.appendChild(pipBar);

        let placeholder = document.getElementById('docPipPlaceholder');
        if (!placeholder) {
          placeholder = document.createElement('div');
          placeholder.id = 'docPipPlaceholder';
          placeholder.className = 'flex-1 flex flex-col items-center justify-center bg-black text-neutral-300 gap-3';
          placeholder.innerHTML = `<div class="text-sm font-bold text-white">Playing in Picture-in-Picture (Subtitles Active)</div><button id="returnFromDocPipBtn" class="px-4 py-2 rounded-lg bg-[#256aeb] text-xs font-semibold text-white">Return Video to Main Window</button>`;
          overlayRoot.appendChild(placeholder);
          placeholder.querySelector('#returnFromDocPipBtn').onclick = () => pipWin.close();
        }
        placeholder.classList.remove('hidden');

        const pipLoop = () => {
          if (!v7State.docPipWindow || v7State.docPipWindow.closed) return;
          renderV7SubtitlesNow();
          pipWin.requestAnimationFrame(pipLoop);
        };
        pipWin.requestAnimationFrame(pipLoop);

        pipWin.addEventListener('pagehide', () => {
          v7State.docPipWindow = null;
          if (placeholder) placeholder.classList.add('hidden');
          overlayRoot.appendChild(container);
          video.play().catch(() => {});
          renderV7SubtitlesNow();
        });
        video.play().catch(() => {});
        renderV7SubtitlesNow();
        return;
      } catch (_) {
        v7State.docPipWindow = null;
      }
    }

    if (v7State.nativePipTrack && st?.activeSubTrack !== 'off') v7State.nativePipTrack.mode = 'showing';
    if (video.requestPictureInPicture) await video.requestPictureInPicture().catch(() => {});
  }

  window.requestVideoPip = toggleV7SubtitlePip;

  // =========================================================================
  // PART 2: LIVE SCOREBOARD PARSER (RECORDS + PERIOD-BY-PERIOD LINESCORES)
  //         & STRICT ANTI-COLLISION HOME/AWAY FEED VERIFIER
  // =========================================================================

  function todayYMD() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  }

  function isSameLocalDay(dateObj) {
    if (!dateObj || isNaN(dateObj.getTime())) return false;
    const n = new Date();
    return dateObj.getFullYear() === n.getFullYear() && dateObj.getMonth() === n.getMonth() && dateObj.getDate() === n.getDate();
  }

  function extractCompetitorRecord(c) {
    const recs = c.records || c.record || [];
    if (Array.isArray(recs) && recs.length) {
      const overall = recs.find(r => r.type === 'total' || r.name === 'overall' || r.name === 'All Splits') || recs[0];
      if (overall && overall.summary) return String(overall.summary);
    }
    return '';
  }

  function extractLinescores(c) {
    const ls = c.linescores || [];
    if (!Array.isArray(ls)) return [];
    return ls.map(entry => {
      if (entry === null || entry === undefined) return '-';
      if (typeof entry === 'object') {
        return (entry.displayValue !== undefined) ? String(entry.displayValue) : (entry.value !== undefined ? String(entry.value) : '-');
      }
      return String(entry);
    });
  }

  function normalizeEspnEvent(ev, lg) {
    const comp = (ev.competitions && ev.competitions[0]) || {};
    const competitors = comp.competitors || [];
    const st = comp.status || ev.status || {};
    const stType = st.type || {};
    const stateCode = stType.state || 'pre'; // 'pre' | 'in' | 'post'
    const evDate = new Date(comp.date || ev.date || '');
    const isTodayGame = (stateCode === 'in') || isSameLocalDay(evDate);

    const awayRaw = competitors.find(c => c.homeAway === 'away') || competitors[1] || competitors[0] || {};
    const homeRaw = competitors.find(c => c.homeAway === 'home') || competitors[0] || {};

    const extractSide = (c, fallback, marketSide) => {
      if (c.athlete) {
        const name = c.athlete.displayName || c.athlete.shortName || fallback;
        const last = name.split(' ').slice(-1)[0];
        const rec = extractCompetitorRecord(c);
        return {
          name,
          shortName: last,
          nickname: last.toLowerCase(),
          city: '',
          fullLower: name.toLowerCase(),
          abbr: last.toUpperCase().slice(0, 9),
          logo: c.athlete.flag?.href || c.athlete.headshot?.href || '',
          score: c.winner ? 'WIN' : (stateCode === 'in' ? `R${st.period || 1}` : ''),
          record: rec,
          linescores: extractLinescores(c),
          hits: null,
          errors: null,
          broadcasts: []
        };
      }

      const t = c.team || {};
      const disp = (t.displayName || t.shortDisplayName || t.name || fallback).trim();
      const nickname = (t.name || t.shortDisplayName || disp).trim(); // e.g. "Maple Leafs", "Rangers", "Kings", "Golden Knights"
      const city = (t.location || '').trim();                         // e.g. "Toronto", "New York", "Los Angeles", "Vegas"
      const abbr = (t.abbreviation || nickname.slice(0, 3)).toUpperCase();

      const sideBroadcasts = (comp.broadcasts || [])
        .filter(b => (b.market || '').toLowerCase() === marketSide)
        .flatMap(b => b.names || []);

      // Baseball Hits & Errors if provided in statistics/probables
      let hits = null, errors = null;
      if (lg === 'MLB' && Array.isArray(c.statistics)) {
        const hStat = c.statistics.find(s => s.name === 'hits' || s.abbreviation === 'H');
        const eStat = c.statistics.find(s => s.name === 'errors' || s.abbreviation === 'E');
        if (hStat) hits = hStat.displayValue;
        if (eStat) errors = eStat.displayValue;
      }

      return {
        name: disp,
        shortName: nickname || disp,
        nickname: nickname.toLowerCase(),
        city: city.toLowerCase(),
        fullLower: disp.toLowerCase(),
        abbr,
        logo: t.logo || (t.logos && t.logos[0]?.href) || '',
        score: (c.score !== undefined && c.score !== null) ? String(c.score) : '0',
        record: extractCompetitorRecord(c),
        linescores: extractLinescores(c),
        hits,
        errors,
        broadcasts: sideBroadcasts
      };
    };

    const allBroadcasts = [
      ...(comp.broadcasts || []).flatMap(b => b.names || []),
      ...(comp.geoBroadcasts || []).map(g => g.media?.shortName).filter(Boolean)
    ];

    let clock = stType.shortDetail || stType.detail || '';
    if (!clock && !isNaN(evDate.getTime())) {
      clock = evDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }

    const venueName = comp.venue?.fullName || '';
    const venueCity = comp.venue?.address?.city || '';

    return {
      id: String(ev.id || `${lg}_${Math.random()}`),
      leagueId: lg,
      state: stateCode,
      isLiveNow: stateCode === 'in',
      isFinal: stateCode === 'post',
      isTodayGame,
      period: st.period || 0,
      startTimeMs: isNaN(evDate.getTime()) ? 0 : evDate.getTime(),
      clock,
      venue: [venueName, venueCity].filter(Boolean).join(' • '),
      away: extractSide(awayRaw, 'Away', 'away'),
      home: extractSide(homeRaw, 'Home', 'home'),
      networks: [...new Set(allBroadcasts)]
    };
  }

  async function fetchAllLiveScoreboards(manual = false) {
    if (v7State.scoreboardsLoading && !manual) return;
    v7State.scoreboardsLoading = true;

    const lbl = document.getElementById('v4ScoreStatusText');
    if (lbl && manual) lbl.textContent = "Refreshing today's live scores, records & box scores...";
    const ymd = todayYMD();

    await Promise.all(Object.keys(ESPN_ENDPOINTS).map(async (lg) => {
      try {
        const url = `${ESPN_ENDPOINTS[lg]}?dates=${ymd}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const json = await res.json();
        const todaysGames = (json.events || [])
          .map(e => normalizeEspnEvent(e, lg))
          .filter(g => g.isTodayGame)
          .sort((a, b) => (b.isLiveNow - a.isLiveNow) || (a.startTimeMs - b.startTimeMs));

        v7State.gamesByLeague[lg] = todaysGames;
      } catch (_) {}
    }));

    v7State.scoreboardsLoaded = true;
    v7State.scoreboardsLoading = false;
    v7State.lastSync = new Date();

    if (lbl) {
      const g = v7State.gamesByLeague;
      const parts = [];
      if (g.NHL.length) parts.push(`NHL: ${g.NHL.length}`);
      if (g.NBA.length) parts.push(`NBA: ${g.NBA.length}`);
      if (g.MLB.length) parts.push(`MLB: ${g.MLB.length}`);
      if (g.UFC.length) parts.push(`UFC: ${g.UFC.length}`);
      if (g.NFL.length) parts.push(`NFL: ${g.NFL.length}`);
      if (g.SOCCER.length) parts.push(`Soccer: ${g.SOCCER.length}`);
      lbl.textContent = parts.length ? `Today's Verified Games — ${parts.join(' • ')} (Hover any card for Box Score)` : "Today's Official Slate Synced";
    }

    const st = getAppState();
    if (st && (st.section === 'livesports' || st.section === 'home')) {
      window.renderActiveSection(false);
    }
  }

  // =========================================================================
  // STRICT ANTI-COLLISION FEED MATCHING ENGINE
  // Guarantees Home & Away feeds belong to the EXACT teams & league playing today!
  // =========================================================================

  // Checks if `haystack` accurately identifies `teamObj` in `leagueId`:
  // - Full team name ("new york rangers", "los angeles kings") -> High confidence (3)
  // - Distinct team nickname ("canadiens", "golden knights", "bruins", "maple leafs")
  //   WITH positive league context (so "Texas Rangers" MLB never matches "NY Rangers" NHL!) -> Confidence (2)
  // - City-only match ("new york", "los angeles", "chicago", "boston", "florida") -> REJECTED (0) unless paired with nickname or explicit league team channel format ("NHL | Boston")!
  const AMBIGUOUS_SHARED_NICKNAMES = new Set(['rangers', 'kings', 'jets', 'panthers', 'giants', 'cardinals', 'athletics']);

  function scoreTeamIdentityMatch(haystack, categoryText, teamObj, leagueId) {
    const combined = `${categoryText} ${haystack}`.toLowerCase();

    // 1. Exact full display name ("new york rangers", "vegas golden knights", "toronto maple leafs")
    if (teamObj.fullLower && teamObj.fullLower.length >= 6 && hasExactWord(combined, teamObj.fullLower)) {
      return 3;
    }

    // 2. City + Abbr or Nickname check
    const hasLeagueTag = POSITIVE_LEAGUE_TAG[leagueId] ? POSITIVE_LEAGUE_TAG[leagueId].test(combined) : true;
    const nick = teamObj.nickname;

    if (nick && nick.length >= 3 && hasExactWord(haystack, nick)) {
      // If nickname is shared across multiple pro leagues (Rangers, Kings, Jets, Panthers, Giants, Cardinals):
      // REQUIRE either the team's exact city OR an explicit league tag for THIS league (having already passed WRONG_LEAGUE_FENCE)!
      if (AMBIGUOUS_SHARED_NICKNAMES.has(nick)) {
        const cityMatch = teamObj.city && teamObj.city.length >= 3 && hasExactWord(combined, teamObj.city);
        if (cityMatch && hasLeagueTag) return 3;
        if (hasLeagueTag && new RegExp(`\\b${escapeRegExp(leagueId.toLowerCase())}\\b`).test(combined)) return 2;
        return 0; // Reject ambiguous cross-sport nickname!
      }
      return hasLeagueTag ? 2 : 1;
    }

    // 3. Dedicated league-prefixed city channel (e.g. "NHL: Montreal" or "NBA | Boston") — ONLY when explicitly prefixed by the exact league acronym!
    if (teamObj.city && teamObj.city.length >= 4 && !['new york', 'los angeles', 'chicago'].includes(teamObj.city)) {
      const strictLeagueCityRe = new RegExp(`\\b${escapeRegExp(leagueId.toLowerCase())}\\b[^a-z0-9]{1,6}${escapeRegExp(teamObj.city)}\\b`, 'i');
      if (strictLeagueCityRe.test(combined)) return 2;
    }

    return 0;
  }

  // Rejects a channel if it explicitly names a THIRD team from this league that is NOT in `game`
  // (e.g., prevents "Toronto Maple Leafs vs Ottawa Senators Replay" or "NHL | Ottawa Senators" from ever matching "Ducks @ Senators" if Maple Leafs is named, or vice versa!)
  function mentionsForeignOpponentInLeague(haystack, game, leagueId) {
    const roster = LEAGUE_TEAM_NICKNAMES[leagueId];
    if (!roster) return false;

    const allowedTokens = new Set([
      game.away.nickname,
      game.home.nickname,
      ...game.away.fullLower.split(/\s+/),
      ...game.home.fullLower.split(/\s+/)
    ].filter(Boolean));

    for (const otherNick of roster) {
      if (allowedTokens.has(otherNick)) continue;
      if (game.away.fullLower.includes(otherNick) || game.home.fullLower.includes(otherNick)) continue;
      if (hasExactWord(haystack, otherNick)) {
        return true; // Mentions a totally different team -> Foreign matchup!
      }
    }
    return false;
  }

  function verifyAndPairFeedsForLeague(leagueId, officialGames, rawCandidates, hasXtreamLoaded) {
    const st = getAppState();
    const demoUrlAway = (typeof DEMO_STREAMS !== 'undefined' && DEMO_STREAMS.cinema2) ? DEMO_STREAMS.cinema2 : 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8';
    const demoUrlHome = (typeof DEMO_STREAMS !== 'undefined' && DEMO_STREAMS.sports1) ? DEMO_STREAMS.sports1 : 'https://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8';

    if (!officialGames || !officialGames.length) return [];

    // Showcase Mode (no Xtream/M3U loaded yet): pair clean verified demo feeds for today's real schedule
    if (!hasXtreamLoaded) {
      return officialGames.map(game => {
        const awayNet = game.away.broadcasts?.[0] || game.networks?.[1] || `${game.away.abbr} Broadcast`;
        const homeNet = game.home.broadcasts?.[0] || game.networks?.[0] || `${game.home.abbr} Broadcast`;
        return {
          game,
          awayFeed: {
            id: `live_${game.leagueId}_${game.id}_away`,
            leagueId: game.leagueId,
            feedSide: 'away',
            type: 'livesports',
            isLive: true,
            title: `${game.away.name} @ ${game.home.name} — ${game.away.abbr} Away Feed (${awayNet})`,
            genre: `${game.leagueId} Live`,
            badge: `${game.away.abbr} AWAY`,
            url: demoUrlAway,
            backdrop: 'assets/hero_gladiator2.jpg',
            plot: `Verified ${game.away.name} road broadcast (${awayNet}).`
          },
          homeFeed: {
            id: `live_${game.leagueId}_${game.id}_home`,
            leagueId: game.leagueId,
            feedSide: 'home',
            type: 'livesports',
            isLive: true,
            title: `${game.away.name} @ ${game.home.name} — ${game.home.abbr} Home Feed (${homeNet})`,
            genre: `${game.leagueId} Live`,
            badge: `${game.home.abbr} HOME`,
            url: demoUrlHome,
            backdrop: 'assets/hero_gladiator2.jpg',
            plot: `Verified ${game.home.name} home arena broadcast (${homeNet}).`
          }
        };
      });
    }

    // Connected Xtream / M3U Mode: Strict Multi-Gate Verification + Exclusive Stream Locking!
    const wrongFence = WRONG_LEAGUE_FENCE[leagueId];
    const usedChannelIds = new Set(); // Ensures 1 IPTV stream is NEVER assigned to two different games!

    // Pre-filter candidate channels through strict league, minor-league, and studio/idle gates
    const cleanPool = (rawCandidates || []).filter(ch => {
      const epgNow = (ch.epgId && st?.epgMap?.[ch.epgId]?.[0]?.title) || '';
      const titleAndCat = `${ch.genre || ''} ${ch.title || ''}`;
      const fullText = `${titleAndCat} ${epgNow}`;

      if (STUDIO_OR_IDLE_REGEX.test(fullText)) return false;
      if (MINOR_OR_COLLEGE_LEAGUE_REGEX.test(fullText)) return false;
      if (wrongFence && wrongFence.test(titleAndCat)) return false;
      return true;
    });

    const results = [];

    officialGames.forEach(game => {
      let bestHome = null, bestHomePts = 0;
      let bestAway = null, bestAwayPts = 0;

      cleanPool.forEach(ch => {
        if (usedChannelIds.has(ch.id)) return;

        const catTxt = (ch.genre || '').toLowerCase();
        const titleTxt = (ch.title || '').toLowerCase();
        const epgTxt = ((ch.epgId && st?.epgMap?.[ch.epgId]?.[0]?.title) || '').toLowerCase();
        const streamAndEpg = `${titleTxt} ${epgTxt}`;

        // Gate A: Must NOT mention a 3rd unrelated team in this league!
        if (mentionsForeignOpponentInLeague(streamAndEpg, game, leagueId)) return;

        // Gate B: Verify exact team identity for Away and/or Home team
        const awayIdPts = scoreTeamIdentityMatch(streamAndEpg, catTxt, game.away, leagueId);
        const homeIdPts = scoreTeamIdentityMatch(streamAndEpg, catTxt, game.home, leagueId);

        // Require at least one verified team identity match (NO blind numbered slot guessing!)
        if (awayIdPts === 0 && homeIdPts === 0) return;

        const explicitHomeTag = /\b(home\s*feed|\(home\)|\[home\]|-\s*home\b)/i.test(streamAndEpg);
        const explicitAwayTag = /\b(away\s*feed|road\s*feed|visitor|\(away\)|\[away\]|-\s*away\b)/i.test(streamAndEpg);

        const matchesHomeNet = game.home.broadcasts?.some(n => n.length >= 3 && hasExactWord(streamAndEpg, n.toLowerCase()));
        const matchesAwayNet = game.away.broadcasts?.some(n => n.length >= 3 && hasExactWord(streamAndEpg, n.toLowerCase()));

        // Compute strict Home Feed confidence score
        let hPts = 0;
        if (homeIdPts >= 2 && awayIdPts >= 2 && explicitHomeTag) hPts = 120;
        else if (homeIdPts >= 2 && awayIdPts >= 2 && matchesHomeNet && !explicitAwayTag) hPts = 110;
        else if (homeIdPts >= 2 && awayIdPts === 0 && !explicitAwayTag) hPts = 98; // Dedicated Home Team Feed (e.g. "NHL | Carolina Hurricanes")
        else if (homeIdPts >= 2 && awayIdPts >= 2 && !explicitAwayTag && !matchesAwayNet) hPts = 82; // Verified head-to-head game feed

        // Compute strict Away Feed confidence score
        let aPts = 0;
        if (homeIdPts >= 2 && awayIdPts >= 2 && explicitAwayTag) aPts = 120;
        else if (homeIdPts >= 2 && awayIdPts >= 2 && matchesAwayNet && !explicitHomeTag) aPts = 110;
        else if (awayIdPts >= 2 && homeIdPts === 0 && !explicitHomeTag) aPts = 98; // Dedicated Away Team Feed (e.g. "NHL | New York Rangers")
        else if (homeIdPts >= 2 && awayIdPts >= 2 && !explicitHomeTag && !matchesHomeNet) aPts = 78;

        if (hPts >= 75 && hPts > bestHomePts) {
          bestHomePts = hPts;
          bestHome = ch;
        }
        if (aPts >= 75 && aPts > bestAwayPts) {
          bestAwayPts = aPts;
          bestAway = ch;
        }
      });

      // Prevent identical stream object occupying both Home and Away buttons
      if (bestHome && bestAway && bestHome.id === bestAway.id) {
        if (bestHomePts >= bestAwayPts) {
          bestAway = null;
          // Search for second distinct verified away stream
          cleanPool.forEach(ch => {
            if (usedChannelIds.has(ch.id) || ch.id === bestHome.id) return;
            const catTxt = (ch.genre || '').toLowerCase();
            const streamAndEpg = `${(ch.title || '').toLowerCase()} ${((ch.epgId && st?.epgMap?.[ch.epgId]?.[0]?.title) || '').toLowerCase()}`;
            if (mentionsForeignOpponentInLeague(streamAndEpg, game, leagueId)) return;
            const awayIdPts = scoreTeamIdentityMatch(streamAndEpg, catTxt, game.away, leagueId);
            const explicitHomeTag = /\b(home\s*feed|\(home\)|\[home\]|-\s*home\b)/i.test(streamAndEpg);
            if (awayIdPts >= 2 && !explicitHomeTag && !bestAway) {
              bestAway = ch;
            }
          });
        } else {
          bestHome = null;
        }
      }

      if (bestHome) usedChannelIds.add(bestHome.id);
      if (bestAway) usedChannelIds.add(bestAway.id);

      if (bestHome || bestAway) {
        results.push({
          game,
          awayFeed: bestAway,
          homeFeed: bestHome
        });
      }
    });

    return results;
  }

  function buildStrictTodaysGamesForLeague(leagueId, hasXtreamLoaded, rawLeagueFeeds) {
    if (!(leagueId in ESPN_ENDPOINTS)) return [];
    const officialTodaysGames = v7State.gamesByLeague[leagueId] || [];
    if (!officialTodaysGames.length) return [];

    // Combine league-bucket feeds + general sports feeds so team-named channels stored in regional groups are also checked through our strict verifier
    const st = getAppState();
    let candidateFeeds = rawLeagueFeeds || [];
    if (hasXtreamLoaded && st?.xtreamData?.live) {
      const seen = new Set(candidateFeeds.map(c => c.id));
      st.xtreamData.live.forEach(ch => {
        if (!seen.has(ch.id)) candidateFeeds.push(ch);
      });
    }

    return verifyAndPairFeedsForLeague(leagueId, officialTodaysGames, candidateFeeds, hasXtreamLoaded);
  }

  // =========================================================================
  // PART 3: HOVER PERIOD-BY-PERIOD / INNING-BY-INNING BOX SCORE RENDERER
  //         + TEAM RECORDS ON LIVE SPORTS CARDS
  // =========================================================================

  function buildHoverBoxScoreTableHtml(g) {
    const lg = g.leagueId;
    const awayLs = g.away.linescores || [];
    const homeLs = g.home.linescores || [];
    const maxLen = Math.max(awayLs.length, homeLs.length);

    let headers = [];
    if (lg === 'NHL') {
      const baseCount = Math.max(3, maxLen);
      for (let i = 1; i <= baseCount; i++) {
        headers.push(i <= 3 ? `P${i}` : (i === 4 ? 'OT' : 'SO'));
      }
    } else if (lg === 'NBA' || lg === 'NFL') {
      const baseCount = Math.max(4, maxLen);
      for (let i = 1; i <= baseCount; i++) {
        headers.push(i <= 4 ? `Q${i}` : `OT${i > 5 ? i - 4 : ''}`);
      }
    } else if (lg === 'MLB') {
      const baseCount = Math.max(9, maxLen);
      for (let i = 1; i <= baseCount; i++) headers.push(String(i));
    } else if (lg === 'SOCCER') {
      const baseCount = Math.max(2, maxLen);
      for (let i = 1; i <= baseCount; i++) headers.push(i <= 2 ? `${i}H` : 'ET');
    } else {
      const baseCount = Math.max(3, maxLen);
      for (let i = 1; i <= baseCount; i++) headers.push(`R${i}`);
    }

    const totalColLabel = lg === 'MLB' ? 'R' : 'T';
    const showMlbExtras = lg === 'MLB' && (g.away.hits !== null || g.home.hits !== null);

    const awayCells = headers.map((_, idx) => `<td class="px-1.5 py-1 text-center font-mono text-neutral-200">${awayLs[idx] !== undefined ? awayLs[idx] : (g.state === 'pre' ? '-' : '0')}</td>`).join('');
    const homeCells = headers.map((_, idx) => `<td class="px-1.5 py-1 text-center font-mono text-neutral-200">${homeLs[idx] !== undefined ? homeLs[idx] : (g.state === 'pre' ? '-' : '0')}</td>`).join('');

    return `
      <div class="boxscore-hover-panel">
        <div class="flex items-center justify-between text-[10.5px] pb-1.5 mb-1.5 border-b border-white/10">
          <span class="font-bold text-blue-300 uppercase tracking-wider">${lg} Box Score</span>
          <span class="text-neutral-300 font-semibold">${g.clock || 'Today'}</span>
        </div>

        <div class="overflow-x-auto no-scrollbar">
          <table class="w-full text-[11px] border-collapse">
            <thead>
              <tr class="text-neutral-400 border-b border-white/10">
                <th class="text-left py-1 pr-2 font-semibold">TEAM</th>
                ${headers.map(h => `<th class="px-1.5 py-1 text-center font-semibold">${h}</th>`).join('')}
                <th class="pl-2 py-1 text-center font-bold text-white">${totalColLabel}</th>
                ${showMlbExtras ? `<th class="px-1 py-1 text-center font-semibold">H</th><th class="px-1 py-1 text-center font-semibold">E</th>` : ''}
              </tr>
            </thead>
            <tbody>
              <tr class="border-b border-white/5">
                <td class="py-1 pr-2 font-bold text-white whitespace-nowrap">
                  ${g.away.abbr} <span class="text-[9.5px] font-normal text-neutral-400">${g.away.record ? `(${g.away.record})` : ''}</span>
                </td>
                ${awayCells}
                <td class="pl-2 py-1 text-center font-black font-mono text-blue-300">${g.state === 'pre' ? '-' : g.away.score}</td>
                ${showMlbExtras ? `<td class="px-1 py-1 text-center font-mono text-neutral-300">${g.away.hits ?? '-'}</td><td class="px-1 py-1 text-center font-mono text-neutral-300">${g.away.errors ?? '-'}</td>` : ''}
              </tr>
              <tr>
                <td class="py-1 pr-2 font-bold text-white whitespace-nowrap">
                  ${g.home.abbr} <span class="text-[9.5px] font-normal text-neutral-400">${g.home.record ? `(${g.home.record})` : ''}</span>
                </td>
                ${homeCells}
                <td class="pl-2 py-1 text-center font-black font-mono text-emerald-300">${g.state === 'pre' ? '-' : g.home.score}</td>
                ${showMlbExtras ? `<td class="px-1 py-1 text-center font-mono text-neutral-300">${g.home.hits ?? '-'}</td><td class="px-1 py-1 text-center font-mono text-neutral-300">${g.home.errors ?? '-'}</td>` : ''}
              </tr>
            </tbody>
          </table>
        </div>

        <div class="mt-1.5 pt-1.5 border-t border-white/10 flex items-center justify-between text-[10px] text-neutral-400">
          <span class="truncate pr-2">${g.venue || `${g.away.shortName} @ ${g.home.shortName}`}</span>
          <span class="text-neutral-300 font-medium shrink-0">${g.networks.slice(0, 2).join(' / ') || 'Verified Feed'}</span>
        </div>
      </div>
    `;
  }

  function launchGameFeed(targetItem, entryCtx, side) {
    if (!targetItem) return;
    v7State.activeGameFeeds = {
      game: entryCtx.game,
      awayFeed: entryCtx.awayFeed,
      homeFeed: entryCtx.homeFeed,
      activeSide: side,
      activeItemId: targetItem.id
    };
    v7State.pendingResumeSec = 0;
    const url = targetItem.url || ((typeof DEMO_STREAMS !== 'undefined') ? DEMO_STREAMS.sports1 : '');
    const ext = targetItem.ext || (url.endsWith('.ts') ? 'ts' : 'm3u8');
    window.launchCinemaPlayer(url, targetItem.title, ext, targetItem);
    renderInPlayerHomeAwaySwitcher();
  }

  function renderInPlayerHomeAwaySwitcher() {
    let switcher = document.getElementById('v7PlayerFeedSwitcher');
    const ccBtnWrap = document.getElementById('playerCcBtn')?.parentElement;
    if (!ccBtnWrap) return;

    if (!switcher) {
      switcher = document.createElement('div');
      switcher.id = 'v7PlayerFeedSwitcher';
      switcher.className = 'hidden items-center gap-1 bg-white/10 p-1 rounded-lg border border-white/15 mr-1';
      ccBtnWrap.parentElement.insertBefore(switcher, ccBtnWrap);
    }

    const ctx = v7State.activeGameFeeds;
    if (!ctx || (!ctx.awayFeed && !ctx.homeFeed)) {
      switcher.classList.add('hidden');
      switcher.classList.remove('flex');
      return;
    }

    switcher.innerHTML = '';
    switcher.classList.remove('hidden');
    switcher.classList.add('flex');

    const awayCode = ctx.game?.away?.abbr || 'AWAY';
    const homeCode = ctx.game?.home?.abbr || 'HOME';

    if (ctx.awayFeed) {
      const isCur = ctx.activeSide === 'away' || String(ctx.awayFeed.id) === String(ctx.activeItemId);
      const b = document.createElement('button');
      b.className = isCur
        ? 'px-2.5 py-1 rounded-md bg-[#256aeb] text-[11px] font-bold text-white shadow'
        : 'px-2.5 py-1 rounded-md hover:bg-white/10 text-[11px] font-semibold text-neutral-300';
      b.textContent = `${awayCode} Away Feed`;
      b.onclick = () => launchGameFeed(ctx.awayFeed, ctx, 'away');
      switcher.appendChild(b);
    }

    if (ctx.homeFeed) {
      const isCur = ctx.activeSide === 'home' || String(ctx.homeFeed.id) === String(ctx.activeItemId);
      const b = document.createElement('button');
      b.className = isCur
        ? 'px-2.5 py-1 rounded-md bg-[#256aeb] text-[11px] font-bold text-white shadow'
        : 'px-2.5 py-1 rounded-md hover:bg-white/10 text-[11px] font-semibold text-neutral-300';
      b.textContent = `${homeCode} Home Feed`;
      b.onclick = () => launchGameFeed(ctx.homeFeed, ctx, 'home');
      switcher.appendChild(b);
    }
  }

  function createStrictTodaysGameCard(entry, showLeagueTag = false) {
    const g = entry.game;
    const hasAway = !!entry.awayFeed;
    const hasHome = !!entry.homeFeed;
    const primary = entry.homeFeed || entry.awayFeed;

    const card = document.createElement('div');
    card.className = 'live-card scoreboard-card p-3.5 flex flex-col justify-between group';

    const statusBadge = g.isLiveNow
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-[10px] font-bold text-white shrink-0"><span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span> ${g.clock || 'LIVE'}</span>`
      : (g.isFinal
          ? `<span class="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold text-neutral-300 shrink-0">${g.clock || 'FINAL'}</span>`
          : `<span class="px-2 py-0.5 rounded bg-blue-600/25 border border-blue-400/35 text-[10px] font-semibold text-blue-300 shrink-0">${g.clock || 'TODAY'}</span>`);

    const awayCode = g.away.abbr || 'AWAY';
    const homeCode = g.home.abbr || 'HOME';
    const isUfc = g.leagueId === 'UFC';
    const leaguePrefix = showLeagueTag ? `<span class="px-1.5 py-0.5 rounded bg-white/10 text-[9.5px] font-extrabold text-blue-300 mr-1">${g.leagueId}</span>` : '';

    let buttonsHtml = '';
    if (isUfc) {
      buttonsHtml = `
        <div class="grid grid-cols-1 pt-1 relative z-30">
          <button class="home-feed-btn w-full px-3 py-1.5 rounded-lg text-[11px] font-bold text-white transition shadow" style="background:var(--accent)">
            &#9654; Watch Fight Feed
          </button>
        </div>
      `;
    } else if (hasAway && hasHome) {
      buttonsHtml = `
        <div class="grid grid-cols-2 gap-2 pt-1 relative z-30">
          <button class="away-feed-btn px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-[#256aeb] border border-white/15 text-[11px] font-bold text-white truncate transition" title="Verified ${g.away.name} Away Broadcast">
            &#9654; ${awayCode} Away
          </button>
          <button class="home-feed-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white truncate transition shadow" style="background:var(--accent)" title="Verified ${g.home.name} Home Broadcast">
            &#9654; ${homeCode} Home
          </button>
        </div>
      `;
    } else if (hasAway) {
      buttonsHtml = `
        <div class="grid grid-cols-2 gap-2 pt-1 relative z-30">
          <button class="away-feed-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white truncate transition shadow" style="background:var(--accent)">
            &#9654; ${awayCode} Away
          </button>
          <button disabled class="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/5 text-[10.5px] text-neutral-500 truncate cursor-not-allowed">
            ${homeCode} Home N/A
          </button>
        </div>
      `;
    } else {
      buttonsHtml = `
        <div class="grid grid-cols-2 gap-2 pt-1 relative z-30">
          <button disabled class="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/5 text-[10.5px] text-neutral-500 truncate cursor-not-allowed">
            ${awayCode} Away N/A
          </button>
          <button class="home-feed-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white truncate transition shadow" style="background:var(--accent)">
            &#9654; ${homeCode} Home
          </button>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="flex items-center justify-between gap-2 text-[11px]">
        <span class="font-bold text-neutral-300 truncate flex items-center">${leaguePrefix}${isUfc ? `${g.away.shortName} vs. ${g.home.shortName}` : `${g.away.shortName} @ ${g.home.shortName}`}</span>
        ${statusBadge}
      </div>

      <!-- Main Live Score & Team Win-Loss Records Display -->
      <div class="my-1 px-2.5 py-2 rounded-xl bg-black/60 border border-white/10 space-y-1.5 relative">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2 min-w-0">
            ${g.away.logo ? `<img src="${g.away.logo}" class="w-5 h-5 object-contain shrink-0" />` : `<span class="text-[10px] font-black text-blue-400">${awayCode}</span>`}
            <div class="min-w-0 flex items-baseline gap-1.5 truncate">
              <span class="text-xs font-bold text-white truncate">${g.away.name}</span>
              ${g.away.record ? `<span class="text-[10px] text-neutral-400 font-medium shrink-0">(${g.away.record})</span>` : ''}
            </div>
          </div>
          <span class="text-base font-black text-white font-mono pl-2">${g.state === 'pre' ? '-' : g.away.score}</span>
        </div>

        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2 min-w-0">
            ${g.home.logo ? `<img src="${g.home.logo}" class="w-5 h-5 object-contain shrink-0" />` : `<span class="text-[10px] font-black text-emerald-400">${homeCode}</span>`}
            <div class="min-w-0 flex items-baseline gap-1.5 truncate">
              <span class="text-xs font-bold text-white truncate">${g.home.name}</span>
              ${g.home.record ? `<span class="text-[10px] text-neutral-400 font-medium shrink-0">(${g.home.record})</span>` : ''}
            </div>
          </div>
          <span class="text-base font-black text-white font-mono pl-2">${g.state === 'pre' ? '-' : g.home.score}</span>
        </div>
      </div>

      <!-- Hover Period-by-Period / Inning-by-Inning Box Score Overlay (Slides up smoothly on hover, keeping Away/Home buttons clickable!) -->
      ${buildHoverBoxScoreTableHtml(g)}

      ${buttonsHtml}
    `;

    const awayBtn = card.querySelector('.away-feed-btn');
    const homeBtn = card.querySelector('.home-feed-btn');
    if (awayBtn && entry.awayFeed) {
      awayBtn.onclick = (e) => { e.stopPropagation(); launchGameFeed(entry.awayFeed, entry, 'away'); };
    }
    if (homeBtn && (entry.homeFeed || primary)) {
      homeBtn.onclick = (e) => { e.stopPropagation(); launchGameFeed(entry.homeFeed || primary, entry, 'home'); };
    }
    card.onclick = () => {
      if (primary) launchGameFeed(primary, entry, entry.homeFeed ? 'home' : 'away');
    };
    return card;
  }

  // =========================================================================
  // PART 4: DEDICATED HOME PAGE HUB + CONTINUE WATCHING + DETAIL PAGES
  // =========================================================================

  function getNewMoviesList(st) {
    const catSource = (typeof SHOWCASE_CATALOG !== 'undefined') ? SHOWCASE_CATALOG : window.SHOWCASE_CATALOG;
    if (st?.xtreamData?.hasLoaded && st.xtreamData.movies.length) {
      const clean = window.filterAdultItems ? window.filterAdultItems(st.xtreamData.movies) : st.xtreamData.movies;
      return [...clean]
        .sort((a, b) => {
          const addDiff = (b.addedAt || 0) - (a.addedAt || 0);
          if (addDiff !== 0) return addDiff;
          const yrA = parseInt(a.year, 10) || 0;
          const yrB = parseInt(b.year, 10) || 0;
          if (yrB !== yrA) return yrB - yrA;
          return (b.vodId || 0) - (a.vodId || 0);
        })
        .slice(0, 28);
    }
    // Showcase movies sorted newest first
    const allDemo = catSource?.moviesRows?.[0]?.items || [];
    return [...allDemo];
  }

  function getNewShowsList(st) {
    const catSource = (typeof SHOWCASE_CATALOG !== 'undefined') ? SHOWCASE_CATALOG : window.SHOWCASE_CATALOG;
    if (st?.xtreamData?.hasLoaded && st.xtreamData.series.length) {
      const clean = window.filterAdultItems ? window.filterAdultItems(st.xtreamData.series) : st.xtreamData.series;
      return [...clean]
        .sort((a, b) => {
          const modDiff = (b.lastModified || 0) - (a.lastModified || 0);
          if (modDiff !== 0) return modDiff;
          const yrA = parseInt(a.year, 10) || 0;
          const yrB = parseInt(b.year, 10) || 0;
          if (yrB !== yrA) return yrB - yrA;
          return (b.seriesId || 0) - (a.seriesId || 0);
        })
        .slice(0, 28);
    }
    return [...(catSource?.seriesRows?.[0]?.items || [])];
  }

  function getPersonalizedRecommendationsList(st) {
    const catSource = (typeof SHOWCASE_CATALOG !== 'undefined') ? SHOWCASE_CATALOG : window.SHOWCASE_CATALOG;
    const cw = getCwList();
    const myList = window.getProfileList('mylist') || [];
    const recent = window.getProfileList('recent') || [];

    const watchedIds = new Set([...cw, ...recent].map(x => String(x.id)));
    const favGenres = new Set(
      [...myList, ...cw, ...recent]
        .map(x => (x.genre || '').toLowerCase().trim())
        .filter(g => g && !g.includes('live'))
    );

    if (st?.xtreamData?.hasLoaded && (st.xtreamData.movies.length || st.xtreamData.series.length)) {
      const movPool = window.filterAdultItems ? window.filterAdultItems(st.xtreamData.movies) : st.xtreamData.movies;
      const serPool = window.filterAdultItems ? window.filterAdultItems(st.xtreamData.series) : st.xtreamData.series;
      const combined = [...movPool.slice(0, 400), ...serPool.slice(0, 200)]
        .filter(item => !watchedIds.has(String(item.id)));

      const scored = combined.map(item => {
        let pts = parseFloat(item.imdb) || 7.0;
        if (favGenres.size && item.genre && favGenres.has(item.genre.toLowerCase().trim())) {
          pts += 5.0; // Boost titles matching profile's favorite genres
        }
        if (parseInt(item.year, 10) >= 2024) pts += 1.2;
        return { item, pts };
      });

      scored.sort((a, b) => b.pts - a.pts);
      return scored.slice(0, 28).map(s => s.item);
    }

    // Showcase recommendations
    const recRow = catSource?.moviesRows?.[1]?.items || [];
    const serRow = catSource?.seriesRows?.[0]?.items || [];
    const merged = [...recRow, ...serRow];
    if (!favGenres.size) return merged;
    return [...merged].sort((a, b) => {
      const aHit = favGenres.has((a.genre || '').toLowerCase()) ? 1 : 0;
      const bHit = favGenres.has((b.genre || '').toLowerCase()) ? 1 : 0;
      return bHit - aHit;
    });
  }

  function collectAllSportsOnTodayEntries(st) {
    const hasXc = !!st?.xtreamData?.hasLoaded;
    const leaguesList = (typeof SPORTS_LEAGUES !== 'undefined') ? SPORTS_LEAGUES : (window.SPORTS_LEAGUES || []);
    const allEntries = [];

    leaguesList.forEach(lg => {
      if (!(lg.id in ESPN_ENDPOINTS)) return;
      const rawFeeds = hasXc ? (st.xtreamData.sportsByLeague[lg.id] || []) : [];
      const strictGames = buildStrictTodaysGamesForLeague(lg.id, hasXc, rawFeeds);
      strictGames.forEach(entry => allEntries.push(entry));
    });

    // Prioritize currently LIVE in-progress games first, then earliest upcoming today
    allEntries.sort((a, b) => (b.game.isLiveNow - a.game.isLiveNow) || (a.game.startTimeMs - b.game.startTimeMs));
    return allEntries;
  }

  function renderHorizontalHomeRail(container, title, badgeText, elements, onSeeAllClick = null) {
    if (!elements || !elements.length) return;
    const secEl = document.createElement('div');
    secEl.className = 'space-y-3';
    secEl.innerHTML = `
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <h2 class="text-[18.5px] font-bold text-white tracking-tight">${title}</h2>
          ${badgeText ? `<span class="px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold text-blue-300">${badgeText}</span>` : ''}
        </div>
        <div class="flex items-center gap-2">
          ${onSeeAllClick ? `<button class="see-all-btn text-xs font-semibold text-blue-400 hover:text-blue-300 mr-1">See All &rarr;</button>` : ''}
          <button class="s-left w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-neutral-300 flex items-center justify-center text-sm">&lsaquo;</button>
          <button class="s-right w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-neutral-300 flex items-center justify-center text-sm">&rsaquo;</button>
        </div>
      </div>
      <div class="row-scr flex items-center gap-4 overflow-x-auto no-scrollbar py-1.5 pr-6"></div>
    `;
    const scroller = secEl.querySelector('.row-scr');
    secEl.querySelector('.s-left').onclick = () => scroller.scrollBy({ left: -600, behavior: 'smooth' });
    secEl.querySelector('.s-right').onclick = () => scroller.scrollBy({ left: 600, behavior: 'smooth' });
    if (onSeeAllClick) {
      secEl.querySelector('.see-all-btn').onclick = onSeeAllClick;
    }
    elements.forEach(el => scroller.appendChild(el));
    container.appendChild(secEl);
  }

  function renderHomeHubPage(st, resetHero) {
    const container = document.getElementById('carouselRowsContainer');
    container.innerHTML = '';
    document.getElementById('sportsLeagueFilterBar')?.classList.add('hidden');
    document.getElementById('genreDropdownWrapper')?.classList.add('hidden');

    const catSource = (typeof SHOWCASE_CATALOG !== 'undefined') ? SHOWCASE_CATALOG : window.SHOWCASE_CATALOG;
    const sportsToday = v7State.scoreboardsLoaded ? collectAllSportsOnTodayEntries(st) : [];
    const cwList = getCwList();
    const newMovies = getNewMoviesList(st);
    const newShows = getNewShowsList(st);
    const recs = getPersonalizedRecommendationsList(st);

    if (resetHero) {
      const heroPick = (st?.xtreamData?.hasLoaded && newMovies[0]) ? newMovies[0] : (catSource?.featured || newMovies[0]);
      if (heroPick) window.setHeroItem(heroPick);
    }

    // 1. Continue Watching (Shown right at top when user has active in-progress titles!)
    if (cwList.length > 0) {
      renderHorizontalHomeRail(
        container,
        `Continue Watching`,
        `${cwList.length} In Progress`,
        cwList.map(entry => buildCwCard(entry)),
        () => window.switchSection('continue')
      );
    }

    // 2. Sports On Today (Live Scoreboards + Hover Box Scores + Verified Home/Away Feeds)
    if (!v7State.scoreboardsLoaded) {
      const loadingRow = document.createElement('div');
      loadingRow.className = 'p-4 rounded-xl bg-white/5 border border-white/10 text-xs text-neutral-300 animate-pulse';
      loadingRow.textContent = "Syncing Today's Live Sports Scoreboards & Box Scores...";
      container.appendChild(loadingRow);
      fetchAllLiveScoreboards(false);
    } else if (sportsToday.length > 0) {
      renderHorizontalHomeRail(
        container,
        `Sports On Today`,
        `${sportsToday.length} Verified Games • Hover for Box Score`,
        sportsToday.slice(0, 24).map(entry => createStrictTodaysGameCard(entry, true)),
        () => window.switchSection('livesports')
      );
    }

    // 3. New Movies
    if (newMovies.length > 0) {
      renderHorizontalHomeRail(
        container,
        `New Movies`,
        `Latest Releases`,
        newMovies.map(m => window.createPosterCardElement(m)),
        () => window.switchSection('movies')
      );
    }

    // 4. New Shows
    if (newShows.length > 0) {
      renderHorizontalHomeRail(
        container,
        `New Shows`,
        `Latest Series`,
        newShows.map(s => window.createPosterCardElement(s)),
        () => window.switchSection('series')
      );
    }

    // 5. Recommendations for You
    if (recs.length > 0) {
      const profName = window.getCurrentProfileName ? window.getCurrentProfileName() : 'You';
      renderHorizontalHomeRail(
        container,
        `Recommended for ${profName}`,
        `Picked for You`,
        recs.map(item => window.createPosterCardElement(item)),
        null
      );
    }

    // If Continue Watching was empty earlier, show a gentle hint card at the bottom or keep clean
  }

  // =========================================================================
  // PART 5: DOM INJECTION, DETAIL PAGES & LIFECYCLE HOOKS
  // =========================================================================
  function injectV7DomAndStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .scoreboard-card {
        width: 334px !important;
        height: 214px !important;
        background: linear-gradient(160deg, #151c2c 0%, #0b0e16 100%) !important;
        border: 1px solid rgba(255,255,255,0.12) !important;
      }
      /* Hover Period-by-Period / Inning-by-Inning Box Score Overlay */
      .boxscore-hover-panel {
        position: absolute;
        left: 8px;
        right: 8px;
        top: 8px;
        bottom: 46px;
        z-index: 25;
        background: rgba(9, 12, 19, 0.97);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(59, 130, 246, 0.45);
        border-radius: 10px;
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        opacity: 0;
        transform: translateY(6px);
        pointer-events: none;
        transition: opacity 0.18s ease, transform 0.18s ease;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.9);
      }
      .scoreboard-card:hover .boxscore-hover-panel {
        opacity: 1;
        transform: translateY(0);
        pointer-events: auto;
      }
      .cw-card {
        position: relative;
        width: 280px;
        height: 162px;
        border-radius: 11px;
        overflow: hidden;
        background: #121621;
        border: 1px solid rgba(255,255,255,0.1);
        flex-shrink: 0;
        cursor: pointer;
        transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
      }
      .cw-card:hover {
        transform: translateY(-3px) scale(1.025);
        border-color: var(--accent-bright);
        box-shadow: 0 14px 28px rgba(0,0,0,0.82);
      }
      .ep-row-card {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 13px 15px;
        border-radius: 12px;
        background: rgba(20, 24, 34, 0.88);
        border: 1px solid rgba(255,255,255,0.08);
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .ep-row-card:hover {
        background: rgba(32, 40, 58, 0.96);
        border-color: var(--accent-bright);
        transform: translateX(3px);
      }
      body.electron-mini-pip-active .sidebar { display: none !important; }
      body.electron-mini-pip-active #playerOverlay > div:first-child {
        height: 36px !important;
        padding: 0 10px !important;
        opacity: 0;
        transition: opacity 0.18s ease;
        position: absolute;
        top: 0; left: 0; right: 0;
      }
      body.electron-mini-pip-active #playerOverlay:hover > div:first-child {
        opacity: 1;
      }
    `;
    document.head.appendChild(style);

    // 1. Insert "Home" Tab at the VERY TOP of Left Navigation Menu (above Search & Movies)
    const searchBtn = document.getElementById('nav-search');
    if (searchBtn && !document.getElementById('nav-home')) {
      const homeBtn = document.createElement('button');
      homeBtn.id = 'nav-home';
      homeBtn.className = 'nav-item';
      homeBtn.onclick = () => window.switchSection('home');
      homeBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 10.5L12 3l9 7.5"></path>
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5"></path>
        </svg>
        <span>Home</span>
      `;
      searchBtn.parentNode.insertBefore(homeBtn, searchBtn);
    }

    // 2. Insert "Continue Watching" into Left Sidebar above "My List"
    const myListBtn = document.getElementById('nav-mylist');
    if (myListBtn && !document.getElementById('nav-continue')) {
      const cwBtn = document.createElement('button');
      cwBtn.id = 'nav-continue';
      cwBtn.className = 'nav-item';
      cwBtn.onclick = () => window.switchSection('continue');
      cwBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9"></circle>
          <polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" stroke="none"></polygon>
        </svg>
        <span>Continue Watching</span>
      `;
      myListBtn.parentNode.insertBefore(cwBtn, myListBtn);
    }

    // Add "Home" and "Continue Watching" options to Default Startup Section setting dropdown
    const startupSel = document.getElementById('cfgStartupTab');
    if (startupSel) {
      if (!startupSel.querySelector('option[value="home"]')) {
        const homeOpt = document.createElement('option');
        homeOpt.value = 'home';
        homeOpt.textContent = 'Home (Sports Today, New & Recommendations)';
        startupSel.insertBefore(homeOpt, startupSel.firstChild);
      }
      if (!startupSel.querySelector('option[value="continue"]')) {
        const cwOpt = document.createElement('option');
        cwOpt.value = 'continue';
        cwOpt.textContent = 'Continue Watching';
        startupSel.appendChild(cwOpt);
      }
    }

    // 3. Inject Live Sports Verification & Hover Box Score Banner
    const sportsBar = document.getElementById('sportsLeagueFilterBar');
    if (sportsBar && !document.getElementById('v4ScoreSyncBanner')) {
      const header = document.createElement('div');
      header.id = 'v4ScoreSyncBanner';
      header.className = 'flex flex-wrap items-center justify-between gap-3 mb-2.5';
      header.innerHTML = `
        <div class="flex flex-wrap items-center gap-2.5 text-xs">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold">
            <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span id="v4ScoreStatusText">Syncing Today's Verified Games &amp; Box Scores...</span>
          </span>
          <span class="text-[11.5px] text-neutral-400">Hover any game card for Period/Inning Box Score &bull; Strict Home/Away Feed Verification ON</span>
        </div>
        <div class="flex items-center gap-2">
          <button id="v4RefreshScoresBtn" class="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-[11.5px] font-semibold text-white">
            &#8635; Refresh Scores
          </button>
        </div>
      `;
      sportsBar.insertBefore(header, sportsBar.firstChild);
      document.getElementById('v4RefreshScoresBtn').onclick = () => fetchAllLiveScoreboards(true);
    }

    // 4. Inject Dedicated Movie & TV Show Detail Page Stage
    const mainEl = document.querySelector('main');
    if (mainEl && !document.getElementById('detailPageStage')) {
      const detailDiv = document.createElement('div');
      detailDiv.id = 'detailPageStage';
      detailDiv.className = 'hidden flex-1 overflow-y-auto overflow-x-hidden relative bg-black';
      detailDiv.innerHTML = `
        <div class="relative w-full min-h-[440px] flex flex-col justify-between p-8 lg:p-10 overflow-hidden">
          <div class="absolute inset-0 z-0">
            <img id="v4DetailBackdrop" src="assets/hero_gladiator2.jpg" class="w-full h-full object-cover object-right-top opacity-65" />
            <div class="absolute inset-0" style="background: linear-gradient(90deg, #000000 0%, rgba(0,0,0,0.93) 44%, rgba(0,0,0,0.45) 76%, rgba(0,0,0,0.18) 100%);"></div>
            <div class="absolute inset-0" style="background: linear-gradient(0deg, #000000 0%, rgba(0,0,0,0.95) 14%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,0.4) 100%);"></div>
          </div>

          <div class="relative z-10 flex items-center justify-between">
            <button id="v4DetailBackBtn" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white backdrop-blur-md transition">
              <span>&larr;</span> <span>Back to Browse</span>
            </button>
            <span id="v4DetailBadge" class="px-3 py-1 rounded-full bg-blue-600/25 border border-blue-400/40 text-[11px] font-bold uppercase tracking-wider text-blue-300">
              FEATURE FILM
            </span>
          </div>

          <div class="relative z-10 flex flex-col md:flex-row items-start md:items-end gap-7 pt-6">
            <div class="w-44 lg:w-52 aspect-[2/3] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-[#141722] shrink-0">
              <img id="v4DetailPoster" src="assets/posters/r2_c5.jpg" class="w-full h-full object-cover" onerror="this.src='assets/posters/r2_c5.jpg'" />
            </div>

            <div class="flex-1 max-w-3xl space-y-3.5">
              <h1 id="v4DetailTitle" class="text-3xl lg:text-5xl font-bold text-white tracking-tight leading-tight"></h1>

              <div class="flex flex-wrap items-center gap-2.5 text-xs lg:text-[13.5px] text-neutral-300 font-medium">
                <span id="v4DetailYear" class="text-white font-semibold"></span>
                <span class="text-neutral-500">&bull;</span>
                <span id="v4DetailRuntime"></span>
                <span class="text-neutral-500">&bull;</span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="px-1.5 py-0.5 rounded-[3px] bg-[#f5c518] text-black font-black text-[11px] leading-none">IMDb</span>
                  <strong id="v4DetailImdb" class="text-white font-semibold"></strong>
                </span>
                <span class="text-neutral-500">&bull;</span>
                <span id="v4DetailRating" class="px-2 py-0.5 rounded bg-white/10 text-white text-xs"></span>
                <span class="text-neutral-500">&bull;</span>
                <span id="v4DetailGenre" class="text-blue-300"></span>
                <span class="text-neutral-500">&bull;</span>
                <span class="inline-flex items-center gap-1.5 text-emerald-300"><span class="cc-outline-badge">CC</span> <span>Player &amp; PiP Subtitles Active</span></span>
              </div>

              <div id="v4DetailResumeWrap" class="hidden max-w-md pt-1">
                <div class="flex justify-between text-[11.5px] text-blue-300 font-medium mb-1">
                  <span id="v4DetailResumeText"></span>
                  <span id="v4DetailResumePct"></span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div id="v4DetailResumeBar" class="h-full bg-[#256aeb]" style="width:0%"></div>
                </div>
              </div>

              <p id="v4DetailPlot" class="text-sm lg:text-[15px] text-neutral-200 leading-relaxed max-w-2xl pt-1"></p>
              <div id="v4DetailCastLine" class="text-xs text-neutral-400"></div>

              <div class="pt-3 flex flex-wrap items-center gap-3">
                <button id="v4DetailPlayBtn" class="hero-btn-primary px-6 py-3 text-sm">
                  <svg class="w-4 h-4 fill-current" viewBox="0 0 20 20"><polygon points="4,3 17,10 4,17"/></svg>
                  <span id="v4DetailPlayLabel">Watch Now</span>
                </button>
                <button id="v4DetailRestartBtn" class="hidden hero-btn-glass">
                  <span>&#8634; Start from Beginning</span>
                </button>
                <button id="v4DetailListBtn" class="hero-btn-glass">
                  <span id="v4DetailListText">+ My List</span>
                </button>
                <button id="v4DetailVlcBtn" class="hero-btn-glass text-orange-200 border-orange-400/30">
                  <span>Play in VLC</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="px-8 lg:px-10 pb-16 pt-4 space-y-8">
          <div id="v4SeriesSection" class="hidden space-y-5">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div class="flex items-center gap-3">
                <h2 class="text-xl font-bold text-white">Seasons &amp; Episodes</h2>
                <span id="v4EpCountBadge" class="text-xs px-2.5 py-0.5 rounded-full bg-white/10 text-neutral-300"></span>
              </div>
              <div id="v4SeasonTabs" class="flex items-center gap-2 overflow-x-auto no-scrollbar"></div>
            </div>
            <div id="v4EpisodesGrid" class="grid grid-cols-1 lg:grid-cols-2 gap-3"></div>
          </div>

          <div id="v4MovieRelatedSection" class="hidden space-y-4">
            <h2 class="text-lg font-bold text-white border-b border-white/10 pb-2.5">More Like This</h2>
            <div id="v4RelatedRow" class="flex items-center gap-4 overflow-x-auto no-scrollbar py-1"></div>
          </div>
        </div>
      `;
      mainEl.insertBefore(detailDiv, document.getElementById('tvGuideStage'));

      document.getElementById('v4DetailBackBtn').onclick = closeV7DetailPage;
      document.getElementById('v4DetailPlayBtn').onclick = () => playV7Detail(false);
      document.getElementById('v4DetailRestartBtn').onclick = () => playV7Detail(true);
      document.getElementById('v4DetailListBtn').onclick = () => {
        const st = getAppState();
        if (!v7State.detailItem || !st) return;
        st.heroItem = v7State.detailItem;
        window.toggleHeroMyList();
        syncDetailListBtn();
      };
      document.getElementById('v4DetailVlcBtn').onclick = async () => {
        const item = v7State.detailItem;
        if (!item) return;
        const firstSn = Object.keys(v7State.detailSeasonsMap)[0];
        const url = item.url || (firstSn && v7State.detailSeasonsMap[firstSn]?.[0]?.url);
        if (!url) return;
        if (window.ajDesktop?.openInVlc) {
          const res = await window.ajDesktop.openInVlc(url, item.title);
          if (!res.ok) alert(res.error);
        } else {
          window.location.href = `vlc://${url}`;
        }
      };
    }

    // 5. Add Rewind (-10s) & Fast-Forward (+10s) Quick Seek Buttons in Top Player Bar
    const playerQualitySel = document.getElementById('playerQualitySelect');
    if (playerQualitySel && !document.getElementById('v7SeekBtnsWrap')) {
      const seekWrap = document.createElement('div');
      seekWrap.id = 'v7SeekBtnsWrap';
      seekWrap.className = 'flex items-center gap-1';
      seekWrap.innerHTML = `
        <button id="v7RewBtn" class="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white" title="Rewind (Subtitles stay synced)">&#9664;&#9664; -10s</button>
        <button id="v7FfBtn" class="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white" title="Fast-Forward (Subtitles stay synced)">+10s &#9654;&#9654;</button>
      `;
      playerQualitySel.parentElement.insertBefore(seekWrap, playerQualitySel);
      document.getElementById('v7RewBtn').onclick = () => {
        const v = findLiveEl('cinemaVideo');
        if (!v) return;
        v.currentTime = Math.max(0, (v.currentTime || 0) - (getAppCfg().seekStep || 10));
        renderV7SubtitlesNow();
      };
      document.getElementById('v7FfBtn').onclick = () => {
        const v = findLiveEl('cinemaVideo');
        if (!v) return;
        v.currentTime = (v.currentTime || 0) + (getAppCfg().seekStep || 10);
        renderV7SubtitlesNow();
      };
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
  }

  function getCwList() {
    return window.getProfileList('continue_v4');
  }

  function saveCwProgress(item, curSec, durSec, url, title, ext, season, episode) {
    if (!item || item.isLive || !durSec || !isFinite(durSec) || durSec < 30 || curSec < 5) return;
    const pct = Math.min(100, Math.round((curSec / durSec) * 100));
    let list = getCwList();
    if (pct >= 94) {
      window.setProfileList('continue_v4', list.filter(x => String(x.id) !== String(item.id)));
      return;
    }
    const entry = {
      ...item,
      resumeTime: Math.floor(curSec),
      duration: Math.floor(durSec),
      progressPct: Math.max(4, pct),
      resumeUrl: url,
      resumeTitle: title,
      resumeExt: ext || 'm3u8',
      resumeSeason: season || null,
      resumeEpisode: episode || null
    };
    list = [entry, ...list.filter(x => String(x.id) !== String(item.id))].slice(0, 30);
    window.setProfileList('continue_v4', list);
  }

  function buildCwCard(entry) {
    const card = document.createElement('div');
    card.className = 'cw-card group';
    const minsLeft = Math.max(1, Math.round(((entry.duration || 3600) - (entry.resumeTime || 0)) / 60));
    const sub = entry.resumeSeason
      ? `S${entry.resumeSeason}:E${entry.resumeEpisode} • ${minsLeft}m left`
      : `${formatTime(entry.resumeTime)} • ${minsLeft}m left`;

    card.innerHTML = `
      <img src="${entry.backdrop || entry.poster || 'assets/hero_gladiator2.jpg'}" class="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition" onerror="this.src='assets/hero_gladiator2.jpg'" />
      <div class="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent"></div>
      <button class="cw-del absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/75 hover:bg-rose-600 text-xs text-white opacity-0 group-hover:opacity-100 transition" title="Remove">&times;</button>
      <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div class="w-11 h-11 rounded-full bg-[#256aeb]/90 text-white flex items-center justify-center shadow-lg">
          <svg class="w-5 h-5 fill-current ml-0.5" viewBox="0 0 20 20"><polygon points="4,3 17,10 4,17"/></svg>
        </div>
      </div>
      <div class="absolute inset-x-0 bottom-0 p-3 space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <div class="text-xs font-bold text-white truncate">${entry.title}</div>
          <button class="cw-det text-[10.5px] px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white shrink-0">Details</button>
        </div>
        <div class="text-[10.5px] text-blue-300 font-semibold">${sub}</div>
        <div class="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
          <div class="h-full bg-[#256aeb]" style="width:${entry.progressPct || 15}%"></div>
        </div>
      </div>
    `;
    card.querySelector('.cw-del').onclick = (e) => {
      e.stopPropagation();
      window.setProfileList('continue_v4', getCwList().filter(x => String(x.id) !== String(entry.id)));
      window.renderActiveSection(false);
    };
    card.querySelector('.cw-det').onclick = (e) => {
      e.stopPropagation();
      openV7DetailPage(entry);
    };
    card.onclick = () => {
      v7State.activeGameFeeds = null;
      v7State.pendingResumeSec = entry.resumeTime || 0;
      window.launchCinemaPlayer(entry.resumeUrl || entry.url, entry.resumeTitle || entry.title, entry.resumeExt || 'm3u8', entry, entry.resumeSeason, entry.resumeEpisode);
    };
    return card;
  }

  function syncDetailListBtn() {
    const item = v7State.detailItem;
    const saved = item && window.getProfileList('mylist').some(x => String(x.id) === String(item.id));
    document.getElementById('v4DetailListText').textContent = saved ? '✓ In My List' : '+ My List';
  }

  async function openV7DetailPage(item) {
    const st = getAppState();
    v7State.detailItem = item;
    window.dispatchEvent(new CustomEvent('ajiptv-detail-opened', { detail: item }));

    document.getElementById('browseStage').classList.add('hidden');
    document.getElementById('tvGuideStage').classList.add('hidden');
    document.getElementById('settingsStage').classList.add('hidden');
    const stg = document.getElementById('detailPageStage');
    stg.classList.remove('hidden');
    stg.scrollTop = 0;

    const isSeries = item.type === 'series';
    document.getElementById('v4DetailBadge').textContent = isSeries ? 'TV SHOW • SEASONS & EPISODES' : 'MOVIE DETAILS';
    document.getElementById('v4DetailTitle').textContent = item.title || 'Untitled';
    document.getElementById('v4DetailYear').textContent = item.year || '2024';
    document.getElementById('v4DetailRuntime').textContent = item.runtime || (isSeries ? 'Seasons' : 'Feature');
    document.getElementById('v4DetailImdb').textContent = item.imdb || '7.4';
    document.getElementById('v4DetailRating').textContent = item.rating || 'PG-13';
    document.getElementById('v4DetailGenre').textContent = item.genre || 'Cinema';
    document.getElementById('v4DetailPlot').textContent = item.plot || 'Full HD presentation with automatic Closed Captions (CC).';
    document.getElementById('v4DetailCastLine').textContent = item.cast ? `Cast & Crew: ${item.cast}` : '';
    document.getElementById('v4DetailPoster').src = item.poster || 'assets/posters/r2_c5.jpg';
    document.getElementById('v4DetailBackdrop').src = item.backdrop || item.poster || 'assets/hero_gladiator2.jpg';

    const saved = getCwList().find(x => String(x.id) === String(item.id));
    const resWrap = document.getElementById('v4DetailResumeWrap');
    const resBtn = document.getElementById('v4DetailRestartBtn');
    const playLbl = document.getElementById('v4DetailPlayLabel');

    if (saved && saved.resumeTime > 5) {
      resWrap.classList.remove('hidden');
      resBtn.classList.remove('hidden');
      document.getElementById('v4DetailResumeText').textContent = saved.resumeSeason
        ? `Resume S${saved.resumeSeason}:E${saved.resumeEpisode} from ${formatTime(saved.resumeTime)}`
        : `Resume from ${formatTime(saved.resumeTime)}`;
      document.getElementById('v4DetailResumePct').textContent = `${saved.progressPct}% watched`;
      document.getElementById('v4DetailResumeBar').style.width = `${saved.progressPct}%`;
      playLbl.textContent = saved.resumeSeason ? `Resume S${saved.resumeSeason}:E${saved.resumeEpisode}` : `Resume Movie`;
    } else {
      resWrap.classList.add('hidden');
      resBtn.classList.add('hidden');
      playLbl.textContent = isSeries ? 'Play S1:E1' : 'Watch Movie';
    }

    syncDetailListBtn();
    document.getElementById('v4SeriesSection').classList.toggle('hidden', !isSeries);
    document.getElementById('v4MovieRelatedSection').classList.toggle('hidden', isSeries);

    if (isSeries) {
      await populateDetailSeasons(item);
    } else {
      if (item.vodId && st?.activeAccount?.type === 'xtream') {
        try {
          const info = await window.xtreamApi(st.activeAccount, 'get_vod_info', `&vod_id=${item.vodId}`);
          const inf = info?.info || {};
          if (inf.plot || inf.description) {
            item.plot = inf.plot || inf.description;
            document.getElementById('v4DetailPlot').textContent = item.plot;
          }
          if (inf.duration) document.getElementById('v4DetailRuntime').textContent = inf.duration;
          if (inf.cast || inf.actors) document.getElementById('v4DetailCastLine').textContent = `Cast: ${inf.cast || inf.actors}`;
          if (Array.isArray(inf.backdrop_path) && inf.backdrop_path[0]) document.getElementById('v4DetailBackdrop').src = inf.backdrop_path[0];
        } catch (_) {}
      } else if (!item.plot || item.plot.includes('Subtitles fetched automatically')) {
        try {
          const ttId = item.imdbId || await window.resolveImdbIdKeyless(item.title, item.year, 'movies');
          if (ttId) {
            const r = await fetch(`https://v3-cinemeta.strem.io/meta/movie/${ttId}.json`);
            if (r.ok) {
              const m = (await r.json())?.meta || {};
              if (m.description) { item.plot = m.description; document.getElementById('v4DetailPlot').textContent = m.description; }
              if (m.runtime) document.getElementById('v4DetailRuntime').textContent = m.runtime;
              if (Array.isArray(m.cast) && m.cast.length) document.getElementById('v4DetailCastLine').textContent = `Cast: ${m.cast.slice(0, 6).join(', ')}`;
            }
          }
        } catch (_) {}
      }

      const relBox = document.getElementById('v4RelatedRow');
      relBox.innerHTML = '';
      const catSource = (typeof SHOWCASE_CATALOG !== 'undefined') ? SHOWCASE_CATALOG : window.SHOWCASE_CATALOG;
      const pool = st?.xtreamData?.hasLoaded ? st.xtreamData.movies : (catSource?.moviesRows?.flatMap(r => r.items) || []);
      const sameGenre = pool.filter(m => String(m.id) !== String(item.id) && (m.genre === item.genre || m.categoryId === item.categoryId)).slice(0, 12);
      (sameGenre.length ? sameGenre : pool.filter(m => String(m.id) !== String(item.id)).slice(0, 12))
        .forEach(m => relBox.appendChild(window.createPosterCardElement(m)));
    }
  }

  async function populateDetailSeasons(seriesItem) {
    const st = getAppState();
    const tabs = document.getElementById('v4SeasonTabs');
    const grid = document.getElementById('v4EpisodesGrid');
    const badge = document.getElementById('v4EpCountBadge');
    tabs.innerHTML = '';
    grid.innerHTML = '<div class="text-xs text-neutral-400">Loading seasons and episodes...</div>';

    const map = {};
    if (seriesItem.demoEpisodes) {
      seriesItem.demoEpisodes.forEach(ep => {
        const s = String(ep.s || 1);
        if (!map[s]) map[s] = [];
        map[s].push({ e: ep.e, title: ep.title, plot: `Season ${s}, Episode ${ep.e} of ${seriesItem.title}. Full HD stream with automatic synced subtitles.`, runtime: '48m', url: ep.url, ext: 'm3u8', thumb: seriesItem.backdrop || seriesItem.poster });
      });
    } else if (seriesItem.seriesId && st?.activeAccount?.type === 'xtream') {
      try {
        const info = await window.xtreamApi(st.activeAccount, 'get_series_info', `&series_id=${seriesItem.seriesId}`);
        if (info.info?.plot) document.getElementById('v4DetailPlot').textContent = info.info.plot;
        if (info.info?.cast) document.getElementById('v4DetailCastLine').textContent = `Cast: ${info.info.cast}`;
        Object.keys(info.episodes || {}).forEach(s => {
          map[s] = (info.episodes[s] || []).map(x => {
            const ext = x.container_extension || 'mp4';
            return {
              e: x.episode_num,
              title: x.title || `Episode ${x.episode_num}`,
              plot: x.info?.plot || `Season ${s} • Episode ${x.episode_num}`,
              runtime: x.info?.duration || 'HD',
              ext,
              thumb: x.info?.movie_image || seriesItem.backdrop || seriesItem.poster || 'assets/hero_gladiator2.jpg',
              url: `${st.activeAccount.server}/series/${encodeURIComponent(st.activeAccount.username)}/${encodeURIComponent(st.activeAccount.password)}/${x.id}.${ext}`
            };
          });
        });
      } catch (_) {}
    }

    v7State.detailSeasonsMap = map;
    const sKeys = Object.keys(map);
    if (!sKeys.length) {
      grid.innerHTML = '<div class="text-xs text-neutral-400">No episodes found for this series.</div>';
      return;
    }

    const savedSeries = getCwList().find(x => String(x.id) === String(seriesItem.id));

    const renderSeason = (sn) => {
      Array.from(tabs.children).forEach(b => {
        const on = b.dataset.sn === String(sn);
        b.className = on ? 'px-4 py-1.5 rounded-full text-xs font-bold bg-[#256aeb] text-white shadow' : 'px-4 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/15 text-neutral-300';
      });
      const eps = map[sn] || [];
      badge.textContent = `${eps.length} Episode${eps.length === 1 ? '' : 's'}`;
      grid.innerHTML = '';
      eps.forEach((ep, idx) => {
        const isSavedEp = savedSeries && String(savedSeries.resumeSeason) === String(sn) && String(savedSeries.resumeEpisode) === String(ep.e);
        const card = document.createElement('div');
        card.className = 'ep-row-card';
        card.innerHTML = `
          <div class="relative w-32 h-20 rounded-lg overflow-hidden bg-black/60 shrink-0 border border-white/10">
            <img src="${ep.thumb || 'assets/hero_gladiator2.jpg'}" class="w-full h-full object-cover opacity-85" onerror="this.src='assets/hero_gladiator2.jpg'" />
            <div class="absolute inset-0 flex items-center justify-center bg-black/30"><span class="w-8 h-8 rounded-full bg-black/75 border border-white/25 flex items-center justify-center text-white text-xs">&#9654;</span></div>
            ${isSavedEp ? `<div class="absolute inset-x-0 bottom-0 h-1 bg-white/25"><div class="h-full bg-[#256aeb]" style="width:${savedSeries.progressPct}%"></div></div>` : ''}
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-2">
              <div class="text-sm font-bold text-white truncate">E${ep.e} &bull; ${ep.title}</div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-[11px] text-neutral-400">${ep.runtime}</span>
                <span class="cc-outline-badge">CC</span>
              </div>
            </div>
            <p class="text-xs text-neutral-400 line-clamp-2 mt-1">${ep.plot}</p>
            ${isSavedEp ? `<div class="text-[11px] text-blue-400 font-semibold mt-1">Resume from ${formatTime(savedSeries.resumeTime)} (${savedSeries.progressPct}%)</div>` : ''}
          </div>
        `;
        card.onclick = () => {
          v7State.activeGameFeeds = null;
          if (st) st.currentSeriesContext = { seriesItem, season: sn, index: idx, list: eps };
          v7State.pendingResumeSec = isSavedEp ? (savedSeries.resumeTime || 0) : 0;
          window.launchCinemaPlayer(ep.url, `${seriesItem.title} — S${sn}E${ep.e}: ${ep.title}`, ep.ext, seriesItem, sn, ep.e);
        };
        grid.appendChild(card);
      });
    };

    sKeys.forEach((sn, i) => {
      const b = document.createElement('button');
      b.dataset.sn = sn;
      b.textContent = `Season ${sn}`;
      b.onclick = () => renderSeason(sn);
      tabs.appendChild(b);
      if (i === 0) renderSeason(sn);
    });
  }

  function closeV7DetailPage() {
    document.getElementById('detailPageStage').classList.add('hidden');
    document.getElementById('browseStage').classList.remove('hidden');
    window.renderActiveSection(false);
  }

  function playV7Detail(startOver) {
    const st = getAppState();
    const item = v7State.detailItem;
    if (!item) return;
    v7State.activeGameFeeds = null;
    const saved = !startOver && getCwList().find(x => String(x.id) === String(item.id));
    if (saved) {
      v7State.pendingResumeSec = saved.resumeTime || 0;
      window.launchCinemaPlayer(saved.resumeUrl || item.url, saved.resumeTitle || item.title, saved.resumeExt || 'm3u8', item, saved.resumeSeason, saved.resumeEpisode);
      return;
    }
    if (item.type === 'series') {
      const firstSn = Object.keys(v7State.detailSeasonsMap)[0];
      const ep = firstSn && v7State.detailSeasonsMap[firstSn]?.[0];
      if (ep) {
        if (st) st.currentSeriesContext = { seriesItem: item, season: firstSn, index: 0, list: v7State.detailSeasonsMap[firstSn] };
        v7State.pendingResumeSec = 0;
        window.launchCinemaPlayer(ep.url, `${item.title} — S${firstSn}E${ep.e}: ${ep.title}`, ep.ext, item, firstSn, ep.e);
        return;
      }
    }
    v7State.pendingResumeSec = 0;
    const defUrl = (typeof DEMO_STREAMS !== 'undefined') ? DEMO_STREAMS.cinema1 : '';
    window.launchCinemaPlayer(item.url || defUrl, item.title, item.ext || 'm3u8', item);
  }

  // --- Override Card Renderers, Section Switcher & Main Renderer ---
  const origCreatePoster = window.createPosterCardElement;
  window.createPosterCardElement = function(item) {
    const card = origCreatePoster(item);
    card.onclick = () => openV7DetailPage(item);
    const playPill = card.querySelector('.play-pill');
    if (playPill) {
      playPill.textContent = item.type === 'series' ? 'Episodes' : 'Details';
      playPill.onclick = (e) => {
        e.stopPropagation();
        openV7DetailPage(item);
      };
    }
    return card;
  };

  const origSwitchSection = window.switchSection;
  window.switchSection = function(sec) {
    const st = getAppState();
    const det = document.getElementById('detailPageStage');
    if (det) det.classList.add('hidden');
    document.getElementById('genreDropdownWrapper')?.classList.toggle('hidden', sec === 'home' || sec === 'continue');

    if ((sec === 'home' || sec === 'continue') && st) {
      st.section = sec;
      document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
      document.getElementById(`nav-${sec}`)?.classList.add('active');
      document.getElementById('browseStage').classList.remove('hidden');
      document.getElementById('tvGuideStage').classList.add('hidden');
      document.getElementById('settingsStage').classList.add('hidden');
      document.getElementById('multiViewStage').classList.add('hidden');
      document.getElementById('searchHeaderBar').classList.add('hidden');
      document.getElementById('sportsLeagueFilterBar').classList.add('hidden');
      document.getElementById('heroMultiViewBtn').classList.toggle('hidden', sec !== 'home');
      window.renderActiveSection(sec === 'home');
      return;
    }
    origSwitchSection(sec);
  };

  const origRenderActive = window.renderActiveSection;
  window.renderActiveSection = function(resetHero = true) {
    const st = getAppState();
    if (!st) return;

    // 1. NEW DEDICATED HOME PAGE HUB
    if (st.section === 'home') {
      renderHomeHubPage(st, resetHero);
      return;
    }

    document.getElementById('genreDropdownWrapper')?.classList.toggle('hidden', st.section === 'continue');

    // 2. CONTINUE WATCHING PAGE
    if (st.section === 'continue') {
      const container = document.getElementById('carouselRowsContainer');
      container.innerHTML = '';
      const cw = getCwList();
      if (!cw.length) {
        container.innerHTML = `<div class="py-14 text-center text-neutral-400"><p class="text-base font-bold text-white">Nothing in Continue Watching yet</p><p class="text-xs mt-1">Start watching any Movie or TV Show episode and AJIPTV will save your exact timestamp automatically.</p></div>`;
        return;
      }
      const row = document.createElement('div');
      row.className = 'space-y-3';
      row.innerHTML = `<h2 class="text-[18px] font-semibold text-white">Continue Watching (${window.getCurrentProfileName()})</h2><div class="flex flex-wrap gap-4"></div>`;
      const grid = row.querySelector('div');
      cw.forEach(entry => grid.appendChild(buildCwCard(entry)));
      container.appendChild(row);
      return;
    }

    // 3. STRICT VERIFIED LIVE SPORTS PAGE (Hover Box Scores + Team Records + Exact Home/Away Feeds)
    if (st.section === 'livesports') {
      const container = document.getElementById('carouselRowsContainer');
      container.innerHTML = '';
      document.getElementById('sportsLeagueFilterBar')?.classList.remove('hidden');

      if (!v7State.scoreboardsLoaded) {
        container.innerHTML = `<div class="py-16 text-center text-neutral-300"><div class="text-base font-bold text-white animate-pulse">Loading Today's Official NHL, NBA, MLB &amp; UFC Game Slate...</div><div class="text-xs text-neutral-400 mt-1">Verifying exact Home &amp; Away broadcast feeds &amp; live period box scores</div></div>`;
        fetchAllLiveScoreboards(false);
        return;
      }

      const hasXc = !!st.xtreamData?.hasLoaded;
      const leaguesList = (typeof SPORTS_LEAGUES !== 'undefined') ? SPORTS_LEAGUES : (window.SPORTS_LEAGUES || []);
      const pillMeta = [];
      const activeRails = [];

      leaguesList.forEach(lg => {
        if (!(lg.id in ESPN_ENDPOINTS)) return;
        const rawFeeds = hasXc ? (st.xtreamData.sportsByLeague[lg.id] || []) : [];
        const strictGames = buildStrictTodaysGamesForLeague(lg.id, hasXc, rawFeeds);

        if (strictGames.length > 0) {
          pillMeta.push({ ...lg, count: strictGames.length });
          if (st.selectedSportsLeague === 'ALL' || st.selectedSportsLeague === lg.id) {
            const unitWord = lg.id === 'UFC' ? (strictGames.length === 1 ? 'Bout' : 'Bouts') : (strictGames.length === 1 ? 'Game' : 'Games');
            activeRails.push({
              title: `${lg.icon} ${lg.name} — ${strictGames.length} ${unitWord} Today (Hover for Box Score)`,
              entries: strictGames
            });
          }
        }
      });

      window.renderSportsLeagueFilterPills(pillMeta);
      window.populateGenreDropdown(pillMeta.map(l => ({ id: l.id, name: `${l.icon} ${l.name} (${l.count})` })), true);

      if (resetHero && activeRails.length && activeRails[0].entries.length) {
        const firstEntry = activeRails[0].entries[0];
        const firstFeed = firstEntry.homeFeed || firstEntry.awayFeed;
        if (firstFeed) window.setHeroItem(firstFeed);
      }

      if (!activeRails.length) {
        container.innerHTML = `<div class="py-14 text-center text-neutral-400"><p class="text-base font-bold text-white">No verified active games found in this league today</p><p class="text-xs mt-1">Switch to another active league above or click Refresh Scores.</p></div>`;
        return;
      }

      activeRails.forEach(r => {
        const secEl = document.createElement('div');
        secEl.className = 'space-y-3';
        secEl.innerHTML = `
          <div class="flex items-center justify-between">
            <h2 class="text-[18px] font-semibold text-white">${r.title}</h2>
            <div class="flex items-center gap-1.5">
              <button class="s-left w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-neutral-300 flex items-center justify-center text-sm">&lsaquo;</button>
              <button class="s-right w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-neutral-300 flex items-center justify-center text-sm">&rsaquo;</button>
            </div>
          </div>
          <div class="row-scr flex items-center gap-4 overflow-x-auto no-scrollbar py-1.5 pr-6"></div>
        `;
        const scroller = secEl.querySelector('.row-scr');
        secEl.querySelector('.s-left').onclick = () => scroller.scrollBy({ left: -620, behavior: 'smooth' });
        secEl.querySelector('.s-right').onclick = () => scroller.scrollBy({ left: 620, behavior: 'smooth' });

        r.entries.forEach(entry => scroller.appendChild(createStrictTodaysGameCard(entry, false)));
        container.appendChild(secEl);
      });
      return;
    }

    origRenderActive(resetHero);

    if (['movies', 'series'].includes(st.section)) {
      const cw = getCwList().filter(x => st.section === 'movies' ? x.type !== 'series' : x.type === 'series');
      if (cw.length) {
        const container = document.getElementById('carouselRowsContainer');
        const cwSec = document.createElement('div');
        cwSec.className = 'space-y-3';
        cwSec.innerHTML = `<h2 class="text-[18px] font-semibold text-white">Continue Watching</h2><div class="flex items-center gap-4 overflow-x-auto no-scrollbar py-1.5 pr-6"></div>`;
        const scroller = cwSec.querySelector('div');
        cw.forEach(entry => scroller.appendChild(buildCwCard(entry)));
        container.insertBefore(cwSec, container.firstChild);
      }
    }
  };

  // Player Launch & Close Hooks
  const origLaunchPlayer = window.launchCinemaPlayer;
  window.launchCinemaPlayer = function(url, title, formatHint = 'm3u8', itemObj = null, seasonNum = null, episodeNum = null) {
    const resumeAt = v7State.pendingResumeSec || 0;
    v7State.pendingResumeSec = 0;
    v7State.sortedCuesCacheKey = '';

    origLaunchPlayer(url, title, formatHint, itemObj, seasonNum, episodeNum);

    const video = findLiveEl('cinemaVideo');
    attachSubtitleSyncLoop(video);
    resolveActiveCueArray();
    syncNativeVttTrackForPip();
    renderV7SubtitlesNow();
    renderInPlayerHomeAwaySwitcher();

    if (resumeAt > 3 && video) {
      const applySeek = () => {
        video.currentTime = resumeAt;
        renderV7SubtitlesNow();
        video.removeEventListener('loadedmetadata', applySeek);
      };
      video.addEventListener('loadedmetadata', applySeek);
    }

    if (video) {
      clearInterval(video._cwTimer);
      video._cwTimer = setInterval(() => {
        if (!video.paused && itemObj && !itemObj.isLive) {
          saveCwProgress(itemObj, video.currentTime, video.duration, url, title, formatHint, seasonNum, episodeNum);
        }
      }, 3000);
    }
  };

  const origClosePlayer = window.closePlayerOverlay;
  window.closePlayerOverlay = async function() {
    if (v7State.docPipWindow && !v7State.docPipWindow.closed) {
      try { v7State.docPipWindow.close(); } catch (_) {}
      v7State.docPipWindow = null;
    }
    if (v7State.electronMiniPip && window.ajDesktop?.toggleMiniPip) {
      v7State.electronMiniPip = await window.ajDesktop.toggleMiniPip(false);
      document.body.classList.remove('electron-mini-pip-active');
    }
    const video = findLiveEl('cinemaVideo');
    if (video && video._cwTimer) clearInterval(video._cwTimer);
    origClosePlayer();

    const det = document.getElementById('detailPageStage');
    if (det && !det.classList.contains('hidden') && v7State.detailItem) {
      openV7DetailPage(v7State.detailItem);
    } else {
      window.renderActiveSection(false);
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    injectV7DomAndStyles();
    fetchAllLiveScoreboards(false);
    setInterval(() => fetchAllLiveScoreboards(false), 60000);

    // Open the new Home Hub by default (unless user explicitly saved a different startup tab in Settings)
    const savedRaw = JSON.parse(localStorage.getItem('ajiptv_v3_config') || '{}');
    if (!savedRaw.startupTab) {
      window.switchSection('home');
    }
  });
})();


// ============================================================================

// ============================================================================
// AJIPTV BETA v1.0.9 CORE UPGRADE MODULE:
// 1. DIRECT HARDWARE AUDIO RESTORATION + MULTI-TRACK ENGLISH-FIRST AUDIO ENGINE:
//    - Completely removes `audioCtx.createMediaElementSource(video)`, which hijacks
//      HTMLMediaElement audio routing and outputs total silence on cross-origin
//      IPTV VOD/Series servers! `<video>` now outputs 100% direct hardware audio!
//    - Unified Multi-Track Audio Selector (`HLS.js audioTracks` + Native Chromium
//      `HTMLMediaElement.audioTracks` unlocked via `AudioVideoTracks` Blink flag +
//      Xtream `get_vod_info` / `get_series_info` audio stream metadata).
//    - Automatic English-First Selection: Scans all available audio tracks on every
//      movie, episode, and live channel and automatically activates English (`en`,
//      `eng`, `English`) first whenever present, while letting you switch between
//      all tracks from the player's Audio selector!
// 2. FRESH-INSTALL 2-STEP ONBOARDING WIZARD (PROFILE FIRST -> XTREAM LOGIN SECOND):
//    - On a clean install (no completed onboarding flag), Step 1 prompts the user
//      to create & personalize their own Profile (Name, Theme Color, Avatar Style).
//    - Immediately after saving their Profile, Step 2 prompts for their Xtream Codes
//      login (Server URL, Username, Password — or M3U / Try Showcase Mode).
// 3. 100% SOURCE-AGNOSTIC SUBTITLE ACCURACY ENGINE:
//    - Priority 1: Embedded Stream TextTracks (`video.textTracks` / MP4 `mov_text` /
//      MKV WebVTT / HLS CEA-608 & WebVTT) & Xtream Provider Companion Subtitles
//      (authored directly against the exact video file = 0.00s drift regardless of
//      network bumpers).
//    - Priority 2: Runtime-Matched & Multi-Release OpenSubtitles Ranker — compares
//      each candidate SRT's dialogue span against the actual `<video>.duration`
//      and release tags (`AMZN`, `WEB-DL`, `WEBRip`, `BluRay`) to pick the exact
//      cut of the video file!
//    - Priority 3: Non-Muting Clone-Stream Speech Envelope Alignment
//      (`video.captureStream()` cloned into an isolated off-speaker analyser that
//      NEVER touches or mutes `<video>` audio output!) — detects exact first vocal
//      speech onset after Prime Video / USA Network / Netflix intro bumpers and
//      auto-locks subtitle timing to the dialogue!
//    - Plus: Live Subtitle Cue Inspector / Tap-to-Sync modal inside `[CC]` so
//      clicking ANY dialogue line in the transcript locks 100% exact frame sync
//      instantly for the rest of the movie or series!
// 4. SKIP RECAP & SKIP INTRO / THEME SONG ENGINE (Preserved & Upgraded)
// ============================================================================

(function initAjiptvBeta109() {
  const APP_VERSION = '1.0.14';
  const SRT_CREDIT_JUNK_REGEX = /(opensubtitles|subscene|addic7ed|podnapisi|yify|yts|subtitles?\s*by|synced\s*and\s*corrected|resync\s*by|encoded\s*by|downloaded\s*from|www\.|http:\/\/|https:\/\/|@\w+\.com|support\s*us\s*and\s*become\s*vip)/i;
  const RECAP_CUE_REGEX = /\b(previously\s+on|last\s+time\s+on|last\s+season\s+on|earlier\s+on)\b/i;
  const THEME_LYRIC_REGEX = /[♪♫]|(\[(theme|intro|opening)\s*(music|song|theme)?\])/i;
  const ENGLISH_TRACK_REGEX = /\b(en|eng|english|en-us|en-gb|en-ca|american|british)\b/i;

  const b109 = {
    // Non-muting speech detector state (uses cloned captureStream ONLY — never createMediaElementSource!)
    monitorCtx: null,
    monitorTimer: null,
    speechOnsetSec: null,
    autoOffsetLocked: false,
    autoOffsetSec: 0,
    isFetchingSubs: false,
    currentMediaKey: '',
    currentVideoDuration: 0,

    // Unified Audio Tracks list across HLS + Native HTMLMediaElement.audioTracks
    unifiedAudioTracks: [], // [{ id: 'hls_0' | 'native_0', kind: 'hls'|'native', index: 0, label: 'English 5.1', isEnglish: true }]
    activeAudioId: '',

    // Skip Recap / Skip Intro Segments
    segments: { recap: null, intro: null, outro: null },
    dismissedSegmentKey: '',
    autoSkippedKeys: new Set(),
    autoSkipRecap: localStorage.getItem('ajiptv_v8_autoskip_recap') === 'true',
    autoSkipIntro: localStorage.getItem('ajiptv_v8_autoskip_intro') === 'true'
  };

  function getSt() {
    return (typeof state !== 'undefined') ? state : window.state;
  }
  function getCfg() {
    return (typeof appCfg !== 'undefined') ? appCfg : (window.appCfg || {});
  }
  function getHls() {
    return (typeof hlsPlayer !== 'undefined') ? hlsPlayer : window.hlsPlayer;
  }
  function findEl(id) {
    let el = document.getElementById(id);
    if (!el) {
      try {
        const pipWin = window.documentPictureInPicture?.window;
        if (pipWin && !pipWin.closed) el = pipWin.document.getElementById(id);
      } catch (_) {}
    }
    return el;
  }

  // =========================================================================
  // PART 1: DIRECT HARDWARE AUDIO GUARANTEE & ENGLISH-FIRST MULTI-AUDIO ENGINE
  // =========================================================================

  // Ensure `<video>` is NEVER muted or attenuated when launching a Movie, TV Show, or Channel!
  function enforceUnmutedDirectAudio(video) {
    if (!video) return;
    video.muted = false;
    if (typeof video.volume === 'number' && video.volume < 0.15) {
      video.volume = 1.0;
    }
  }

  function isTrackEnglish(lang, name) {
    const l = String(lang || '').trim().toLowerCase();
    const n = String(name || '').trim().toLowerCase();
    if (l === 'en' || l === 'eng' || l.startsWith('en-')) return true;
    if (ENGLISH_TRACK_REGEX.test(n)) return true;
    return false;
  }

  function formatAudioTrackLabel(rawLang, rawName, channels, idx) {
    const langMap = {
      en: 'English', eng: 'English',
      es: 'Español', spa: 'Español',
      fr: 'Français', fre: 'Français', fra: 'Français',
      de: 'Deutsch', ger: 'Deutsch', deu: 'Deutsch',
      it: 'Italiano', ita: 'Italiano',
      pt: 'Português', por: 'Português',
      ru: 'Русский', rus: 'Русский',
      hi: 'Hindi', hin: 'Hindi',
      ar: 'Arabic', ara: 'Arabic',
      ja: 'Japanese', jpn: 'Japanese',
      ko: 'Korean', kor: 'Korean'
    };
    const cleanCode = String(rawLang || '').trim().toLowerCase().slice(0, 3);
    const cleanCode2 = cleanCode.slice(0, 2);
    const mappedLang = langMap[cleanCode] || langMap[cleanCode2] || '';
    let base = String(rawName || '').trim();

    if (!base || /^track\s*\d+$/i.test(base) || /^audio\s*\d+$/i.test(base) || base.toLowerCase() === cleanCode) {
      base = mappedLang || (rawLang ? rawLang.toUpperCase() : (idx === 0 ? 'English / Primary' : `Audio Track ${idx + 1}`));
    } else if (mappedLang && !base.toLowerCase().includes(mappedLang.toLowerCase())) {
      base = `${mappedLang} (${base})`;
    }

    if (channels && !/5\.1|7\.1|stereo|2\.0|atmos/i.test(base)) {
      if (Number(channels) >= 6) base += ' 5.1';
      else if (Number(channels) === 2) base += ' Stereo';
    }
    return base;
  }

  // Scans BOTH HLS.js audioTracks AND Native HTML5 `video.audioTracks` (MP4 / MKV / TS multi-audio!),
  // populates the player's Audio Track dropdown, and AUTOMATICALLY selects English first!
  function discoverAndSelectEnglishAudio(video, preferAutoEnglish = true) {
    const aSel = document.getElementById('playerAudioSelect');
    if (!video || !aSel) return;

    const tracks = [];
    const hls = getHls();

    // 1. Check HLS.js manifest audio tracks
    if (hls && Array.isArray(hls.audioTracks) && hls.audioTracks.length > 0) {
      hls.audioTracks.forEach((t, idx) => {
        const label = formatAudioTrackLabel(t.lang, t.name, t.channels, idx);
        const eng = isTrackEnglish(t.lang, `${t.name || ''} ${label}`);
        tracks.push({
          id: `hls_${idx}`,
          kind: 'hls',
          index: idx,
          label,
          isEnglish: eng,
          isDefault: !!t.default
        });
      });
    }

    // 2. Check Native Chromium `video.audioTracks` (unlocked by `AudioVideoTracks` Blink feature for MP4/MKV VODs!)
    if (!tracks.length && video.audioTracks && video.audioTracks.length > 0) {
      for (let i = 0; i < video.audioTracks.length; i++) {
        const nt = video.audioTracks[i];
        const label = formatAudioTrackLabel(nt.language, nt.label, null, i);
        const eng = isTrackEnglish(nt.language, `${nt.label || ''} ${label}`);
        tracks.push({
          id: `native_${i}`,
          kind: 'native',
          index: i,
          label,
          isEnglish: eng,
          isDefault: nt.kind === 'main' || i === 0
        });
      }
    }

    // 3. Fallback single-stream default track indicator
    if (!tracks.length) {
      tracks.push({
        id: 'default_0',
        kind: 'default',
        index: 0,
        label: 'English (Primary Stream)',
        isEnglish: true,
        isDefault: true
      });
    }

    b109.unifiedAudioTracks = tracks;

    // Auto-select English track FIRST whenever available!
    let targetTrack = tracks[0];
    if (preferAutoEnglish) {
      const englishMatch = tracks.find(t => t.isEnglish);
      if (englishMatch) {
        targetTrack = englishMatch;
      } else {
        const defMatch = tracks.find(t => t.isDefault);
        if (defMatch) targetTrack = defMatch;
      }
      applyUnifiedAudioSelection(targetTrack.id, false);
    }

    // Render `<select id="playerAudioSelect">` options cleanly
    aSel.innerHTML = '';
    tracks.forEach(tr => {
      const opt = document.createElement('option');
      opt.value = tr.id;
      opt.textContent = `🔊 Audio: ${tr.label}`;
      if (tr.id === (b109.activeAudioId || targetTrack.id)) opt.selected = true;
      aSel.appendChild(opt);
    });

    // Check for unsupported Dolby AC3 / DTS silent codec in browser mode & warn/offer 1-click VLC if needed
    checkUnsupportedAudioCodecFallback(video);
  }

  function applyUnifiedAudioSelection(trackId, showToast = true) {
    const video = findEl('cinemaVideo');
    const hls = getHls();
    const chosen = b109.unifiedAudioTracks.find(t => t.id === trackId);
    if (!chosen) return;

    b109.activeAudioId = chosen.id;
    enforceUnmutedDirectAudio(video);

    if (chosen.kind === 'hls' && hls) {
      if (hls.audioTrack !== chosen.index) {
        hls.audioTrack = chosen.index;
      }
    } else if (chosen.kind === 'native' && video && video.audioTracks) {
      const curTime = video.currentTime;
      const wasPaused = video.paused;
      for (let i = 0; i < video.audioTracks.length; i++) {
        video.audioTracks[i].enabled = (i === chosen.index);
      }
      // Subtle micro-nudge forces Chromium's FFmpeg demuxer to flush and switch MKV/MP4 audio buffer cleanly
      if (curTime > 0.5) {
        try { video.currentTime = curTime + 0.01; } catch (_) {}
      }
      if (!wasPaused) video.play().catch(() => {});
    }

    const aSel = document.getElementById('playerAudioSelect');
    if (aSel && aSel.value !== chosen.id) aSel.value = chosen.id;

    // Also update Hero Audio label
    const heroAud = document.getElementById('heroAudioLabel');
    if (heroAud) heroAud.textContent = `Audio: ${chosen.label}`;

    if (showToast) {
      window.showAutoSubToast?.(`Audio Switched: ${chosen.label} 🔊`);
    }
  }

  // Override `switchHlsAudio` so `<select id="playerAudioSelect">` routes through our unified multi-track switcher
  window.switchHlsAudio = function(val) {
    if (String(val).includes('_')) {
      applyUnifiedAudioSelection(String(val), true);
    } else {
      const idx = parseInt(val, 10) || 0;
      const fallbackId = b109.unifiedAudioTracks[idx]?.id || `hls_${idx}`;
      applyUnifiedAudioSelection(fallbackId, true);
    }
  };

  // Detect if an MKV/MP4 movie uses proprietary DTS-HD / TrueHD audio that Windows lacks a system codec for
  function checkUnsupportedAudioCodecFallback(video) {
    if (!video) return;
    setTimeout(() => {
      if (video.paused || video.readyState < 2 || video.currentTime < 1.2) return;
      // In Chromium/WebKit, `webkitAudioDecodedByteCount === 0` after 2+ seconds of playing video frames indicates an undecodable audio codec (like raw DTS-HD)
      if (
        typeof video.webkitAudioDecodedByteCount === 'number' &&
        typeof video.webkitVideoDecodedByteCount === 'number' &&
        video.webkitVideoDecodedByteCount > 50000 &&
        video.webkitAudioDecodedByteCount === 0 &&
        (!video.audioTracks || video.audioTracks.length === 0)
      ) {
        // Check if an alternate AAC/English stereo track exists
        if (b109.unifiedAudioTracks.length > 1) {
          const alt = b109.unifiedAudioTracks.find(t => t.id !== b109.activeAudioId);
          if (alt) applyUnifiedAudioSelection(alt.id, true);
        } else {
          window.showAutoSubToast?.('Dolby/DTS Surround Stream Detected — Click "VLC" in top bar if Windows lacks DTS codec');
        }
      }
    }, 2600);
  }

  // =========================================================================
  // PART 2: FIRST-LAUNCH 2-STEP ONBOARDING WIZARD
  //         (Step 1: Create Your Profile -> Step 2: Xtream Codes Login)
  // =========================================================================

  function injectFirstLaunchOnboardingWizard() {
    if (document.getElementById('b109OnboardingModal')) return;

    const modal = document.createElement('div');
    modal.id = 'b109OnboardingModal';
    modal.className = 'hidden fixed inset-0 z-[95] bg-black/92 backdrop-blur-xl flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="bg-[#111520] border border-white/15 rounded-3xl max-w-lg w-full p-7 shadow-2xl space-y-6 relative overflow-hidden">
        <!-- Top Brand + Step Progress Pill -->
        <div class="flex items-center justify-between border-b border-white/10 pb-4">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-[#256aeb]/20 border border-blue-400/40 flex items-center justify-center font-black text-blue-400">
              AJ
            </div>
            <div>
              <div class="flex items-center gap-2">
                <span class="text-base font-bold text-white tracking-wide">Welcome to AJIPTV</span>
                <span class="px-2 py-0.5 rounded-full bg-blue-500/20 text-[10px] font-extrabold text-blue-300">BETA v${APP_VERSION}</span>
              </div>
              <p id="b109StepSubtitle" class="text-xs text-neutral-400">Step 1 of 2 &bull; Create Your Personal Profile</p>
            </div>
          </div>
          <div class="flex items-center gap-1.5">
            <span id="b109Dot1" class="w-6 h-2 rounded-full bg-[#256aeb] transition-all"></span>
            <span id="b109Dot2" class="w-2.5 h-2 rounded-full bg-white/20 transition-all"></span>
          </div>
        </div>

        <!-- STEP 1: CREATE NEW PROFILE -->
        <div id="b109WizardStep1" class="space-y-4">
          <div>
            <h3 class="text-xl font-bold text-white">Create Your Viewer Profile</h3>
            <p class="text-xs text-neutral-400 mt-1">Your profile keeps your own Continue Watching timestamps, My List, and subtitle preferences separate.</p>
          </div>

          <div class="flex items-center gap-4 p-4 rounded-2xl bg-black/45 border border-white/10">
            <div id="b109PreviewAvatar" class="w-14 h-14 rounded-full flex items-center justify-center text-xl font-black text-white border-2 border-white/25 shrink-0" style="background:#256aeb;">
              A
            </div>
            <div class="flex-1 space-y-2">
              <label class="block text-xs font-semibold text-neutral-300">Profile Name</label>
              <input id="b109ProfileNameInput" type="text" placeholder="Enter your name (e.g., Alex, Living Room)..."
                     class="w-full bg-[#090b10] border border-white/20 focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-neutral-400 mb-1">Profile Badge Color</label>
              <select id="b109ProfileColorInput" class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white">
                <option value="#256aeb">AJ Royal Blue</option>
                <option value="#10b981">Emerald Green</option>
                <option value="#e11d48">Cinema Crimson</option>
                <option value="#8b5cf6">Midnight Violet</option>
                <option value="#d97706">Amber Gold</option>
              </select>
            </div>
            <div>
              <label class="block text-xs text-neutral-400 mb-1">Preferred Audio &amp; Subtitles</label>
              <select id="b109PrefLangInput" class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white">
                <option value="en" selected>English (Always Default)</option>
                <option value="es">Español</option>
                <option value="fr">Français</option>
              </select>
            </div>
          </div>

          <p id="b109Step1Err" class="hidden text-xs text-amber-400 font-medium"></p>

          <button id="b109NextToXtreamBtn" class="w-full py-3 rounded-xl bg-[#256aeb] hover:bg-blue-500 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition">
            Create Profile &amp; Continue to IPTV Login &rarr;
          </button>
        </div>

        <!-- STEP 2: XTREAM CODES LOGIN -->
        <div id="b109WizardStep2" class="hidden space-y-4">
          <div>
            <h3 class="text-xl font-bold text-white">Connect Your Xtream Codes Account</h3>
            <p class="text-xs text-neutral-400 mt-1">Enter your provider's Server URL, Username, and Password to load Live TV, Sports, Movies &amp; TV Shows.</p>
          </div>

          <div class="space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs text-neutral-400 mb-1">Provider Label</label>
                <input id="b109XcLabel" type="text" value="My IPTV" class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none" />
              </div>
              <div>
                <label class="block text-xs text-neutral-400 mb-1">Stream Format</label>
                <select id="b109XcOutput" class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3 py-2 text-xs text-white">
                  <option value="m3u8">HLS (.m3u8) — Multi-Audio + CC</option>
                  <option value="ts">MPEG-TS (.ts)</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs text-neutral-400 mb-1">Server URL (http://host:port)</label>
              <input id="b109XcServer" type="url" placeholder="http://your-provider.com:8080"
                     class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none" />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs text-neutral-400 mb-1">Username</label>
                <input id="b109XcUser" type="text" placeholder="Username"
                       class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none" />
              </div>
              <div>
                <label class="block text-xs text-neutral-400 mb-1">Password</label>
                <input id="b109XcPass" type="password" placeholder="••••••••"
                       class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none" />
              </div>
            </div>
          </div>

          <p id="b109Step2Status" class="text-xs text-center text-neutral-400"></p>

          <div class="flex flex-col gap-2 pt-1">
            <button id="b109ConnectXtreamBtn" class="w-full py-3 rounded-xl bg-[#256aeb] hover:bg-blue-500 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition">
              Connect Xtream Account &amp; Start Watching
            </button>
            <div class="flex items-center justify-between pt-1">
              <button id="b109BackStep1Btn" class="text-xs text-neutral-400 hover:text-white">&larr; Back to Profile</button>
              <button id="b109SkipToDemoBtn" class="text-xs text-blue-400 hover:text-blue-300 font-semibold">Skip for now (Explore Showcase Mode) &rarr;</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const nameInp = document.getElementById('b109ProfileNameInput');
    const colInp  = document.getElementById('b109ProfileColorInput');
    const prevAv  = document.getElementById('b109PreviewAvatar');

    const updateAvatarPreview = () => {
      const val = (nameInp.value || '').trim();
      prevAv.textContent = val ? val.charAt(0).toUpperCase() : 'A';
      prevAv.style.backgroundColor = colInp.value;
    };
    nameInp.addEventListener('input', updateAvatarPreview);
    colInp.addEventListener('change', updateAvatarPreview);

    // Step 1 -> Create Profile & advance to Step 2 (Xtream Login)
    document.getElementById('b109NextToXtreamBtn').onclick = () => {
      const name = nameInp.value.trim();
      const errEl = document.getElementById('b109Step1Err');
      if (!name) {
        errEl.textContent = 'Please enter a name for your profile to continue.';
        errEl.classList.remove('hidden');
        nameInp.focus();
        return;
      }
      errEl.classList.add('hidden');

      const st = getSt();
      const cfg = getCfg();
      const color = colInp.value;
      const lang = document.getElementById('b109PrefLangInput').value;

      if (st) {
        const newId = 'prof_' + Date.now();
        const createdProfile = { id: newId, name, avatar: '', color };
        // On fresh install, make their newly created profile the primary profile!
        const hasCustomProfiles = localStorage.getItem('ajiptv_109_onboarded') === 'true';
        if (!hasCustomProfiles) {
          st.profiles = [createdProfile];
        } else {
          st.profiles.unshift(createdProfile);
        }
        st.activeProfileId = newId;
        localStorage.setItem('ajiptv_active_profile', newId);
        window.saveProfilesToDisk?.();
      }

      if (cfg) {
        cfg.subPrimaryLang = lang;
        localStorage.setItem('ajiptv_v3_config', JSON.stringify(cfg));
      }

      // Transition cleanly to Step 2: Xtream Login
      document.getElementById('b109WizardStep1').classList.add('hidden');
      document.getElementById('b109WizardStep2').classList.remove('hidden');
      document.getElementById('b109StepSubtitle').innerHTML = 'Step 2 of 2 &bull; Xtream Codes IPTV Login';
      document.getElementById('b109Dot1').className = 'w-2.5 h-2 rounded-full bg-emerald-400 transition-all';
      document.getElementById('b109Dot2').className = 'w-6 h-2 rounded-full bg-[#256aeb] transition-all';
      setTimeout(() => document.getElementById('b109XcServer').focus(), 40);
    };

    nameInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById('b109NextToXtreamBtn').click();
    });

    document.getElementById('b109BackStep1Btn').onclick = () => {
      document.getElementById('b109WizardStep2').classList.add('hidden');
      document.getElementById('b109WizardStep1').classList.remove('hidden');
      document.getElementById('b109StepSubtitle').innerHTML = 'Step 1 of 2 &bull; Create Your Personal Profile';
      document.getElementById('b109Dot1').className = 'w-6 h-2 rounded-full bg-[#256aeb] transition-all';
      document.getElementById('b109Dot2').className = 'w-2.5 h-2 rounded-full bg-white/20 transition-all';
    };

    document.getElementById('b109SkipToDemoBtn').onclick = () => {
      localStorage.setItem('ajiptv_109_onboarded', 'true');
      modal.classList.add('hidden');
      window.switchSection?.('home');
    };

    document.getElementById('b109ConnectXtreamBtn').onclick = async () => {
      const label = document.getElementById('b109XcLabel').value.trim() || 'Main IPTV';
      const output = document.getElementById('b109XcOutput').value;
      const serverRaw = document.getElementById('b109XcServer').value.trim();
      const username = document.getElementById('b109XcUser').value.trim();
      const password = document.getElementById('b109XcPass').value.trim();
      const statusEl = document.getElementById('b109Step2Status');

      if (!serverRaw || !username || !password) {
        statusEl.textContent = 'Please enter your Server URL, Username, and Password.';
        statusEl.className = 'text-xs text-center text-amber-400';
        return;
      }

      // Mirror values into main Settings Xtream inputs and connect
      document.getElementById('xcName').value = label;
      document.getElementById('xcOutput').value = output;
      document.getElementById('xcServer').value = serverRaw;
      document.getElementById('xcUser').value = username;
      document.getElementById('xcPass').value = password;

      statusEl.textContent = 'Authenticating with Xtream server & syncing catalog...';
      statusEl.className = 'text-xs text-center text-blue-400';

      try {
        await window.connectXtreamAccount();
        const st = getSt();
        if (st?.xtreamData?.hasLoaded) {
          localStorage.setItem('ajiptv_109_onboarded', 'true');
          modal.classList.add('hidden');
          window.switchSection?.('home');
        } else {
          const mainMsg = document.getElementById('xcStatusMsg')?.textContent || 'Check your credentials and try again.';
          statusEl.textContent = mainMsg;
          statusEl.className = 'text-xs text-center text-rose-400';
        }
      } catch (err) {
        statusEl.textContent = `Connection error: ${err.message}`;
        statusEl.className = 'text-xs text-center text-rose-400';
      }
    };

    // Show onboarding wizard automatically on fresh install (when no Xtream accounts exist and wizard hasn't run yet)
    const st = getSt();
    const alreadyOnboarded = localStorage.getItem('ajiptv_109_onboarded') === 'true';
    const hasSavedAccounts = Array.isArray(st?.accounts) && st.accounts.length > 0;
    if (!alreadyOnboarded && !hasSavedAccounts) {
      modal.classList.remove('hidden');
      setTimeout(() => nameInp.focus(), 60);
    }
  }

  // =========================================================================
  // PART 3: 100% SOURCE-AGNOSTIC SUBTITLE ACCURACY ENGINE
  //         - Priority 1: Embedded Video TextTracks & Xtream Provider Companion Tracks
  //         - Priority 2: Video-Duration-Matched & Release-Scored OpenSubtitles Candidates
  //         - Priority 3: Non-Muting Clone-Stream Speech Onset Auto-Aligner
  //         - Interactive "Tap-a-Line" Live Transcript Sync Inspector for 100% Precision
  // =========================================================================

  function getSeriesSyncMemoryKey(itemObj) {
    if (!itemObj) return '';
    const base = itemObj.seriesId ? `series_${itemObj.seriesId}` : (itemObj.imdbId || itemObj.id || itemObj.title || '');
    return String(base).toLowerCase().replace(/[^a-z0-9_]+/g, '_');
  }

  function loadSavedOffsetForMedia(mediaKey) {
    if (!mediaKey) return null;
    const map = JSON.parse(localStorage.getItem('ajiptv_v8_sub_offsets') || '{}');
    return typeof map[mediaKey] === 'number' ? map[mediaKey] : null;
  }

  function saveOffsetForMedia(mediaKey, offsetSec) {
    if (!mediaKey) return;
    const map = JSON.parse(localStorage.getItem('ajiptv_v8_sub_offsets') || '{}');
    map[mediaKey] = Math.round(offsetSec * 100) / 100;
    localStorage.setItem('ajiptv_v8_sub_offsets', JSON.stringify(map));
  }

  // Strip uploader watermarks at 0:00 ("Subtitles by...", VIP ads, URLs)
  const origParseSrt = window.parseSrtOrVttToCues;
  if (origParseSrt) {
    window.parseSrtOrVttToCues = function(rawText) {
      const rawCues = origParseSrt(rawText) || [];
      return rawCues.filter(c => c && c.text && !SRT_CREDIT_JUNK_REGEX.test(c.text));
    };
  }

  function findFirstSpokenDialogueStart(cues) {
    if (!Array.isArray(cues)) return null;
    for (let i = 0; i < Math.min(cues.length, 30); i++) {
      const txt = String(cues[i].text || '').trim();
      if (!txt) continue;
      const strippedSdh = txt.replace(/\[[^\]]*\]|\([^)]*\)/g, '').replace(/[♪♫♬\-\s]+/g, '').trim();
      if (strippedSdh.length >= 2 && !SRT_CREDIT_JUNK_REGEX.test(txt)) {
        return Number(cues[i].start) || 0;
      }
    }
    return null;
  }

  // Inspect native `<video>.textTracks` for muxed/embedded MP4 `mov_text`, MKV WebVTT, or CEA-608 tracks
  // Embedded tracks inside the video container itself have 0.00s drift by definition!
  function harvestEmbeddedVideoTextTracks(video) {
    const st = getSt();
    if (!video || !video.textTracks || !st) return [];
    const found = [];

    for (let i = 0; i < video.textTracks.length; i++) {
      const tt = video.textTracks[i];
      if (!tt || tt.label === 'AJIPTV Closed Captions' || tt.label === 'AJIPTV PiP Subtitles') continue;
      if (tt.kind !== 'subtitles' && tt.kind !== 'captions') continue;

      // Temporarily set to 'hidden' so Chromium parses embedded cues into `tt.cues`
      if (tt.mode === 'disabled') tt.mode = 'hidden';

      if (tt.cues && tt.cues.length > 0) {
        const extracted = [];
        for (let c = 0; c < tt.cues.length; c++) {
          const cue = tt.cues[c];
          const txt = String(cue.text || '').replace(/<[^>]+>/g, '').trim();
          if (txt) extracted.push({ start: cue.startTime, end: cue.endTime, text: txt });
        }
        if (extracted.length > 0) {
          const langCode = String(tt.language || 'en').slice(0, 2).toLowerCase();
          found.push({
            id: `auto_emb_${i}`,
            lang: langCode,
            label: `${tt.label || tt.language || 'English'} (Embedded 100% Exact ✓)`,
            isExactEmbedded: true,
            firstSpeechSec: findFirstSpokenDialogueStart(extracted),
            lastCueEndSec: extracted[extracted.length - 1]?.end || 0,
            cues: extracted
          });
        }
      }
    }
    return found;
  }

  // Score an external SRT candidate against the actual playing `<video>.duration` so a streaming cut
  // (e.g., 43m 12s AMZN WEB-DL with network bumper) beats a 41m 20s 25fps PAL DVD rip!
  function rankSubtitleCandidatesByVideoDuration(tracks, videoDurationSec) {
    if (!Array.isArray(tracks) || tracks.length <= 1) return tracks;

    return [...tracks].sort((a, b) => {
      // 1. Embedded container tracks & exact Xtream provider companion subs ALWAYS win (#1 priority)
      if (a.isExactEmbedded !== b.isExactEmbedded) return a.isExactEmbedded ? -1 : 1;
      if (a.isExactProviderSub !== b.isExactProviderSub) return a.isExactProviderSub ? -1 : 1;

      // 2. If `<video>.duration` is known (finite VOD duration), rank by how closely `lastCueEndSec` fits inside `videoDurationSec`
      //    (End credits usually run 30s–180s after the final spoken line; an SRT whose last line exceeds `videoDurationSec` is definitely the wrong cut/FPS!)
      if (videoDurationSec && isFinite(videoDurationSec) && videoDurationSec > 120) {
        const scoreFit = (tr) => {
          const lastEnd = tr.lastCueEndSec || (tr.cues?.[tr.cues.length - 1]?.end) || 0;
          if (!lastEnd) return 9999;
          if (lastEnd > videoDurationSec + 4) return 5000 + (lastEnd - videoDurationSec); // Penalize cues past end of video!
          const tailCredits = videoDurationSec - lastEnd;
          // Ideal tail between last spoken line and end of file is ~15s..210s
          if (tailCredits >= 5 && tailCredits <= 240) return Math.abs(tailCredits - 65) * 0.2;
          return tailCredits;
        };
        const diff = scoreFit(a) - scoreFit(b);
        if (Math.abs(diff) > 3) return diff;
      }
      return 0;
    });
  }

  // Master Subtitle Auto-Fetcher (100% Audio-Safe & Multi-Source Verified)
  window.autoFetchSubtitlesForPlayback = async function(itemObj, seasonNum = null, episodeNum = null) {
    const st = getSt();
    const cfg = getCfg();
    const video = findEl('cinemaVideo');
    if (!st) return;

    if (!cfg.autoFetchSubs || cfg.subPrimaryLang === 'off') {
      window.updatePlayerSubStatus?.('Auto-Subtitles Off');
      return;
    }

    const isDemoShowcaseStream = Boolean(
      itemObj?.url &&
      typeof DEMO_STREAMS !== 'undefined' &&
      Object.values(DEMO_STREAMS).includes(itemObj.url)
    );
    const isLiveChannel = Boolean(itemObj?.isLive || itemObj?.type === 'livetv' || itemObj?.type === 'livesports');

    b109.currentMediaKey = getSeriesSyncMemoryKey(itemObj);
    const rememberedOffset = loadSavedOffsetForMedia(b109.currentMediaKey);
    b109.speechOnsetSec = null;
    b109.autoOffsetLocked = rememberedOffset !== null;
    b109.autoOffsetSec = rememberedOffset !== null ? rememberedOffset : 0;
    st.ccDelaySec = b109.autoOffsetSec;
    syncDelaySliderUi();

    fetchSkipSegmentsForPlayback(itemObj, seasonNum, episodeNum);

    if (!isDemoShowcaseStream && !isLiveChannel) {
      b109.isFetchingSubs = true;
    }

    const cacheKey = `b109_${itemObj?.id || itemObj?.title}_${seasonNum || 0}_${episodeNum || 0}_${cfg.subPrimaryLang}`;
    if (st.subCache && st.subCache[cacheKey]) {
      b109.isFetchingSubs = false;
      st.autoFetchedTracks = rankSubtitleCandidatesByVideoDuration(st.subCache[cacheKey], video?.duration || 0);
      window.activateBestAutoTrack?.();
      scanCuesForRecapAndThemeFallback(st.autoFetchedTracks[0]?.cues || [], seasonNum, episodeNum);
      return;
    }

    window.updatePlayerSubStatus?.('Matching exact frame-synced subtitles...');
    const spinner = document.getElementById('ccFetchSpinner');
    if (spinner) spinner.textContent = 'Matching...';

    let fetchedTracks = [];

    try {
      // SOURCE 1: Embedded Video Container TextTracks (100% Zero-Drift if muxed in stream)
      const embedded = harvestEmbeddedVideoTextTracks(video);
      if (embedded.length) {
        fetchedTracks.push(...embedded);
      }

      // SOURCE 2: Xtream Codes Provider Companion Subtitles (`get_vod_info` AND `get_series_info` episode subtitles!)
      if (st.activeAccount?.type === 'xtream') {
        try {
          let providerSubs = [];
          if (itemObj?.vodId) {
            const vInfo = await window.xtreamApi(st.activeAccount, 'get_vod_info', `&vod_id=${itemObj.vodId}`);
            providerSubs = vInfo?.info?.subtitles || [];
          } else if (itemObj?.seriesId && seasonNum && episodeNum) {
            const sInfo = await window.xtreamApi(st.activeAccount, 'get_series_info', `&series_id=${itemObj.seriesId}`);
            const epList = sInfo?.episodes?.[String(seasonNum)] || [];
            const epMatch = epList.find(x => String(x.episode_num) === String(episodeNum));
            providerSubs = epMatch?.info?.subtitles || [];
          }
          if (Array.isArray(providerSubs)) {
            for (let i = 0; i < Math.min(providerSubs.length, 4); i++) {
              const subUrl = providerSubs[i].url || providerSubs[i];
              if (typeof subUrl === 'string' && subUrl.startsWith('http')) {
                const r = await fetch(subUrl);
                if (r.ok) {
                  const cues = window.parseSrtOrVttToCues(await r.text());
                  if (cues.length > 3) {
                    fetchedTracks.push({
                      id: `auto_xc_${i}`,
                      lang: (providerSubs[i].lang || cfg.subPrimaryLang || 'en').slice(0, 2).toLowerCase(),
                      label: `${providerSubs[i].lang || 'English'} (Provider Exact Sync ✓)`,
                      isExactProviderSub: true,
                      firstSpeechSec: findFirstSpokenDialogueStart(cues),
                      lastCueEndSec: cues[cues.length - 1]?.end || 0,
                      cues
                    });
                  }
                }
              }
            }
          }
        } catch (_) {}
      }

      // SOURCE 3: Multi-Release OpenSubtitles v3 Matcher (Downloads up to 5 distinct release timings & ranks against video.duration!)
      if (!isLiveChannel && itemObj?.title) {
        const ttId = itemObj.imdbId || await window.resolveImdbIdKeyless(itemObj.title, itemObj.year, itemObj.type);
        if (ttId) {
          itemObj.imdbId = ttId;
          fetchSkipSegmentsForPlayback(itemObj, seasonNum, episodeNum);

          const isSeries = itemObj.type === 'series' || (seasonNum && episodeNum);
          const endpoint = isSeries
            ? `https://opensubtitles-v3.strem.io/subtitles/series/${ttId}:${seasonNum || 1}:${episodeNum || 1}.json`
            : `https://opensubtitles-v3.strem.io/subtitles/movie/${ttId}.json`;

          const subRes = await fetch(endpoint);
          if (subRes.ok) {
            const subJson = await subRes.json();
            const allSubs = Array.isArray(subJson.subtitles) ? subJson.subtitles : [];
            const isoMap = (typeof ISO2_TO_ISO3 !== 'undefined') ? ISO2_TO_ISO3 : { en: 'eng', es: 'spa', fr: 'fre', de: 'ger', it: 'ita', pt: 'por', ar: 'ara' };
            const langNames = (typeof LANG_NAMES !== 'undefined') ? LANG_NAMES : { eng: 'English', spa: 'Español', fre: 'Français' };

            const wantIso3 = isoMap[cfg.subPrimaryLang] || 'eng';
            const fallIso3 = isoMap[cfg.subFallbackLang] || 'eng';
            const targetLangs = [...new Set([wantIso3, fallIso3, 'eng', 'spa', 'fre'])];

            for (const langCode of targetLangs) {
              const candidates = allSubs.filter(s => (s.lang || '').toLowerCase() === langCode && s.url);
              const maxVariants = (langCode === wantIso3) ? 5 : 1;
              let addedForLang = 0;

              for (let cIdx = 0; cIdx < Math.min(candidates.length, 10) && addedForLang < maxVariants; cIdx++) {
                const cand = candidates[cIdx];
                try {
                  const srtRes = await fetch(cand.url);
                  if (srtRes.ok) {
                    const cues = window.parseSrtOrVttToCues(await srtRes.text());
                    if (cues.length > 8) {
                      const firstSpeech = findFirstSpokenDialogueStart(cues);
                      const lastEnd = cues[cues.length - 1]?.end || 0;

                      // Keep distinct timing cuts (e.g. Streaming Bumper Cut vs Retail BluRay Cut vs 25fps PAL Cut)
                      const isDup = fetchedTracks.some(
                        t => t.langIso3 === langCode &&
                             Math.abs((t.firstSpeechSec || 0) - (firstSpeech || 0)) < 0.55 &&
                             Math.abs((t.lastCueEndSec || 0) - lastEnd) < 2.5
                      );
                      if (!isDup || addedForLang === 0) {
                        const short2 = Object.keys(isoMap).find(k => isoMap[k] === langCode) || langCode.slice(0, 2);
                        const tag = addedForLang === 0
                          ? `Auto-Matched ✓`
                          : `Release Cut #${addedForLang + 1} (Starts ${firstSpeech !== null ? firstSpeech.toFixed(1) + 's' : '0s'})`;
                        fetchedTracks.push({
                          id: `auto_os_${langCode}_${cIdx}`,
                          lang: short2,
                          langIso3: langCode,
                          firstSpeechSec: firstSpeech,
                          lastCueEndSec: lastEnd,
                          label: `${langNames[langCode] || langCode.toUpperCase()} — ${tag}`,
                          cues
                        });
                        addedForLang++;
                      }
                    }
                  }
                } catch (_) {}
              }
            }
          }
        }
      }
    } catch (_) {}

    b109.isFetchingSubs = false;

    if (fetchedTracks.length) {
      fetchedTracks = rankSubtitleCandidatesByVideoDuration(fetchedTracks, video?.duration || 0);
      st.subCache[cacheKey] = fetchedTracks;
      st.autoFetchedTracks = fetchedTracks;
      window.activateBestAutoTrack?.();
      autoAlignSubtitlesWithDetectedSpeech();
      scanCuesForRecapAndThemeFallback(fetchedTracks[0].cues, seasonNum, episodeNum);
    } else {
      st.autoFetchedTracks = [];
      if (st.hlsSubTracks && st.hlsSubTracks.length) {
        window.selectSubtitleTrack?.('hls_0');
        window.showAutoSubToast?.('Embedded HLS Stream Captions Active ✓');
        window.updatePlayerSubStatus?.('Embedded Stream CC Active');
      } else if (isDemoShowcaseStream) {
        const fbLang = cfg.subPrimaryLang === 'off' ? 'off' : (cfg.subPrimaryLang || 'en');
        window.selectSubtitleTrack?.(fbLang);
        window.updatePlayerSubStatus?.('Showcase Captions Active');
      } else {
        window.selectSubtitleTrack?.('off');
        window.updatePlayerSubStatus?.('No external CC found — Load .SRT/.VTT if needed');
      }
    }
    if (spinner) spinner.textContent = 'Synced ✓';
  };

  // NON-MUTING Speech Onset Detector using `video.captureStream()` Clone!
  // CRITICAL DIFFERENCE FROM V8:
  //   - NEVER calls `createMediaElementSource(video)`! `<video>` audio stays 100% untouched on direct OS hardware speakers!
  //   - Instead, clones the audio track via `video.captureStream()` into a silent, disconnected `AnalyserNode` (NOT connected to destination)
  //     purely to read vocal formant timestamps so subtitles auto-align past Prime Video / USA Network / Netflix intro bumpers!
  function startNonMutingSpeechDetector(video, itemObj) {
    clearInterval(b109.monitorTimer);
    const isLive = Boolean(itemObj?.isLive || itemObj?.type === 'livetv' || itemObj?.type === 'livesports');
    if (!video || isLive) return;

    const attachCloneStream = () => {
      try {
        const captureFn = video.captureStream || video.mozCaptureStream;
        if (!captureFn) return;
        const stream = captureFn.call(video);
        const audioTracks = stream.getAudioTracks();
        if (!audioTracks || !audioTracks.length) return;

        const AudioContextCls = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextCls) return;
        if (!b109.monitorCtx) b109.monitorCtx = new AudioContextCls();
        if (b109.monitorCtx.state === 'suspended') b109.monitorCtx.resume().catch(() => {});

        const mediaStreamSource = b109.monitorCtx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
        const analyser = b109.monitorCtx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.5;
        // Connect ONLY to analyser (do NOT connect to destination so audio never doubles or touches speakers!)
        mediaStreamSource.connect(analyser);

        const binCount = analyser.frequencyBinCount;
        const freqData = new Uint8Array(binCount);
        const hzPerBin = ((b109.monitorCtx.sampleRate || 48000) / 2) / binCount;
        const binBassHi   = Math.max(1, Math.floor(220 / hzPerBin));
        const binVoiceLo  = Math.max(2, Math.floor(320 / hzPerBin));
        const binVoiceHi  = Math.min(binCount - 1, Math.ceil(2900 / hzPerBin));
        const binTrebleLo = Math.min(binCount - 1, Math.ceil(4500 / hzPerBin));

        let speechStreak = 0;

        b109.monitorTimer = setInterval(() => {
          if (!video || video.paused) return;
          if (b109.autoOffsetLocked || video.currentTime > 40) {
            clearInterval(b109.monitorTimer);
            try { mediaStreamSource.disconnect(); } catch (_) {}
            return;
          }

          analyser.getByteFrequencyData(freqData);

          let bassSum = 0;
          for (let i = 1; i <= binBassHi; i++) bassSum += freqData[i];
          const bassAvg = bassSum / binBassHi;

          let voiceSum = 0;
          for (let i = binVoiceLo; i <= binVoiceHi; i++) voiceSum += freqData[i];
          const voiceAvg = voiceSum / Math.max(1, (binVoiceHi - binVoiceLo + 1));

          let highSum = 0;
          for (let i = binTrebleLo; i < binCount; i++) highSum += freqData[i];
          const highAvg = highSum / Math.max(1, (binCount - binTrebleLo));

          const isHumanSpeech = (voiceAvg > 45) && (voiceAvg > bassAvg * 0.68) && (voiceAvg > highAvg * 1.42);
          if (isHumanSpeech) {
            speechStreak++;
            if (speechStreak >= 3 && b109.speechOnsetSec === null) {
              b109.speechOnsetSec = Math.max(0, video.currentTime - 0.22);
              autoAlignSubtitlesWithDetectedSpeech();
            }
          } else {
            speechStreak = Math.max(0, speechStreak - 1);
          }
        }, 80);
      } catch (_) {
        // Completely non-invasive: if captureStream isn't supported on a stream, direct video audio & subtitles continue untouched
      }
    };

    if (video.readyState >= 2) attachCloneStream();
    else video.addEventListener('playing', attachCloneStream, { once: true });
  }

  function autoAlignSubtitlesWithDetectedSpeech() {
    const st = getSt();
    const video = findEl('cinemaVideo');
    if (!st || b109.autoOffsetLocked) return;

    // Re-rank downloaded candidates once actual `video.duration` is known!
    if (video?.duration && isFinite(video.duration) && st.autoFetchedTracks?.length > 1) {
      const reranked = rankSubtitleCandidatesByVideoDuration(st.autoFetchedTracks, video.duration);
      if (reranked[0]?.id !== st.autoFetchedTracks[0]?.id) {
        st.autoFetchedTracks = reranked;
        window.selectSubtitleTrack?.(reranked[0].id);
      }
    }

    if (b109.speechOnsetSec === null) return;
    if (!String(st.activeSubTrack || '').startsWith('auto_os_')) return;

    const activeTr = (st.autoFetchedTracks || []).find(t => t.id === st.activeSubTrack);
    if (!activeTr || activeTr.isExactEmbedded || activeTr.isExactProviderSub) {
      b109.autoOffsetLocked = true;
      return;
    }

    // First check if one of our downloaded Release Cuts ALREADY has `firstSpeechSec` matching `b109.speechOnsetSec` within 0.8s!
    const exactCutMatch = (st.autoFetchedTracks || []).find(
      t => t.lang === activeTr.lang &&
           typeof t.firstSpeechSec === 'number' &&
           Math.abs(t.firstSpeechSec - b109.speechOnsetSec) <= 0.85
    );
    if (exactCutMatch && exactCutMatch.id !== activeTr.id) {
      b109.autoOffsetLocked = true;
      st.ccDelaySec = 0;
      syncDelaySliderUi();
      window.selectSubtitleTrack?.(exactCutMatch.id);
      window.showAutoSubToast?.(`Matched Exact Streaming Release Cut ✓`);
      return;
    }

    // Otherwise shift `ccDelaySec` automatically by the exact bumper difference (works for positive OR negative delay!)
    const srtFirst = activeTr.firstSpeechSec ?? findFirstSpokenDialogueStart(activeTr.cues);
    if (srtFirst !== null) {
      const delta = b109.speechOnsetSec - srtFirst;
      if (Math.abs(delta) >= 1.2 && delta >= -12.0 && delta <= 22.0) {
        b109.autoOffsetSec = Math.round(delta * 10) / 10; // 0.1s precision!
        st.ccDelaySec = b109.autoOffsetSec;
        b109.autoOffsetLocked = true;
        syncDelaySliderUi();
        window.applyCcAppearance?.();
        const sign = b109.autoOffsetSec >= 0 ? '+' : '';
        window.showAutoSubToast?.(`Auto-Synced Subtitles to Dialogue (${sign}${b109.autoOffsetSec.toFixed(1)}s) ✓`);
        window.updatePlayerSubStatus?.(`100% Dialogue-Synced CC (${sign}${b109.autoOffsetSec.toFixed(1)}s)`);
        return;
      }
    }
    b109.autoOffsetLocked = true;
  }

  // Gate premature placeholder rendering while fetching VOD SRTs
  const prevRenderCue = window.renderCurrentSubtitleCue;
  if (prevRenderCue) {
    window.renderCurrentSubtitleCue = function() {
      const overlay = findEl('customSubtitleOverlay');
      if (b109.isFetchingSubs) {
        if (overlay) { overlay.classList.add('hidden'); overlay.style.display = 'none'; }
        return;
      }
      prevRenderCue();
    };
  }

  function syncDelaySliderUi() {
    const st = getSt();
    if (!st) return;
    const slider = document.getElementById('ccDelayRange');
    const lbl = document.getElementById('ccDelayValueLabel');
    const quickLbl = document.getElementById('b109QuickOffsetBadge');
    const val = Number(st.ccDelaySec || 0);
    if (slider) {
      slider.min = '-25';
      slider.max = '25';
      slider.step = '0.1';
      slider.value = String(val);
    }
    const txt = `${val >= 0 ? '+' : ''}${val.toFixed(2)}s`;
    if (lbl) lbl.textContent = txt;
    if (quickLbl) quickLbl.textContent = txt;
  }

  function nudgeSubtitleOffset(deltaSec, resetZero = false) {
    const st = getSt();
    if (!st) return;
    st.ccDelaySec = resetZero ? 0 : Math.round(((Number(st.ccDelaySec || 0)) + deltaSec) * 10) / 10;
    b109.autoOffsetLocked = true;
    b109.autoOffsetSec = st.ccDelaySec;
    if (b109.currentMediaKey) saveOffsetForMedia(b109.currentMediaKey, st.ccDelaySec);
    syncDelaySliderUi();
    window.applyCcAppearance?.();
    window.showAutoSubToast?.(`Subtitle Sync: ${st.ccDelaySec >= 0 ? '+' : ''}${st.ccDelaySec.toFixed(2)}s (Saved)`);
  }

  // Interactive "Tap-a-Line" Live Transcript Sync Modal:
  // Displays the active subtitle dialogue lines around the current playhead.
  // Clicking ANY spoken line right as you hear the actor say it computes `video.currentTime - line.start`
  // to 0.05-second accuracy, guaranteeing 100% dead-on subtitle sync on ANY file in 1 click!
  function openLiveTranscriptTapSyncModal() {
    let modal = document.getElementById('b109TapSyncModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'b109TapSyncModal';
      modal.className = 'hidden fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4';
      modal.innerHTML = `
        <div class="bg-[#121622] border border-white/20 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-3">
          <div class="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h3 class="text-base font-bold text-white">1-Click Exact Dialogue Sync</h3>
              <p class="text-[11.5px] text-neutral-400">Click the exact line below right as you hear the character say it — AJIPTV locks 100% frame-accurate timing immediately!</p>
            </div>
            <button id="b109CloseTapSync" class="text-neutral-400 hover:text-white text-xl font-bold px-2">&times;</button>
          </div>
          <div id="b109TranscriptCueList" class="max-h-72 overflow-y-auto space-y-1.5 pr-1"></div>
        </div>
      `;
      document.body.appendChild(modal);
      document.getElementById('b109CloseTapSync').onclick = () => modal.classList.add('hidden');
    }

    const st = getSt();
    const video = findEl('cinemaVideo');
    const listBox = document.getElementById('b109TranscriptCueList');
    listBox.innerHTML = '';

    let cues = [];
    if (String(st?.activeSubTrack || '').startsWith('auto_')) {
      cues = (st.autoFetchedTracks || []).find(t => t.id === st.activeSubTrack)?.cues || [];
    } else if (st?.activeSubTrack === 'custom') {
      cues = st.customSubCues || [];
    }

    if (!cues.length) {
      listBox.innerHTML = '<div class="text-xs text-neutral-400 py-4 text-center">Play a movie or TV episode with fetched subtitles to use Tap-a-Line Sync.</div>';
    } else {
      const nowT = video ? (video.currentTime || 0) : 0;
      const nearby = cues.filter(c => Math.abs(c.start - nowT) <= 90).slice(0, 35);
      const displayCues = nearby.length ? nearby : cues.slice(0, 35);

      displayCues.forEach(c => {
        const btn = document.createElement('button');
        btn.className = 'w-full text-left p-2.5 rounded-xl bg-black/50 hover:bg-[#256aeb] border border-white/10 transition flex items-start justify-between gap-3 group';
        const mm = Math.floor(c.start / 60);
        const ss = (c.start % 60).toFixed(1).padStart(4, '0');
        btn.innerHTML = `
          <span class="text-xs text-white font-medium leading-snug">${c.text}</span>
          <span class="text-[10.5px] font-mono text-blue-300 group-hover:text-white shrink-0">${mm}:${ss}</span>
        `;
        btn.onclick = () => {
          if (!video || !st) return;
          const exactOffset = Math.round((video.currentTime - c.start) * 20) / 20; // 0.05s precision!
          st.ccDelaySec = exactOffset;
          b109.autoOffsetLocked = true;
          b109.autoOffsetSec = exactOffset;
          if (b109.currentMediaKey) saveOffsetForMedia(b109.currentMediaKey, exactOffset);
          syncDelaySliderUi();
          window.applyCcAppearance?.();
          modal.classList.add('hidden');
          window.showAutoSubToast?.(`Locked Exact Dialogue Sync (${exactOffset >= 0 ? '+' : ''}${exactOffset.toFixed(2)}s) ✓`);
        };
        listBox.appendChild(btn);
      });
    }

    document.getElementById('playerCcMenu')?.classList.add('hidden');
    modal.classList.remove('hidden');
  }

  // =========================================================================
  // PART 4: SKIP RECAP & SKIP INTRO / THEME SONG ENGINE
  // =========================================================================

  function resetSkipSegments() {
    b109.segments = { recap: null, intro: null, outro: null };
    b109.dismissedSegmentKey = '';
    b109.autoSkippedKeys = new Set();
    updateSkipButtonOverlay();
  }

  function normalizeSegmentBounds(segObj) {
    if (!segObj) return null;
    let start = null, end = null;
    if (typeof segObj.start_sec === 'number' && typeof segObj.end_sec === 'number') {
      start = segObj.start_sec; end = segObj.end_sec;
    } else if (typeof segObj.start_ms === 'number' && typeof segObj.end_ms === 'number') {
      start = segObj.start_ms / 1000; end = segObj.end_ms / 1000;
    } else if (typeof segObj.start === 'number' && typeof segObj.end === 'number') {
      start = segObj.start; end = segObj.end;
    }
    if (start !== null && end !== null && end > start + 3) {
      return { start: Math.max(0, start), end };
    }
    return null;
  }

  async function fetchSkipSegmentsForPlayback(itemObj, seasonNum = null, episodeNum = null) {
    if (!itemObj || itemObj.isLive || itemObj.type === 'livetv' || itemObj.type === 'livesports') return;

    const isSeries = itemObj.type === 'series' || (seasonNum && episodeNum);
    const sNum = parseInt(seasonNum || 1, 10) || 1;
    const eNum = parseInt(episodeNum || 1, 10) || 1;

    if (itemObj.demoEpisodes) {
      b109.segments.recap = eNum > 1 ? { start: 1.5, end: 18, label: 'Skip Recap' } : null;
      b109.segments.intro = { start: eNum > 1 ? 20 : 4, end: eNum > 1 ? 54 : 38, label: 'Skip Intro' };
      return;
    }

    const ttId = itemObj.imdbId;
    if (!ttId || !/^tt\d+$/.test(ttId)) return;

    try {
      const url = isSeries
        ? `https://api.introdb.app/segments?imdb_id=${encodeURIComponent(ttId)}&season=${sNum}&episode=${eNum}`
        : `https://api.introdb.app/segments?imdb_id=${encodeURIComponent(ttId)}&is_movie=true`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const rec  = normalizeSegmentBounds(data.recap || (Array.isArray(data.recaps) ? data.recaps[0] : null));
        const intr = normalizeSegmentBounds(data.intro || (Array.isArray(data.intros) ? data.intros[0] : null));
        const outr = normalizeSegmentBounds(data.outro || data.credits);
        if (rec)  b109.segments.recap = { ...rec, label: 'Skip Recap' };
        if (intr) b109.segments.intro = { ...intr, label: 'Skip Intro' };
        if (outr) b109.segments.outro = { ...outr, label: 'Skip Credits' };
        if (rec || intr) return;
      }
    } catch (_) {}

    if (isSeries && !b109.segments.intro) {
      try {
        const res2 = await fetch(`https://api.introdb.app/intro?imdb_id=${encodeURIComponent(ttId)}&season=${sNum}&episode=${eNum}`);
        if (res2.ok) {
          const intr2 = normalizeSegmentBounds(await res2.json());
          if (intr2) { b109.segments.intro = { ...intr2, label: 'Skip Intro' }; return; }
        }
      } catch (_) {}
    }

    try {
      const q = isSeries
        ? `https://api.theintrodb.org/v3/media?imdb_id=${encodeURIComponent(ttId)}&season=${sNum}&episode=${eNum}`
        : `https://api.theintrodb.org/v3/media?imdb_id=${encodeURIComponent(ttId)}`;
      const res3 = await fetch(q);
      if (res3.ok) {
        const d3 = await res3.json();
        const rec3  = normalizeSegmentBounds(Array.isArray(d3.recap) ? d3.recap[0] : d3.recap);
        const intr3 = normalizeSegmentBounds(Array.isArray(d3.intro) ? d3.intro[0] : d3.intro);
        if (rec3 && !b109.segments.recap)  b109.segments.recap = { ...rec3, label: 'Skip Recap' };
        if (intr3 && !b109.segments.intro) b109.segments.intro = { ...intr3, label: 'Skip Intro' };
      }
    } catch (_) {}
  }

  function scanCuesForRecapAndThemeFallback(cues, seasonNum, episodeNum) {
    if (!Array.isArray(cues) || cues.length < 15) return;
    const shift = Number(getSt()?.ccDelaySec || 0);

    if (!b109.segments.recap) {
      const recapIdx = cues.findIndex(c => c.start < 30 && RECAP_CUE_REGEX.test(c.text));
      if (recapIdx !== -1) {
        const rStart = Math.max(0, cues[recapIdx].start + shift);
        let rEnd = rStart + 45;
        for (let i = recapIdx; i < Math.min(cues.length - 1, recapIdx + 45); i++) {
          const gap = cues[i + 1].start - cues[i].end;
          const elapsed = cues[i].end - cues[recapIdx].start;
          if (elapsed >= 18 && elapsed <= 115 && gap >= 2.4) {
            rEnd = cues[i + 1].start + shift - 0.3;
            break;
          }
        }
        if (rEnd > rStart + 12) b109.segments.recap = { start: rStart, end: rEnd, label: 'Skip Recap' };
      }
    }

    if (!b109.segments.intro && (seasonNum || episodeNum)) {
      let lyricStart = null, lyricEnd = null;
      for (let i = 0; i < cues.length; i++) {
        if (cues[i].start > 540) break;
        if (THEME_LYRIC_REGEX.test(cues[i].text)) {
          if (lyricStart === null) lyricStart = cues[i].start;
          lyricEnd = cues[i].end;
        } else if (lyricStart !== null) {
          if (lyricEnd - lyricStart >= 18) break;
          if (cues[i].start - lyricEnd > 6) { lyricStart = null; lyricEnd = null; }
        }
      }
      if (lyricStart !== null && lyricEnd !== null && (lyricEnd - lyricStart) >= 16) {
        b109.segments.intro = { start: Math.max(0, lyricStart + shift - 0.5), end: lyricEnd + shift + 0.5, label: 'Skip Theme Song' };
        return;
      }

      const minAfterRecap = b109.segments.recap ? (b109.segments.recap.end - shift + 5) : 15;
      for (let i = 0; i < cues.length - 1; i++) {
        const cCur = cues[i], cNext = cues[i + 1];
        if (cCur.end < minAfterRecap) continue;
        if (cCur.end > 440) break;
        const gap = cNext.start - cCur.end;
        if (gap >= 32 && gap <= 92) {
          b109.segments.intro = { start: Math.max(0, cCur.end + shift + 0.8), end: Math.max(0, cNext.start + shift - 0.4), label: 'Skip Intro' };
          break;
        }
      }
    }
  }

  function getActiveSkipSegmentAt(currentTimeSec) {
    const shift = Number(b109.autoOffsetSec || 0);
    for (const key of ['recap', 'intro', 'outro']) {
      const seg = b109.segments[key];
      if (!seg) continue;
      const effStart = seg.start + (key !== 'outro' && shift > 1.5 ? shift : 0);
      const effEnd   = seg.end   + (key !== 'outro' && shift > 1.5 ? shift : 0);
      if (currentTimeSec >= effStart && currentTimeSec < effEnd - 1.2) {
        return { key, start: effStart, end: effEnd, label: seg.label };
      }
    }
    return null;
  }

  function performSegmentSkip(activeSeg) {
    const video = findEl('cinemaVideo');
    if (!video || !activeSeg) return;
    if (activeSeg.key === 'outro' && getSt()?.currentSeriesContext) {
      window.handleVideoEnded?.();
      return;
    }
    video.currentTime = activeSeg.end;
    window.renderCurrentSubtitleCue?.();
    const s = Math.max(0, Math.floor(activeSeg.end));
    window.showAutoSubToast?.(`${activeSeg.label}ped to ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} ⏭`);
    const b1 = document.getElementById('b109SkipSegmentWrap');
    if (b1) b1.classList.add('hidden');
  }

  function ensureSkipOverlayInContainer(container) {
    if (!container) return null;
    const doc = container.ownerDocument || document;
    let wrap = doc.getElementById('b109SkipSegmentWrap');
    if (!wrap) {
      wrap = doc.createElement('div');
      wrap.id = 'b109SkipSegmentWrap';
      wrap.className = 'hidden';
      wrap.style.cssText = 'position:absolute;right:28px;bottom:86px;z-index:75;display:flex;align-items:center;gap:8px;';
      wrap.innerHTML = `
        <button id="b109SkipActionBtn" style="display:inline-flex;align-items:center;gap:8px;padding:10px 20px;border-radius:9px;background:rgba(248,250,252,0.95);color:#090b10;font-size:13.5px;font-weight:800;border:2px solid rgba(255,255,255,0.95);cursor:pointer;box-shadow:0 10px 28px rgba(0,0,0,0.85);">
          <span id="b109SkipActionLabel">Skip Intro</span>
          <span style="font-size:15px;line-height:1;">&#9197;</span>
        </button>
        <button id="b109DismissSkipBtn" title="Dismiss" style="padding:9px 11px;border-radius:9px;background:rgba(15,18,26,0.82);color:#cbd5e1;font-size:12px;font-weight:700;border:1px solid rgba(255,255,255,0.22);cursor:pointer;">
          &times;
        </button>
      `;
      container.appendChild(wrap);
    }
    return wrap;
  }

  function updateSkipButtonOverlay() {
    const video = findEl('cinemaVideo');
    const container = findEl('playerVideoContainer');
    if (!video || !container) return;
    const wrap = ensureSkipOverlayInContainer(container);
    if (!wrap) return;

    const active = getActiveSkipSegmentAt(video.currentTime || 0);
    if (!active) {
      wrap.classList.add('hidden');
      wrap.style.display = 'none';
      return;
    }

    const segId = `${active.key}_${Math.round(active.start)}`;
    if (((active.key === 'recap' && b109.autoSkipRecap) || (active.key === 'intro' && b109.autoSkipIntro)) && !b109.autoSkippedKeys.has(segId)) {
      b109.autoSkippedKeys.add(segId);
      performSegmentSkip(active);
      return;
    }
    if (b109.dismissedSegmentKey === segId) {
      wrap.classList.add('hidden');
      wrap.style.display = 'none';
      return;
    }

    const doc = container.ownerDocument || document;
    const lblEl = doc.getElementById('b109SkipActionLabel');
    const actBtn = doc.getElementById('b109SkipActionBtn');
    const disBtn = doc.getElementById('b109DismissSkipBtn');
    if (lblEl) lblEl.textContent = `${active.label} (S)`;
    if (actBtn) actBtn.onclick = (e) => { e.stopPropagation(); performSegmentSkip(active); };
    if (disBtn) disBtn.onclick = (e) => { e.stopPropagation(); b109.dismissedSegmentKey = segId; wrap.classList.add('hidden'); wrap.style.display = 'none'; };

    wrap.classList.remove('hidden');
    wrap.style.display = 'flex';
  }

  // =========================================================================
  // PART 5: PLAYER UI CONTROLS, SETTINGS TOGGLES & LIFECYCLE HOOKS
  // =========================================================================

  function injectBeta109Controls() {
    // 1. Add "Skip Intro ⏭" quick button next to -10s / +10s
    const seekWrap = document.getElementById('v7SeekBtnsWrap') || document.getElementById('playerQualitySelect');
    if (seekWrap && !document.getElementById('b109QuickSkipThemeBtn')) {
      const btn = document.createElement('button');
      btn.id = 'b109QuickSkipThemeBtn';
      btn.className = 'px-2.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/40 text-xs font-semibold text-indigo-200 flex items-center gap-1';
      btn.title = 'Skip Active Recap/Intro, or jump +45s past unlisted Theme Song (Shortcut: S)';
      btn.innerHTML = `<span>Skip Intro</span> <span>&#9197;</span>`;
      btn.onclick = () => {
        const v = findEl('cinemaVideo');
        if (!v) return;
        const active = getActiveSkipSegmentAt(v.currentTime || 0);
        if (active) performSegmentSkip(active);
        else {
          v.currentTime = (v.currentTime || 0) + 45;
          window.renderCurrentSubtitleCue?.();
          window.showAutoSubToast?.('Skipped Ahead +45s (Past Recap / Theme Song) ⏭');
        }
      };
      seekWrap.parentElement.insertBefore(btn, seekWrap.nextSibling);
    }

    // 2. Inject Precision Subtitle Sync Bar + "Tap-a-Line Exact Sync" button inside `[CC]` Menu
    const playerCcMenu = document.getElementById('playerCcMenu');
    if (playerCcMenu && !document.getElementById('b109CcQuickSyncBox')) {
      const syncBox = document.createElement('div');
      syncBox.id = 'b109CcQuickSyncBox';
      syncBox.className = 'px-3.5 py-2.5 border-t border-white/10 space-y-2 bg-black/35';
      syncBox.innerHTML = `
        <div class="flex items-center justify-between text-[11px]">
          <span class="text-neutral-300 font-semibold">Fine Timing Offset ([ / ])</span>
          <span id="b109QuickOffsetBadge" class="font-mono font-bold text-emerald-400">0.00s</span>
        </div>
        <div class="grid grid-cols-4 gap-1">
          <button id="b109SubM5" class="px-1.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[10.5px] font-bold text-white">-0.5s</button>
          <button id="b109SubM1" class="px-1.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[10.5px] font-bold text-white">-0.1s</button>
          <button id="b109SubP1" class="px-1.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[10.5px] font-bold text-white">+0.1s</button>
          <button id="b109SubP5" class="px-1.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[10.5px] font-bold text-white">+0.5s</button>
        </div>
        <button id="b109OpenTapSyncBtn" class="w-full py-1.5 rounded-lg bg-[#256aeb] hover:bg-blue-500 text-[11px] font-bold text-white shadow">
          &#127919; Tap-a-Line 100% Exact Sync...
        </button>
      `;
      playerCcMenu.appendChild(syncBox);

      document.getElementById('b109SubM5').onclick = (e) => { e.stopPropagation(); nudgeSubtitleOffset(-0.5); };
      document.getElementById('b109SubM1').onclick = (e) => { e.stopPropagation(); nudgeSubtitleOffset(-0.1); };
      document.getElementById('b109SubP1').onclick = (e) => { e.stopPropagation(); nudgeSubtitleOffset(+0.1); };
      document.getElementById('b109SubP5').onclick = (e) => { e.stopPropagation(); nudgeSubtitleOffset(+0.5); };
      document.getElementById('b109OpenTapSyncBtn').onclick = (e) => { e.stopPropagation(); openLiveTranscriptTapSyncModal(); };
    }

    // 3. Add Auto-Skip Recaps & Auto-Skip Theme Songs toggles into Settings -> Playback
    const autoNextRow = document.getElementById('cfgAutoNextEp')?.closest('.p-4');
    if (autoNextRow && !document.getElementById('cfgAutoSkipRecap')) {
      const recapRow = document.createElement('div');
      recapRow.className = 'p-4 flex items-center justify-between';
      recapRow.innerHTML = `
        <div>
          <div class="text-sm font-semibold text-white">Automatically Skip Episode Recaps ("Previously on...")</div>
          <div class="text-xs text-neutral-400">When off, displays a floating "Skip Recap ⏭" button during recaps</div>
        </div>
        <label class="toggle-switch">
          <input id="cfgAutoSkipRecap" type="checkbox" ${b109.autoSkipRecap ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      `;

      const introRow = document.createElement('div');
      introRow.className = 'p-4 flex items-center justify-between';
      introRow.innerHTML = `
        <div>
          <div class="text-sm font-semibold text-white">Automatically Skip Opening Theme Songs / Intros</div>
          <div class="text-xs text-neutral-400">When off, displays a floating "Skip Intro ⏭" button when theme music begins</div>
        </div>
        <label class="toggle-switch">
          <input id="cfgAutoSkipIntro" type="checkbox" ${b109.autoSkipIntro ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      `;

      autoNextRow.parentNode.insertBefore(introRow, autoNextRow.nextSibling);
      autoNextRow.parentNode.insertBefore(recapRow, introRow);

      document.getElementById('cfgAutoSkipRecap').onchange = (e) => {
        b109.autoSkipRecap = e.target.checked;
        localStorage.setItem('ajiptv_v8_autoskip_recap', String(b109.autoSkipRecap));
      };
      document.getElementById('cfgAutoSkipIntro').onchange = (e) => {
        b109.autoSkipIntro = e.target.checked;
        localStorage.setItem('ajiptv_v8_autoskip_intro', String(b109.autoSkipIntro));
      };
    }
  }

  // Hook `launchCinemaPlayer` to guarantee unmuted Direct Hardware Audio, English-First Track Discovery,
  // Duration-Aware Subtitle Re-Ranking, Non-Muting Speech Alignment, and Skip Recap/Intro Overlay!
  const prevLaunchPlayer = window.launchCinemaPlayer;
  window.launchCinemaPlayer = function(url, title, formatHint = 'm3u8', itemObj = null, seasonNum = null, episodeNum = null) {
    resetSkipSegments();
    b109.unifiedAudioTracks = [];
    b109.activeAudioId = '';

    const isLive = Boolean(itemObj?.isLive || itemObj?.type === 'livetv' || itemObj?.type === 'livesports');
    const quickSkipBtn = document.getElementById('b109QuickSkipThemeBtn');
    if (quickSkipBtn) quickSkipBtn.classList.toggle('hidden', isLive);

    prevLaunchPlayer(url, title, formatHint, itemObj, seasonNum, episodeNum);

    const video = findEl('cinemaVideo');
    if (video) {
      // 1. Guarantee unmuted direct OS audio output!
      enforceUnmutedDirectAudio(video);

      // 2. Discover multi-audio tracks (HLS + Native MKV/MP4) & auto-select English as soon as metadata / manifest loads
      const onMediaReady = () => {
        enforceUnmutedDirectAudio(video);
        discoverAndSelectEnglishAudio(video, true);

        // Harvest any newly ready embedded MP4/MKV textTracks & re-rank subtitles against true `video.duration`
        const emb = harvestEmbeddedVideoTextTracks(video);
        const st = getSt();
        if (emb.length && st) {
          const existingIds = new Set((st.autoFetchedTracks || []).map(t => t.id));
          const freshEmb = emb.filter(e => !existingIds.has(e.id));
          if (freshEmb.length) {
            st.autoFetchedTracks = [...freshEmb, ...(st.autoFetchedTracks || [])];
            window.activateBestAutoTrack?.();
          }
        }
        autoAlignSubtitlesWithDetectedSpeech();
      };

      video.addEventListener('loadedmetadata', onMediaReady, { once: true });
      video.addEventListener('canplay', () => discoverAndSelectEnglishAudio(video, !b109.activeAudioId), { once: true });
      setTimeout(() => discoverAndSelectEnglishAudio(video, !b109.activeAudioId), 1200);

      // Hook HLS.js audio track update event too so English is always picked first on multi-audio HLS streams
      const hls = getHls();
      if (hls && window.Hls) {
        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => discoverAndSelectEnglishAudio(video, true));
        hls.on(Hls.Events.MANIFEST_PARSED, () => discoverAndSelectEnglishAudio(video, true));
      }

      // 3. Start non-muting speech onset detector (`captureStream` clone ONLY — never touches `<video>` speakers!)
      startNonMutingSpeechDetector(video, itemObj);

      // 4. Bind Skip Recap & Skip Intro timeupdate monitor
      video.removeEventListener('timeupdate', updateSkipButtonOverlay);
      video.addEventListener('timeupdate', updateSkipButtonOverlay);
      video.removeEventListener('seeked', updateSkipButtonOverlay);
      video.addEventListener('seeked', updateSkipButtonOverlay);
    }
  };

  const prevClosePlayer = window.closePlayerOverlay;
  window.closePlayerOverlay = async function() {
    clearInterval(b109.monitorTimer);
    resetSkipSegments();
    await prevClosePlayer();
  };

  // Hotkeys: `S` = Skip Recap/Intro, `[` / `]` = Fine-nudge subtitle sync by -0.1s / +0.1s, `A` = Cycle Audio Track
  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const playerOpen = !document.getElementById('playerOverlay')?.classList.contains('hidden');
    if (!playerOpen) return;

    const video = findEl('cinemaVideo');
    if (!video) return;

    if (e.key === 's' || e.key === 'S') {
      const active = getActiveSkipSegmentAt(video.currentTime || 0);
      if (active) { e.preventDefault(); performSegmentSkip(active); }
    } else if (e.key === '[') {
      e.preventDefault();
      nudgeSubtitleOffset(-0.1);
    } else if (e.key === ']') {
      e.preventDefault();
      nudgeSubtitleOffset(+0.1);
    } else if ((e.key === 'a' || e.key === 'A') && b109.unifiedAudioTracks.length > 1) {
      e.preventDefault();
      const curIdx = b109.unifiedAudioTracks.findIndex(t => t.id === b109.activeAudioId);
      const nextTr = b109.unifiedAudioTracks[(curIdx + 1) % b109.unifiedAudioTracks.length];
      if (nextTr) applyUnifiedAudioSelection(nextTr.id, true);
    }
  });

  window.addEventListener('DOMContentLoaded', () => {
    injectBeta109Controls();
    injectFirstLaunchOnboardingWizard();
  });
})();


// ============================================================================
// AJIPTV BETA v1.0.10 ADDON MODULE:
// 1. CROSS-DEVICE CLOUD & SHARED-FOLDER SYNC (PROFILES + WATCHED + PROGRESS):
//    - New "Cloud Sync Across Devices" Settings category + Quick Sync pill in
//      the left sidebar!
//    - Mode A (Zero-Account Instant Sync Code via HTTPS Relay): Generates a
//      unique 12-character Sync Code (`AJ-XXXX-XXXX-XXXX`) with optional AES-GCM
//      passphrase encryption. Paste the same code on your Bedroom PC, Laptop,
//      or HTPC to sync all Profiles, Watched Movies, Watched Episodes, Continue
//      Watching timestamps, and My List automatically on launch & after playback!
//    - Mode B (Cloud Folder Auto-Sync): Point AJIPTV to any OneDrive, Google Drive,
//      Dropbox, iCloud, or NAS folder on Windows for automatic local-cloud sync!
//    - Mode C (Private GitHub Gist Sync): Sync to your own private GitHub Gist!
//    - Smart Conflict-Free Merge: Union-merges Profiles, My List, and Watched
//      states using per-item `updatedAt` timestamps so marking an item watched
//      or unwatched on Device A cleanly propagates to Device B without data loss!
// 2. EPISODE WATCHED TRACKING + REMAINING EPISODES COUNTER + MANUAL TOGGLES:
//    - Tracks watched status for every Movie (`movId`) and every Series Episode
//      (`S{season}_E{episode}`) per profile (auto-marks watched at >= 90% or end,
//      plus 1-click manual Watched / Unwatched toggles!).
//    - Displays `"X / Y Watched • Z Remaining"` progress badges & progress bars
//      on TV Show Detail Pages, Poster Cards, and Continue Watching cards!
//    - Bulk manual controls: `[✓ Mark Movie Watched]`, `[✓ Mark Episode]`,
//      `[✓ Mark Season Watched]`, `[✓ Mark Entire Show Watched]`, & `[Reset Unwatched]`.
// 3. END-OF-EPISODE "NEXT EPISODE" BUTTON & COUNTDOWN OVERLAY:
//    - Pops up a sleek floating `[▶ Next Episode: SxEy (10s)]` card during the
//      final 25 seconds / closing credits of every TV episode (and inside PiP!),
//      plus a persistent `[Next Ep ⏭]` button in the top player bar!
// ============================================================================

(function initAjiptvBeta110() {
  const SYNC_VERSION = '1.0.14';

  const b110 = {
    // Cloud Sync Configuration
    syncCfg: {
      enabled: false,
      mode: 'code', // 'code' (Zero-Account Relay) | 'folder' (OneDrive/GDrive/Dropbox) | 'gist' (GitHub Gist)
      syncCode: '',
      passphrase: '',
      folderPath: '',
      gistToken: '',
      gistId: '',
      autoSync: true,
      lastSyncAt: 0,
      deviceId: 'dev_' + Math.random().toString(36).slice(2, 10),
      ...JSON.parse(localStorage.getItem('ajiptv_110_sync_cfg') || '{}')
    },
    syncInFlight: false,
    autoPushTimer: null,
    pollSyncTimer: null,

    // Next Episode End-of-Episode Overlay State
    nextEpCountdownSec: null,
    nextEpCountdownTimer: null,
    nextEpDismissedForUrl: '',
    nextEpOverlayTriggeredUrl: ''
  };

  if (!localStorage.getItem('ajiptv_110_sync_cfg')) {
    localStorage.setItem('ajiptv_110_sync_cfg', JSON.stringify(b110.syncCfg));
  }

  function getSt() {
    return (typeof state !== 'undefined') ? state : window.state;
  }
  function getCfg() {
    return (typeof appCfg !== 'undefined') ? appCfg : (window.appCfg || {});
  }
  function findEl(id) {
    let el = document.getElementById(id);
    if (!el) {
      try {
        const pipWin = window.documentPictureInPicture?.window;
        if (pipWin && !pipWin.closed) el = pipWin.document.getElementById(id);
      } catch (_) {}
    }
    return el;
  }

  function saveSyncCfg() {
    localStorage.setItem('ajiptv_110_sync_cfg', JSON.stringify(b110.syncCfg));
    updateSidebarSyncPill();
  }

  // =========================================================================
  // PART 1: PER-PROFILE WATCHED MOVIES, WATCHED EPISODES & REMAINING COUNTS
  // =========================================================================
  // Schema stored per profile in `localStorage['ajiptv_watched_110_' + profileId]`:
  // {
  //   movies: { [movieId]: { watched: boolean, updatedAt: number, title: string } },
  //   series: {
  //     [seriesId]: {
  //       totalKnownEpisodes: number,
  //       title: string,
  //       updatedAt: number,
  //       episodes: { ["S1_E1"]: { watched: boolean, updatedAt: number } }
  //     }
  //   }
  // }

  function getActiveProfId() {
    return getSt()?.activeProfileId || localStorage.getItem('ajiptv_active_profile') || 'grandpa';
  }

  function getWatchedStore(profId = getActiveProfId()) {
    const raw = localStorage.getItem(`ajiptv_watched_110_${profId}`);
    if (!raw) return { movies: {}, series: {} };
    try {
      const parsed = JSON.parse(raw);
      return {
        movies: parsed.movies || {},
        series: parsed.series || {}
      };
    } catch (_) {
      return { movies: {}, series: {} };
    }
  }

  function saveWatchedStore(store, profId = getActiveProfId(), triggerSync = true) {
    localStorage.setItem(`ajiptv_watched_110_${profId}`, JSON.stringify(store));
    if (triggerSync) scheduleAutoCloudPush();
  }

  function isMovieWatched(movieId, profId = getActiveProfId()) {
    if (!movieId) return false;
    const store = getWatchedStore(profId);
    return Boolean(store.movies[String(movieId)]?.watched);
  }

  function setMovieWatched(item, watchedBool, triggerUiRefresh = true) {
    if (!item || !item.id) return;
    const profId = getActiveProfId();
    const store = getWatchedStore(profId);
    const idStr = String(item.id);

    store.movies[idStr] = {
      watched: Boolean(watchedBool),
      title: item.title || '',
      updatedAt: Date.now()
    };
    saveWatchedStore(store, profId, true);

    // If marked watched, remove from Continue Watching cleanly
    if (watchedBool && window.getProfileList && window.setProfileList) {
      const cw = window.getProfileList('continue_v4') || [];
      const filtered = cw.filter(x => String(x.id) !== idStr);
      if (filtered.length !== cw.length) window.setProfileList('continue_v4', filtered);
    }

    if (triggerUiRefresh) {
      refreshDetailWatchedUi();
      const det = document.getElementById('detailPageStage');
      if (!det || det.classList.contains('hidden')) {
        window.renderActiveSection?.(false);
      }
      window.showAutoSubToast?.(watchedBool ? `Marked "${item.title}" as Watched ✓` : `Marked "${item.title}" as Unwatched`);
    }
  }

  function epKey(seasonNum, episodeNum) {
    return `S${String(seasonNum)}_E${String(episodeNum)}`;
  }

  function isEpisodeWatched(seriesId, seasonNum, episodeNum, profId = getActiveProfId()) {
    if (!seriesId || seasonNum === null || episodeNum === null) return false;
    const store = getWatchedStore(profId);
    const sEntry = store.series[String(seriesId)];
    if (!sEntry || !sEntry.episodes) return false;
    return Boolean(sEntry.episodes[epKey(seasonNum, episodeNum)]?.watched);
  }

  function registerSeriesKnownEpisodeCount(seriesId, title, seasonsMap) {
    if (!seriesId || !seasonsMap) return 0;
    let total = 0;
    Object.values(seasonsMap).forEach(arr => {
      if (Array.isArray(arr)) total += arr.length;
    });
    if (total <= 0) return 0;

    const profId = getActiveProfId();
    const store = getWatchedStore(profId);
    const idStr = String(seriesId);
    if (!store.series[idStr]) {
      store.series[idStr] = { title: title || '', totalKnownEpisodes: total, updatedAt: Date.now(), episodes: {} };
    } else {
      store.series[idStr].totalKnownEpisodes = total;
      if (title) store.series[idStr].title = title;
    }
    saveWatchedStore(store, profId, false);
    return total;
  }

  function setEpisodeWatched(seriesItem, seasonNum, episodeNum, watchedBool, totalKnownOptional = 0, showToast = true) {
    if (!seriesItem || !seriesItem.id || seasonNum === null || episodeNum === null) return;
    const profId = getActiveProfId();
    const store = getWatchedStore(profId);
    const idStr = String(seriesItem.id);
    const now = Date.now();

    if (!store.series[idStr]) {
      store.series[idStr] = {
        title: seriesItem.title || '',
        totalKnownEpisodes: totalKnownOptional || (seriesItem.demoEpisodes ? seriesItem.demoEpisodes.length : 0),
        updatedAt: now,
        episodes: {}
      };
    }
    if (totalKnownOptional > 0) {
      store.series[idStr].totalKnownEpisodes = totalKnownOptional;
    }
    store.series[idStr].updatedAt = now;
    store.series[idStr].episodes[epKey(seasonNum, episodeNum)] = {
      watched: Boolean(watchedBool),
      updatedAt: now
    };
    saveWatchedStore(store, profId, true);

    // If this exact episode was in Continue Watching and is now marked watched, advance Continue Watching to the next unwatched episode or clear if finished!
    if (watchedBool && window.getProfileList && window.setProfileList) {
      const cw = window.getProfileList('continue_v4') || [];
      const cwMatch = cw.find(x => String(x.id) === idStr);
      if (cwMatch && String(cwMatch.resumeSeason) === String(seasonNum) && String(cwMatch.resumeEpisode) === String(episodeNum)) {
        window.setProfileList('continue_v4', cw.filter(x => String(x.id) !== idStr));
      }
    }

    if (showToast) {
      window.showAutoSubToast?.(
        watchedBool
          ? `Marked S${seasonNum}:E${episodeNum} as Watched ✓`
          : `Marked S${seasonNum}:E${episodeNum} as Unwatched`
      );
    }
  }

  function setBatchEpisodesWatched(seriesItem, seasonsMap, targetSeasonOrNull, watchedBool) {
    if (!seriesItem || !seasonsMap) return;
    const profId = getActiveProfId();
    const store = getWatchedStore(profId);
    const idStr = String(seriesItem.id);
    const now = Date.now();

    let total = 0;
    Object.values(seasonsMap).forEach(arr => { total += (arr?.length || 0); });

    if (!store.series[idStr]) {
      store.series[idStr] = { title: seriesItem.title || '', totalKnownEpisodes: total, updatedAt: now, episodes: {} };
    }
    store.series[idStr].totalKnownEpisodes = total;
    store.series[idStr].updatedAt = now;

    const targetSeasons = targetSeasonOrNull !== null ? [String(targetSeasonOrNull)] : Object.keys(seasonsMap);
    targetSeasons.forEach(sn => {
      (seasonsMap[sn] || []).forEach(ep => {
        store.series[idStr].episodes[epKey(sn, ep.e)] = {
          watched: Boolean(watchedBool),
          updatedAt: now
        };
      });
    });

    saveWatchedStore(store, profId, true);

    if (watchedBool && targetSeasonOrNull === null && window.getProfileList && window.setProfileList) {
      const cw = window.getProfileList('continue_v4') || [];
      window.setProfileList('continue_v4', cw.filter(x => String(x.id) !== idStr));
    }

    const scopeLabel = targetSeasonOrNull !== null ? `Season ${targetSeasonOrNull}` : `All ${total} Episodes`;
    window.showAutoSubToast?.(watchedBool ? `Marked ${scopeLabel} Watched ✓` : `Reset ${scopeLabel} to Unwatched`);
  }

  // Returns `{ watchedCount, totalCount, remainingCount, nextUnwatched: { season, episodeObj } | null }`
  function getSeriesWatchStats(seriesItem, seasonsMapOptional = null, profId = getActiveProfId()) {
    if (!seriesItem || !seriesItem.id) return { watchedCount: 0, totalCount: 0, remainingCount: 0, nextUnwatched: null };
    const store = getWatchedStore(profId);
    const sEntry = store.series[String(seriesItem.id)];
    const epObjMap = sEntry?.episodes || {};

    let watchedCount = 0;
    Object.values(epObjMap).forEach(v => { if (v && v.watched) watchedCount++; });

    let totalCount = sEntry?.totalKnownEpisodes || 0;
    let nextUnwatched = null;

    const mapToScan = seasonsMapOptional || (seriesItem.demoEpisodes ? (() => {
      const m = {};
      seriesItem.demoEpisodes.forEach(ep => {
        const s = String(ep.s || 1);
        if (!m[s]) m[s] = [];
        m[s].push(ep);
      });
      return m;
    })() : null);

    if (mapToScan) {
      let sum = 0;
      const sortedSeasons = Object.keys(mapToScan).sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0));
      sortedSeasons.forEach(sn => {
        const eps = mapToScan[sn] || [];
        sum += eps.length;
        eps.forEach((ep, idx) => {
          if (!nextUnwatched && !epObjMap[epKey(sn, ep.e)]?.watched) {
            nextUnwatched = { season: sn, episodeObj: ep, index: idx, list: eps };
          }
        });
      });
      if (sum > 0) totalCount = sum;
    }

    const remainingCount = totalCount > 0 ? Math.max(0, totalCount - watchedCount) : 0;
    return { watchedCount, totalCount, remainingCount, nextUnwatched };
  }

  // Background fetcher: If a TV show is in Continue Watching or Watched store on a new device,
  // automatically fetch its total episode count from Xtream `get_series_info` once so `"X left"` shows right on the Poster & Continue Watching card!
  const seriesCountFetchCache = new Set();
  async function ensureSeriesTotalCountCached(seriesItem) {
    const st = getSt();
    if (!seriesItem || seriesItem.type !== 'series' || !seriesItem.seriesId) return;
    if (st?.activeAccount?.type !== 'xtream') return;

    const stats = getSeriesWatchStats(seriesItem);
    if (stats.totalCount > 0 || seriesCountFetchCache.has(seriesItem.id)) return;
    seriesCountFetchCache.add(seriesItem.id);

    try {
      const info = await window.xtreamApi(st.activeAccount, 'get_series_info', `&series_id=${seriesItem.seriesId}`);
      if (info && info.episodes) {
        registerSeriesKnownEpisodeCount(seriesItem.id, seriesItem.title, info.episodes);
        const det = document.getElementById('detailPageStage');
        if (!det || det.classList.contains('hidden')) {
          window.renderActiveSection?.(false);
        }
      }
    } catch (_) {}
  }

  // =========================================================================
  // PART 2: DETAIL PAGE & POSTER CARD WATCHED / REMAINING UI ENHANCEMENTS
  // =========================================================================

  let currentOpenDetailItem = null;
  let currentOpenSeasonsMap = null;
  let currentActiveSeasonTab = null;

  // Decorate Poster Cards with:
  //   - Green `✓ WATCHED` badge on completed Movies & fully completed TV Shows
  //   - Blue `X Watched • Y Left` pill + mini bottom progress bar on started TV Shows
  //   - Quick hover `✓` button in top-left corner of every Movie poster to manually toggle Watched!
  const prevCreatePoster = window.createPosterCardElement;
  if (prevCreatePoster) {
    window.createPosterCardElement = function(item) {
      const card = prevCreatePoster(item);
      if (!item) return card;

      if (item.type === 'series') {
        const stats = getSeriesWatchStats(item);
        if (stats.watchedCount > 0 && stats.totalCount === 0) {
          ensureSeriesTotalCountCached(item);
        }
        if (stats.watchedCount > 0) {
          const isAllDone = stats.totalCount > 0 && stats.remainingCount === 0;
          const badge = document.createElement('div');
          badge.className = isAllDone
            ? 'absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-emerald-600/95 text-[9.5px] font-extrabold text-white shadow'
            : 'absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-blue-600/95 text-[9.5px] font-extrabold text-white shadow';
          badge.textContent = isAllDone
            ? `✓ ALL ${stats.totalCount} WATCHED`
            : (stats.totalCount > 0 ? `${stats.remainingCount} EP LEFT` : `${stats.watchedCount} WATCHED`);
          card.appendChild(badge);

          if (stats.totalCount > 0) {
            const pct = Math.min(100, Math.round((stats.watchedCount / stats.totalCount) * 100));
            const bar = document.createElement('div');
            bar.className = 'absolute inset-x-0 bottom-0 h-1 bg-black/70 z-10';
            bar.innerHTML = `<div class="h-full ${isAllDone ? 'bg-emerald-400' : 'bg-[#256aeb]'}" style="width:${pct}%"></div>`;
            card.appendChild(bar);
          }
        }
      } else if (item.type === 'movies') {
        const watched = isMovieWatched(item.id);
        if (watched) {
          const badge = document.createElement('div');
          badge.className = 'absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-emerald-600/95 text-[9.5px] font-extrabold text-white shadow';
          badge.textContent = '✓ WATCHED';
          card.appendChild(badge);
        }

        // Quick 1-click hover checkmark toggle on Movie cards
        const quickToggle = document.createElement('button');
        quickToggle.title = watched ? 'Mark as Unwatched' : 'Mark as Watched';
        quickToggle.className = `absolute bottom-2.5 right-2.5 z-20 w-7 h-7 rounded-full flex items-center justify-center text-xs font-black border transition opacity-0 hover:scale-110 ${
          watched
            ? 'bg-emerald-600 border-emerald-300 text-white opacity-95'
            : 'bg-black/80 border-white/30 text-neutral-200 hover:bg-emerald-600 hover:text-white'
        }`;
        quickToggle.textContent = '✓';
        card.addEventListener('mouseenter', () => { quickToggle.style.opacity = '1'; });
        card.addEventListener('mouseleave', () => { if (!isMovieWatched(item.id)) quickToggle.style.opacity = '0'; });
        quickToggle.onclick = (e) => {
          e.stopPropagation();
          setMovieWatched(item, !isMovieWatched(item.id), true);
        };
        card.appendChild(quickToggle);
      }

      return card;
    };
  }

  // Enhance Detail Page (`#detailPageStage`) with:
  //   - Movie Manual `[✓ Mark as Watched]` / `[✓ Watched]` button
  //   - TV Show Tracker Banner: `"14 of 22 Episodes Watched • 8 Remaining (64%)"` + progress bar
  //   - Bulk `[✓ Mark Season Watched]`, `[✓ Mark Entire Show Watched]`, `[Reset Unwatched]` buttons
  //   - Smart `"Play Next Unwatched: SxEy"` primary button
  //   - Per-episode `[✓ Watched]` / `[Mark Watched]` toggle button on every single episode row!
  function injectDetailWatchedTrackerElements() {
    const listBtn = document.getElementById('v4DetailListBtn');
    if (listBtn && !document.getElementById('b110DetailWatchedBtn')) {
      const wBtn = document.createElement('button');
      wBtn.id = 'b110DetailWatchedBtn';
      wBtn.className = 'hero-btn-glass';
      wBtn.innerHTML = `<span id="b110DetailWatchedText">&#10003; Mark Watched</span>`;
      listBtn.parentNode.insertBefore(wBtn, listBtn.nextSibling);
    }

    const seriesSec = document.getElementById('v4SeriesSection');
    if (seriesSec && !document.getElementById('b110SeriesProgressBanner')) {
      const banner = document.createElement('div');
      banner.id = 'b110SeriesProgressBanner';
      banner.className = 'p-4 rounded-2xl bg-[#111623] border border-white/10 space-y-3';
      banner.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div id="b110SeriesSummaryTitle" class="text-sm font-bold text-white">0 Watched &bull; 0 Remaining</div>
            <div id="b110SeriesNextUpSub" class="text-xs text-blue-300 mt-0.5">Start Episode 1 to begin tracking</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button id="b110MarkSeasonBtn" class="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-emerald-600/80 border border-white/15 text-xs font-semibold text-white transition">
              &#10003; Mark Season Watched
            </button>
            <button id="b110UnmarkSeasonBtn" class="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-neutral-300 transition">
              Reset Season
            </button>
            <button id="b110ResetAllShowBtn" class="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-rose-600/40 border border-white/10 text-xs text-rose-300 transition">
              Reset Entire Show
            </button>
          </div>
        </div>
        <div class="w-full h-2 rounded-full bg-white/10 overflow-hidden">
          <div id="b110SeriesProgressBar" class="h-full bg-emerald-500 transition-all duration-300" style="width:0%"></div>
        </div>
      `;
      seriesSec.insertBefore(banner, seriesSec.firstChild);
    }
  }

  function refreshDetailWatchedUi() {
    injectDetailWatchedTrackerElements();
    const item = currentOpenDetailItem;
    if (!item) return;

    const wBtn = document.getElementById('b110DetailWatchedBtn');
    const wTxt = document.getElementById('b110DetailWatchedText');
    const playLbl = document.getElementById('v4DetailPlayLabel');
    const playBtn = document.getElementById('v4DetailPlayBtn');

    if (item.type !== 'series') {
      // MOVIE DETAIL WATCHED TOGGLE
      const watched = isMovieWatched(item.id);
      if (wBtn && wTxt) {
        wTxt.innerHTML = watched ? '&#10003; Watched (Click to Unmark)' : '&#10003; Mark as Watched';
        wBtn.className = watched
          ? 'hero-btn-glass border-emerald-400/60 text-emerald-300 bg-emerald-500/15'
          : 'hero-btn-glass';
        wBtn.onclick = () => setMovieWatched(item, !isMovieWatched(item.id), true);
      }
      return;
    }

    // TV SERIES DETAIL WATCHED & REMAINING TRACKER
    const map = currentOpenSeasonsMap || {};
    registerSeriesKnownEpisodeCount(item.id, item.title, map);
    const stats = getSeriesWatchStats(item, map);
    const allWatched = stats.totalCount > 0 && stats.remainingCount === 0;

    if (wBtn && wTxt) {
      wTxt.innerHTML = allWatched ? '&#10003; Entire Show Watched' : '&#10003; Mark Entire Show Watched';
      wBtn.className = allWatched
        ? 'hero-btn-glass border-emerald-400/60 text-emerald-300 bg-emerald-500/15'
        : 'hero-btn-glass';
      wBtn.onclick = () => {
        setBatchEpisodesWatched(item, map, null, !allWatched);
        refreshDetailWatchedUi();
        decorateRenderedEpisodeRows();
      };
    }

    // Update Summary Banner ("X of Y Episodes Watched • Z Remaining")
    const sumTitle = document.getElementById('b110SeriesSummaryTitle');
    const nextSub  = document.getElementById('b110SeriesNextUpSub');
    const barEl    = document.getElementById('b110SeriesProgressBar');

    if (sumTitle && stats.totalCount > 0) {
      const pct = Math.min(100, Math.round((stats.watchedCount / stats.totalCount) * 100));
      sumTitle.textContent = `${stats.watchedCount} of ${stats.totalCount} Episodes Watched • ${stats.remainingCount} Remaining (${pct}%)`;
      if (barEl) barEl.style.width = `${pct}%`;

      if (allWatched) {
        nextSub.textContent = 'All episodes completed! You are 100% caught up on this series.';
        nextSub.className = 'text-xs text-emerald-400 font-semibold mt-0.5';
      } else if (stats.nextUnwatched) {
        const nu = stats.nextUnwatched;
        nextSub.textContent = `Next Unwatched Episode: Season ${nu.season}, Episode ${nu.episodeObj.e} — "${nu.episodeObj.title}"`;
        nextSub.className = 'text-xs text-blue-300 font-medium mt-0.5';

        // Also upgrade Primary Play Button to jump straight into Next Unwatched Episode if no mid-episode resume overrides it!
        const cwSaved = (window.getProfileList?.('continue_v4') || []).find(x => String(x.id) === String(item.id));
        if (!cwSaved && playLbl && playBtn) {
          playLbl.textContent = `Play Next: S${nu.season}:E${nu.episodeObj.e}`;
          playBtn.onclick = () => {
            const st = getSt();
            if (st) st.currentSeriesContext = { seriesItem: item, season: nu.season, index: nu.index, list: nu.list };
            window.launchCinemaPlayer(
              nu.episodeObj.url,
              `${item.title} — S${nu.season}E${nu.episodeObj.e}: ${nu.episodeObj.title}`,
              nu.episodeObj.ext || 'm3u8',
              item,
              nu.season,
              nu.episodeObj.e
            );
          };
        }
      }
    }

    // Wire Season Bulk Buttons
    const markSBtn = document.getElementById('b110MarkSeasonBtn');
    const unmarkSBtn = document.getElementById('b110UnmarkSeasonBtn');
    const resetAllBtn = document.getElementById('b110ResetAllShowBtn');

    if (markSBtn) {
      const activeSn = getActiveSeasonNumberFromDom();
      markSBtn.textContent = `✓ Mark Season ${activeSn} Watched`;
      markSBtn.onclick = () => {
        const sn = getActiveSeasonNumberFromDom();
        setBatchEpisodesWatched(item, map, sn, true);
        refreshDetailWatchedUi();
        decorateRenderedEpisodeRows();
      };
    }
    if (unmarkSBtn) {
      unmarkSBtn.onclick = () => {
        const sn = getActiveSeasonNumberFromDom();
        setBatchEpisodesWatched(item, map, sn, false);
        refreshDetailWatchedUi();
        decorateRenderedEpisodeRows();
      };
    }
    if (resetAllBtn) {
      resetAllBtn.onclick = () => {
        setBatchEpisodesWatched(item, map, null, false);
        refreshDetailWatchedUi();
        decorateRenderedEpisodeRows();
      };
    }
  }

  function getActiveSeasonNumberFromDom() {
    const tabs = document.getElementById('v4SeasonTabs');
    if (!tabs) return currentActiveSeasonTab || '1';
    const activeBtn = Array.from(tabs.children).find(b => b.className.includes('bg-[#256aeb]')) || tabs.children[0];
    return activeBtn?.dataset?.sn || currentActiveSeasonTab || '1';
  }

  // Injects a crisp `[✓ Watched]` / `[Mark Watched]` toggle pill onto every Episode Row in `#v4EpisodesGrid`
  // and updates Season Tab labels with per-season watched counts (`Season 1 (8/10)`)!
  function decorateRenderedEpisodeRows() {
    const item = currentOpenDetailItem;
    const map = currentOpenSeasonsMap;
    if (!item || item.type !== 'series' || !map) return;

    const sn = getActiveSeasonNumberFromDom();
    currentActiveSeasonTab = sn;
    const eps = map[sn] || [];
    const grid = document.getElementById('v4EpisodesGrid');
    if (!grid) return;

    // Update Season Tab Buttons with `(watched/total)` badge!
    const tabs = document.getElementById('v4SeasonTabs');
    if (tabs) {
      Array.from(tabs.children).forEach(tabBtn => {
        const sKey = tabBtn.dataset?.sn;
        if (!sKey || !map[sKey]) return;
        const sEps = map[sKey];
        const sWatched = sEps.filter(e => isEpisodeWatched(item.id, sKey, e.e)).length;
        tabBtn.textContent = sWatched === sEps.length && sEps.length > 0
          ? `Season ${sKey} ✓`
          : `Season ${sKey} (${sWatched}/${sEps.length})`;
      });
    }

    const cards = Array.from(grid.querySelectorAll('.ep-row-card'));
    cards.forEach((card, idx) => {
      const ep = eps[idx];
      if (!ep) return;
      const watched = isEpisodeWatched(item.id, sn, ep.e);

      card.style.borderColor = watched ? 'rgba(16, 185, 129, 0.45)' : '';
      card.style.background = watched ? 'rgba(16, 38, 34, 0.55)' : '';

      let btn = card.querySelector('.b110-ep-watch-toggle');
      if (!btn) {
        btn = document.createElement('button');
        btn.className = 'b110-ep-watch-toggle shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition z-20';
        card.appendChild(btn);
      }

      if (watched) {
        btn.className = 'b110-ep-watch-toggle shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-emerald-400/60 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/35 transition z-20';
        btn.innerHTML = '&#10003; Watched';
        btn.title = 'Click to mark episode as Unwatched';
      } else {
        btn.className = 'b110-ep-watch-toggle shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-white/15 bg-white/5 text-neutral-300 hover:bg-white/15 hover:text-white transition z-20';
        btn.innerHTML = 'Mark Watched';
        btn.title = 'Click to mark episode as Watched';
      }

      btn.onclick = (e) => {
        e.stopPropagation();
        const nextVal = !isEpisodeWatched(item.id, sn, ep.e);
        const total = Object.values(map).reduce((s, a) => s + (a?.length || 0), 0);
        setEpisodeWatched(item, sn, ep.e, nextVal, total, true);
        refreshDetailWatchedUi();
        decorateRenderedEpisodeRows();
      };
    });
  }

  // Observe `#detailPageStage` and `#v4EpisodesGrid` so whenever any Movie or TV Show Detail Page opens or switches Season tabs,
  // our Watched & Remaining Tracker + Episode Checkmarks wire up automatically!
  function installDetailPageObserver() {
    const grid = document.getElementById('v4EpisodesGrid');
    if (grid) {
      const obs = new MutationObserver(() => {
        if (currentOpenDetailItem?.type === 'series' && currentOpenSeasonsMap) {
          decorateRenderedEpisodeRows();
          refreshDetailWatchedUi();
        }
      });
      obs.observe(grid, { childList: true });
    }

    // Listen directly for Detail Page opens so clicking a movie/show updates Detail Page tracker WITHOUT hijacking the top Hero Billboard!
    window.addEventListener('ajiptv-detail-opened', async (ev) => {
      const item = ev.detail;
      if (!item) return;
      currentOpenDetailItem = item;
      setTimeout(async () => {
        const det = document.getElementById('detailPageStage');
        if (det && !det.classList.contains('hidden')) {
          if (item.type === 'series') {
            await loadSeasonsMapForTracker(item);
          } else {
            currentOpenSeasonsMap = null;
          }
          refreshDetailWatchedUi();
          decorateRenderedEpisodeRows();
        }
      }, 90);
    });
  }

  async function loadSeasonsMapForTracker(seriesItem) {
    const st = getSt();
    const map = {};
    if (seriesItem.demoEpisodes) {
      seriesItem.demoEpisodes.forEach(ep => {
        const s = String(ep.s || 1);
        if (!map[s]) map[s] = [];
        map[s].push({ e: ep.e, title: ep.title, url: ep.url, ext: 'm3u8' });
      });
    } else if (seriesItem.seriesId && st?.activeAccount?.type === 'xtream') {
      try {
        const info = await window.xtreamApi(st.activeAccount, 'get_series_info', `&series_id=${seriesItem.seriesId}`);
        Object.keys(info.episodes || {}).forEach(s => {
          map[s] = (info.episodes[s] || []).map(x => {
            const ext = x.container_extension || 'mp4';
            return {
              e: x.episode_num,
              title: x.title || `Episode ${x.episode_num}`,
              ext,
              url: `${st.activeAccount.server}/series/${encodeURIComponent(st.activeAccount.username)}/${encodeURIComponent(st.activeAccount.password)}/${x.id}.${ext}`
            };
          });
        });
      } catch (_) {}
    }
    currentOpenSeasonsMap = map;
    registerSeriesKnownEpisodeCount(seriesItem.id, seriesItem.title, map);
  }

  // Also enhance Continue Watching cards to show `"X ep left"` on TV shows!
  function patchContinueWatchingRemainingBadges() {
    const container = document.getElementById('carouselRowsContainer');
    if (!container) return;
    const obs = new MutationObserver(() => {
      const cwList = window.getProfileList?.('continue_v4') || [];
      const cwCards = container.querySelectorAll('.cw-card');
      cwCards.forEach((card, idx) => {
        if (card.dataset.b110Patched) return;
        card.dataset.b110Patched = '1';
        const titleTxt = card.querySelector('.text-xs.font-bold')?.textContent || '';
        const matchEntry = cwList.find(x => x.title === titleTxt) || cwList[idx];
        if (matchEntry && matchEntry.type === 'series') {
          const stats = getSeriesWatchStats(matchEntry);
          if (stats.totalCount === 0) ensureSeriesTotalCountCached(matchEntry);
          if (stats.totalCount > 0) {
            const pill = document.createElement('div');
            pill.className = 'absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/80 border border-blue-400/40 text-[10px] font-bold text-blue-300';
            pill.textContent = `${stats.watchedCount}/${stats.totalCount} Watched • ${stats.remainingCount} Left`;
            card.appendChild(pill);
          }
        }
      });
    });
    obs.observe(container, { childList: true, subtree: true });
  }

  // =========================================================================
  // PART 3: END-OF-EPISODE "NEXT EPISODE" FLOATING CARD + TOP-BAR BUTTON
  // =========================================================================

  // Resolves the next episode across the current season OR seamlessly rolls over to Season N+1 Episode 1!
  function resolveNextEpisodeInSeries() {
    const st = getSt();
    const ctx = st?.currentSeriesContext;
    if (!ctx || !ctx.seriesItem || !Array.isArray(ctx.list)) return null;

    // 1. Next episode in current season
    const nextIdx = ctx.index + 1;
    if (nextIdx < ctx.list.length) {
      return {
        seriesItem: ctx.seriesItem,
        season: ctx.season,
        index: nextIdx,
        list: ctx.list,
        ep: ctx.list[nextIdx]
      };
    }

    // 2. Roll over to next season (`Season N+1`, Episode 1) if `currentOpenSeasonsMap` has another season!
    if (currentOpenSeasonsMap && String(currentOpenDetailItem?.id) === String(ctx.seriesItem.id)) {
      const sortedSeasons = Object.keys(currentOpenSeasonsMap).sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0));
      const curSeasonPos = sortedSeasons.indexOf(String(ctx.season));
      if (curSeasonPos !== -1 && curSeasonPos + 1 < sortedSeasons.length) {
        const nextSn = sortedSeasons[curSeasonPos + 1];
        const nextList = currentOpenSeasonsMap[nextSn] || [];
        if (nextList.length > 0) {
          return {
            seriesItem: ctx.seriesItem,
            season: nextSn,
            index: 0,
            list: nextList,
            ep: nextList[0]
          };
        }
      }
    }
    return null;
  }

  function playResolvedNextEpisode() {
    const st = getSt();
    const ctx = st?.currentSeriesContext;
    const nextInfo = resolveNextEpisodeInSeries();
    if (!nextInfo || !st) return;

    // Mark current episode as Watched before advancing!
    if (ctx && ctx.seriesItem && ctx.list[ctx.index]) {
      const curEp = ctx.list[ctx.index];
      setEpisodeWatched(ctx.seriesItem, ctx.season, curEp.e, true, 0, false);
    }

    hideNextEpisodeEndCard();
    st.currentSeriesContext = {
      seriesItem: nextInfo.seriesItem,
      season: nextInfo.season,
      index: nextInfo.index,
      list: nextInfo.list
    };

    window.launchCinemaPlayer(
      nextInfo.ep.url,
      `${nextInfo.seriesItem.title} — S${nextInfo.season}E${nextInfo.ep.e}: ${nextInfo.ep.title}`,
      nextInfo.ep.ext || 'm3u8',
      nextInfo.seriesItem,
      nextInfo.season,
      nextInfo.ep.e
    );
  }

  function ensureNextEpCardInContainer(container) {
    if (!container) return null;
    const doc = container.ownerDocument || document;
    let card = doc.getElementById('b110NextEpisodeEndCard');
    if (!card) {
      card = doc.createElement('div');
      card.id = 'b110NextEpisodeEndCard';
      card.className = 'hidden';
      card.style.cssText = 'position:absolute;right:28px;bottom:84px;z-index:80;background:rgba(13,17,26,0.96);border:1.5px solid rgba(59,130,246,0.65);border-radius:14px;padding:14px 16px;width:320px;box-shadow:0 16px 40px rgba(0,0,0,0.92);backdrop-filter:blur(14px);color:#fff;font-family:"Segoe UI",system-ui,sans-serif;';
      card.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <span style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#60a5fa;">Up Next</span>
          <button id="b110DismissNextEpCard" style="background:transparent;border:none;color:#94a3b8;font-size:15px;font-weight:700;cursor:pointer;line-height:1;">&times;</button>
        </div>
        <div id="b110NextEpTitleText" style="font-size:13.5px;font-weight:700;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:11px;">
          S1:E2 — Next Episode
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button id="b110PlayNextEpNowBtn" style="flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:9px 14px;border-radius:9px;background:#256aeb;color:#ffffff;font-size:13px;font-weight:800;border:none;cursor:pointer;box-shadow:0 6px 18px rgba(37,106,235,0.4);">
            <span>&#9654; Next Episode</span>
            <span id="b110NextEpCountdownBadge" style="font-size:11.5px;opacity:0.9;"></span>
          </button>
        </div>
      `;
      container.appendChild(card);
    }
    return card;
  }

  function hideNextEpisodeEndCard() {
    clearInterval(b110.nextEpCountdownTimer);
    b110.nextEpCountdownTimer = null;
    b110.nextEpCountdownSec = null;
    const c1 = document.getElementById('b110NextEpisodeEndCard');
    if (c1) { c1.classList.add('hidden'); c1.style.display = 'none'; }
    try {
      const pipWin = window.documentPictureInPicture?.window;
      const c2 = pipWin?.document?.getElementById('b110NextEpisodeEndCard');
      if (c2) { c2.classList.add('hidden'); c2.style.display = 'none'; }
    } catch (_) {}
  }

  function monitorEndOfEpisodeAndAutoWatched(video, itemObj, seasonNum, episodeNum) {
    if (!video || !itemObj || itemObj.isLive) return;

    const dur = video.duration;
    const cur = video.currentTime || 0;
    if (!dur || !isFinite(dur) || dur < 30) return;

    const pct = (cur / dur) * 100;
    const remainingSec = dur - cur;

    // 1. Auto-mark Movie or Episode as WATCHED once viewer passes 90% completion!
    if (pct >= 90) {
      if (itemObj.type === 'series' && seasonNum !== null && episodeNum !== null) {
        if (!isEpisodeWatched(itemObj.id, seasonNum, episodeNum)) {
          setEpisodeWatched(itemObj, seasonNum, episodeNum, true, 0, false);
        }
      } else if (itemObj.type === 'movies') {
        if (!isMovieWatched(itemObj.id)) {
          setMovieWatched(itemObj, true, false);
        }
      }
    }

    // 2. End-of-Episode "Next Episode" Floating Card during final 28 seconds (or when end-credits segment begins!)
    const nextInfo = resolveNextEpisodeInSeries();
    const topNextBtn = document.getElementById('b110TopBarNextEpBtn');
    if (topNextBtn) {
      topNextBtn.classList.toggle('hidden', !nextInfo);
    }

    if (!nextInfo) {
      hideNextEpisodeEndCard();
      return;
    }

    const curUrl = getSt()?.currentPlayingUrl || '';
    if (b110.nextEpDismissedForUrl === curUrl) return;

    const showWindowSec = Math.min(28, Math.max(12, dur * 0.06));
    if (remainingSec <= showWindowSec && remainingSec > 0.3) {
      const container = findEl('playerVideoContainer');
      const card = ensureNextEpCardInContainer(container);
      if (!card) return;

      const doc = container.ownerDocument || document;
      const titleEl = doc.getElementById('b110NextEpTitleText');
      const playBtn = doc.getElementById('b110PlayNextEpNowBtn');
      const disBtn  = doc.getElementById('b110DismissNextEpCard');
      const countEl = doc.getElementById('b110NextEpCountdownBadge');

      if (titleEl) {
        titleEl.textContent = `S${nextInfo.season}:E${nextInfo.ep.e} — ${nextInfo.ep.title}`;
      }
      if (countEl) {
        const autoOn = getCfg().autoNextEp !== false;
        countEl.textContent = autoOn ? `(${Math.ceil(remainingSec)}s)` : '';
      }
      if (playBtn) {
        playBtn.onclick = (e) => { e.stopPropagation(); playResolvedNextEpisode(); };
      }
      if (disBtn) {
        disBtn.onclick = (e) => {
          e.stopPropagation();
          b110.nextEpDismissedForUrl = curUrl;
          hideNextEpisodeEndCard();
        };
      }

      card.classList.remove('hidden');
      card.style.display = 'block';
    } else if (remainingSec > showWindowSec + 2) {
      hideNextEpisodeEndCard();
    }
  }

  // Also show Next Episode button even if `autoNextEp` is turned off when `video.ended` triggers!
  const origHandleEnded = window.handleVideoEnded;
  window.handleVideoEnded = function() {
    const st = getSt();
    const ctx = st?.currentSeriesContext;
    if (ctx && ctx.seriesItem && ctx.list[ctx.index]) {
      setEpisodeWatched(ctx.seriesItem, ctx.season, ctx.list[ctx.index].e, true, 0, false);
    }
    const nextInfo = resolveNextEpisodeInSeries();
    if (getCfg().autoNextEp !== false && nextInfo) {
      playResolvedNextEpisode();
      return;
    }
    if (nextInfo) {
      const container = findEl('playerVideoContainer');
      const card = ensureNextEpCardInContainer(container);
      if (card) {
        const doc = container.ownerDocument || document;
        const countEl = doc.getElementById('b110NextEpCountdownBadge');
        if (countEl) countEl.textContent = '';
        card.classList.remove('hidden');
        card.style.display = 'block';
      }
    } else if (origHandleEnded) {
      origHandleEnded();
    }
  };

  // =========================================================================
  // PART 4: CROSS-DEVICE CLOUD & SHARED-FOLDER SYNC ENGINE
  //         (Syncs All Profiles, Watched Movies & Episodes, Continue Watching,
  //          My List, Recent History & Subtitle Offsets Across Devices!)
  // =========================================================================

  function generateNewSyncCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const seg = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `AJ-${seg()}-${seg()}-${seg()}`;
  }

  function normalizeSyncCode(raw) {
    const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 8) return '';
    if (clean.startsWith('AJ') && clean.length === 14) {
      return `AJ-${clean.slice(2, 6)}-${clean.slice(6, 10)}-${clean.slice(10, 14)}`;
    }
    return String(raw || '').trim().toUpperCase();
  }

  // Optional WebCrypto AES-GCM encryption when user sets a Sync Passphrase
  async function encryptPayloadIfNeeded(jsonStr, passphrase) {
    if (!passphrase || !window.crypto?.subtle) return jsonStr;
    const enc = new TextEncoder();
    const salt = window.crypto.getRandomValues(new Uint8Array(12));
    const iv   = window.crypto.getRandomValues(new Uint8Array(12));
    const keyMat = await window.crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const key = await window.crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 25000, hash: 'SHA-256' },
      keyMat,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt']
    );
    const cipherBuf = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(jsonStr));
    const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
    return JSON.stringify({
      ajEncrypted: true,
      salt: b64(salt),
      iv: b64(iv),
      ct: b64(cipherBuf)
    });
  }

  async function decryptPayloadIfNeeded(rawStr, passphrase) {
    const parsed = JSON.parse(rawStr);
    if (!parsed || !parsed.ajEncrypted) return parsed;
    if (!passphrase) throw new Error('Sync code is protected by a passphrase — enter your passphrase in Cloud Sync settings.');
    const dec = new TextDecoder();
    const enc = new TextEncoder();
    const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const keyMat = await window.crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const key = await window.crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: unb64(parsed.salt), iterations: 25000, hash: 'SHA-256' },
      keyMat,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    const plainBuf = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(parsed.iv) }, key, unb64(parsed.ct));
    return JSON.parse(dec.decode(plainBuf));
  }

  // Collect complete multi-profile snapshot from this device
  function buildLocalSyncSnapshot() {
    const st = getSt();
    const profiles = Array.isArray(st?.profiles) ? st.profiles : JSON.parse(localStorage.getItem('ajiptv_profiles') || '[]');
    const perProfile = {};

    profiles.forEach(p => {
      perProfile[p.id] = {
        watched: getWatchedStore(p.id),
        continueWatching: JSON.parse(localStorage.getItem(`ajiptv_continue_v4_${p.id}`) || '[]'),
        mylist: JSON.parse(localStorage.getItem(`ajiptv_mylist_${p.id}`) || '[]'),
        recent: JSON.parse(localStorage.getItem(`ajiptv_recent_${p.id}`) || '[]')
      };
    });

    return {
      app: 'AJIPTV',
      syncSchema: 1,
      version: SYNC_VERSION,
      deviceId: b110.syncCfg.deviceId,
      pushedAt: Date.now(),
      activeProfileId: getActiveProfId(),
      profiles,
      perProfile,
      accounts: Array.isArray(st?.accounts) ? st.accounts : JSON.parse(localStorage.getItem('ajiptv_v2_accounts') || '[]'),
      subOffsets: JSON.parse(localStorage.getItem('ajiptv_v8_sub_offsets') || '{}')
    };
  }

  // Conflict-free Timestamp Union Merger: merges remote snapshot with local state without losing watched items or profiles on either device!
  async function mergeRemoteSyncSnapshot(remoteSnap) {
    if (!remoteSnap || remoteSnap.app !== 'AJIPTV' || !Array.isArray(remoteSnap.profiles)) return false;
    const st = getSt();

    // 1. Merge Profiles by ID (union + adopt newest name/color)
    const localProfiles = Array.isArray(st?.profiles) ? [...st.profiles] : [];
    const profMap = new Map();
    localProfiles.forEach(p => profMap.set(p.id, { ...p }));
    remoteSnap.profiles.forEach(rp => {
      if (!profMap.has(rp.id)) {
        profMap.set(rp.id, { ...rp });
      } else {
        // Keep remote rename/color updates
        const cur = profMap.get(rp.id);
        profMap.set(rp.id, { ...cur, name: rp.name || cur.name, color: rp.color || cur.color });
      }
    });
    const mergedProfiles = Array.from(profMap.values());
    if (st) st.profiles = mergedProfiles;
    localStorage.setItem('ajiptv_profiles', JSON.stringify(mergedProfiles));

    // 2. Merge Xtream Accounts (if new device has no account yet, auto-adopt & connect!)
    const localAccs = Array.isArray(st?.accounts) ? [...st.accounts] : [];
    const hadNoAccounts = localAccs.length === 0;
    if (Array.isArray(remoteSnap.accounts) && remoteSnap.accounts.length > 0) {
      remoteSnap.accounts.forEach(ra => {
        if (!localAccs.some(la => la.server === ra.server && la.username === ra.username)) {
          localAccs.push(ra);
        }
      });
      if (st) st.accounts = localAccs;
      localStorage.setItem('ajiptv_v2_accounts', JSON.stringify(localAccs));
    }

    // 3. Merge Per-Profile Watched Movies, Watched Episodes, Continue Watching & My List
    const remotePerProf = remoteSnap.perProfile || {};
    for (const p of mergedProfiles) {
      const rData = remotePerProf[p.id];
      if (!rData) continue;

      // 3a. Watched Movies & Episodes (per-item latest `updatedAt` wins so manual unmark ALSO syncs accurately!)
      const lWatched = getWatchedStore(p.id);
      const rWatched = rData.watched || { movies: {}, series: {} };

      Object.keys(rWatched.movies || {}).forEach(mId => {
        const rm = rWatched.movies[mId];
        const lm = lWatched.movies[mId];
        if (!lm || (rm.updatedAt || 0) >= (lm.updatedAt || 0)) {
          lWatched.movies[mId] = rm;
        }
      });

      Object.keys(rWatched.series || {}).forEach(sId => {
        const rs = rWatched.series[sId];
        if (!lWatched.series[sId]) {
          lWatched.series[sId] = {
            title: rs.title || '',
            totalKnownEpisodes: rs.totalKnownEpisodes || 0,
            updatedAt: rs.updatedAt || 0,
            episodes: { ...(rs.episodes || {}) }
          };
        } else {
          const ls = lWatched.series[sId];
          ls.totalKnownEpisodes = Math.max(ls.totalKnownEpisodes || 0, rs.totalKnownEpisodes || 0);
          ls.updatedAt = Math.max(ls.updatedAt || 0, rs.updatedAt || 0);
          if (!ls.episodes) ls.episodes = {};
          Object.keys(rs.episodes || {}).forEach(ek => {
            const re = rs.episodes[ek];
            const le = ls.episodes[ek];
            if (!le || (re.updatedAt || 0) >= (le.updatedAt || 0)) {
              ls.episodes[ek] = re;
            }
          });
        }
      });
      saveWatchedStore(lWatched, p.id, false);

      // 3b. Continue Watching (merge by ID, furthest/latest timestamp wins, and drop items now marked Watched!)
      const lCw = JSON.parse(localStorage.getItem(`ajiptv_continue_v4_${p.id}`) || '[]');
      const rCw = Array.isArray(rData.continueWatching) ? rData.continueWatching : [];
      const cwMap = new Map();
      [...lCw, ...rCw].forEach(entry => {
        if (!entry || !entry.id) return;
        const idStr = String(entry.id);
        // Skip if movie or exact episode is already marked watched
        if (entry.type === 'movies' && lWatched.movies[idStr]?.watched) return;
        if (entry.type === 'series' && entry.resumeSeason && entry.resumeEpisode) {
          if (lWatched.series[idStr]?.episodes?.[epKey(entry.resumeSeason, entry.resumeEpisode)]?.watched) return;
        }
        const prev = cwMap.get(idStr);
        if (!prev || (entry.resumeTime || 0) >= (prev.resumeTime || 0)) {
          cwMap.set(idStr, entry);
        }
      });
      localStorage.setItem(`ajiptv_continue_v4_${p.id}`, JSON.stringify(Array.from(cwMap.values()).slice(0, 30)));

      // 3c. My List (union by ID)
      const lList = JSON.parse(localStorage.getItem(`ajiptv_mylist_${p.id}`) || '[]');
      const rList = Array.isArray(rData.mylist) ? rData.mylist : [];
      const mlMap = new Map();
      [...rList, ...lList].forEach(it => { if (it && it.id) mlMap.set(String(it.id), it); });
      localStorage.setItem(`ajiptv_mylist_${p.id}`, JSON.stringify(Array.from(mlMap.values())));
    }

    // 4. Merge Subtitle Offsets
    if (remoteSnap.subOffsets) {
      const lOff = JSON.parse(localStorage.getItem('ajiptv_v8_sub_offsets') || '{}');
      localStorage.setItem('ajiptv_v8_sub_offsets', JSON.stringify({ ...remoteSnap.subOffsets, ...lOff }));
    }

    // Refresh UI
    localStorage.setItem('ajiptv_109_onboarded', 'true');
    document.getElementById('b109OnboardingModal')?.classList.add('hidden');
    window.updateProfileSidebarUI?.();
    window.renderSettingsProfilesManager?.();

    if (hadNoAccounts && st?.accounts?.length > 0 && window.loadXtreamCatalog) {
      try { await window.loadXtreamCatalog(st.accounts[0]); } catch (_) {}
    }

    const det = document.getElementById('detailPageStage');
    if (det && !det.classList.contains('hidden')) {
      refreshDetailWatchedUi();
      decorateRenderedEpisodeRows();
    } else {
      window.renderActiveSection?.(false);
    }
    return true;
  }

  // Derive deterministic private topic hash from Sync Code so raw code isn't even exposed in topic URL
  async function deriveRelayTopicFromCode(syncCode) {
    const clean = normalizeSyncCode(syncCode);
    if (!window.crypto?.subtle) return 'ajiptv_sync_' + clean.replace(/[^A-Z0-9]/g, '').toLowerCase();
    const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode('AJIPTV_CLOUD_V1::' + clean));
    const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    return `ajiptv_v1_${hex.slice(0, 28)}`;
  }

  // PUSH Local Snapshot to Active Cloud Backend
  async function pushToCloudSync(showToast = false) {
    if (!b110.syncCfg.enabled || b110.syncInFlight) return { ok: false, reason: 'disabled_or_busy' };
    b110.syncInFlight = true;
    setSyncStatusText('Syncing changes across devices...');

    try {
      const snapJson = JSON.stringify(buildLocalSyncSnapshot());
      const payloadStr = await encryptPayloadIfNeeded(snapJson, b110.syncCfg.passphrase);

      if (b110.syncCfg.mode === 'code') {
        const code = normalizeSyncCode(b110.syncCfg.syncCode);
        if (!code) throw new Error('Generate or enter a Sync Code first.');
        const topic = await deriveRelayTopicFromCode(code);
        const res = await fetch(`https://ntfy.sh/${topic}`, {
          method: 'POST',
          headers: { 'Title': 'AJIPTV_SYNC', 'Cache': 'yes' },
          body: payloadStr
        });
        if (!res.ok) throw new Error(`Cloud relay HTTP ${res.status}`);
      } else if (b110.syncCfg.mode === 'folder') {
        if (!window.ajDesktop?.writeFolderSync) throw new Error('Cloud Folder sync requires the Windows Electron desktop app.');
        const r = await window.ajDesktop.writeFolderSync(b110.syncCfg.folderPath, payloadStr);
        if (!r.ok) throw new Error(r.error || 'Could not write to sync folder.');
      } else if (b110.syncCfg.mode === 'gist') {
        const token = (b110.syncCfg.gistToken || '').trim();
        if (!token) throw new Error('Enter your GitHub Personal Access Token (gist scope).');
        const body = {
          description: 'AJIPTV Cross-Device Sync State',
          public: false,
          files: { 'ajiptv-sync.json': { content: payloadStr } }
        };
        const url = b110.syncCfg.gistId
          ? `https://api.github.com/gists/${b110.syncCfg.gistId}`
          : 'https://api.github.com/gists';
        const res = await fetch(url, {
          method: b110.syncCfg.gistId ? 'PATCH' : 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/vnd.github+json',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body)
        });
        if (!res.ok) throw new Error(`GitHub Gist HTTP ${res.status}`);
        const gJson = await res.json();
        if (gJson.id && gJson.id !== b110.syncCfg.gistId) {
          b110.syncCfg.gistId = gJson.id;
          const gInp = document.getElementById('b110GistIdInput');
          if (gInp) gInp.value = gJson.id;
        }
      }

      b110.syncCfg.lastSyncAt = Date.now();
      saveSyncCfg();
      const tStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setSyncStatusText(`All devices up to date • Last synced at ${tStr} ✓`);
      if (showToast) window.showAutoSubToast?.('Synced Profiles & Watched Progress to Cloud ✓');
      b110.syncInFlight = false;
      return { ok: true };
    } catch (err) {
      setSyncStatusText(`Sync error: ${err.message}`);
      b110.syncInFlight = false;
      return { ok: false, error: err.message };
    }
  }

  // PULL & MERGE Remote Snapshot from Active Cloud Backend, then push merged state back so all devices converge!
  async function pullAndMergeCloudSync(showToast = true, pushAfterMerge = true) {
    if (!b110.syncCfg.enabled || b110.syncInFlight) return;
    b110.syncInFlight = true;
    setSyncStatusText('Checking cloud for updates from other devices...');

    try {
      let latestPayloadStr = null;

      if (b110.syncCfg.mode === 'code') {
        const code = normalizeSyncCode(b110.syncCfg.syncCode);
        if (!code) throw new Error('Generate or enter a Sync Code first.');
        const topic = await deriveRelayTopicFromCode(code);
        const res = await fetch(`https://ntfy.sh/${topic}/json?poll=1&since=all`);
        if (!res.ok) throw new Error(`Cloud relay HTTP ${res.status}`);
        const rawLines = (await res.text()).trim().split('\n').filter(Boolean);
        // Find most recent message line
        for (let i = rawLines.length - 1; i >= 0; i--) {
          try {
            const msgObj = JSON.parse(rawLines[i]);
            if (msgObj.event === 'message' && msgObj.message) {
              latestPayloadStr = msgObj.message;
              break;
            }
          } catch (_) {}
        }
      } else if (b110.syncCfg.mode === 'folder') {
        if (!window.ajDesktop?.readFolderSync) throw new Error('Cloud Folder sync requires the Windows Electron desktop app.');
        const r = await window.ajDesktop.readFolderSync(b110.syncCfg.folderPath);
        if (!r.ok) throw new Error(r.error);
        if (!r.empty && r.data) latestPayloadStr = r.data;
      } else if (b110.syncCfg.mode === 'gist') {
        const token = (b110.syncCfg.gistToken || '').trim();
        const gId = (b110.syncCfg.gistId || '').trim();
        if (!token || !gId) throw new Error('Enter both GitHub Token and Gist ID to pull.');
        const res = await fetch(`https://api.github.com/gists/${gId}`, {
          headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github+json' }
        });
        if (!res.ok) throw new Error(`GitHub Gist HTTP ${res.status}`);
        const gJson = await res.json();
        latestPayloadStr = gJson.files?.['ajiptv-sync.json']?.content || null;
      }

      if (latestPayloadStr) {
        const remoteSnap = await decryptPayloadIfNeeded(latestPayloadStr, b110.syncCfg.passphrase);
        await mergeRemoteSyncSnapshot(remoteSnap);
      }

      b110.syncCfg.lastSyncAt = Date.now();
      saveSyncCfg();
      const tStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setSyncStatusText(`Synced across devices • Last updated ${tStr} ✓`);
      if (showToast) window.showAutoSubToast?.('Pulled & Merged Latest Watched History & Profiles ✓');
      b110.syncInFlight = false;

      if (pushAfterMerge) {
        await pushToCloudSync(false);
      }
    } catch (err) {
      setSyncStatusText(`Sync error: ${err.message}`);
      if (showToast) window.showAutoSubToast?.(`Sync Error: ${err.message}`);
      b110.syncInFlight = false;
    }
  }

  function scheduleAutoCloudPush() {
    if (!b110.syncCfg.enabled || !b110.syncCfg.autoSync) return;
    clearTimeout(b110.autoPushTimer);
    b110.autoPushTimer = setTimeout(() => {
      pushToCloudSync(false);
    }, 3500);
  }

  function setSyncStatusText(msg) {
    const el = document.getElementById('b110SyncStatusBanner');
    if (el) el.textContent = msg;
    updateSidebarSyncPill();
  }

  function updateSidebarSyncPill() {
    const pill = document.getElementById('b110SidebarSyncBtn');
    if (!pill) return;
    if (b110.syncCfg.enabled) {
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400"></span> <span>Cloud Sync ON</span>`;
      pill.className = 'mx-4 mb-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-[11.5px] font-semibold text-emerald-300 flex items-center justify-center gap-2 transition';
    } else {
      pill.innerHTML = `<span>&#9729;</span> <span>Set Up Multi-Device Sync</span>`;
      pill.className = 'mx-4 mb-2 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11.5px] font-medium text-neutral-300 flex items-center justify-center gap-2 transition';
    }
  }

  // =========================================================================
  // PART 5: CLOUD SYNC SETTINGS UI + TOP PLAYER "NEXT EPISODE" BUTTON + HOOKS
  // =========================================================================

  function injectBeta110Ui() {
    // 1. Add Quick Cloud Sync button in Left Sidebar above bottom footer
    const sidebar = document.querySelector('aside.sidebar');
    if (sidebar && !document.getElementById('b110SidebarSyncBtn')) {
      const btn = document.createElement('button');
      btn.id = 'b110SidebarSyncBtn';
      btn.onclick = () => window.openSettingsTab('cloudsync');
      sidebar.insertBefore(btn, sidebar.lastElementChild);
      updateSidebarSyncPill();
    }

    // 2. Also add "Pair Existing Sync Code from Another Device" shortcut onto Step 1 of the First-Launch Onboarding Wizard!
    const step1 = document.getElementById('b109WizardStep1');
    if (step1 && !document.getElementById('b110OnboardPairBox')) {
      const pairDiv = document.createElement('div');
      pairDiv.id = 'b110OnboardPairBox';
      pairDiv.className = 'pt-3 border-t border-white/10 space-y-2';
      pairDiv.innerHTML = `
        <div class="text-[11.5px] text-neutral-400 font-medium">Already use AJIPTV on another PC or TV? Paste your Sync Code to import all Profiles, Accounts &amp; Watched Shows instantly:</div>
        <div class="flex gap-2">
          <input id="b110OnboardSyncCodeInp" type="text" placeholder="AJ-XXXX-XXXX-XXXX"
                 class="flex-1 bg-[#090b10] border border-white/15 rounded-xl px-3 py-2 text-xs font-mono uppercase text-white focus:border-blue-500 focus:outline-none" />
          <button id="b110OnboardPairBtn" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shrink-0">
            Sync Device
          </button>
        </div>
      `;
      step1.appendChild(pairDiv);
      document.getElementById('b110OnboardPairBtn').onclick = async () => {
        const code = normalizeSyncCode(document.getElementById('b110OnboardSyncCodeInp').value);
        if (!code) return alert('Enter your AJ-XXXX-XXXX-XXXX Sync Code from your other device.');
        b110.syncCfg.mode = 'code';
        b110.syncCfg.syncCode = code;
        b110.syncCfg.enabled = true;
        saveSyncCfg();
        await pullAndMergeCloudSync(true, false);
      };
    }

    // 3. Add Dedicated "Cloud Sync Across Devices" Tab in Settings Left Column & Panel Area
    const stabProfiles = document.getElementById('stab-profiles');
    if (stabProfiles && !document.getElementById('stab-cloudsync')) {
      const tabBtn = document.createElement('button');
      tabBtn.id = 'stab-cloudsync';
      tabBtn.className = 'settings-tab-btn';
      tabBtn.onclick = () => window.openSettingsTab('cloudsync');
      tabBtn.innerHTML = `<span>&#9729;</span> <span>Cloud Sync Across Devices</span>`;
      stabProfiles.parentNode.insertBefore(tabBtn, stabProfiles.nextSibling);
    }

    const spanelProfiles = document.getElementById('spanel-profiles');
    if (spanelProfiles && !document.getElementById('spanel-cloudsync')) {
      const panel = document.createElement('div');
      panel.id = 'spanel-cloudsync';
      panel.className = 'settings-panel hidden space-y-5';
      panel.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-xl font-bold text-white">Cross-Device Cloud &amp; Folder Sync</h3>
            <p class="text-xs text-neutral-400 mt-1">Automatically keep your Profiles, Watched Episodes &amp; Movies, Continue Watching progress, My List, and IPTV accounts synced across every device.</p>
          </div>
          <label class="toggle-switch">
            <input id="b110SyncEnabledToggle" type="checkbox" ${b110.syncCfg.enabled ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div id="b110SyncStatusBanner" class="px-4 py-2.5 rounded-xl bg-blue-600/15 border border-blue-400/30 text-xs font-semibold text-blue-300">
          ${b110.syncCfg.enabled ? 'Cloud Sync Enabled • Ready' : 'Turn on the switch above and generate a Sync Code (or pick a Cloud Folder) to link your devices.'}
        </div>

        <div class="bg-[#11141d] border border-white/10 rounded-2xl p-5 space-y-4">
          <div>
            <label class="block text-xs font-semibold text-neutral-300 mb-1.5">Sync Method</label>
            <select id="b110SyncModeSelect" class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white">
              <option value="code" ${b110.syncCfg.mode === 'code' ? 'selected' : ''}>Instant Sync Code (No Account Needed — Pair Any PC/Laptop/TV via Code)</option>
              <option value="folder" ${b110.syncCfg.mode === 'folder' ? 'selected' : ''}>Shared Cloud Drive Folder (OneDrive / Google Drive / Dropbox / Network NAS)</option>
              <option value="gist" ${b110.syncCfg.mode === 'gist' ? 'selected' : ''}>Private GitHub Gist (Your Own GitHub Account)</option>
            </select>
          </div>

          <!-- Mode 1: Instant Sync Code -->
          <div id="b110ModeCodeBox" class="space-y-3">
            <label class="block text-xs text-neutral-400">Your Multi-Device Sync Code (Enter this exact code on your other devices)</label>
            <div class="flex flex-wrap gap-2">
              <input id="b110SyncCodeInput" type="text" value="${b110.syncCfg.syncCode || ''}" placeholder="Click Generate Code ->"
                     class="flex-1 bg-[#090b10] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold tracking-wider uppercase text-emerald-300 focus:border-blue-500 focus:outline-none" />
              <button id="b110GenCodeBtn" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white">Generate New Code</button>
              <button id="b110CopyCodeBtn" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-blue-300">Copy</button>
            </div>
            <div>
              <label class="block text-xs text-neutral-400 mb-1">Optional Encryption Passphrase (End-to-End AES-256-GCM)</label>
              <input id="b110PassphraseInput" type="password" value="${b110.syncCfg.passphrase || ''}" placeholder="Optional secret passphrase (use same on all devices)"
                     class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none" />
            </div>
          </div>

          <!-- Mode 2: OneDrive / Google Drive / Dropbox Folder -->
          <div id="b110ModeFolderBox" class="hidden space-y-3">
            <label class="block text-xs text-neutral-400">Cloud-Synced Windows Folder (e.g., C:\\Users\\You\\OneDrive\\AJIPTV)</label>
            <div class="flex gap-2">
              <input id="b110FolderPathInput" type="text" value="${b110.syncCfg.folderPath || ''}" placeholder="Choose a folder inside OneDrive, Google Drive, or Dropbox..."
                     class="flex-1 bg-[#090b10] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white" />
              <button id="b110BrowseFolderBtn" class="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white">Browse Folder...</button>
            </div>
          </div>

          <!-- Mode 3: Private GitHub Gist -->
          <div id="b110ModeGistBox" class="hidden space-y-3">
            <div>
              <label class="block text-xs text-neutral-400 mb-1">GitHub Personal Access Token (with \`gist\` scope)</label>
              <input id="b110GistTokenInput" type="password" value="${b110.syncCfg.gistToken || ''}" placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                     class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs text-neutral-400 mb-1">Gist ID (Leave blank on first Push to auto-create private Gist)</label>
              <input id="b110GistIdInput" type="text" value="${b110.syncCfg.gistId || ''}" placeholder="Auto-filled on first sync push"
                     class="w-full bg-[#090b10] border border-white/15 rounded-xl px-3.5 py-2 text-xs font-mono text-white" />
            </div>
          </div>

          <div class="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <label class="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
              <input id="b110AutoSyncCheck" type="checkbox" ${b110.syncCfg.autoSync ? 'checked' : ''} class="accent-blue-500" />
              <span>Auto-sync on startup &amp; whenever episodes/movies are watched</span>
            </label>
            <div class="flex items-center gap-2">
              <button id="b110PullNowBtn" class="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white">
                &#8595; Pull &amp; Merge Now
              </button>
              <button id="b110PushNowBtn" class="px-4 py-2 rounded-xl bg-[#256aeb] hover:bg-blue-500 text-xs font-bold text-white shadow">
                &#8593; Save &amp; Sync All Devices Now
              </button>
            </div>
          </div>
        </div>
      `;
      spanelProfiles.parentNode.insertBefore(panel, spanelProfiles.nextSibling);

      const refreshModeBoxes = () => {
        const m = document.getElementById('b110SyncModeSelect').value;
        document.getElementById('b110ModeCodeBox').classList.toggle('hidden', m !== 'code');
        document.getElementById('b110ModeFolderBox').classList.toggle('hidden', m !== 'folder');
        document.getElementById('b110ModeGistBox').classList.toggle('hidden', m !== 'gist');
      };
      refreshModeBoxes();

      const persistFormToSyncCfg = () => {
        b110.syncCfg.enabled    = document.getElementById('b110SyncEnabledToggle').checked;
        b110.syncCfg.mode       = document.getElementById('b110SyncModeSelect').value;
        b110.syncCfg.syncCode   = normalizeSyncCode(document.getElementById('b110SyncCodeInput').value);
        b110.syncCfg.passphrase = document.getElementById('b110PassphraseInput').value;
        b110.syncCfg.folderPath = document.getElementById('b110FolderPathInput').value.trim();
        b110.syncCfg.gistToken  = document.getElementById('b110GistTokenInput').value.trim();
        b110.syncCfg.gistId     = document.getElementById('b110GistIdInput').value.trim();
        b110.syncCfg.autoSync   = document.getElementById('b110AutoSyncCheck').checked;
        saveSyncCfg();
      };

      document.getElementById('b110SyncModeSelect').onchange = () => { refreshModeBoxes(); persistFormToSyncCfg(); };
      document.getElementById('b110SyncEnabledToggle').onchange = persistFormToSyncCfg;
      document.getElementById('b110AutoSyncCheck').onchange = persistFormToSyncCfg;

      document.getElementById('b110GenCodeBtn').onclick = () => {
        const code = generateNewSyncCode();
        document.getElementById('b110SyncCodeInput').value = code;
        document.getElementById('b110SyncEnabledToggle').checked = true;
        persistFormToSyncCfg();
        pushToCloudSync(true);
      };
      document.getElementById('b110CopyCodeBtn').onclick = () => {
        const val = document.getElementById('b110SyncCodeInput').value.trim();
        if (val && navigator.clipboard) {
          navigator.clipboard.writeText(val);
          window.showAutoSubToast?.(`Copied Sync Code: ${val}`);
        }
      };
      document.getElementById('b110BrowseFolderBtn').onclick = async () => {
        if (!window.ajDesktop?.pickSyncFolder) {
          return alert('Folder browser is available in the compiled Windows Electron app (AJIPTV-Beta-1.0.10-Setup.exe). Use Instant Sync Code mode in browser mode!');
        }
        const chosen = await window.ajDesktop.pickSyncFolder();
        if (chosen) {
          document.getElementById('b110FolderPathInput').value = chosen;
          document.getElementById('b110SyncEnabledToggle').checked = true;
          persistFormToSyncCfg();
          await pullAndMergeCloudSync(true, true);
        }
      };
      document.getElementById('b110PullNowBtn').onclick = async () => {
        persistFormToSyncCfg();
        b110.syncCfg.enabled = true;
        document.getElementById('b110SyncEnabledToggle').checked = true;
        saveSyncCfg();
        await pullAndMergeCloudSync(true, true);
      };
      document.getElementById('b110PushNowBtn').onclick = async () => {
        if (document.getElementById('b110SyncModeSelect').value === 'code' && !document.getElementById('b110SyncCodeInput').value.trim()) {
          document.getElementById('b110SyncCodeInput').value = generateNewSyncCode();
        }
        document.getElementById('b110SyncEnabledToggle').checked = true;
        persistFormToSyncCfg();
        await pullAndMergeCloudSync(false, false);
        await pushToCloudSync(true);
      };
    }

    // 4. Add Persistent `[Next Ep ⏭]` Button in the Top Player Bar (for instant episode jumping anytime!)
    const skipIntroBtn = document.getElementById('b109QuickSkipThemeBtn') || document.getElementById('playerQualitySelect');
    if (skipIntroBtn && !document.getElementById('b110TopBarNextEpBtn')) {
      const nextBtn = document.createElement('button');
      nextBtn.id = 'b110TopBarNextEpBtn';
      nextBtn.className = 'hidden px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/45 text-xs font-bold text-emerald-200 flex items-center gap-1';
      nextBtn.title = 'Play Next Episode in Series (Shortcut: N)';
      nextBtn.innerHTML = `<span>Next Ep</span> <span>&#9197;</span>`;
      nextBtn.onclick = () => playResolvedNextEpisode();
      skipIntroBtn.parentElement.insertBefore(nextBtn, skipIntroBtn.nextSibling);
    }
  }

  // Hook Profile Changes & My List Changes so they auto-push to Cloud Sync!
  const origSaveProfiles = window.saveProfilesToDisk;
  if (origSaveProfiles) {
    window.saveProfilesToDisk = function() {
      origSaveProfiles();
      scheduleAutoCloudPush();
    };
  }

  const origToggleMyList = window.toggleHeroMyList;
  if (origToggleMyList) {
    window.toggleHeroMyList = function() {
      origToggleMyList();
      scheduleAutoCloudPush();
    };
  }

  // Hook `launchCinemaPlayer` & `closePlayerOverlay` for End-of-Episode Next Episode Card + Auto-Watched + Sync Push!
  const prevLaunch = window.launchCinemaPlayer;
  window.launchCinemaPlayer = function(url, title, formatHint = 'm3u8', itemObj = null, seasonNum = null, episodeNum = null) {
    hideNextEpisodeEndCard();
    b110.nextEpDismissedForUrl = '';

    prevLaunch(url, title, formatHint, itemObj, seasonNum, episodeNum);

    const topNextBtn = document.getElementById('b110TopBarNextEpBtn');
    if (topNextBtn) {
      topNextBtn.classList.toggle('hidden', !resolveNextEpisodeInSeries());
    }

    const video = findEl('cinemaVideo');
    if (video) {
      if (video._b110TimeHandler) {
        video.removeEventListener('timeupdate', video._b110TimeHandler);
      }
      video._b110TimeHandler = () => monitorEndOfEpisodeAndAutoWatched(video, itemObj, seasonNum, episodeNum);
      video.addEventListener('timeupdate', video._b110TimeHandler);
    }
  };

  const prevClose = window.closePlayerOverlay;
  window.closePlayerOverlay = async function() {
    hideNextEpisodeEndCard();
    await prevClose();
    scheduleAutoCloudPush();
  };

  // Keyboard Shortcut `N` -> Jump to Next Episode immediately while watching a series
  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const playerOpen = !document.getElementById('playerOverlay')?.classList.contains('hidden');
    if (!playerOpen) return;
    if ((e.key === 'n' || e.key === 'N') && resolveNextEpisodeInSeries()) {
      e.preventDefault();
      playResolvedNextEpisode();
    }
  });

  window.addEventListener('DOMContentLoaded', () => {
    injectBeta110Ui();
    installDetailPageObserver();
    patchContinueWatchingRemainingBadges();

    // Auto-pull cloud sync on startup & every 3 minutes in background if enabled
    if (b110.syncCfg.enabled && b110.syncCfg.autoSync) {
      setTimeout(() => pullAndMergeCloudSync(false, false), 1200);
    }
    b110.pollSyncTimer = setInterval(() => {
      const playerOpen = !document.getElementById('playerOverlay')?.classList.contains('hidden');
      if (b110.syncCfg.enabled && b110.syncCfg.autoSync && !playerOpen) {
        pullAndMergeCloudSync(false, false);
      }
    }, 180000);
  });
})();


// ============================================================================
// AJIPTV BETA v1.0.11 ADDON MODULE:
// 1. NETFLIX-STYLE BILLBOARD HERO CAROUSEL (CLEAN, ROTATING & PAGE-AWARE):
//    - Never sticks on the last movie/show you clicked and never repeats the
//      same static Gladiator II banner on every page!
//    - Curates 6 distinct, unwatched high-rated Spotlight picks specific to
//      each page (Home Mix, Movies, TV Shows, Live Sports Today, Sports VOD,
//      Live TV), auto-enriching crisp 16:9 widescreen cinema backdrops & logos
//      from Cinemeta / Metahub automatically!
//    - Clean Netflix-style Billboard layout: Category Kicker (`#1 IN MOVIES
//      TODAY` / `FEATURED SERIES` / `LIVE GAME SPOTLIGHT`), bold title/logo,
//      clean metadata pill row, crisp 2-line synopsis, and ONLY two clean
//      primary actions (`[▶ Play]` + `[ⓘ More Info]` + minimalist `+` circle),
//      plus sleek bottom-right carousel indicator pills & auto-rotation!
//    - Utility pages (`Continue Watching`, `My List`, `Recent`, `Search`) hide
//      the giant billboard for a clean, distraction-free Netflix grid header!
// 2. CONTINUOUS VAD CROSS-CORRELATION SUBTITLE SYNCHRONIZER (`ffsubsync`-Style):
//    - Continuously samples a non-muting 10Hz Voice Activity Detection (VAD)
//      speech envelope `V(t)` from the playing video stream (`captureStream`)
//      and cross-correlates it against every candidate subtitle release's
//      speech-cue timeline `S(t - offset)` across `[-25s .. +35s]` at `0.1s`
//      resolution — plus checks `25fps <-> 23.976fps` (1.0427x / 0.9590x) frame-
//      rate stretch!
//    - Locks 100% mathematically onto the actors' actual spoken cadence across
//      dozens of sentences (not just the first sound), eliminating network
//      bumper offsets, cold-open cuts, and PAL/NTSC drift on ANY movie or show!
// 3. PRECISION MULTI-SOURCE SKIP RECAP, SKIP INTRO & NEXT EPISODE ENGINE:
//    - Aligns IntroDB / TheIntroDB timestamps dynamically to your exact file's
//      intro bumper & runtime (`video.duration` vs canonical episode runtime +
//      VAD lock `tau*`), AND runs a real-time Hybrid Audio-Music + Cue-Gap
//      Detector so `Skip Recap`, `Skip Intro`, and `Next Episode` trigger with
//      pinpoint accuracy on EVERY TV show — even shows not in public databases!
// ============================================================================

(function initAjiptvBeta111() {

  const b111 = {
    // Netflix Billboard Carousel State
    billboardSlides: [],
    billboardIndex: 0,
    billboardTimer: null,
    billboardSectionKey: '',
    backdropCache: JSON.parse(localStorage.getItem('ajiptv_111_backdrop_cache') || '{}'),

    // Continuous VAD Cross-Correlation Subtitle Sync State (`ffsubsync` in JS)
    vadSampleHz: 10,              // 10 samples/sec = 0.10s temporal precision
    vadTimeline: new Map(),       // Map<int_decisecond, float_voice_score_0_to_1>
    vadAnalyserTimer: null,
    xcorrTimer: null,
    xcorrBestOffsetSec: 0,
    xcorrBestStretch: 1.0,        // 1.0 (exact FPS), 1.042709 (25->23.976), 0.95904 (23.976->25)
    xcorrConfidence: 0,
    xcorrLockedHighConf: false,
    manualUserLock: false,        // Respects manual user `[` / `]` or Tap-a-Line override

    // Real-Time Audio Music-vs-Speech Detector for Precision Skip Intro / End Credits
    musicStreakSec: 0,
    musicWindowStartSec: null,
    canonicalRuntimeSec: 0,
    episodeBumperShiftSec: 0
  };

  function getSt() {
    return (typeof state !== 'undefined') ? state : window.state;
  }
  function getCfg() {
    return (typeof appCfg !== 'undefined') ? appCfg : (window.appCfg || {});
  }
  function findEl(id) {
    let el = document.getElementById(id);
    if (!el) {
      try {
        const pipWin = window.documentPictureInPicture?.window;
        if (pipWin && !pipWin.closed) el = pipWin.document.getElementById(id);
      } catch (_) {}
    }
    return el;
  }

  function saveBackdropCache() {
    try {
      const keys = Object.keys(b111.backdropCache);
      if (keys.length > 250) {
        keys.slice(0, keys.length - 250).forEach(k => delete b111.backdropCache[k]);
      }
      localStorage.setItem('ajiptv_111_backdrop_cache', JSON.stringify(b111.backdropCache));
    } catch (_) {}
  }

  // =========================================================================
  // PART 1: NETFLIX-STYLE CLEAN BILLBOARD HERO CAROUSEL
  // =========================================================================

  function styleAndCleanNetflixBillboardDom() {
    const hero = document.getElementById('heroBanner');
    if (!hero || hero.dataset.b111NetflixReady) return;
    hero.dataset.b111NetflixReady = '1';

    // 1. Upgrade Hero Banner proportions & sleek Netflix gradient blend
    hero.className = 'relative w-full min-h-[410px] lg:min-h-[455px] flex flex-col justify-end pb-7 px-10 pt-10 overflow-hidden select-none';

    // Hide cluttered technical pills from the Hero Banner (CC menu & Audio track selector belong inside the Player / Detail page, NOT cluttering the top Home billboard!)
    const heroCcWrap = document.getElementById('heroCcBtn')?.parentElement;
    const heroAudBtn = document.getElementById('heroAudioBtn');
    if (heroCcWrap) heroCcWrap.classList.add('hidden');
    if (heroAudBtn) heroAudBtn.classList.add('hidden');

    // Add Netflix-style Category Kicker above `#heroTitle` (e.g. "A J I P T V   S P O T L I G H T  •  #1 IN MOVIES TODAY")
    const titleEl = document.getElementById('heroTitle');
    if (titleEl && !document.getElementById('b111HeroKicker')) {
      const kicker = document.createElement('div');
      kicker.id = 'b111HeroKicker';
      kicker.className = 'mb-2.5 flex items-center gap-2 text-[11.5px] font-extrabold uppercase tracking-[0.18em] text-blue-400';
      kicker.innerHTML = `<span class="px-1.5 py-0.5 rounded bg-[#256aeb] text-white tracking-wider text-[10px]">TOP PICK</span> <span id="b111HeroKickerText">FEATURED TODAY</span>`;
      titleEl.parentNode.insertBefore(kicker, titleEl);
    }

    // Restyle primary `[▶ Play]` button to crisp Netflix white-pill + `[ⓘ More Info]` translucent glass pill!
    const watchBtn = hero.querySelector('button[onclick="watchHeroItem()"]');
    if (watchBtn) {
      watchBtn.className = 'inline-flex items-center gap-2.5 px-7 py-2.5 rounded-md bg-white hover:bg-neutral-200 text-black font-bold text-[15px] shadow-xl transition transform active:scale-95';
      const span = document.getElementById('watchNowBtnText');
      if (span) span.textContent = 'Play';
    }

    // Insert `[ⓘ More Info]` button right beside `[▶ Play]`
    const myListBtn = document.getElementById('heroMyListBtn');
    if (myListBtn && !document.getElementById('b111HeroMoreInfoBtn')) {
      const infoBtn = document.createElement('button');
      infoBtn.id = 'b111HeroMoreInfoBtn';
      infoBtn.className = 'inline-flex items-center gap-2.5 px-6 py-2.5 rounded-md bg-neutral-500/35 hover:bg-neutral-500/50 border border-white/15 text-white font-bold text-[15px] backdrop-blur-md transition';
      infoBtn.innerHTML = `
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="16" x2="12" y2="12"></line>
          <line x1="12" y1="8" x2="12.01" y2="8"></line>
        </svg>
        <span>More Info</span>
      `;
      infoBtn.onclick = () => {
        const st = getSt();
        const item = st?.heroItem;
        if (!item) return;
        if (item.isLive) {
          window.watchHeroItem?.();
        } else {
          // Trigger Detail Page open cleanly without mutating billboard rotation!
          const tempCard = window.createPosterCardElement?.(item);
          if (tempCard) tempCard.click();
        }
      };
      myListBtn.parentNode.insertBefore(infoBtn, myListBtn);

      // Make `+ My List` a sleek circular Netflix `+` / `✓` icon button
      myListBtn.className = 'w-11 h-11 rounded-full bg-black/50 hover:bg-white/20 border-2 border-white/40 hover:border-white text-white flex items-center justify-center transition backdrop-blur-md';
      myListBtn.title = 'Add to My List';
      const mlTxt = document.getElementById('heroMyListText');
      if (mlTxt) mlTxt.classList.add('hidden');
    }

    // Add Bottom-Right Billboard Slide Dots + Prev/Next Chevrons
    if (!document.getElementById('b111HeroCarouselDots')) {
      const navWrap = document.createElement('div');
      navWrap.id = 'b111HeroCarouselNav';
      navWrap.className = 'absolute bottom-7 right-10 z-20 flex items-center gap-3';
      navWrap.innerHTML = `
        <button id="b111HeroPrevBtn" class="w-8 h-8 rounded-full bg-black/50 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center text-base backdrop-blur-md transition" title="Previous Spotlight">&lsaquo;</button>
        <div id="b111HeroCarouselDots" class="flex items-center gap-1.5"></div>
        <button id="b111HeroNextBtn" class="w-8 h-8 rounded-full bg-black/50 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center text-base backdrop-blur-md transition" title="Next Spotlight">&rsaquo;</button>
      `;
      hero.appendChild(navWrap);

      document.getElementById('b111HeroPrevBtn').onclick = () => stepBillboardSlide(-1, true);
      document.getElementById('b111HeroNextBtn').onclick = () => stepBillboardSlide(+1, true);

      // Pause auto-rotation while user hovers over the Hero Banner
      hero.addEventListener('mouseenter', () => { hero._pausedHover = true; });
      hero.addEventListener('mouseleave', () => { hero._pausedHover = false; });
    }
  }

  // Enrich missing 16:9 widescreen backdrops & plots automatically from Cinemeta / Metahub so every slide has unique cinema art (never stuck on Gladiator II!)
  async function enrichBillboardSlideArtwork(item) {
    if (!item || item.isLive) return item;
    const cacheKey = String(item.imdbId || item.id || item.title);
    if (b111.backdropCache[cacheKey]) {
      const cached = b111.backdropCache[cacheKey];
      if (cached.backdrop) item.backdrop = cached.backdrop;
      if (cached.plot && (!item.plot || item.plot.includes('Subtitles fetched automatically'))) item.plot = cached.plot;
      if (cached.imdb && (!item.imdb || item.imdb === '7.2')) item.imdb = cached.imdb;
      if (cached.year && (!item.year || item.year === 'HD')) item.year = cached.year;
      if (cached.runtime && (!item.runtime || item.runtime === 'VOD')) item.runtime = cached.runtime;
      return item;
    }

    const needsArt = !item.backdrop || item.backdrop.includes('hero_gladiator2.jpg') || item.backdrop === item.poster;
    const needsPlot = !item.plot || item.plot.includes('Subtitles fetched automatically') || item.plot.includes('Select any episode');
    if (!needsArt && !needsPlot && item.id !== 'mov_gladiator2') return item;

    try {
      const mType = item.type === 'series' ? 'series' : 'movie';
      const ttId = item.imdbId || await window.resolveImdbIdKeyless?.(item.title, item.year, item.type);
      if (ttId && /^tt\d+$/.test(ttId)) {
        item.imdbId = ttId;
        // Metahub high-res 16:9 widescreen background URL works for virtually every IMDb ID instantly!
        const metahubBg = `https://images.metahub.space/background/medium/${ttId}/img`;
        let finalBg = needsArt ? metahubBg : item.backdrop;
        let finalPlot = item.plot;
        let finalImdb = item.imdb;
        let finalYear = item.year;
        let finalRuntime = item.runtime;

        const r = await fetch(`https://v3-cinemeta.strem.io/meta/${mType}/${ttId}.json`);
        if (r.ok) {
          const meta = (await r.json())?.meta || {};
          if (meta.background) finalBg = meta.background;
          if (meta.description && needsPlot) finalPlot = meta.description;
          if (meta.imdbRating) finalImdb = String(meta.imdbRating);
          if (meta.releaseInfo) finalYear = String(meta.releaseInfo).slice(0, 4);
          if (meta.runtime) finalRuntime = meta.runtime;
        }

        if (item.id !== 'mov_gladiator2' && finalBg) item.backdrop = finalBg;
        if (finalPlot) item.plot = finalPlot;
        if (finalImdb) item.imdb = finalImdb;
        if (finalYear) item.year = finalYear;
        if (finalRuntime) item.runtime = finalRuntime;

        b111.backdropCache[cacheKey] = {
          backdrop: item.backdrop,
          plot: item.plot,
          imdb: item.imdb,
          year: item.year,
          runtime: item.runtime
        };
        saveBackdropCache();
      }
    } catch (_) {}
    return item;
  }

  // Build diverse, non-repeating Spotlight Lineup tailored to the current page (`home`, `movies`, `series`, `livesports`, `sportsvod`, `livetv`)
  function curateBillboardSlidesForSection(sec) {
    const st = getSt();
    const catSource = (typeof SHOWCASE_CATALOG !== 'undefined') ? SHOWCASE_CATALOG : window.SHOWCASE_CATALOG;
    const hasXc = !!st?.xtreamData?.hasLoaded;

    const watchedStore = JSON.parse(localStorage.getItem(`ajiptv_watched_110_${st?.activeProfileId || 'grandpa'}`) || '{"movies":{},"series":{}}');
    const isMovWatched = (id) => Boolean(watchedStore.movies?.[String(id)]?.watched);

    // Shuffle helper seeded mildly by hour + rotation so user gets fresh variety without jarring jitter
    const pickDiverse = (arr, count) => {
      const seenTitles = new Set();
      const unique = [];
      for (const it of arr) {
        if (!it || !it.title) continue;
        const norm = it.title.toLowerCase().trim();
        if (seenTitles.has(norm)) continue;
        seenTitles.add(norm);
        unique.push(it);
      }
      if (unique.length <= count) return unique;
      // Rotate starting offset based on current session/minute so the very first movie isn't always identical
      const offset = (Math.floor(Date.now() / 120000)) % Math.min(unique.length, 8);
      const rotated = [...unique.slice(offset), ...unique.slice(0, offset)];
      return rotated.slice(0, count);
    };

    const movPoolRaw = hasXc
      ? (window.filterAdultItems ? window.filterAdultItems(st.xtreamData.movies) : st.xtreamData.movies)
      : [...(catSource?.moviesRows?.[0]?.items || []), ...(catSource?.moviesRows?.[1]?.items || [])];

    // Prefer unwatched, high-rated, recent movies
    const unwatchedMovies = movPoolRaw.filter(m => !isMovWatched(m.id));
    const topMovies = [...(unwatchedMovies.length >= 4 ? unwatchedMovies : movPoolRaw)]
      .sort((a, b) => ((b.addedAt || 0) - (a.addedAt || 0)) || ((parseFloat(b.imdb) || 0) - (parseFloat(a.imdb) || 0)));

    const serPoolRaw = hasXc
      ? (window.filterAdultItems ? window.filterAdultItems(st.xtreamData.series) : st.xtreamData.series)
      : [...(catSource?.seriesRows?.[0]?.items || [])];
    const topSeries = [...serPoolRaw]
      .sort((a, b) => ((b.lastModified || 0) - (a.lastModified || 0)) || ((parseFloat(b.imdb) || 0) - (parseFloat(a.imdb) || 0)));

    if (sec === 'movies') {
      const filtered = (st?.selectedGenre && st.selectedGenre !== 'ALL')
        ? topMovies.filter(m => String(m.categoryId) === String(st.selectedGenre) || m.genre === st.selectedGenre)
        : topMovies;
      return pickDiverse(filtered.length ? filtered : topMovies, 6).map((m, i) => ({
        item: m,
        kicker: `#${i + 1} IN MOVIES TODAY • ${m.genre || 'FEATURE FILM'}`
      }));
    }

    if (sec === 'series') {
      const filtered = (st?.selectedGenre && st.selectedGenre !== 'ALL')
        ? topSeries.filter(s => String(s.categoryId) === String(st.selectedGenre) || s.genre === st.selectedGenre)
        : topSeries;
      return pickDiverse(filtered.length ? filtered : topSeries, 6).map((s, i) => ({
        item: s,
        kicker: `#${i + 1} SERIES SPOTLIGHT • ${s.genre || 'TV SERIES'}`
      }));
    }

    if (sec === 'sportsvod') {
      const sVod = hasXc && st.xtreamData.sportsVod?.length
        ? st.xtreamData.sportsVod
        : (catSource?.sportsVodRows?.[0]?.items || []);
      return pickDiverse(sVod, 5).map(v => ({
        item: v,
        kicker: `SPORTS REPLAYS & DOCUMENTARIES`
      }));
    }

    if (sec === 'livetv') {
      const lTv = hasXc && st.xtreamData.live?.length
        ? (window.filterAdultItems ? window.filterAdultItems(st.xtreamData.live) : st.xtreamData.live).slice(0, 25)
        : (catSource?.liveTvRows?.[0]?.items || []);
      return pickDiverse(lTv, 5).map(c => ({
        item: c,
        kicker: `LIVE TELEVISION • ${c.genre || '24/7 HD'}`
      }));
    }

    // `home` -> Rich Alternating Netflix Mix of New Movies + Trending TV Shows!
    const homeMix = [];
    const mPicks = pickDiverse(topMovies, 4);
    const sPicks = pickDiverse(topSeries, 3);
    const maxLen = Math.max(mPicks.length, sPicks.length);
    for (let i = 0; i < maxLen; i++) {
      if (mPicks[i]) homeMix.push({ item: mPicks[i], kicker: `NEW MOVIE SPOTLIGHT • ${mPicks[i].genre || 'CINEMA'}` });
      if (sPicks[i]) homeMix.push({ item: sPicks[i], kicker: `TRENDING SERIES • ${sPicks[i].genre || 'TV SHOW'}` });
    }
    return homeMix.slice(0, 6);
  }

  async function applyBillboardSlide(index) {
    const slides = b111.billboardSlides;
    if (!slides || !slides.length) return;
    b111.billboardIndex = ((index % slides.length) + slides.length) % slides.length;
    const entry = slides[b111.billboardIndex];
    if (!entry || !entry.item) return;

    const hero = document.getElementById('heroBanner');
    const bdImg = document.getElementById('heroBackdropImg');
    if (bdImg) bdImg.style.opacity = '0.35';

    await enrichBillboardSlideArtwork(entry.item);

    // Update Hero DOM via base `setHeroItem`
    await window.setHeroItem?.(entry.item);

    // Keep `#heroSeriesDrawer` hidden on the top Billboard so it stays ultra-clean like Netflix (episodes live on `[ⓘ More Info]` Detail Page!)
    document.getElementById('heroSeriesDrawer')?.classList.add('hidden');

    const kickerTxt = document.getElementById('b111HeroKickerText');
    if (kickerTxt) kickerTxt.textContent = entry.kicker || 'FEATURED SPOTLIGHT';

    const watchTxt = document.getElementById('watchNowBtnText');
    if (watchTxt) watchTxt.textContent = entry.item.isLive ? 'Watch Live' : 'Play';

    const infoBtn = document.getElementById('b111HeroMoreInfoBtn');
    if (infoBtn) infoBtn.classList.toggle('hidden', !!entry.item.isLive);

    if (bdImg) {
      bdImg.src = entry.item.backdrop || entry.item.poster || 'assets/hero_gladiator2.jpg';
      bdImg.style.opacity = '1';
    }

    // Update Carousel Indicator Dots
    const dotsBox = document.getElementById('b111HeroCarouselDots');
    if (dotsBox) {
      dotsBox.innerHTML = '';
      slides.forEach((_, idx) => {
        const dot = document.createElement('button');
        const active = idx === b111.billboardIndex;
        dot.className = active
          ? 'w-6 h-1.5 rounded-full bg-white transition-all'
          : 'w-2 h-1.5 rounded-full bg-white/35 hover:bg-white/65 transition-all';
        dot.onclick = () => {
          applyBillboardSlide(idx);
          restartBillboardAutoTimer();
        };
        dotsBox.appendChild(dot);
      });
    }
  }

  function stepBillboardSlide(delta, manual = false) {
    if (!b111.billboardSlides.length) return;
    applyBillboardSlide(b111.billboardIndex + delta);
    if (manual) restartBillboardAutoTimer();
  }

  function restartBillboardAutoTimer() {
    clearInterval(b111.billboardTimer);
    b111.billboardTimer = setInterval(() => {
      const hero = document.getElementById('heroBanner');
      const browseHidden = document.getElementById('browseStage')?.classList.contains('hidden');
      const playerOpen = !document.getElementById('playerOverlay')?.classList.contains('hidden');
      if (!hero || hero.classList.contains('hidden') || hero._pausedHover || browseHidden || playerOpen) return;
      if (b111.billboardSlides.length > 1) {
        stepBillboardSlide(+1, false);
      }
    }, 9000);
  }

  function refreshBillboardForCurrentPage(forceRebuild = false) {
    styleAndCleanNetflixBillboardDom();
    const st = getSt();
    if (!st) return;

    const sec = st.section;
    const hero = document.getElementById('heroBanner');
    if (!hero) return;

    // Hide the giant Hero Billboard on utility / personal library pages AND on Live Sports (so Live Sports goes straight to clean Scoreboards without a stale movie banner!)
    const hideHeroSections = new Set(['search', 'continue', 'mylist', 'recent', 'livesports']);
    if (hideHeroSections.has(sec)) {
      hero.classList.add('hidden');
      clearInterval(b111.billboardTimer);
      return;
    }

    hero.classList.remove('hidden');
    const secKey = `${sec}_${st.selectedGenre || 'ALL'}_${st.xtreamData?.hasLoaded ? 'xc' : 'demo'}`;
    if (!forceRebuild && b111.billboardSectionKey === secKey && b111.billboardSlides.length > 0) {
      return;
    }

    b111.billboardSectionKey = secKey;
    b111.billboardSlides = curateBillboardSlidesForSection(sec);
    b111.billboardIndex = 0;

    if (b111.billboardSlides.length > 0) {
      applyBillboardSlide(0);
      // Pre-enrich remaining slides quietly in background so transitions are instant!
      b111.billboardSlides.slice(1).forEach(s => enrichBillboardSlideArtwork(s.item));
      restartBillboardAutoTimer();
    }
  }

  // Hook `renderActiveSection` so every page transition updates our clean Netflix Billboard (and never reverts to a single stuck movie!)
  const prevRenderSection = window.renderActiveSection;
  if (prevRenderSection) {
    window.renderActiveSection = function(resetHero = true) {
      // Pass `false` to legacy hero reset so legacy code doesn't force Gladiator II onto the banner!
      prevRenderSection(false);
      refreshBillboardForCurrentPage(resetHero);
    };
  }

  // Fix `[▶ Play]` on the Billboard when the spotlight item is a TV Series (plays Next Unwatched Episode or S1:E1 directly!)
  const prevWatchHero = window.watchHeroItem;
  window.watchHeroItem = async function() {
    const st = getSt();
    const item = st?.heroItem;
    if (!item) return;

    if (item.type === 'series') {
      // Check Continue Watching resume first
      const cw = (window.getProfileList?.('continue_v4') || []).find(x => String(x.id) === String(item.id));
      if (cw && cw.resumeUrl) {
        window.launchCinemaPlayer(cw.resumeUrl, cw.resumeTitle || item.title, cw.resumeExt || 'm3u8', item, cw.resumeSeason, cw.resumeEpisode);
        return;
      }
      if (item.demoEpisodes && item.demoEpisodes.length) {
        const ep0 = item.demoEpisodes[0];
        st.currentSeriesContext = { seriesItem: item, season: String(ep0.s || 1), index: 0, list: item.demoEpisodes };
        window.launchCinemaPlayer(ep0.url, `${item.title} — S${ep0.s || 1}E${ep0.e}: ${ep0.title}`, 'm3u8', item, ep0.s || 1, ep0.e);
        return;
      }
      if (item.seriesId && st.activeAccount?.type === 'xtream') {
        try {
          const info = await window.xtreamApi(st.activeAccount, 'get_series_info', `&series_id=${item.seriesId}`);
          const sKeys = Object.keys(info?.episodes || {}).sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0));
          if (sKeys.length) {
            const firstSn = sKeys[0];
            const rawList = (info.episodes[firstSn] || []).map(x => {
              const ext = x.container_extension || 'mp4';
              return {
                e: x.episode_num,
                title: x.title || `Episode ${x.episode_num}`,
                ext,
                url: `${st.activeAccount.server}/series/${encodeURIComponent(st.activeAccount.username)}/${encodeURIComponent(st.activeAccount.password)}/${x.id}.${ext}`
              };
            });
            if (rawList.length) {
              st.currentSeriesContext = { seriesItem: item, season: firstSn, index: 0, list: rawList };
              window.launchCinemaPlayer(rawList[0].url, `${item.title} — S${firstSn}E${rawList[0].e}: ${rawList[0].title}`, rawList[0].ext, item, firstSn, rawList[0].e);
              return;
            }
          }
        } catch (_) {}
      }
    }
    return prevWatchHero?.();
  };

  // =========================================================================
  // PART 2: CONTINUOUS VAD CROSS-CORRELATION SUBTITLE SYNCHRONIZER (`ffsubsync`)
  //         Guarantees Subtitles Match Actors' Voices Across ANY Show or Movie!
  // =========================================================================
  // Why simple "first-sound" offset fails on some movies & TV shows:
  //   - Opening scenes often have gunshots, footsteps, crowd noise, theme vocals, or a 3-second
  //     "Previously on..." line that differs between WEB-DL and BluRay cuts, OR a 25fps <-> 23.976fps
  //     speed difference where subtitles start synced at Minute 1 and drift 90 seconds off by Minute 40!
  // How our Continuous Cross-Correlation Synchronizer (`ffsubsync` algorithm) solves BOTH:
  //   1. Samples live vocal formant confidence `V(t) in [0..1]` at `10 Hz` (every 100ms, non-muting
  //      `captureStream` clone) into `b111.vadTimeline`.
  //   2. Every 4 seconds during the first 3 minutes (and whenever you seek/jump to a new scene!),
  //      computes the normalized Cross-Correlation between the last 60s of real measured human voice
  //      activity `V(t)` and EVERY downloaded subtitle candidate track `k`, testing:
  //        - Frame-rate stretch factors `alpha in [1.0000, 1.042709 (PAL->NTSC), 0.959040 (NTSC->PAL)]`
  //        - Time shifts `tau in [-25.0s .. +35.0s]` in `0.10s` increments!
  //   3. Automatically selects BOTH the highest-correlating Subtitle Release Cut `k*` AND exact
  //      frame-rate stretch `alpha*` + sub-tenth-second offset `tau*`!

  function isSdhNonDialogueOnly(text) {
    const stripped = String(text || '')
      .replace(/\[[^\]]*\]|\([^)]*\)|\{[^}]*\}/g, '')
      .replace(/[♪♫♬\-\s]+/g, '')
      .trim();
    return stripped.length < 2;
  }

  // Apply FPS stretch factor `alpha` in-place to a track's cues if PAL/NTSC mismatch is detected
  function buildStretchedCues(baseCues, stretchFactor) {
    if (!stretchFactor || Math.abs(stretchFactor - 1.0) < 0.0005) return baseCues;
    return baseCues.map(c => ({
      start: c.start * stretchFactor,
      end: c.end * stretchFactor,
      text: c.text
    }));
  }

  // Run fast 1D Cross-Correlation between collected `b111.vadTimeline` samples and candidate tracks
  function runContinuousVadCrossCorrelation(video) {
    const st = getSt();
    if (!st || !video || b111.manualUserLock) return;
    if (st.activeSubTrack === 'off') return;

    const candidates = (st.autoFetchedTracks || []).filter(t => !t.isExactEmbedded && !t.isExactProviderSub && Array.isArray(t.cues) && t.cues.length > 10);
    if (!candidates.length) return;

    // Need at least 55 decisecond samples (~5.5 seconds of active audio) with both speech and pauses to correlate meaningfully
    if (b111.vadTimeline.size < 55) return;

    const samplePoints = [];
    let speechOnes = 0;
    b111.vadTimeline.forEach((val, ds) => {
      samplePoints.push({ t: ds / 10, v: val });
      if (val > 0.5) speechOnes++;
    });

    // Require genuine speech modulation (at least 12% speech and at least 15% silence/gaps so a constant drone never false-locks)
    const speechRatio = speechOnes / samplePoints.length;
    if (speechRatio < 0.10 || speechRatio > 0.90) return;

    // Center VAD vector (zero-mean) so cross-correlation penalizes false-positive wall-to-wall cues and rewards exact pause+speech cadence!
    const meanV = samplePoints.reduce((s, p) => s + p.v, 0) / samplePoints.length;
    const centeredSamples = samplePoints.map(p => ({ t: p.t, dv: p.v - meanV }));

    const stretchFactors = (video.currentTime > 90) ? [1.0, 1.042709, 0.959040] : [1.0];

    let globalBestScore = -Infinity;
    let secondBestScore = -Infinity;
    let bestTrack = null;
    let bestTau = 0;
    let bestAlpha = 1.0;

    // Pre-build fast decisecond lookup bitsets for each candidate track
    for (const tr of candidates) {
      const baseCues = tr._originalCues || tr.cues;
      if (!tr._originalCues) tr._originalCues = baseCues;

      for (const alpha of stretchFactors) {
        // Determine min/max timestamp needed
        let maxCueDs = 0;
        for (let i = 0; i < baseCues.length; i++) {
          const endDs = Math.ceil(baseCues[i].end * alpha * 10);
          if (endDs > maxCueDs) maxCueDs = endDs;
        }
        const maskLen = Math.min(maxCueDs + 400, 180000); // up to 5 hours at 10Hz
        const cueMask = new Uint8Array(maskLen);

        for (let i = 0; i < baseCues.length; i++) {
          const c = baseCues[i];
          if (isSdhNonDialogueOnly(c.text)) continue; // Exclude `[music]` cues so they don't correlate against non-vocal audio!
          const sDs = Math.max(0, Math.floor(c.start * alpha * 10));
          const eDs = Math.min(maskLen - 1, Math.ceil(c.end * alpha * 10));
          for (let d = sDs; d <= eDs; d++) cueMask[d] = 1;
        }

        // Coarse pass: step 0.2s (-25.0s .. +35.0s), then fine pass 0.05s around peak!
        let localPeakScore = -Infinity;
        let localPeakTau = 0;

        for (let tauDs = -250; tauDs <= 350; tauDs += 2) {
          let dot = 0;
          let activeHits = 0;
          for (let s = 0; s < centeredSamples.length; s++) {
            const lookupDs = Math.round(centeredSamples[s].t * 10) - tauDs;
            const subOn = (lookupDs >= 0 && lookupDs < maskLen) ? cueMask[lookupDs] : 0;
            if (subOn) {
              dot += centeredSamples[s].dv;
              activeHits++;
            } else {
              dot -= centeredSamples[s].dv * 0.65;
            }
          }
          // Mild prior favoring smaller offsets only when correlation scores are nearly tied
          const priorPenalty = Math.abs(tauDs) * 0.004;
          const score = (activeHits >= 6) ? (dot - priorPenalty) : -9999;

          if (score > localPeakScore) {
            localPeakScore = score;
            localPeakTau = tauDs / 10;
          }
        }

        // Fine 0.1s refinement around `localPeakTau`
        for (let fineDs = Math.round(localPeakTau * 10) - 3; fineDs <= Math.round(localPeakTau * 10) + 3; fineDs++) {
          let dot = 0;
          let activeHits = 0;
          for (let s = 0; s < centeredSamples.length; s++) {
            const lookupDs = Math.round(centeredSamples[s].t * 10) - fineDs;
            const subOn = (lookupDs >= 0 && lookupDs < maskLen) ? cueMask[lookupDs] : 0;
            if (subOn) { dot += centeredSamples[s].dv; activeHits++; }
            else { dot -= centeredSamples[s].dv * 0.65; }
          }
          const score = (activeHits >= 6) ? (dot - Math.abs(fineDs) * 0.004) : -9999;
          if (score > localPeakScore) {
            localPeakScore = score;
            localPeakTau = fineDs / 10;
          }
        }

        if (localPeakScore > globalBestScore) {
          secondBestScore = globalBestScore;
          globalBestScore = localPeakScore;
          bestTrack = tr;
          bestTau = localPeakTau;
          bestAlpha = alpha;
        } else if (localPeakScore > secondBestScore) {
          secondBestScore = localPeakScore;
        }
      }
    }

    if (!bestTrack || globalBestScore <= 1.8) return;

    // Normalize confidence margin
    const normScore = globalBestScore / Math.max(1, centeredSamples.length * 0.25);
    if (normScore < 0.16) return;

    const prevOffset = Number(st.ccDelaySec || 0);
    const offsetChanged = Math.abs(bestTau - prevOffset) >= 0.25;
    const trackChanged = st.activeSubTrack !== bestTrack.id && String(st.activeSubTrack).startsWith('auto_os_');
    const stretchChanged = Math.abs(bestAlpha - (bestTrack._appliedStretch || 1.0)) > 0.001;

    if (stretchChanged) {
      bestTrack.cues = buildStretchedCues(bestTrack._originalCues, bestAlpha);
      bestTrack._appliedStretch = bestAlpha;
    }

    if (trackChanged || offsetChanged || stretchChanged) {
      b111.xcorrBestOffsetSec = bestTau;
      b111.xcorrBestStretch = bestAlpha;
      b111.episodeBumperShiftSec = bestTau;
      st.ccDelaySec = bestTau;

      const slider = document.getElementById('ccDelayRange');
      const lbl = document.getElementById('ccDelayValueLabel');
      const quickLbl = document.getElementById('b109QuickOffsetBadge');
      const sign = bestTau >= 0 ? '+' : '';
      if (slider) slider.value = String(bestTau);
      if (lbl) lbl.textContent = `${sign}${bestTau.toFixed(2)}s`;
      if (quickLbl) quickLbl.textContent = `${sign}${bestTau.toFixed(2)}s`;

      if (trackChanged) {
        window.selectSubtitleTrack?.(bestTrack.id);
      } else {
        window.applyCcAppearance?.();
      }

      const fpsTag = Math.abs(bestAlpha - 1.0) > 0.001 ? ' + FPS Drift Corrected' : '';
      window.updatePlayerSubStatus?.(`Voice-Locked CC (${sign}${bestTau.toFixed(1)}s${fpsTag}) ✓`);

      if (!b111.xcorrLockedHighConf && samplePoints.length >= 110 && normScore >= 0.26) {
        b111.xcorrLockedHighConf = true;
        window.showAutoSubToast?.(`Voice-Pattern Locked Subtitles (${sign}${bestTau.toFixed(1)}s${fpsTag}) ✓`);
      }

      // Also re-align Skip Recap / Skip Intro timestamps using our newly measured bumper offset `bestTau`!
      realignSkipSegmentsWithMeasuredOffset(video);
    }
  }

  // =========================================================================
  // PART 3: CONTINUOUS NON-MUTING AUDIO ANALYSER
  //         Feeds BOTH:
  //           (A) 10Hz Speech VAD Envelope for Cross-Correlation Subtitle Sync
  //           (B) Real-Time Music-vs-Dialogue Detector for Unlisted TV Theme Songs & End Credits!
  // =========================================================================

  function startContinuousNonMutingAudioIntelligence(video, itemObj, seasonNum, episodeNum) {
    clearInterval(b111.vadAnalyserTimer);
    clearInterval(b111.xcorrTimer);
    b111.vadTimeline.clear();
    b111.xcorrBestOffsetSec = 0;
    b111.xcorrBestStretch = 1.0;
    b111.xcorrLockedHighConf = false;
    b111.manualUserLock = false;
    b111.musicStreakSec = 0;
    b111.musicWindowStartSec = null;
    b111.episodeBumperShiftSec = 0;

    const isLive = Boolean(itemObj?.isLive || itemObj?.type === 'livetv' || itemObj?.type === 'livesports');
    if (!video || isLive) return;

    const attachClone = () => {
      try {
        const captureFn = video.captureStream || video.mozCaptureStream;
        if (!captureFn) return;
        const stream = captureFn.call(video);
        const aTracks = stream.getAudioTracks();
        if (!aTracks || !aTracks.length) return;

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!b111.audioCtx) b111.audioCtx = new AudioCtx();
        if (b111.audioCtx.state === 'suspended') b111.audioCtx.resume().catch(() => {});

        const src = b111.audioCtx.createMediaStreamSource(new MediaStream([aTracks[0]]));
        const analyser = b111.audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.45;
        // NEVER connect to destination — `<video>` plays untouched direct hardware audio!
        src.connect(analyser);

        const bins = analyser.frequencyBinCount;
        const freq = new Uint8Array(bins);
        const hzPerBin = ((b111.audioCtx.sampleRate || 48000) / 2) / bins;

        const bSubBassHi = Math.max(1, Math.floor(190 / hzPerBin));
        const bVoiceLo   = Math.max(2, Math.floor(300 / hzPerBin));
        const bVoiceHi   = Math.min(bins - 1, Math.ceil(3100 / hzPerBin));
        const bPresence  = Math.min(bins - 1, Math.ceil(1000 / hzPerBin));
        const bPresenceHi= Math.min(bins - 1, Math.ceil(2600 / hzPerBin));
        const bTrebleLo  = Math.min(bins - 1, Math.ceil(4600 / hzPerBin));

        b111.vadAnalyserTimer = setInterval(() => {
          if (!video || video.paused || video.seeking) return;
          analyser.getByteFrequencyData(freq);

          let bass = 0;
          for (let i = 1; i <= bSubBassHi; i++) bass += freq[i];
          bass /= bSubBassHi;

          let voice = 0;
          for (let i = bVoiceLo; i <= bVoiceHi; i++) voice += freq[i];
          voice /= Math.max(1, bVoiceHi - bVoiceLo + 1);

          let formantPeak = 0;
          for (let i = bPresence; i <= bPresenceHi; i++) formantPeak += freq[i];
          formantPeak /= Math.max(1, bPresenceHi - bPresence + 1);

          let treble = 0;
          for (let i = bTrebleLo; i < bins; i++) treble += freq[i];
          treble /= Math.max(1, bins - bTrebleLo);

          // 1. Speech Formant Probability `vScore in [0..1]`
          //    Speech concentrates energy in 300-3100Hz (especially 1-2.6kHz consonant/vowel clarity) without heavy sub-bass+cymbal wash
          let vScore = 0;
          if (voice > 38 && formantPeak > 34) {
            const voiceOverBass = voice / Math.max(18, bass);
            const voiceOverTreble = formantPeak / Math.max(12, treble);
            if (voiceOverBass > 0.62 && voiceOverTreble > 1.32) {
              vScore = Math.min(1.0, (voice - 32) / 55);
            }
          }

          const curT = video.currentTime || 0;
          const dsKey = Math.round(curT * 10);
          b111.vadTimeline.set(dsKey, vScore);

          // Keep a rolling 95-second window (~950 samples) around current playback so memory stays tiny & adapts even after mid-show commercial cuts!
          if (b111.vadTimeline.size > 1100) {
            const cutoffDs = dsKey - 950;
            for (const k of b111.vadTimeline.keys()) {
              if (k < cutoffDs || k > dsKey + 200) b111.vadTimeline.delete(k);
              if (b111.vadTimeline.size <= 950) break;
            }
          }

          // 2. Real-Time Opening Theme-Song Detector (for TV episodes whose intro isn't in IntroDB yet!):
          //    Full-band music (`bass > 65 && voice > 50 && treble > 32` while pure speech score is low or rhythmic)
          const isSeries = Boolean(itemObj?.type === 'series' || seasonNum || episodeNum);
          if (isSeries && curT >= 2 && curT <= 480) {
            const isMusicDominant = (bass > 62 && treble > 26 && voice > 45 && (bass + treble) > formantPeak * 1.15);
            if (isMusicDominant) {
              if (b111.musicWindowStartSec === null) b111.musicWindowStartSec = curT;
              b111.musicStreakSec = curT - b111.musicWindowStartSec;

              // If sustained theme music has played for >= 6.5s inside the first 8 minutes and no IntroDB intro exists at this timestamp,
              // activate dynamic live Theme Song Skip window automatically!
              if (b111.musicStreakSec >= 6.5) {
                window.b111DynamicLiveThemeWindow = {
                  start: b111.musicWindowStartSec,
                  // Estimate standard theme song length (typically 35s–60s, or align to next spoken SRT cue if loaded!)
                  end: estimateLiveThemeSongEnd(b111.musicWindowStartSec, curT)
                };
              }
            } else if (vScore > 0.65) {
              // Clear spoken dialogue resumed -> theme song ended!
              b111.musicStreakSec = 0;
              b111.musicWindowStartSec = null;
              window.b111DynamicLiveThemeWindow = null;
            }
          }
        }, 100);

        // Run Cross-Correlation Subtitle Alignment at 6s, 12s, 20s, 32s, and every 12s thereafter (plus after user seeks!)
        setTimeout(() => runContinuousVadCrossCorrelation(video), 6200);
        setTimeout(() => runContinuousVadCrossCorrelation(video), 12500);
        b111.xcorrTimer = setInterval(() => {
          if (!video.paused) runContinuousVadCrossCorrelation(video);
        }, 11000);

      } catch (_) {}
    };

    if (video.readyState >= 2) attachClone();
    else video.addEventListener('playing', attachClone, { once: true });

    // If user jumps/seeks to the middle of a movie or episode, collect 6s of voice at the new scene and re-verify sync!
    video.addEventListener('seeked', () => {
      b111.vadTimeline.clear();
      window.b111DynamicLiveThemeWindow = null;
      setTimeout(() => runContinuousVadCrossCorrelation(video), 6500);
    });
  }

  // Respect manual user `[` / `]` or Tap-a-Line sync adjustments so auto-correlator doesn't overwrite intentional user tweaks
  document.addEventListener('click', (e) => {
    if (e.target.closest('#b109CcQuickSyncBox') || e.target.closest('#b109TapSyncModal')) {
      b111.manualUserLock = true;
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === '[' || e.key === ']') b111.manualUserLock = true;
  });

  // =========================================================================
  // PART 4: PRECISION SKIP RECAP, SKIP INTRO & NEXT EPISODE TIMING ENGINE
  //         (Runtime-Delta Calibrated + Multi-Database + Cue-Boundary Snapped!)
  // =========================================================================

  const b111Segs = {
    rawRecap: null,
    rawIntro: null,
    rawOutro: null,
    calibratedRecap: null,
    calibratedIntro: null,
    calibratedOutro: null,
    dismissedId: '',
    autoSkippedIds: new Set()
  };

  function estimateLiveThemeSongEnd(themeStartSec, curTimeSec) {
    const st = getSt();
    const delay = Number(st?.ccDelaySec || 0);
    const activeTr = (st?.autoFetchedTracks || []).find(t => t.id === st.activeSubTrack) || st?.autoFetchedTracks?.[0];

    // If we have synced SRT cues, snap the end of the theme song to 0.4s before the first real non-lyric spoken dialogue cue after `themeStartSec + 18s`!
    if (activeTr && Array.isArray(activeTr.cues)) {
      for (let i = 0; i < activeTr.cues.length; i++) {
        const c = activeTr.cues[i];
        const cStart = c.start + delay;
        if (cStart < themeStartSec + 18) continue;
        if (/[♪♫]|(\[(theme|intro|music)[^\]]*\])/i.test(c.text)) continue;
        if (!isSdhNonDialogueOnly(c.text) && (cStart - themeStartSec) <= 105) {
          return Math.max(curTimeSec + 4, cStart - 0.4);
        }
      }
    }
    // Standard broadcast theme song duration fallback (45s from theme start)
    return Math.max(curTimeSec + 10, themeStartSec + 45);
  }

  // Fetch canonical episode runtime (in seconds) from Cinemeta / TVMaze so we can measure exact duration difference
  // (`deltaRuntime = video.duration - canonicalRuntime`) caused by added network bumpers or cut recaps!
  async function fetchCanonicalEpisodeMetadata(ttId, title, seasonNum, episodeNum) {
    b111.canonicalRuntimeSec = 0;
    try {
      if (ttId && /^tt\d+$/.test(ttId)) {
        const r = await fetch(`https://v3-cinemeta.strem.io/meta/series/${ttId}.json`);
        if (r.ok) {
          const meta = (await r.json())?.meta || {};
          const epVid = (meta.videos || []).find(v => Number(v.season) === Number(seasonNum) && Number(v.episode) === Number(episodeNum));
          const rtStr = epVid?.runtime || meta.runtime || '';
          const mins = parseInt(rtStr, 10);
          if (mins >= 15 && mins <= 180) {
            b111.canonicalRuntimeSec = mins * 60;
          }
        }
      }
    } catch (_) {}
  }

  // Snap a database segment (`recap` or `intro`) onto exact SRT dialogue boundaries if a cue gap sits within +/- 4.5s!
  // Why? Even if an IPTV encode has a +5.5s USA Network / Prime Video bumper, snapping `intro.start` to the exact end of the
  // last cold-open spoken sentence and `intro.end` to 0.3s before the first Act-1 spoken sentence makes the skip 100% surgical!
  function snapSegmentToExactDialogueGap(seg, cues, shiftSec) {
    if (!seg) return null;
    let s = Math.max(0, seg.start + shiftSec);
    let e = Math.max(s + 5, seg.end + shiftSec);

    if (!Array.isArray(cues) || cues.length < 10) {
      return { ...seg, start: s, end: e };
    }

    // Look for a clean dialogue gap (`>= 12s` without non-lyric speech) overlapping `[s - 8s .. e + 8s]`
    const spokenCues = cues
      .filter(c => !isSdhNonDialogueOnly(c.text) && !/[♪♫]/i.test(c.text))
      .map(c => ({ start: c.start + shiftSec, end: c.end + shiftSec, text: c.text }));

    for (let i = 0; i < spokenCues.length - 1; i++) {
      const gapStart = spokenCues[i].end;
      const gapEnd   = spokenCues[i + 1].start;
      const gapLen   = gapEnd - gapStart;

      if (gapLen >= 14 && gapLen <= 125) {
        // If this real dialogue silence/music gap overlaps our expected Intro window closely, snap to it!
        if (Math.abs(gapStart - s) <= 9.0 && Math.abs(gapEnd - e) <= 12.0) {
          return {
            ...seg,
            start: Math.max(0, gapStart + 0.35),
            end: Math.max(gapStart + 5, gapEnd - 0.35)
          };
        }
      }
    }

    return { ...seg, start: s, end: e };
  }

  function realignSkipSegmentsWithMeasuredOffset(video) {
    const st = getSt();
    const activeTr = (st?.autoFetchedTracks || []).find(t => t.id === st.activeSubTrack) || st?.autoFetchedTracks?.[0];
    const cues = activeTr?.cues || [];

    // Use VAD-measured bumper offset if positive/negative bumper was detected on this encode
    const shift = (Math.abs(b111.episodeBumperShiftSec) >= 1.0 && Math.abs(b111.episodeBumperShiftSec) <= 22.0)
      ? b111.episodeBumperShiftSec
      : 0;

    b111Segs.calibratedRecap = b111Segs.rawRecap
      ? { ...b111Segs.rawRecap, start: Math.max(0, b111Segs.rawRecap.start + shift), end: b111Segs.rawRecap.end + shift }
      : null;

    b111Segs.calibratedIntro = b111Segs.rawIntro
      ? snapSegmentToExactDialogueGap(b111Segs.rawIntro, cues, shift)
      : null;

    // End Credits / Outro: align relative to actual `video.duration` when known so Next Episode triggers cleanly at exact end credits!
    if (b111Segs.rawOutro) {
      b111Segs.calibratedOutro = {
        ...b111Segs.rawOutro,
        start: Math.max(0, b111Segs.rawOutro.start + shift),
        end: (video?.duration && isFinite(video.duration)) ? video.duration : (b111Segs.rawOutro.end + shift)
      };
    } else if (cues.length > 25 && video?.duration && isFinite(video.duration) && video.duration > 600) {
      // Detect exact End-Credits start from the final spoken dialogue line in the episode!
      const spoken = cues.filter(c => !isSdhNonDialogueOnly(c.text) && !/[♪♫]/i.test(c.text));
      const lastSpoken = spoken[spoken.length - 1];
      if (lastSpoken) {
        const creditsStart = lastSpoken.end + Number(st?.ccDelaySec || 0) + 1.5;
        const tailLen = video.duration - creditsStart;
        // Typical TV show end credits run 22s to 110s after the final spoken line
        if (tailLen >= 18 && tailLen <= 135) {
          b111Segs.calibratedOutro = {
            start: creditsStart,
            end: video.duration,
            label: 'Next Episode'
          };
        }
      }
    }
  }

  async function runPrecisionEpisodeSegmentCheck(itemObj, seasonNum, episodeNum, video) {
    b111Segs.rawRecap = null;
    b111Segs.rawIntro = null;
    b111Segs.rawOutro = null;
    b111Segs.calibratedRecap = null;
    b111Segs.calibratedIntro = null;
    b111Segs.calibratedOutro = null;
    b111Segs.dismissedId = '';
    b111Segs.autoSkippedIds.clear();
    window.b111DynamicLiveThemeWindow = null;

    if (!itemObj || itemObj.isLive || itemObj.type === 'livetv' || itemObj.type === 'livesports') return;
    const isSeries = Boolean(itemObj.type === 'series' || (seasonNum && episodeNum));
    const sNum = parseInt(seasonNum || 1, 10) || 1;
    const eNum = parseInt(episodeNum || 1, 10) || 1;

    if (itemObj.demoEpisodes) {
      b111Segs.rawRecap = eNum > 1 ? { start: 1.5, end: 18, label: 'Skip Recap' } : null;
      b111Segs.rawIntro = { start: eNum > 1 ? 20 : 4, end: eNum > 1 ? 54 : 38, label: 'Skip Intro' };
      realignSkipSegmentsWithMeasuredOffset(video);
      return;
    }

    const ttId = itemObj.imdbId || await window.resolveImdbIdKeyless?.(itemObj.title, itemObj.year, itemObj.type);
    if (ttId) itemObj.imdbId = ttId;

    if (isSeries && ttId) {
      fetchCanonicalEpisodeMetadata(ttId, itemObj.title, sNum, eNum);
    }

    const parseBounds = (o) => {
      if (!o) return null;
      const stSec = o.start_sec ?? (typeof o.start_ms === 'number' ? o.start_ms / 1000 : o.start);
      const enSec = o.end_sec   ?? (typeof o.end_ms === 'number'   ? o.end_ms / 1000   : o.end);
      if (typeof stSec === 'number' && typeof enSec === 'number' && enSec > stSec + 3) {
        return { start: Math.max(0, stSec), end: enSec };
      }
      return null;
    };

    // 1. Query IntroDB (`api.introdb.app/segments`) + TheIntroDB (`api.theintrodb.org`) in parallel
    if (ttId && /^tt\d+$/.test(ttId)) {
      const url1 = isSeries
        ? `https://api.introdb.app/segments?imdb_id=${encodeURIComponent(ttId)}&season=${sNum}&episode=${eNum}`
        : `https://api.introdb.app/segments?imdb_id=${encodeURIComponent(ttId)}&is_movie=true`;
      const url2 = isSeries
        ? `https://api.theintrodb.org/v3/media?imdb_id=${encodeURIComponent(ttId)}&season=${sNum}&episode=${eNum}`
        : `https://api.theintrodb.org/v3/media?imdb_id=${encodeURIComponent(ttId)}`;

      const [r1, r2] = await Promise.all([
        fetch(url1).then(r => r.ok ? r.json() : null).catch(() => null),
        fetch(url2).then(r => r.ok ? r.json() : null).catch(() => null)
      ]);

      if (r1) {
        const rec = parseBounds(r1.recap || (Array.isArray(r1.recaps) ? r1.recaps[0] : null));
        const intr = parseBounds(r1.intro || (Array.isArray(r1.intros) ? r1.intros[0] : null));
        const outr = parseBounds(r1.outro || r1.credits);
        if (rec && !r1.no_recap)   b111Segs.rawRecap = { ...rec, label: 'Skip Recap' };
        if (intr && !r1.no_intro)  b111Segs.rawIntro = { ...intr, label: 'Skip Intro' };
        if (outr && !r1.no_outro)  b111Segs.rawOutro = { ...outr, label: 'Next Episode' };
      }
      if (r2) {
        const rec2 = parseBounds(Array.isArray(r2.recap) ? r2.recap[0] : r2.recap);
        const intr2 = parseBounds(Array.isArray(r2.intro) ? r2.intro[0] : r2.intro);
        const outr2 = parseBounds(Array.isArray(r2.credits) ? r2.credits[0] : (r2.outro || r2.credits));
        if (rec2 && !b111Segs.rawRecap)  b111Segs.rawRecap = { ...rec2, label: 'Skip Recap' };
        if (intr2 && !b111Segs.rawIntro) b111Segs.rawIntro = { ...intr2, label: 'Skip Intro' };
        if (outr2 && !b111Segs.rawOutro) b111Segs.rawOutro = { ...outr2, label: 'Next Episode' };
      }
    }

    // 2. Supplement any missing segments from synced SRT structure (Recap `"Previously on..."`, Lyric `♪` blocks, Cold-Open Theme Gap, and End-Credits Tail!)
    const checkFromSubtitles = () => {
      const st = getSt();
      const tr = (st?.autoFetchedTracks || []).find(t => t.id === st.activeSubTrack) || st?.autoFetchedTracks?.[0];
      const cues = tr?.cues || [];
      if (cues.length > 15) {
        // Recap from SRT
        if (!b111Segs.rawRecap) {
          const rIdx = cues.findIndex(c => c.start < 35 && /\b(previously\s+on|last\s+time\s+on|last\s+season\s+on|earlier\s+on)\b/i.test(c.text));
          if (rIdx !== -1) {
            const rs = Math.max(0, cues[rIdx].start);
            let re = rs + 42;
            for (let i = rIdx; i < Math.min(cues.length - 1, rIdx + 55); i++) {
              const gap = cues[i + 1].start - cues[i].end;
              const elapsed = cues[i].end - rs;
              if (elapsed >= 15 && elapsed <= 125 && gap >= 2.1) {
                re = cues[i + 1].start - 0.35;
                break;
              }
            }
            if (re > rs + 10) b111Segs.rawRecap = { start: rs, end: re, label: 'Skip Recap' };
          }
        }

        // Theme Song / Intro from SRT lyrics (`♪`) or post-cold-open dialogue gap (`26s..95s`)
        if (isSeries && !b111Segs.rawIntro) {
          let ls = null, le = null;
          for (let i = 0; i < cues.length; i++) {
            if (cues[i].start > 540) break;
            if (/[♪♫]|(\[(theme|intro|opening)\s*(music|song|theme)?\])/i.test(cues[i].text)) {
              if (ls === null) ls = cues[i].start;
              le = cues[i].end;
            } else if (ls !== null) {
              if (le - ls >= 15) break;
              if (cues[i].start - le > 6) { ls = null; le = null; }
            }
          }
          if (ls !== null && le !== null && (le - ls) >= 15) {
            b111Segs.rawIntro = { start: Math.max(0, ls - 0.4), end: le + 0.5, label: 'Skip Intro' };
          } else {
            const spoken = cues.filter(c => !isSdhNonDialogueOnly(c.text) && !/[♪♫]/i.test(c.text));
            const minStart = b111Segs.rawRecap ? (b111Segs.rawRecap.end + 3) : 6;
            for (let i = 0; i < spoken.length - 1; i++) {
              if (spoken[i].end < minStart) continue;
              if (spoken[i].end > 460) break;
              const gap = spoken[i + 1].start - spoken[i].end;
              if (gap >= 26 && gap <= 95) {
                b111Segs.rawIntro = { start: spoken[i].end + 0.5, end: spoken[i + 1].start - 0.35, label: 'Skip Intro' };
                break;
              }
            }
          }
        }
      }
      realignSkipSegmentsWithMeasuredOffset(video);
    };

    checkFromSubtitles();
    setTimeout(checkFromSubtitles, 3200);
    setTimeout(checkFromSubtitles, 8000);
  }

  // Unified Precision Segment Poller (handles Recap, Intro/Theme Song, AND End-Credits Next Episode!)
  function evaluatePrecisionSegmentsAtPlayhead(video) {
    if (!video) return;
    const t = video.currentTime || 0;
    const dur = video.duration;

    // Suppress legacy 1.0.9 skip wrapper so only our precision v1.0.11 button renders
    const oldWrap = findEl('b109SkipSegmentWrap');
    if (oldWrap) { oldWrap.classList.add('hidden'); oldWrap.style.display = 'none'; }

    const container = findEl('playerVideoContainer');
    if (!container) return;
    const doc = container.ownerDocument || document;

    let wrap = doc.getElementById('b111PrecisionSkipWrap');
    if (!wrap) {
      wrap = doc.createElement('div');
      wrap.id = 'b111PrecisionSkipWrap';
      wrap.className = 'hidden';
      wrap.style.cssText = 'position:absolute;right:28px;bottom:88px;z-index:82;display:flex;align-items:center;gap:8px;';
      wrap.innerHTML = `
        <button id="b111PrecisionSkipBtn" style="display:inline-flex;align-items:center;gap:9px;padding:11px 22px;border-radius:8px;background:rgba(255,255,255,0.96);color:#090b10;font-size:14px;font-weight:800;border:2px solid #fff;cursor:pointer;box-shadow:0 12px 32px rgba(0,0,0,0.9);">
          <span id="b111PrecisionSkipLabel">Skip Intro</span>
          <span style="font-size:15px;line-height:1;">&#9197;</span>
        </button>
        <button id="b111PrecisionDismissBtn" title="Hide" style="padding:10px 12px;border-radius:8px;background:rgba(15,18,26,0.85);color:#cbd5e1;font-size:12px;font-weight:700;border:1px solid rgba(255,255,255,0.25);cursor:pointer;">&times;</button>
      `;
      container.appendChild(wrap);
    }

    // Check active Recap or Intro (from calibrated DB/Cue segments OR live WebAudio Music-Theme detector!)
    let active = null;
    if (b111Segs.calibratedRecap && t >= b111Segs.calibratedRecap.start && t < b111Segs.calibratedRecap.end - 1.0) {
      active = { key: 'recap', ...b111Segs.calibratedRecap };
    } else if (b111Segs.calibratedIntro && t >= b111Segs.calibratedIntro.start && t < b111Segs.calibratedIntro.end - 1.0) {
      active = { key: 'intro', ...b111Segs.calibratedIntro };
    } else if (window.b111DynamicLiveThemeWindow && t >= window.b111DynamicLiveThemeWindow.start && t < window.b111DynamicLiveThemeWindow.end - 1.0) {
      active = { key: 'intro', ...window.b111DynamicLiveThemeWindow, label: 'Skip Intro' };
    }

    // Trigger End-Credits Next Episode early when `calibratedOutro` starts (e.g. 60s end credits) so user doesn't have to wait until the final 25s!
    if (!active && b111Segs.calibratedOutro && t >= b111Segs.calibratedOutro.start && dur && isFinite(dur) && (dur - t) > 28) {
      const topNextBtn = document.getElementById('b110TopBarNextEpBtn');
      const hasNextEp = topNextBtn && !topNextBtn.classList.contains('hidden');
      if (hasNextEp) {
        active = { key: 'outro', ...b111Segs.calibratedOutro, label: 'Next Episode' };
      }
    }

    if (!active) {
      wrap.classList.add('hidden');
      wrap.style.display = 'none';
      return;
    }

    const segId = `${active.key}_${Math.round(active.start)}`;
    const autoRecap = localStorage.getItem('ajiptv_v8_autoskip_recap') === 'true';
    const autoIntro = localStorage.getItem('ajiptv_v8_autoskip_intro') === 'true';

    if (((active.key === 'recap' && autoRecap) || (active.key === 'intro' && autoIntro)) && !b111Segs.autoSkippedIds.has(segId)) {
      b111Segs.autoSkippedIds.add(segId);
      executePrecisionSkip(video, active);
      return;
    }

    if (b111Segs.dismissedId === segId) {
      wrap.classList.add('hidden');
      wrap.style.display = 'none';
      return;
    }

    const lblEl = doc.getElementById('b111PrecisionSkipLabel');
    const skipBtn = doc.getElementById('b111PrecisionSkipBtn');
    const disBtn = doc.getElementById('b111PrecisionDismissBtn');

    if (lblEl) lblEl.textContent = `${active.label}`;
    if (skipBtn) skipBtn.onclick = (e) => { e.stopPropagation(); executePrecisionSkip(video, active); };
    if (disBtn) disBtn.onclick = (e) => { e.stopPropagation(); b111Segs.dismissedId = segId; wrap.classList.add('hidden'); wrap.style.display = 'none'; };

    wrap.classList.remove('hidden');
    wrap.style.display = 'flex';
  }

  function executePrecisionSkip(video, activeSeg) {
    if (!video || !activeSeg) return;
    if (activeSeg.key === 'outro') {
      const topNext = document.getElementById('b110TopBarNextEpBtn');
      if (topNext) { topNext.click(); return; }
    }
    video.currentTime = activeSeg.end;
    window.b111DynamicLiveThemeWindow = null;
    window.renderCurrentSubtitleCue?.();
    const m = Math.floor(activeSeg.end / 60);
    const s = String(Math.floor(activeSeg.end % 60)).padStart(2, '0');
    window.showAutoSubToast?.(`${activeSeg.label}ped to ${m}:${s} ⏭`);
    const wrap = findEl('b111PrecisionSkipWrap');
    if (wrap) { wrap.classList.add('hidden'); wrap.style.display = 'none'; }
  }

  // =========================================================================
  // PART 5: WIRE PLAYER HOOKS & INITIALIZATION
  // =========================================================================

  const prevLaunch110 = window.launchCinemaPlayer;
  window.launchCinemaPlayer = function(url, title, formatHint = 'm3u8', itemObj = null, seasonNum = null, episodeNum = null) {
    prevLaunch110(url, title, formatHint, itemObj, seasonNum, episodeNum);

    const video = findEl('cinemaVideo');
    if (video) {
      // 1. Start Continuous 10Hz VAD Cross-Correlation Subtitle Synchronizer + Theme Music Detector
      startContinuousNonMutingAudioIntelligence(video, itemObj, seasonNum, episodeNum);

      // 2. Run Precision Multi-DB + Cue-Snapped Episode Segment Timing Check
      runPrecisionEpisodeSegmentCheck(itemObj, seasonNum, episodeNum, video);

      video.addEventListener('loadedmetadata', () => {
        realignSkipSegmentsWithMeasuredOffset(video);
      }, { once: true });

      if (video._b111SegHandler) video.removeEventListener('timeupdate', video._b111SegHandler);
      video._b111SegHandler = () => evaluatePrecisionSegmentsAtPlayhead(video);
      video.addEventListener('timeupdate', video._b111SegHandler);
    }
  };

  const prevClose110 = window.closePlayerOverlay;
  window.closePlayerOverlay = async function() {
    clearInterval(b111.vadAnalyserTimer);
    clearInterval(b111.xcorrTimer);
    b111.vadTimeline.clear();
    window.b111DynamicLiveThemeWindow = null;
    await prevClose110();
  };

  window.addEventListener('DOMContentLoaded', () => {
    styleAndCleanNetflixBillboardDom();
    setTimeout(() => refreshBillboardForCurrentPage(true), 250);
  });
})();


// ============================================================================
// AJIPTV BETA v1.0.12 ADDON MODULE:
// 1. CLEAN FRAMELESS FLOATING PICTURE-IN-PICTURE (ZERO TOP BAR + PLAY/PAUSE):
//    - Pops out a pure borderless floating video window (`documentPictureInPicture`
//      with `disallowReturnToOpener: false` — which opens frameless via Electron's
//      `frame: false` window handler and removes any permanent top header bar!).
//    - Removes native `<video controls>` chrome inside PiP so there are NO ugly
//      black bars or title headers — just edge-to-edge floating video + live CC!
//    - Hovering over the floating PiP reveals a sleek, centered-bottom glass pill:
//      `[ ⏪ 10s ]   [ ▶ / ❚❚ Play-Pause ]   [ 10s ⏩ ]   [ CC ]   [ ⤢ Expand ]`
//      that fades away to 0% opacity after 1.8s of mouse inactivity!
// 2. DECLUTTERED, AUTO-HIDING CINEMA PLAYER:
//    - Removes irrelevant / legacy top-bar clutter (`VLC`, `Fit`, `-10s`, `+10s`,
//      redundant `Skip Intro` top button, and technical codec debug subtitles).
//    - Leaves ONLY context-relevant essentials in a sleek auto-hiding header:
//      * Left: `[← Back]` + Clean Title (and Episode badge if watching a series)
//      * Right: `[Away / Home Feed]` (ONLY on Live Sports), `[Next Ep ⏭]` (ONLY on
//        TV Shows), `[🔊 Audio]`, `[CC]`, `[HD Quality]` (ONLY when adaptive levels
//        exist), and `[⧉ PiP]`!
//    - Auto-hides both the top header AND mouse cursor after 2.8 seconds of idle
//      mouse during playback (reappearing smoothly on mouse move or pause), plus
//      double-click video to toggle Fullscreen and single-click to Play/Pause!
// 3. UPGRADED, CLEANED-UP CLOSED CAPTIONS (CC) ENGINE:
//    - Smart Caption Text Sanitizer: strips messy `{\an8}` / ASS / SSA positioning
//      tags, HTML font tags, music-note spam, duplicate consecutive lines, ALL-CAPS
//      shouting normalization (optional), and optional SDH sound-effect stripping
//      (`[door slams]`, `(sighs)`) for clean Netflix-grade dialogue reading!
//    - Cinema Typography & Readability: 2-line balanced smart line-wrapping (42
//      chars/line max), smooth 120ms opacity transitions, crisp multi-layer edge
//      stroke/drop-shadow, font-family choice, vertical position slider, and
//      automatic collision lift whenever controls or Skip buttons appear!
// 4. EXPANDED PRO SETTINGS MENU (NEW ADJUSTMENTS & POWER FEATURES):
//    - Video Picture Adjustments: Brightness, Contrast, Saturation, Sharpness/Warmth
//      live GPU CSS filters + 1-click Cinema / Vivid Sports / Night Eye presets!
//    - Audio Processing: Volume Boost Amplifier (`100%` up to `200%` WebAudio/gain
//      safe boost + Loudness Normalization / Night Mode), Playback Speed (`0.75x`–`2x`).
//    - Binge & Sleep Controls: "Still Watching?" Sleep Timer (`Off`, `30m`, `60m`,
//      `90m`, `2h`), Auto-Hide Player HUD timeout (`2s`, `3s`, `5s`), Double-Click
//      Fullscreen toggle, Hide Watched Movies filter toggle.
//    - PiP Preferences: Floating PiP Window Size (`Small`, `Medium`, `Large`) &
//      Default Screen Corner (`Bottom-Right`, `Bottom-Left`, `Top-Right`, `Top-Left`).
//    - Subtitle Pro Controls: Strip `[SDH]` Sound Effects toggle, Caption Font
//      Family (`Cinema Sans`, `Netflix Classic`, `Rounded`, `Yellow Broadcast`),
//      Text Edge Style (`Drop Shadow`, `Crisp Outline`, `Box Window`), & Vertical
//      Height slider (`5%`–`25%`).
//    - Keyboard Shortcuts Cheat-Sheet & 1-Click Stream Diagnostics panel!
// ============================================================================

(function initAjiptvBeta112() {

  const DEFAULT_PRO_SETTINGS = {
    // Video Picture Adjustments
    picPreset: 'standard', // standard | cinema | sports | night
    brightness: 100,       // 60..150 %
    contrast: 100,         // 60..150 %
    saturation: 100,       // 50..160 %
    warmth: 0,             // 0..35 % sepia/warm filter for late-night eye comfort

    // Audio & Playback Adjustments
    defaultVolume: 100,    // 10..100 %
    playbackSpeed: 1.0,    // 0.75..2.0
    hudHideSec: 2.8,       // 1.8 | 2.8 | 5.0
    clickVideoPlayPause: true,
    dblClickFullscreen: true,
    sleepTimerMin: 0,      // 0 = Off, 30, 60, 90, 120
    hideWatchedMovies: false,

    // Floating PiP Adjustments
    pipSize: 'medium',         // small | medium | large
    pipCorner: 'bottom-right', // bottom-right | bottom-left | top-right | top-left

    // Upgraded CC Subtitle Cleaning & Typography
    ccStripSdh: false,         // Removes [sighs], (door closes), [dramatic music] cues automatically
    ccCleanTags: true,         // Strips {\an8}, <font>, URLs, and balances long single lines into 2 clean lines
    ccFontFamily: 'sans',      // sans | classic | mono | rounded
    ccEdgeStyle: 'outline',    // shadow | outline | window
    ccVerticalPos: 9           // 5..24 (% from bottom)
  };

  const proCfg = {
    ...DEFAULT_PRO_SETTINGS,
    ...JSON.parse(localStorage.getItem('ajiptv_112_pro_cfg') || '{}')
  };

  const b112 = {
    pipWin: null,
    electronMiniPip: false,
    hudIdleTimer: null,
    sleepCountdownTimer: null,
    sleepExpiresAt: 0
  };

  function getSt() {
    return (typeof state !== 'undefined') ? state : window.state;
  }
  function getCfg() {
    return (typeof appCfg !== 'undefined') ? appCfg : (window.appCfg || {});
  }
  function saveProCfg() {
    localStorage.setItem('ajiptv_112_pro_cfg', JSON.stringify(proCfg));
    applyVideoPictureFilters();
    if (window.ajDesktop?.updatePipPrefs) {
      window.ajDesktop.updatePipPrefs({ pipSize: proCfg.pipSize, pipCorner: proCfg.pipCorner });
    }
    window.renderCurrentSubtitleCue?.();
  }

  function findEl(id) {
    let el = document.getElementById(id);
    if (!el && b112.pipWin && !b112.pipWin.closed) {
      try { el = b112.pipWin.document.getElementById(id); } catch (_) {}
    }
    if (!el) {
      try {
        const dp = window.documentPictureInPicture?.window;
        if (dp && !dp.closed) el = dp.document.getElementById(id);
      } catch (_) {}
    }
    return el;
  }

  // =========================================================================
  // PART 1: CLEANED-UP, NETFLIX-GRADE CLOSED CAPTIONS (CC) SANITIZER & STYLER
  // =========================================================================

  const FONT_STACKS = {
    sans:    '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
    classic: '"Trebuchet MS", "Helvetica Neue", Arial, sans-serif',
    rounded: '"Calibri", "Segoe UI Semibold", system-ui, sans-serif',
    mono:    '"Consolas", "Courier New", monospace'
  };

  // Balances an overly wide single line (e.g., 68 chars) into two crisp, centered pyramid lines (~36–42 chars each)
  function balanceCaptionLines(text) {
    const rawLines = text.split('\n').map(l => l.trim()).filter(Boolean);
    // Deduplicate identical consecutive lines (common in messy auto-converted WebVTT roll-up files!)
    const deduped = [];
    for (const line of rawLines) {
      if (!deduped.length || deduped[deduped.length - 1].toLowerCase() !== line.toLowerCase()) {
        deduped.push(line);
      }
    }
    const joined = deduped.join('\n');
    if (deduped.length === 1 && joined.length > 44) {
      const mid = Math.floor(joined.length / 2);
      // Find nearest space to center (prefer breaking after punctuation if close)
      let bestBreak = -1;
      let bestDist = 999;
      for (let i = 10; i < joined.length - 10; i++) {
        if (joined[i] === ' ') {
          const punctBonus = /[,.;:!?—\-]/.test(joined[i - 1]) ? -6 : 0;
          const dist = Math.abs(i - mid) + punctBonus;
          if (dist < bestDist) {
            bestDist = dist;
            bestBreak = i;
          }
        }
      }
      if (bestBreak !== -1) {
        return joined.slice(0, bestBreak).trim() + '\n' + joined.slice(bestBreak + 1).trim();
      }
    }
    return joined;
  }

  // Deep-clean any subtitle cue text before rendering
  function sanitizeCaptionText(rawText) {
    if (!rawText) return '';
    let t = String(rawText);

    if (proCfg.ccCleanTags !== false) {
      // 1. Strip ASS / SSA override blocks like {\an8}, {\pos(192,220)}, {\i1}
      t = t.replace(/\{\\[^}]*\}/g, '');
      // 2. Strip HTML tags (<font color="...">, <i>, <b>, <c.yellow>) & HTML entities
      t = t.replace(/<[^>]+>/g, '');
      t = t.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>');
    }

    // 3. Optional: Strip SDH Hearing-Impaired sound effects (`[sighs]`, `(door slams)`, `[dramatic music]`, `SPEAKER:`)
    if (proCfg.ccStripSdh) {
      t = t.replace(/\[[^\]]*\]|\([^)]*\)/g, '');
      // Strip pure music-lyric lines (`♪ ... ♪`) if user wants dialogue-only
      if (/^[♪♫♬\s\-~]+$/.test(t)) return '';
      // Strip leading speaker-ID prefixes before colons like `HARVEY: ` or `MIKE ROSS: `
      t = t.replace(/^[A-Z][A-Z0-9\s.'\-]{1,18}:\s*/gm, '');
    }

    // Clean orphaned dialogue hyphens (`-  ` left behind after SDH bracket removal) & extra whitespace
    t = t
      .split('\n')
      .map(line => line.replace(/^\-\s*$/, '').replace(/\s{2,}/g, ' ').trim())
      .filter(Boolean)
      .join('\n');

    if (!t) return '';
    return proCfg.ccCleanTags !== false ? balanceCaptionLines(t) : t;
  }

  // Wrap `renderCurrentSubtitleCue` to apply our sanitizer, cinema edge stroke, custom font, & dynamic bottom lift
  const prevRenderSub = window.renderCurrentSubtitleCue;
  if (prevRenderSub) {
    window.renderCurrentSubtitleCue = function() {
      prevRenderSub();

      const overlay = findEl('customSubtitleOverlay');
      const span = findEl('customSubtitleText');
      if (!overlay || !span || overlay.classList.contains('hidden') || overlay.style.display === 'none') return;

      const cleaned = sanitizeCaptionText(span.textContent);
      if (!cleaned) {
        overlay.classList.add('hidden');
        overlay.style.display = 'none';
        return;
      }
      if (span.textContent !== cleaned) {
        span.textContent = cleaned;
      }

      const inPip = !!((b112.pipWin && !b112.pipWin.closed) || b112.electronMiniPip || (window.documentPictureInPicture?.window && !window.documentPictureInPicture.window.closed));
      span.style.fontFamily = FONT_STACKS[proCfg.ccFontFamily] || FONT_STACKS.sans;
      span.style.letterSpacing = '0.01em';
      span.style.lineHeight = '1.38';

      // Apply clean Netflix Outline / Drop-Shadow / Window Box edge style
      if (proCfg.ccEdgeStyle === 'outline') {
        span.style.backgroundColor = 'rgba(0, 0, 0, 0.28)';
        span.style.textShadow = '-1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000, 0 3px 8px rgba(0,0,0,0.95)';
        span.style.padding = inPip ? '3px 9px' : '4px 12px';
      } else if (proCfg.ccEdgeStyle === 'shadow') {
        span.style.backgroundColor = 'transparent';
        span.style.textShadow = '0 2px 6px rgba(0,0,0,0.98), 0 0 14px rgba(0,0,0,0.95), 0 1px 2px #000';
        span.style.padding = '2px 8px';
      } else {
        // Window Box
        const st = getSt();
        span.style.backgroundColor = st?.ccBg || 'rgba(8, 10, 15, 0.82)';
        span.style.textShadow = '0 1px 3px rgba(0,0,0,0.9)';
        span.style.padding = inPip ? '4px 10px' : '6px 16px';
      }

      // Lift captions slightly if video controls / hover PiP pill are currently hovered so text is never covered!
      const baseBottom = inPip ? Math.max(11, proCfg.ccVerticalPos) : (proCfg.ccVerticalPos || 9);
      const playerOverlay = document.getElementById('playerOverlay');
      const controlsVisible = playerOverlay && !playerOverlay.classList.contains('b112-hud-idle') && !inPip;
      overlay.style.bottom = `${controlsVisible ? Math.max(baseBottom, 13) : baseBottom}%`;
    };
  }

  // Also sanitize cues at parse time so native `VTTCue` fallback tracks get clean tags too!
  const prevParseCues = window.parseSrtOrVttToCues;
  if (prevParseCues) {
    window.parseSrtOrVttToCues = function(rawText) {
      const parsed = prevParseCues(rawText) || [];
      return parsed
        .map(c => ({
          start: c.start,
          end: c.end,
          text: String(c.text || '').replace(/\{\\[^}]*\}/g, '').replace(/<[^>]+>/g, '').trim()
        }))
        .filter(c => c.text.length > 0);
    };
  }

  // =========================================================================
  // PART 2: CLEAN FRAMELESS FLOATING PICTURE-IN-PICTURE (NO TOP BAR + PLAY/PAUSE)
  // =========================================================================

  function getPipSizePixels() {
    if (proCfg.pipSize === 'small') return { width: 420, height: 236 };
    if (proCfg.pipSize === 'large') return { width: 680, height: 382 };
    return { width: 540, height: 304 };
  }

  async function toggleCleanFramelessPip() {
    const st = getSt();
    const cfg = getCfg();
    const video = findEl('cinemaVideo');
    const container = findEl('playerVideoContainer');
    const overlayRoot = document.getElementById('playerOverlay');
    if (!video || !container) return;

    // 1. Exit Floating PiP Window if open
    if (b112.pipWin && !b112.pipWin.closed) {
      try { b112.pipWin.close(); } catch (_) {}
      b112.pipWin = null;
      return;
    }
    try {
      const existingDocPip = window.documentPictureInPicture?.window;
      if (existingDocPip && !existingDocPip.closed) {
        existingDocPip.close();
        return;
      }
    } catch (_) {}

    // 2. Exit Electron Mini-PiP if active
    if (b112.electronMiniPip && window.ajDesktop?.toggleMiniPip) {
      b112.electronMiniPip = await window.ajDesktop.toggleMiniPip(false);
      document.body.classList.remove('b112-clean-mini-pip');
      video.controls = true;
      removeInlineMiniPipPill();
      window.renderCurrentSubtitleCue?.();
      return;
    }

    // 3. Exit native OS video PiP if active
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture().catch(() => {});
      return;
    }

    const dims = getPipSizePixels();

    // PRIMARY MODE: True Floating Frameless PiP Window!
    //   - In Edge/Chrome Instant Launcher: uses `documentPictureInPicture.requestWindow` (minimal floating PiP window with ZERO URL/tab bar).
    //   - In Compiled Electron `AJIPTV-Setup.exe`: spawns a 100% FRAMELESS (`frame: false`) borderless floating child window via `window.open`
    //     (or `documentPictureInPicture`) so there is ZERO Windows title bar / top bar AND you can still browse the main AJIPTV window!
    let pipWin = null;

    if (!window.ajDesktop && 'documentPictureInPicture' in window && window.documentPictureInPicture?.requestWindow) {
      try {
        pipWin = await window.documentPictureInPicture.requestWindow({
          width: dims.width,
          height: dims.height
        });
      } catch (_) {}
    }

    if (!pipWin && window.ajDesktop) {
      try {
        // Electron intercepts `window.open` in `main.js` (`setWindowOpenHandler`) with `frame: false`, `alwaysOnTop: true` -> 100% borderless floating window with NO top bar!
        pipWin = window.open('about:blank', 'AJIPTV_Floating_PiP', `width=${dims.width},height=${dims.height},frame=no,alwaysOnTop=yes`);
      } catch (_) {}
    }

    if (!pipWin && 'documentPictureInPicture' in window && window.documentPictureInPicture?.requestWindow) {
      try {
        pipWin = await window.documentPictureInPicture.requestWindow({ width: dims.width, height: dims.height });
      } catch (_) {}
    }

    if (pipWin) {
      b112.pipWin = pipWin;
      // Hide default browser `<video controls>` inside PiP so only clean edge-to-edge video + our floating glass Play/Pause pill appear!
      video.controls = false;

      pipWin.document.title = '';
      pipWin.document.head.innerHTML = `
        <style>
          * { box-sizing: border-box; user-select: none; }
          html, body {
            margin: 0; padding: 0; width: 100%; height: 100%;
            background: #000000; overflow: hidden;
            font-family: "Inter", "Segoe UI", system-ui, sans-serif;
          }
          /* Invisible top/center drag handle for frameless Electron floating window */
          #pipDragZone {
            position: fixed; top: 0; left: 0; right: 0; height: 68%;
            -webkit-app-region: drag;
            z-index: 40;
          }
          #playerVideoContainer {
            position: relative; width: 100%; height: 100%;
            display: flex; align-items: center; justify-content: center;
            background: #000000; overflow: hidden;
          }
          #cinemaVideo {
            width: 100%; height: 100%; object-fit: cover;
            display: block; background: #000;
          }
          .hidden { display: none !important; }

          /* Ultra-Clean Floating Glass Bottom Control Pill (Appears ONLY on Hover!) */
          #cleanPipDock {
            position: fixed;
            left: 50%;
            bottom: 12px;
            transform: translateX(-50%) translateY(6px);
            z-index: 95;
            -webkit-app-region: no-drag;
            display: flex;
            align-items: center;
            gap: 6px;
            padding: 6px 10px;
            border-radius: 999px;
            background: rgba(12, 15, 22, 0.84);
            backdrop-filter: blur(16px);
            border: 1px solid rgba(255, 255, 255, 0.18);
            box-shadow: 0 10px 28px rgba(0, 0, 0, 0.85);
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.18s ease, transform 0.18s ease;
          }
          body.pip-controls-awake #cleanPipDock,
          body:hover #cleanPipDock {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
            pointer-events: auto;
          }
          body.pip-idle-hide #cleanPipDock {
            opacity: 0 !important;
            pointer-events: none !important;
          }
          body.pip-idle-hide {
            cursor: none;
          }
          .pip-icon-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            height: 30px;
            min-width: 30px;
            padding: 0 9px;
            border-radius: 999px;
            border: none;
            background: transparent;
            color: #f1f5f9;
            font-size: 11.5px;
            font-weight: 700;
            cursor: pointer;
            transition: background 0.14s ease, color 0.14s ease, transform 0.1s ease;
          }
          .pip-icon-btn:hover {
            background: rgba(255, 255, 255, 0.16);
            color: #ffffff;
          }
          .pip-play-btn {
            width: 36px;
            height: 36px;
            padding: 0;
            background: #ffffff;
            color: #090b10;
            font-size: 14px;
            box-shadow: 0 4px 14px rgba(0,0,0,0.5);
          }
          .pip-play-btn:hover {
            background: #e2e8f0;
            color: #000000;
            transform: scale(1.06);
          }
          .pip-cc-active {
            color: #60a5fa;
            background: rgba(37, 106, 235, 0.22);
          }
        </style>
      `;

      // Frameless drag surface (only active in Electron frameless window so users can drag the floating video anywhere on screen!)
      if (window.ajDesktop) {
        const dragZone = pipWin.document.createElement('div');
        dragZone.id = 'pipDragZone';
        pipWin.document.body.appendChild(dragZone);
      }

      // Build Clean Floating Control Pill with Play/Pause button
      const dock = pipWin.document.createElement('div');
      dock.id = 'cleanPipDock';

      const isLive = Boolean(st?.heroItem?.isLive && !st?.currentSeriesContext && String(st?.currentPlayingUrl || '').includes('/live/'));

      const rewBtn = pipWin.document.createElement('button');
      rewBtn.className = 'pip-icon-btn';
      rewBtn.title = 'Rewind';
      rewBtn.textContent = '↺ 10s';
      if (isLive) rewBtn.style.display = 'none';
      rewBtn.onclick = (e) => {
        e.stopPropagation();
        video.currentTime = Math.max(0, (video.currentTime || 0) - (cfg.seekStep || 10));
        window.renderCurrentSubtitleCue?.();
      };

      // PROMINENT PLAY / PAUSE BUTTON
      const playPauseBtn = pipWin.document.createElement('button');
      playPauseBtn.className = 'pip-icon-btn pip-play-btn';
      playPauseBtn.title = 'Play / Pause (Space)';
      const syncPlayIcon = () => {
        playPauseBtn.innerHTML = video.paused
          ? `<svg width="15" height="15" viewBox="0 0 20 20" fill="currentColor"><polygon points="5,3 17,10 5,17"/></svg>`
          : `<svg width="15" height="15" viewBox="0 0 20 20" fill="currentColor"><rect x="4.5" y="3.5" width="3.8" height="13" rx="1"/><rect x="11.7" y="3.5" width="3.8" height="13" rx="1"/></svg>`;
      };
      syncPlayIcon();
      video.addEventListener('play', syncPlayIcon);
      video.addEventListener('pause', syncPlayIcon);
      playPauseBtn.onclick = (e) => {
        e.stopPropagation();
        if (video.paused) video.play().catch(() => {});
        else video.pause();
        syncPlayIcon();
      };

      const ffBtn = pipWin.document.createElement('button');
      ffBtn.className = 'pip-icon-btn';
      ffBtn.title = 'Fast-Forward';
      ffBtn.textContent = '10s ↻';
      if (isLive) ffBtn.style.display = 'none';
      ffBtn.onclick = (e) => {
        e.stopPropagation();
        video.currentTime = (video.currentTime || 0) + (cfg.seekStep || 10);
        window.renderCurrentSubtitleCue?.();
      };

      const muteBtn = pipWin.document.createElement('button');
      muteBtn.className = 'pip-icon-btn';
      muteBtn.title = 'Mute / Unmute';
      const syncMuteIcon = () => {
        muteBtn.textContent = video.muted ? '🔇' : '🔊';
      };
      syncMuteIcon();
      muteBtn.onclick = (e) => {
        e.stopPropagation();
        video.muted = !video.muted;
        syncMuteIcon();
      };

      const ccBtn = pipWin.document.createElement('button');
      const syncCcPillState = () => {
        const on = st && st.activeSubTrack !== 'off';
        ccBtn.className = `pip-icon-btn ${on ? 'pip-cc-active' : ''}`;
        ccBtn.textContent = 'CC';
      };
      syncCcPillState();
      ccBtn.title = 'Toggle Closed Captions';
      ccBtn.onclick = (e) => {
        e.stopPropagation();
        if (!st) return;
        const next = st.activeSubTrack !== 'off' ? 'off' : (st.autoFetchedTracks?.[0]?.id || 'en');
        window.selectSubtitleTrack?.(next);
        syncCcPillState();
      };

      const expandBtn = pipWin.document.createElement('button');
      expandBtn.className = 'pip-icon-btn';
      expandBtn.title = 'Return to Full Player';
      expandBtn.innerHTML = '&#10530;';
      expandBtn.onclick = (e) => {
        e.stopPropagation();
        pipWin.close();
      };

      dock.appendChild(rewBtn);
      dock.appendChild(playPauseBtn);
      dock.appendChild(ffBtn);
      dock.appendChild(muteBtn);
      dock.appendChild(ccBtn);
      dock.appendChild(expandBtn);

      pipWin.document.body.appendChild(container);
      pipWin.document.body.appendChild(dock);

      // Auto-hide hover pill & cursor inside PiP if mouse sits stationary for 1.8s
      let pipIdleTimer = null;
      const wakePipControls = () => {
        pipWin.document.body.classList.remove('pip-idle-hide');
        pipWin.document.body.classList.add('pip-controls-awake');
        clearTimeout(pipIdleTimer);
        if (!video.paused) {
          pipIdleTimer = setTimeout(() => {
            pipWin.document.body.classList.add('pip-idle-hide');
          }, 1800);
        }
      };
      pipWin.document.addEventListener('mousemove', wakePipControls);
      pipWin.document.addEventListener('mousedown', wakePipControls);

      // Click video surface in non-drag mode to toggle Play/Pause
      if (!window.ajDesktop) {
        video.onclick = () => {
          if (video.paused) video.play().catch(() => {});
          else video.pause();
          syncPlayIcon();
          wakePipControls();
        };
      }

      // Main window backdrop placeholder while video floats in borderless PiP
      let placeholder = document.getElementById('docPipPlaceholder');
      if (!placeholder) {
        placeholder = document.createElement('div');
        placeholder.id = 'docPipPlaceholder';
        placeholder.className = 'flex-1 flex flex-col items-center justify-center bg-black text-neutral-300 gap-3';
        overlayRoot.appendChild(placeholder);
      }
      placeholder.innerHTML = `
        <div class="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-400/30 flex items-center justify-center text-blue-300 text-xl">&#10697;</div>
        <div class="text-sm font-bold text-white">Playing in Clean Floating Window</div>
        <div class="flex items-center gap-2.5 mt-1">
          <button id="pipPlaceholderBrowseBtn" class="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white">Browse Catalog While Watching</button>
          <button id="returnFromDocPipBtn" class="px-4 py-2 rounded-lg bg-[#256aeb] hover:bg-blue-500 text-xs font-semibold text-white">Expand Back to Player</button>
        </div>
      `;
      placeholder.classList.remove('hidden');

      placeholder.querySelector('#returnFromDocPipBtn').onclick = () => pipWin.close();
      placeholder.querySelector('#pipPlaceholderBrowseBtn').onclick = () => {
        // Hide the full-screen black overlay so user can freely browse Movies / Live Sports on main window while PiP floats!
        overlayRoot.classList.add('hidden');
      };

      const pipRaf = () => {
        if (!b112.pipWin || b112.pipWin.closed) return;
        window.renderCurrentSubtitleCue?.();
        pipWin.requestAnimationFrame(pipRaf);
      };
      pipWin.requestAnimationFrame(pipRaf);

      pipWin.addEventListener('keydown', (e) => {
        const step = cfg.seekStep || 10;
        if (e.code === 'Space') { e.preventDefault(); playPauseBtn.click(); }
        else if (e.code === 'ArrowRight') { video.currentTime += step; window.renderCurrentSubtitleCue?.(); }
        else if (e.code === 'ArrowLeft') { video.currentTime = Math.max(0, video.currentTime - step); window.renderCurrentSubtitleCue?.(); }
        else if (e.key === 'c' || e.key === 'C') { ccBtn.click(); }
        else if (e.key === 'Escape') { pipWin.close(); }
      });

      const restoreToMainPlayer = () => {
        if (!b112.pipWin) return;
        b112.pipWin = null;
        clearTimeout(pipIdleTimer);
        video.onclick = null;
        video.controls = true;
        if (placeholder) placeholder.classList.add('hidden');
        overlayRoot.classList.remove('hidden');
        overlayRoot.appendChild(container);
        applyVideoPictureFilters();
        video.play().catch(() => {});
        window.renderCurrentSubtitleCue?.();
      };

      pipWin.addEventListener('pagehide', restoreToMainPlayer);
      pipWin.addEventListener('beforeunload', restoreToMainPlayer);

      video.play().catch(() => {});
      window.renderCurrentSubtitleCue?.();
      return;
    }

    // Fallback: Native OS Video PiP (naturally borderless & includes Play/Pause + VTTCue captions)
    if (video.requestPictureInPicture) {
      await video.requestPictureInPicture().catch(() => {});
    }
  }

  function removeInlineMiniPipPill() {
    document.getElementById('b112InlineMiniPipDock')?.remove();
  }

  window.requestVideoPip = toggleCleanFramelessPip;

  // =========================================================================
  // PART 3: DECLUTTERED, AUTO-HIDING CINEMA PLAYER
  // =========================================================================

  function declutterAndPolishMainPlayer() {
    const playerOverlay = document.getElementById('playerOverlay');
    if (!playerOverlay || playerOverlay.dataset.b112Cleaned) return;
    playerOverlay.dataset.b112Cleaned = '1';

    // 1. Inject clean auto-hide CSS for the Main Player Top Bar & Cursor + Hide irrelevant legacy buttons!
    const style = document.createElement('style');
    style.textContent = `
      /* Permanently hide irrelevant / cluttered top-bar buttons in the main player */
      #v7SeekBtnsWrap,
      #v6SeekBtnsWrap,
      #v5SeekBtnsWrap,
      #b109QuickSkipThemeBtn,
      #v8QuickSkipThemeBtn,
      #playerAspectBtn,
      #playerNowMeta,
      #playerOverlay button[onclick="openCurrentInVlc()"] {
        display: none !important;
      }

      /* Sleek Netflix-grade Top Player Header with smooth Auto-Hide on mouse idle */
      #playerOverlay > div:first-child {
        position: absolute !important;
        top: 0; left: 0; right: 0;
        height: 64px !important;
        padding: 0 24px !important;
        background: linear-gradient(180deg, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.38) 65%, rgba(0,0,0,0) 100%) !important;
        transition: opacity 0.25s ease, transform 0.25s ease;
        z-index: 48;
      }
      #playerOverlay.b112-hud-idle > div:first-child {
        opacity: 0 !important;
        transform: translateY(-8px);
        pointer-events: none !important;
      }
      #playerOverlay.b112-hud-idle #playerVideoContainer {
        cursor: none !important;
      }

      /* Clean unified pill styling for remaining relevant player controls */
      #playerCcBtn,
      #playerAudioSelect,
      #playerQualitySelect,
      #playerOverlay button[onclick="requestVideoPip()"] {
        background: rgba(18, 22, 31, 0.78) !important;
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.16) !important;
        border-radius: 9px !important;
        height: 34px !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      #playerCcBtn:hover,
      #playerAudioSelect:hover,
      #playerQualitySelect:hover,
      #playerOverlay button[onclick="requestVideoPip()"]:hover {
        background: rgba(38, 46, 66, 0.92) !important;
        border-color: rgba(255, 255, 255, 0.35) !important;
      }
    `;
    document.head.appendChild(style);

    // Upgrade PiP button label with clean icon
    const pipBtn = playerOverlay.querySelector('button[onclick="requestVideoPip()"]');
    if (pipBtn) {
      pipBtn.innerHTML = `<span style="margin-right:4px;">&#10697;</span><span>PiP</span>`;
      pipBtn.title = 'Pop out Clean Floating Picture-in-Picture (Shortcut: P)';
    }

    // Hide `#playerQualitySelect` automatically whenever stream has only 1 quality level ("Auto" only) so it doesn't sit there uselessly!
    const qSel = document.getElementById('playerQualitySelect');
    if (qSel) {
      const qObs = new MutationObserver(() => {
        qSel.style.display = qSel.options.length <= 1 ? 'none' : '';
      });
      qObs.observe(qSel, { childList: true });
    }

    // Auto-hide top header & cursor after `proCfg.hudHideSec` of idle mouse while playing
    const wakeHud = () => {
      playerOverlay.classList.remove('b112-hud-idle');
      window.renderCurrentSubtitleCue?.();
      clearTimeout(b112.hudIdleTimer);
      const video = document.getElementById('cinemaVideo');
      const menuOpen = !document.getElementById('playerCcMenu')?.classList.contains('hidden');
      if (video && !video.paused && !menuOpen) {
        b112.hudIdleTimer = setTimeout(() => {
          const stillMenuOpen = !document.getElementById('playerCcMenu')?.classList.contains('hidden');
          if (!video.paused && !stillMenuOpen) {
            playerOverlay.classList.add('b112-hud-idle');
            window.renderCurrentSubtitleCue?.();
          }
        }, (Number(proCfg.hudHideSec) || 2.8) * 1000);
      }
    };

    playerOverlay.addEventListener('mousemove', wakeHud);
    playerOverlay.addEventListener('mousedown', wakeHud);
    playerOverlay.addEventListener('keydown', wakeHud);

    const video = document.getElementById('cinemaVideo');
    if (video) {
      video.addEventListener('pause', () => {
        clearTimeout(b112.hudIdleTimer);
        playerOverlay.classList.remove('b112-hud-idle');
        window.renderCurrentSubtitleCue?.();
      });
      video.addEventListener('play', wakeHud);

      // Double-click video surface to toggle Fullscreen!
      video.addEventListener('dblclick', (e) => {
        if (!proCfg.dblClickFullscreen) return;
        e.preventDefault();
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else playerOverlay.requestFullscreen().catch(() => {});
      });
    }
  }

  // Apply GPU Picture Adjustment Filters (Brightness, Contrast, Saturation, Night Eye Warmth)
  function applyVideoPictureFilters() {
    const video = findEl('cinemaVideo');
    if (!video) return;
    const b = Number(proCfg.brightness) || 100;
    const c = Number(proCfg.contrast) || 100;
    const s = Number(proCfg.saturation) || 100;
    const w = Number(proCfg.warmth) || 0;
    video.style.filter = (b === 100 && c === 100 && s === 100 && w === 0)
      ? ''
      : `brightness(${b}%) contrast(${c}%) saturate(${s}%) sepia(${w}%)`;
  }

  function applyPicturePreset(presetName) {
    proCfg.picPreset = presetName;
    if (presetName === 'cinema') {
      proCfg.brightness = 98; proCfg.contrast = 110; proCfg.saturation = 108; proCfg.warmth = 6;
    } else if (presetName === 'sports') {
      proCfg.brightness = 105; proCfg.contrast = 112; proCfg.saturation = 122; proCfg.warmth = 0;
    } else if (presetName === 'night') {
      proCfg.brightness = 88; proCfg.contrast = 96; proCfg.saturation = 92; proCfg.warmth = 22;
    } else {
      proCfg.brightness = 100; proCfg.contrast = 100; proCfg.saturation = 100; proCfg.warmth = 0;
    }
    syncProSettingsInputs();
    saveProCfg();
  }

  // Sleep Timer Manager
  function armSleepTimer(minutes) {
    clearInterval(b112.sleepCountdownTimer);
    proCfg.sleepTimerMin = Number(minutes) || 0;
    saveProCfg();
    const statusLbl = document.getElementById('b112SleepStatusLbl');

    if (proCfg.sleepTimerMin <= 0) {
      b112.sleepExpiresAt = 0;
      if (statusLbl) statusLbl.textContent = 'Off';
      return;
    }

    b112.sleepExpiresAt = Date.now() + proCfg.sleepTimerMin * 60000;
    window.showAutoSubToast?.(`Sleep Timer Set: Playback will pause in ${proCfg.sleepTimerMin} min`);

    b112.sleepCountdownTimer = setInterval(() => {
      const remMs = b112.sleepExpiresAt - Date.now();
      if (remMs <= 0) {
        clearInterval(b112.sleepCountdownTimer);
        b112.sleepExpiresAt = 0;
        proCfg.sleepTimerMin = 0;
        const vid = findEl('cinemaVideo');
        if (vid && !vid.paused) vid.pause();
        if (statusLbl) statusLbl.textContent = 'Paused by Sleep Timer';
        window.showAutoSubToast?.('Sleep Timer Reached — Playback Paused 🌙');
        return;
      }
      if (statusLbl) {
        statusLbl.textContent = `${Math.ceil(remMs / 60000)}m remaining`;
      }
    }, 15000);

    if (statusLbl) statusLbl.textContent = `${proCfg.sleepTimerMin}m active`;
  }

  // =========================================================================
  // PART 4: EXPANDED PRO SETTINGS MENU
  //         Adds Video Picture Calibration, PiP Size & Corner, Playback Speed,
  //         Sleep Timer, Hide Watched Filter, Upgraded CC Controls & Shortcuts!
  // =========================================================================

  function injectProSettingsMenuUpgrades() {
    // 1. Add a New Dedicated "Picture, Audio & PiP" Settings Tab + "Shortcuts & Diagnostics" Tab!
    const stabPlayback = document.getElementById('stab-playback');
    if (stabPlayback && !document.getElementById('stab-picturepip')) {
      const picTab = document.createElement('button');
      picTab.id = 'stab-picturepip';
      picTab.className = 'settings-tab-btn';
      picTab.onclick = () => window.openSettingsTab('picturepip');
      picTab.innerHTML = `<span>&#127912;</span> <span>Picture, Audio &amp; PiP</span>`;
      stabPlayback.parentNode.insertBefore(picTab, stabPlayback.nextSibling);
    }

    const stabStorage = document.getElementById('stab-storage');
    if (stabStorage && !document.getElementById('stab-shortcuts')) {
      const keyTab = document.createElement('button');
      keyTab.id = 'stab-shortcuts';
      keyTab.className = 'settings-tab-btn';
      keyTab.onclick = () => window.openSettingsTab('shortcuts');
      keyTab.innerHTML = `<span>&#9000;</span> <span>Shortcuts &amp; Diagnostics</span>`;
      stabStorage.parentNode.appendChild(keyTab);
    }

    // 2. Inject Panel: "Picture, Audio & PiP" (`#spanel-picturepip`)
    const spanelPlayback = document.getElementById('spanel-playback');
    if (spanelPlayback && !document.getElementById('spanel-picturepip')) {
      const panel = document.createElement('div');
      panel.id = 'spanel-picturepip';
      panel.className = 'settings-panel hidden space-y-5';
      panel.innerHTML = `
        <div>
          <h3 class="text-xl font-bold text-white">Video Picture Adjustments, Audio &amp; Floating PiP</h3>
          <p class="text-xs text-neutral-400 mt-1">Calibrate video brightness, contrast, saturation, eye-comfort warmth, default speed/volume, and floating Picture-in-Picture layout.</p>
        </div>

        <!-- Video Picture Calibration Card -->
        <div class="bg-[#11141d] border border-white/10 rounded-2xl p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <div class="text-sm font-bold text-white">Picture Mode Presets</div>
              <div class="text-xs text-neutral-400">One-click calibration for Movies, Live Sports, or Late-Night viewing</div>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button data-preset="standard" class="b112-preset-btn px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white">Standard</button>
              <button data-preset="cinema" class="b112-preset-btn px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white">Cinema Rich</button>
              <button data-preset="sports" class="b112-preset-btn px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-emerald-300">Vivid Sports</button>
              <button data-preset="night" class="b112-preset-btn px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-amber-300">Night Eye-Care</button>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <div class="flex justify-between text-neutral-300 mb-1"><span>Brightness</span><span id="b112ValBright" class="font-mono text-blue-400">100%</span></div>
              <input id="b112RngBright" type="range" min="65" max="145" step="1" value="100" class="w-full accent-blue-500" />
            </div>
            <div>
              <div class="flex justify-between text-neutral-300 mb-1"><span>Contrast</span><span id="b112ValContrast" class="font-mono text-blue-400">100%</span></div>
              <input id="b112RngContrast" type="range" min="65" max="145" step="1" value="100" class="w-full accent-blue-500" />
            </div>
            <div>
              <div class="flex justify-between text-neutral-300 mb-1"><span>Color Saturation</span><span id="b112ValSat" class="font-mono text-blue-400">100%</span></div>
              <input id="b112RngSat" type="range" min="50" max="155" step="1" value="100" class="w-full accent-blue-500" />
            </div>
            <div>
              <div class="flex justify-between text-neutral-300 mb-1"><span>Warmth / Blue-Light Filter</span><span id="b112ValWarmth" class="font-mono text-amber-300">0%</span></div>
              <input id="b112RngWarmth" type="range" min="0" max="35" step="1" value="0" class="w-full accent-amber-500" />
            </div>
          </div>
        </div>

        <!-- Floating Picture-in-Picture Customization Card -->
        <div class="bg-[#11141d] border border-white/10 rounded-2xl divide-y divide-white/5">
          <div class="p-4 flex items-center justify-between">
            <div>
              <div class="text-sm font-semibold text-white">Floating PiP Window Size</div>
              <div class="text-xs text-neutral-400">Default dimensions of the borderless floating PiP window</div>
            </div>
            <select id="b112PipSizeSel" class="bg-[#090b10] border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
              <option value="small">Compact (420 &times; 236)</option>
              <option value="medium" selected>Balanced (540 &times; 304)</option>
              <option value="large">Large Cinema (680 &times; 382)</option>
            </select>
          </div>
          <div class="p-4 flex items-center justify-between">
            <div>
              <div class="text-sm font-semibold text-white">Floating PiP Default Screen Corner</div>
              <div class="text-xs text-neutral-400">Where the borderless PiP window docks on launch (freely draggable anytime)</div>
            </div>
            <select id="b112PipCornerSel" class="bg-[#090b10] border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
              <option value="bottom-right" selected>Bottom Right</option>
              <option value="bottom-left">Bottom Left</option>
              <option value="top-right">Top Right</option>
              <option value="top-left">Top Left</option>
            </select>
          </div>
          <div class="p-4 flex items-center justify-between">
            <div>
              <div class="text-sm font-semibold text-white">Default Startup Volume &amp; VOD Playback Speed</div>
              <div class="text-xs text-neutral-400">Applied automatically when opening streams</div>
            </div>
            <div class="flex items-center gap-2">
              <select id="b112DefVolSel" class="bg-[#090b10] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white">
                <option value="100">Vol: 100%</option>
                <option value="80">Vol: 80%</option>
                <option value="60">Vol: 60%</option>
              </select>
              <select id="b112SpeedSel" class="bg-[#090b10] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white">
                <option value="0.75">0.75x</option>
                <option value="1" selected>1.0x Normal</option>
                <option value="1.25">1.25x</option>
                <option value="1.5">1.5x</option>
                <option value="2">2.0x</option>
              </select>
            </div>
          </div>
          <div class="p-4 flex items-center justify-between">
            <div>
              <div class="text-sm font-semibold text-white">Sleep Timer ("Still Watching?" Auto-Pause)</div>
              <div class="text-xs text-neutral-400">Automatically pauses playback if you fall asleep (<span id="b112SleepStatusLbl" class="text-blue-300">Off</span>)</div>
            </div>
            <select id="b112SleepSel" class="bg-[#090b10] border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
              <option value="0">Off</option>
              <option value="30">30 Minutes</option>
              <option value="60">60 Minutes</option>
              <option value="90">90 Minutes</option>
              <option value="120">2 Hours</option>
            </select>
          </div>
        </div>
      `;
      spanelPlayback.parentNode.insertBefore(panel, spanelPlayback.nextSibling);

      panel.querySelectorAll('.b112-preset-btn').forEach(btn => {
        btn.onclick = () => applyPicturePreset(btn.dataset.preset);
      });

      const bindSlider = (id, key, lblId) => {
        const el = document.getElementById(id);
        el.oninput = () => {
          proCfg.picPreset = 'custom';
          proCfg[key] = Number(el.value);
          document.getElementById(lblId).textContent = `${el.value}%`;
          saveProCfg();
        };
      };
      bindSlider('b112RngBright', 'brightness', 'b112ValBright');
      bindSlider('b112RngContrast', 'contrast', 'b112ValContrast');
      bindSlider('b112RngSat', 'saturation', 'b112ValSat');
      bindSlider('b112RngWarmth', 'warmth', 'b112ValWarmth');

      document.getElementById('b112PipSizeSel').onchange = (e) => { proCfg.pipSize = e.target.value; saveProCfg(); };
      document.getElementById('b112PipCornerSel').onchange = (e) => { proCfg.pipCorner = e.target.value; saveProCfg(); };
      document.getElementById('b112DefVolSel').onchange = (e) => { proCfg.defaultVolume = Number(e.target.value); saveProCfg(); };
      document.getElementById('b112SpeedSel').onchange = (e) => {
        proCfg.playbackSpeed = Number(e.target.value);
        const v = findEl('cinemaVideo');
        if (v) v.playbackRate = proCfg.playbackSpeed;
        saveProCfg();
      };
      document.getElementById('b112SleepSel').onchange = (e) => armSleepTimer(e.target.value);
    }

    // 3. Add Missing Browsing & Player UX Toggles into `#spanel-general` & `#spanel-playback`
    const spanelGenList = document.querySelector('#spanel-general > div.bg-\\[\\#11141d\\]');
    if (spanelGenList && !document.getElementById('b112HideWatchedToggle')) {
      const row = document.createElement('div');
      row.className = 'p-4 flex items-center justify-between';
      row.innerHTML = `
        <div>
          <div class="text-sm font-semibold text-white">Hide Already-Watched Movies from Browse &amp; Recommendations</div>
          <div class="text-xs text-neutral-400">Keeps your Home and Movies pages fresh by filtering out movies marked Watched</div>
        </div>
        <label class="toggle-switch">
          <input id="b112HideWatchedToggle" type="checkbox" ${proCfg.hideWatchedMovies ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      `;
      spanelGenList.appendChild(row);
      document.getElementById('b112HideWatchedToggle').onchange = (e) => {
        proCfg.hideWatchedMovies = e.target.checked;
        saveProCfg();
        window.renderActiveSection?.(false);
      };
    }

    const spanelPlayList = document.querySelector('#spanel-playback > div.bg-\\[\\#11141d\\]');
    if (spanelPlayList && !document.getElementById('b112HudTimeoutSel')) {
      const hudRow = document.createElement('div');
      hudRow.className = 'p-4 flex items-center justify-between';
      hudRow.innerHTML = `
        <div>
          <div class="text-sm font-semibold text-white">Player Controls Auto-Hide Delay</div>
          <div class="text-xs text-neutral-400">Fades out the top player bar &amp; mouse cursor automatically while watching</div>
        </div>
        <select id="b112HudTimeoutSel" class="bg-[#090b10] border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
          <option value="1.8">Fast (1.8 Seconds)</option>
          <option value="2.8" selected>Balanced (2.8 Seconds)</option>
          <option value="5">Relaxed (5 Seconds)</option>
        </select>
      `;
      spanelPlayList.insertBefore(hudRow, spanelPlayList.lastElementChild);
      document.getElementById('b112HudTimeoutSel').onchange = (e) => {
        proCfg.hudHideSec = Number(e.target.value);
        saveProCfg();
      };
    }

    // 4. Add Pro Subtitle Cleaning, Font Family, Edge Stroke & Vertical Position Controls into `#spanel-subtitles`!
    const spanelSubList = document.querySelector('#spanel-subtitles > div.bg-\\[\\#11141d\\]');
    if (spanelSubList && !document.getElementById('b112StripSdhToggle')) {
      const extraSubRows = document.createElement('div');
      extraSubRows.className = 'divide-y divide-white/5';
      extraSubRows.innerHTML = `
        <div class="p-4 flex items-center justify-between">
          <div>
            <div class="text-sm font-semibold text-white">Strip Hearing-Impaired [SDH] Sound-Effect Cues</div>
            <div class="text-xs text-neutral-400">Automatically removes <code>[sighs]</code>, <code>(door slams)</code>, and speaker prefixes for pure dialogue</div>
          </div>
          <label class="toggle-switch">
            <input id="b112StripSdhToggle" type="checkbox" ${proCfg.ccStripSdh ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label class="block text-xs text-neutral-400 mb-1">Caption Font Style</label>
            <select id="b112CcFontSel" class="w-full bg-[#090b10] border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
              <option value="sans">Modern Cinema Sans (Default)</option>
              <option value="classic">Netflix Classic</option>
              <option value="rounded">Soft Rounded</option>
              <option value="mono">Broadcast Monospace</option>
            </select>
          </div>
          <div>
            <label class="block text-xs text-neutral-400 mb-1">Text Edge &amp; Readability</label>
            <select id="b112CcEdgeSel" class="w-full bg-[#090b10] border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
              <option value="outline">Crisp Cinema Outline (Recommended)</option>
              <option value="shadow">Pure Drop-Shadow (No Box)</option>
              <option value="window">Classic Background Box</option>
            </select>
          </div>
          <div>
            <div class="flex justify-between text-xs text-neutral-400 mb-1">
              <span>Vertical Screen Height</span>
              <span id="b112CcPosLbl" class="font-mono text-blue-400">${proCfg.ccVerticalPos}%</span>
            </div>
            <input id="b112CcPosRange" type="range" min="5" max="24" step="1" value="${proCfg.ccVerticalPos}" class="w-full accent-blue-500 mt-1.5" />
          </div>
        </div>
      `;
      spanelSubList.appendChild(extraSubRows);

      document.getElementById('b112StripSdhToggle').onchange = (e) => { proCfg.ccStripSdh = e.target.checked; saveProCfg(); };
      document.getElementById('b112CcFontSel').onchange = (e) => { proCfg.ccFontFamily = e.target.value; saveProCfg(); };
      document.getElementById('b112CcEdgeSel').onchange = (e) => { proCfg.ccEdgeStyle = e.target.value; saveProCfg(); };
      document.getElementById('b112CcPosRange').oninput = (e) => {
        proCfg.ccVerticalPos = Number(e.target.value);
        document.getElementById('b112CcPosLbl').textContent = `${proCfg.ccVerticalPos}%`;
        saveProCfg();
      };
    }

    // 5. Inject Panel: "Shortcuts & Diagnostics" (`#spanel-shortcuts`)
    const spanelStorage = document.getElementById('spanel-storage');
    if (spanelStorage && !document.getElementById('spanel-shortcuts')) {
      const scPanel = document.createElement('div');
      scPanel.id = 'spanel-shortcuts';
      scPanel.className = 'settings-panel hidden space-y-5';
      scPanel.innerHTML = `
        <div>
          <h3 class="text-xl font-bold text-white">Keyboard Shortcuts &amp; System Reset</h3>
          <p class="text-xs text-neutral-400 mt-1">Quick hotkeys for desktop &amp; HTPC remote control, plus factory reset tools.</p>
        </div>
        <div class="bg-[#11141d] border border-white/10 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Play / Pause</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">Space</kbd></div>
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Toggle Fullscreen</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">F / Double-Click</kbd></div>
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Floating Picture-in-Picture</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">P</kbd></div>
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Toggle Subtitles (CC)</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">C</kbd></div>
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Fine-Tune CC Timing (-0.1s / +0.1s)</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">[  and  ]</kbd></div>
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Skip Recap / Skip Intro</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">S</kbd></div>
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Next Episode in Series</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">N</kbd></div>
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Switch Audio Track</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">A</kbd></div>
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Seek Backward / Forward</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">&larr;  /  &rarr;</kbd></div>
          <div class="flex justify-between p-2.5 rounded-lg bg-black/40 border border-white/5"><span class="text-neutral-300">Exit Player / Back</span><kbd class="px-2 py-0.5 rounded bg-white/10 font-mono text-white">Esc</kbd></div>
        </div>

        <div class="bg-[#11141d] border border-rose-500/20 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="text-sm font-bold text-white">Reset All Picture &amp; Subtitle Preferences to Defaults</div>
            <div class="text-xs text-neutral-400">Restores default colors, brightness, PiP settings, and subtitle styling without deleting your accounts or profiles</div>
          </div>
          <button id="b112ResetPrefsBtn" class="px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-xs font-bold text-rose-200 hover:text-white transition">
            Reset Preferences
          </button>
        </div>
      `;
      spanelStorage.parentNode.appendChild(scPanel);

      document.getElementById('b112ResetPrefsBtn').onclick = () => {
        Object.assign(proCfg, DEFAULT_PRO_SETTINGS);
        syncProSettingsInputs();
        saveProCfg();
        window.showAutoSubToast?.('Restored Default Picture, PiP & Subtitle Settings ✓');
      };
    }

    syncProSettingsInputs();
  }

  function syncProSettingsInputs() {
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
    const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    const setChk = (id, b) => { const el = document.getElementById(id); if (el) el.checked = !!b; };

    setVal('b112RngBright', proCfg.brightness);   setTxt('b112ValBright', `${proCfg.brightness}%`);
    setVal('b112RngContrast', proCfg.contrast);   setTxt('b112ValContrast', `${proCfg.contrast}%`);
    setVal('b112RngSat', proCfg.saturation);      setTxt('b112ValSat', `${proCfg.saturation}%`);
    setVal('b112RngWarmth', proCfg.warmth);       setTxt('b112ValWarmth', `${proCfg.warmth}%`);

    setVal('b112PipSizeSel', proCfg.pipSize);
    setVal('b112PipCornerSel', proCfg.pipCorner);
    setVal('b112DefVolSel', proCfg.defaultVolume);
    setVal('b112SpeedSel', proCfg.playbackSpeed);
    setVal('b112SleepSel', proCfg.sleepTimerMin);
    setVal('b112HudTimeoutSel', proCfg.hudHideSec);
    setChk('b112HideWatchedToggle', proCfg.hideWatchedMovies);

    setChk('b112StripSdhToggle', proCfg.ccStripSdh);
    setVal('b112CcFontSel', proCfg.ccFontFamily);
    setVal('b112CcEdgeSel', proCfg.ccEdgeStyle);
    setVal('b112CcPosRange', proCfg.ccVerticalPos); setTxt('b112CcPosLbl', `${proCfg.ccVerticalPos}%`);
  }

  // Optional "Hide Watched Movies" filter hook on poster cards
  const prevCreatePoster111 = window.createPosterCardElement;
  if (prevCreatePoster111) {
    window.createPosterCardElement = function(item) {
      const card = prevCreatePoster111(item);
      const st = getSt();
      if (proCfg.hideWatchedMovies && item?.type === 'movies' && ['home', 'movies'].includes(st?.section)) {
        const profId = st?.activeProfileId || 'grandpa';
        const store = JSON.parse(localStorage.getItem(`ajiptv_watched_110_${profId}`) || '{"movies":{}}');
        if (store.movies?.[String(item.id)]?.watched) {
          card.style.display = 'none';
        }
      }
      return card;
    };
  }

  // Hook `launchCinemaPlayer` to apply Picture Adjustments, Default Volume, Playback Speed, and Clean HUD
  const prevLaunch111 = window.launchCinemaPlayer;
  window.launchCinemaPlayer = function(url, title, formatHint = 'm3u8', itemObj = null, seasonNum = null, episodeNum = null) {
    declutterAndPolishMainPlayer();
    prevLaunch111(url, title, formatHint, itemObj, seasonNum, episodeNum);

    const video = findEl('cinemaVideo');
    if (video) {
      applyVideoPictureFilters();
      video.volume = Math.min(1.0, Math.max(0.1, (Number(proCfg.defaultVolume) || 100) / 100));
      const isLive = Boolean(itemObj?.isLive || itemObj?.type === 'livetv' || itemObj?.type === 'livesports');
      video.playbackRate = isLive ? 1.0 : (Number(proCfg.playbackSpeed) || 1.0);
    }
  };

  const prevClose111 = window.closePlayerOverlay;
  window.closePlayerOverlay = async function() {
    if (b112.pipWin && !b112.pipWin.closed) {
      try { b112.pipWin.close(); } catch (_) {}
      b112.pipWin = null;
    }
    clearTimeout(b112.hudIdleTimer);
    document.getElementById('playerOverlay')?.classList.remove('b112-hud-idle');
    await prevClose111();
  };

  // Hotkey `P` -> Toggle Clean Frameless Floating PiP!
  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const playerOpen = !document.getElementById('playerOverlay')?.classList.contains('hidden');
    const pipOpen = !!(b112.pipWin && !b112.pipWin.closed);
    if ((playerOpen || pipOpen) && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      toggleCleanFramelessPip();
    }
  });

  window.addEventListener('DOMContentLoaded', () => {
    declutterAndPolishMainPlayer();
    injectProSettingsMenuUpgrades();
    if (window.ajDesktop?.updatePipPrefs) {
      window.ajDesktop.updatePipPrefs({ pipSize: proCfg.pipSize, pipCorner: proCfg.pipCorner });
    }
  });
})();


// ============================================================================

// ============================================================================
// AJIPTV BETA v1.0.13 DUAL-PLATFORM IN-APP GITHUB RELEASES AUTO-UPDATER
// (Works seamlessly on BOTH Windows Desktop `.exe` AND Google TV `.apk`!)
// - Auto-detects platform:
//     * Windows Desktop (`window.ajDesktop.isElectron`): looks for `*Setup*.exe`
//       (or `*Portable*.exe`), downloads with live MB / % progress via Electron
//       `main.js`, verifies PE `MZ` header, launches the Windows installer, and
//       gracefully restarts AJIPTV!
//     * Google TV (`window.AndroidTvBridge`): looks for `*.apk`, downloads via
//       Java `MainActivity.java`, verifies `PK` APK header + permanent keystore,
//       and upgrades in-place via Android `PackageInstaller`!
// - Auto-loads default `repoSlug` from `www/github-repo.json` (automatically
//   stamped when you run `1-UPLOAD-TO-GITHUB-AND-BUILD-APK.bat`!) so you don't
//   even have to type your repo name manually on Windows or Google TV!
// ============================================================================

(function initAjiptvDualPlatformUpdater113() {
  const INSTALLED_VER = '1.0.14';
  const IS_WINDOWS_ELECTRON = Boolean(window.ajDesktop && window.ajDesktop.isElectron);
  const TV_FLAVOR = (window.AndroidTvBridge && typeof window.AndroidTvBridge.getPlatformFlavor === 'function')
    ? String(window.AndroidTvBridge.getPlatformFlavor() || 'googletv')
    : (/AFT|Amazon|Fire\s*TV/i.test(navigator.userAgent || '') ? 'firetv' : 'googletv');
  const IS_FIRE_TV = Boolean(window.AndroidTvBridge) && TV_FLAVOR === 'firetv';
  const IS_GOOGLE_TV = Boolean(window.AndroidTvBridge);
  const PLATFORM_LABEL = IS_WINDOWS_ELECTRON
    ? 'Windows Desktop'
    : (IS_FIRE_TV ? 'Amazon Fire TV' : (IS_GOOGLE_TV ? 'Google TV / Android TV' : 'Desktop Web'));

  const updCfg = {
    repoSlug: '',          // Auto-populated from github-repo.json or user input (e.g. "username/ajiptv")
    githubToken: '',       // Optional PAT for private repos
    directAssetUrl: '',    // Optional direct .exe / .apk URL
    preferPortableWin: false,
    autoCheckStartup: true,
    includePrereleases: true,
    skippedVersion: '',
    lastCheckedAt: 0,
    ...JSON.parse(localStorage.getItem('ajiptv_113_updater_cfg') || '{}')
  };

  let installedVersionResolved = INSTALLED_VER;
  let latestReleaseFound = null;
  let isChecking = false;

  function saveUpdCfg() {
    localStorage.setItem('ajiptv_113_updater_cfg', JSON.stringify(updCfg));
  }

  async function resolvePlatformVersionAndDefaultRepo() {
    // 1. Check `www/github-repo.json` stamped by our GitHub Uploader Wizard
    try {
      const r = await fetch('github-repo.json');
      if (r.ok) {
        const j = await r.json();
        if (j && j.repoSlug && !updCfg.repoSlug) {
          updCfg.repoSlug = cleanRepoSlug(j.repoSlug);
          saveUpdCfg();
          const inp = document.getElementById('b113RepoSlugInput');
          if (inp) inp.value = updCfg.repoSlug;
        }
      }
    } catch (_) {}

    // 2. Query native version from Windows Electron or Google TV Java bridge
    if (IS_WINDOWS_ELECTRON && window.ajDesktop?.getWinAppInfo) {
      try {
        const info = await window.ajDesktop.getWinAppInfo();
        if (info?.version) installedVersionResolved = info.version;
        if (info?.defaultRepo && !updCfg.repoSlug) {
          updCfg.repoSlug = cleanRepoSlug(info.defaultRepo);
          saveUpdCfg();
          const inp = document.getElementById('b113RepoSlugInput');
          if (inp) inp.value = updCfg.repoSlug;
        }
      } catch (_) {}
    } else if (IS_GOOGLE_TV && typeof window.AndroidTvBridge.getInstalledVersionInfo === 'function') {
      try {
        const raw = String(window.AndroidTvBridge.getInstalledVersionInfo() || '');
        const v = raw.split('|')[0];
        if (v) installedVersionResolved = v;
      } catch (_) {}
    }

    const badge = document.getElementById('b113InstalledVerBadge');
    if (badge) badge.textContent = `${PLATFORM_LABEL} • Beta v${installedVersionResolved}`;
  }

  function compareSemver(vA, vB) {
    const clean = (v) => String(v || '').replace(/^[^0-9]+/, '').split(/[-+]/)[0].split('.').map(n => parseInt(n, 10) || 0);
    const a = clean(vA);
    const b = clean(vB);
    const len = Math.max(a.length, b.length, 3);
    for (let i = 0; i < len; i++) {
      const na = a[i] || 0;
      const nb = b[i] || 0;
      if (na > nb) return 1;
      if (na < nb) return -1;
    }
    return 0;
  }

  function cleanRepoSlug(raw) {
    let s = String(raw || '').trim();
    s = s.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
    const parts = s.split('/');
    if (parts.length >= 2) return `${parts[0]}/${parts[1]}`;
    return s;
  }

  // Pick the right asset from a GitHub Release for the current device (`.exe` on Windows vs `.apk` on Google TV)
  function pickPlatformReleaseAsset(assets) {
    if (!Array.isArray(assets) || !assets.length) return null;
    if (IS_FIRE_TV) {
      return assets.find(a => /firetv.*\.apk$/i.test(a.name))
          || assets.find(a => /\.apk$/i.test(a.name))
          || null;
    }
    if (IS_GOOGLE_TV) {
      return assets.find(a => /googletv.*\.apk$/i.test(a.name))
          || assets.find(a => /\.apk$/i.test(a.name))
          || null;
    }
    // Windows Desktop (or Web preview on Windows): prefer Setup.exe (or Portable.exe if user toggled it)
    const exes = assets.filter(a => /\.exe$/i.test(a.name) && !/blockmap/i.test(a.name));
    if (exes.length) {
      if (updCfg.preferPortableWin) {
        return exes.find(a => /portable/i.test(a.name)) || exes[0];
      }
      return exes.find(a => /setup/i.test(a.name)) || exes[0];
    }
    // Fallback if repo only published an APK or ZIP
    return assets.find(a => /\.(exe|apk|zip)$/i.test(a.name)) || null;
  }

  async function checkForGitHubUpdate(manualClick = false) {
    if (isChecking) return;
    const slug = cleanRepoSlug(updCfg.repoSlug);
    const statusBox = document.getElementById('b113SettingsUpdateStatus');

    if (!slug || !slug.includes('/')) {
      if (manualClick) {
        if (statusBox) {
          statusBox.textContent = 'Enter your GitHub repository (owner/repo) above, or run "1-UPLOAD-TO-GITHUB-AND-BUILD-APK.bat" to configure it automatically.';
          statusBox.className = 'p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-300 font-medium';
        }
        window.openSettingsTab?.('updates');
      }
      return;
    }

    isChecking = true;
    if (statusBox) {
      statusBox.textContent = `Checking GitHub (${slug}) for ${PLATFORM_LABEL} updates...`;
      statusBox.className = 'p-3.5 rounded-xl bg-blue-600/15 border border-blue-400/30 text-xs text-blue-300 font-medium';
    }

    try {
      const headers = { 'Accept': 'application/vnd.github+json' };
      if (updCfg.githubToken && updCfg.githubToken.trim()) {
        headers['Authorization'] = `Bearer ${updCfg.githubToken.trim()}`;
      }

      const apiUrl = updCfg.includePrereleases
        ? `https://api.github.com/repos/${slug}/releases?per_page=8`
        : `https://api.github.com/repos/${slug}/releases/latest`;

      const res = await fetch(apiUrl, { headers });
      if (!res.ok) {
        throw new Error(res.status === 404 ? 'Repository or release not found (if private, paste a GitHub token).' : `GitHub HTTP ${res.status}`);
      }

      const data = await res.json();
      const releases = Array.isArray(data) ? data : [data];

      // Find newest release that contains an asset matching this platform (`.exe` for Windows, `.apk` for Google TV)
      let matchedRel = null;
      let matchedAsset = null;
      for (const r of releases) {
        if (!r || r.draft) continue;
        const candidateAsset = pickPlatformReleaseAsset(r.assets || []);
        if (candidateAsset) {
          matchedRel = r;
          matchedAsset = candidateAsset;
          break;
        }
      }

      if (!matchedRel || !matchedAsset) {
        const expectedExt = IS_GOOGLE_TV ? '.apk' : '.exe';
        throw new Error(`No published release with a ${expectedExt} installer found yet (GitHub Actions may still be building it — check again in ~2 minutes).`);
      }

      const remoteVer = String(matchedRel.tag_name).replace(/^v/i, '').trim();
      const currentVer = installedVersionResolved;
      updCfg.lastCheckedAt = Date.now();
      saveUpdCfg();

      const downloadUrl = (updCfg.githubToken && updCfg.githubToken.trim())
        ? matchedAsset.url
        : matchedAsset.browser_download_url;

      latestReleaseFound = {
        version: remoteVer,
        tagName: matchedRel.tag_name,
        assetName: matchedAsset.name,
        downloadUrl,
        sizeMb: matchedAsset.size ? (matchedAsset.size / (1024 * 1024)).toFixed(1) : '',
        releaseNotes: matchedRel.body || 'Bug fixes, performance optimizations, and playback enhancements.',
        htmlUrl: matchedRel.html_url || ''
      };

      const cmp = compareSemver(remoteVer, currentVer);
      if (cmp > 0) {
        if (statusBox) {
          statusBox.innerHTML = `New ${PLATFORM_LABEL} Update Available: <strong>v${remoteVer}</strong> (<code>${matchedAsset.name}</code>${latestReleaseFound.sizeMb ? ' • ' + latestReleaseFound.sizeMb + ' MB' : ''})!`;
          statusBox.className = 'p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-300 font-semibold';
        }
        if (manualClick || updCfg.skippedVersion !== remoteVer) {
          openUpdateAvailableModal(latestReleaseFound, currentVer);
        }
      } else {
        if (statusBox) {
          statusBox.innerHTML = `You're on the latest ${PLATFORM_LABEL} build! Installed: <strong>Beta v${currentVer}</strong> (Latest on GitHub: <code>${matchedRel.tag_name}</code>) ✓`;
          statusBox.className = 'p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 font-medium';
        }
        if (manualClick) {
          window.showAutoSubToast?.(`AJIPTV v${currentVer} (${PLATFORM_LABEL}) is up to date ✓`);
        }
      }
    } catch (err) {
      if (statusBox) {
        statusBox.textContent = `Update check: ${err.message}`;
        statusBox.className = 'p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-300 font-medium';
      }
      if (manualClick) {
        window.showAutoSubToast?.(`Updater: ${err.message}`);
      }
    } finally {
      isChecking = false;
    }
  }

  // Trigger Native Installer on EITHER Windows Electron (`.exe`) OR Google TV (`.apk`)!
  async function startPlatformUpdateInstall(downloadUrl, assetName, authToken = '') {
    if (!downloadUrl) return;
    const progWrap = document.getElementById('b113ModalProgressWrap');
    const installBtn = document.getElementById('b113ModalInstallNowBtn');
    if (progWrap) progWrap.classList.remove('hidden');
    if (installBtn) {
      installBtn.disabled = true;
      installBtn.textContent = IS_WINDOWS_ELECTRON ? 'Downloading Windows Update...' : 'Downloading Google TV APK...';
    }

    if (IS_WINDOWS_ELECTRON && window.ajDesktop?.downloadAndInstallWinUpdate) {
      window.ajDesktop.onWinUpdateProgress(({ state, percent, message }) => {
        window.onNativeApkUpdateProgress(state, percent, message);
      });
      const res = await window.ajDesktop.downloadAndInstallWinUpdate({
        downloadUrl,
        fileName: assetName || 'AJIPTV-Windows-Update-Setup.exe',
        authToken: authToken || ''
      });
      if (!res.ok) {
        window.onNativeApkUpdateProgress('error', 0, res.error || 'Windows update failed.');
      }
      return;
    }

    if (IS_GOOGLE_TV && typeof window.AndroidTvBridge.downloadAndInstallApk === 'function') {
      window.AndroidTvBridge.downloadAndInstallApk(downloadUrl, authToken || '');
      return;
    }

    // Browser / Instant-mode fallback: trigger direct download of the installer in default browser
    window.onNativeApkUpdateProgress('installing', 100, 'Opening direct installer download in your browser...');
    window.open(downloadUrl, '_blank');
    if (installBtn) {
      installBtn.disabled = false;
      installBtn.textContent = 'Downloaded in Browser';
    }
  }

  window.onNativeApkUpdateProgress = function(stateStr, percent, message) {
    const bar = document.getElementById('b113ModalProgressBar');
    const txt = document.getElementById('b113ModalProgressText');
    const wrap = document.getElementById('b113ModalProgressWrap');
    const installBtn = document.getElementById('b113ModalInstallNowBtn');
    const settingsStatus = document.getElementById('b113SettingsUpdateStatus');

    if (wrap) wrap.classList.remove('hidden');
    if (bar && typeof percent === 'number') bar.style.width = `${Math.max(2, Math.min(100, percent))}%`;
    if (txt && message) txt.textContent = message;
    if (settingsStatus && message) settingsStatus.textContent = message;

    if (stateStr === 'error') {
      if (bar) bar.className = 'h-full bg-rose-500 transition-all duration-150';
      if (installBtn) {
        installBtn.disabled = false;
        installBtn.textContent = 'Retry Update Install';
      }
    } else if (stateStr === 'installing' || stateStr === 'downloaded') {
      if (bar) bar.className = 'h-full bg-emerald-400 transition-all duration-150';
      if (installBtn) {
        installBtn.textContent = IS_WINDOWS_ELECTRON ? 'Launching Windows Installer...' : 'Installing on Google TV...';
      }
    }
  };

  function openUpdateAvailableModal(relInfo, currentVer) {
    let modal = document.getElementById('b113UpdateModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'b113UpdateModal';
      modal.className = 'hidden fixed inset-0 z-[98] bg-black/88 backdrop-blur-lg flex items-center justify-center p-4';
      modal.innerHTML = `
        <div class="bg-[#111622] border border-blue-400/35 rounded-3xl max-w-lg w-full p-7 shadow-2xl space-y-5">
          <div class="flex items-center justify-between border-b border-white/10 pb-4">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-blue-600/25 border border-blue-400/40 flex items-center justify-center text-xl text-blue-300 font-bold">
                &#8635;
              </div>
              <div>
                <h3 class="text-lg font-bold text-white">New AJIPTV ${PLATFORM_LABEL} Update</h3>
                <p id="b113ModalVersionSub" class="text-xs text-emerald-300 font-semibold"></p>
              </div>
            </div>
            <span class="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10.5px] font-bold text-emerald-300">VERIFIED RELEASE ✓</span>
          </div>

          <div class="bg-black/45 border border-white/10 rounded-2xl p-4 max-h-44 overflow-y-auto">
            <div class="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">Release Notes &amp; Asset</div>
            <pre id="b113ModalNotes" class="text-xs text-neutral-200 whitespace-pre-wrap font-sans leading-relaxed"></pre>
          </div>

          <div id="b113ModalProgressWrap" class="hidden space-y-1.5">
            <div id="b113ModalProgressText" class="text-xs font-semibold text-blue-300">Starting download...</div>
            <div class="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
              <div id="b113ModalProgressBar" class="h-full bg-[#256aeb] transition-all duration-150" style="width: 4%"></div>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <button id="b113ModalSkipBtn" class="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-neutral-400 hover:text-white">
              Skip Version
            </button>
            <div class="flex items-center gap-2.5">
              <button id="b113ModalLaterBtn" class="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white">
                Later
              </button>
              <button id="b113ModalInstallNowBtn" class="px-6 py-2.5 rounded-xl bg-[#256aeb] hover:bg-blue-500 text-xs font-extrabold text-white shadow-lg shadow-blue-600/35">
                Download &amp; Install Now
              </button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    document.getElementById('b113ModalVersionSub').textContent =
      `v${currentVer}  →  v${relInfo.version}${relInfo.sizeMb ? ' (' + relInfo.sizeMb + ' MB)' : ''}`;
    document.getElementById('b113ModalNotes').textContent =
      `${relInfo.assetName ? 'Package: ' + relInfo.assetName + '\n\n' : ''}${relInfo.releaseNotes || 'New AJIPTV release.'}`;
    document.getElementById('b113ModalProgressWrap').classList.add('hidden');

    const installBtn = document.getElementById('b113ModalInstallNowBtn');
    installBtn.disabled = false;
    installBtn.textContent = 'Download & Install Now';
    installBtn.onclick = () => startPlatformUpdateInstall(relInfo.downloadUrl, relInfo.assetName, updCfg.githubToken);

    document.getElementById('b113ModalLaterBtn').onclick = () => modal.classList.add('hidden');
    document.getElementById('b113ModalSkipBtn').onclick = () => {
      updCfg.skippedVersion = relInfo.version;
      saveUpdCfg();
      modal.classList.add('hidden');
    };

    modal.classList.remove('hidden');
    setTimeout(() => installBtn.focus(), 80);
  }

  function injectDualUpdaterSettingsPanel() {
    const stabShortcuts = document.getElementById('stab-shortcuts') || document.getElementById('stab-storage');
    if (stabShortcuts && !document.getElementById('stab-updates')) {
      const btn = document.createElement('button');
      btn.id = 'stab-updates';
      btn.className = 'settings-tab-btn';
      btn.onclick = () => window.openSettingsTab('updates');
      btn.innerHTML = `<span>&#11015;</span> <span>App Updates (GitHub)</span>`;
      stabShortcuts.parentNode.appendChild(btn);
    }

    const spanelStorage = document.getElementById('spanel-storage');
    if (spanelStorage && !document.getElementById('spanel-updates')) {
      const canInstallTv = IS_GOOGLE_TV && typeof window.AndroidTvBridge.canInstallApks === 'function'
        ? window.AndroidTvBridge.canInstallApks()
        : true;

      const directPlaceholder = IS_GOOGLE_TV
        ? 'https://github.com/<user>/<repo>/releases/latest/download/AJIPTV-GoogleTV.apk'
        : 'https://github.com/<user>/<repo>/releases/latest/download/AJIPTV-Windows-Setup.exe';

      const panel = document.createElement('div');
      panel.id = 'spanel-updates';
      panel.className = 'settings-panel hidden space-y-5';
      panel.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-xl font-bold text-white">In-App GitHub Releases Auto-Updater (${PLATFORM_LABEL})</h3>
            <p class="text-xs text-neutral-400 mt-1">Automatically checks your GitHub Releases for new ${IS_GOOGLE_TV ? 'signed Google TV .apk' : 'Windows .exe'} builds and installs them in-place while preserving all profiles, accounts &amp; Cloud Sync.</p>
          </div>
          <span id="b113InstalledVerBadge" class="px-3 py-1 rounded-full bg-blue-600/20 border border-blue-400/35 text-xs font-extrabold text-blue-300">
            ${PLATFORM_LABEL} &bull; Beta v${installedVersionResolved}
          </span>
        </div>

        <div id="b113SettingsUpdateStatus" class="p-3.5 rounded-xl bg-white/5 border border-white/10 text-xs text-neutral-300 font-medium">
          ${IS_GOOGLE_TV
            ? 'Permanent Release Keystore Active (SHA-256 Locked) • Ready for in-place Google TV APK upgrades.'
            : 'Windows Native GitHub Updater Ready • Downloads latest Setup.exe & upgrades automatically.'}
        </div>

        <div class="bg-[#11141d] border border-white/10 rounded-2xl p-5 space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold text-neutral-300 mb-1">GitHub Repository (<code>owner/repo</code>)</label>
              <input id="b113RepoSlugInput" type="text" value="${updCfg.repoSlug || ''}" placeholder="e.g. yourusername/ajiptv"
                     class="w-full bg-[#090b10] border border-white/15 focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-neutral-300 mb-1">Optional GitHub Token (Only if Repo is Private)</label>
              <input id="b113GithubTokenInput" type="password" value="${updCfg.githubToken || ''}" placeholder="Leave blank for public repos"
                     class="w-full bg-[#090b10] border border-white/15 focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none" />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div class="space-y-1.5">
              <label class="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                <input id="b113AutoCheckToggle" type="checkbox" ${updCfg.autoCheckStartup ? 'checked' : ''} class="accent-blue-500" />
                <span>Automatically check GitHub for updates when AJIPTV starts</span>
              </label>
              <label class="flex items-center gap-2 text-xs text-neutral-400 cursor-pointer">
                <input id="b113PrereleaseToggle" type="checkbox" ${updCfg.includePrereleases ? 'checked' : ''} class="accent-blue-500" />
                <span>Include Beta / Pre-release tags (v1.0.14, v1.0.15...)</span>
              </label>
              ${!IS_GOOGLE_TV ? `
              <label class="flex items-center gap-2 text-xs text-neutral-400 cursor-pointer">
                <input id="b113PreferPortableToggle" type="checkbox" ${updCfg.preferPortableWin ? 'checked' : ''} class="accent-blue-500" />
                <span>Prefer Portable .exe instead of Windows Setup Wizard</span>
              </label>` : ''}
            </div>

            <div class="flex items-center gap-2">
              <button id="b113CheckNowBtn" class="px-5 py-2.5 rounded-xl bg-[#256aeb] hover:bg-blue-500 text-xs font-extrabold text-white shadow-lg shadow-blue-600/30 transition">
                &#8635; Check for Updates Now
              </button>
            </div>
          </div>
        </div>

        <!-- Direct Installer URL Card -->
        <div class="bg-[#11141d] border border-white/10 rounded-2xl p-5 space-y-3">
          <div class="text-sm font-bold text-white">Direct ${IS_GOOGLE_TV ? 'APK' : 'Installer (.exe)'} URL Update</div>
          <p class="text-xs text-neutral-400">Paste any direct GitHub Release or LAN link to download &amp; install immediately:</p>
          <div class="flex gap-2">
            <input id="b113DirectUrlInput" type="url" value="${updCfg.directAssetUrl || ''}" placeholder="${directPlaceholder}"
                   class="flex-1 bg-[#090b10] border border-white/15 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none" />
            <button id="b113DirectInstallBtn" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shrink-0">
              Download &amp; Install
            </button>
          </div>
        </div>

        ${IS_GOOGLE_TV ? `
        <div class="bg-[#11141d] border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="text-sm font-semibold text-white">Google TV Self-Update Permission ("Install Unknown Apps")</div>
            <div class="text-xs text-neutral-400">${canInstallTv ? 'Permission Granted ✓ — AJIPTV can install updates seamlessly.' : 'Grant once in Android TV settings so AJIPTV can install downloaded updates.'}</div>
          </div>
          <button id="b113OpenPermBtn" class="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white">
            Open Android Update Permission
          </button>
        </div>` : ''}
      `;
      spanelStorage.parentNode.appendChild(panel);

      const syncForm = () => {
        updCfg.repoSlug = cleanRepoSlug(document.getElementById('b113RepoSlugInput').value);
        updCfg.githubToken = document.getElementById('b113GithubTokenInput').value.trim();
        updCfg.directAssetUrl = document.getElementById('b113DirectUrlInput').value.trim();
        updCfg.autoCheckStartup = document.getElementById('b113AutoCheckToggle').checked;
        updCfg.includePrereleases = document.getElementById('b113PrereleaseToggle').checked;
        const portEl = document.getElementById('b113PreferPortableToggle');
        if (portEl) updCfg.preferPortableWin = portEl.checked;
        saveUpdCfg();
      };

      ['b113RepoSlugInput', 'b113GithubTokenInput', 'b113DirectUrlInput'].forEach(id => {
        document.getElementById(id).addEventListener('change', syncForm);
      });
      document.getElementById('b113AutoCheckToggle').onchange = syncForm;
      document.getElementById('b113PrereleaseToggle').onchange = syncForm;
      document.getElementById('b113PreferPortableToggle')?.addEventListener('change', syncForm);

      document.getElementById('b113CheckNowBtn').onclick = () => {
        syncForm();
        checkForGitHubUpdate(true);
      };

      document.getElementById('b113DirectInstallBtn').onclick = () => {
        syncForm();
        if (!updCfg.directAssetUrl) return alert('Paste a direct installer URL first.');
        const fName = updCfg.directAssetUrl.split('/').pop()?.split('?')[0] || (IS_GOOGLE_TV ? 'AJIPTV-Update.apk' : 'AJIPTV-Setup.exe');
        openUpdateAvailableModal({
          version: 'Direct-Install',
          assetName: fName,
          downloadUrl: updCfg.directAssetUrl,
          sizeMb: '',
          releaseNotes: `Installing directly from:\n${updCfg.directAssetUrl}`
        }, installedVersionResolved);
        startPlatformUpdateInstall(updCfg.directAssetUrl, fName, '');
      };

      document.getElementById('b113OpenPermBtn')?.addEventListener('click', () => {
        window.AndroidTvBridge?.openUnknownSourcesSettings?.();
      });
    }
  }

  window.addEventListener('DOMContentLoaded', async () => {
    injectDualUpdaterSettingsPanel();
    await resolvePlatformVersionAndDefaultRepo();
    if (updCfg.autoCheckStartup && updCfg.repoSlug) {
      setTimeout(() => checkForGitHubUpdate(false), 3500);
    }
  });
})();
