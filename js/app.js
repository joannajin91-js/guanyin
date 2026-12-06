import {
  REALMS,
  LOTUS_SUTRA_OVERVIEW,
  CHAPTER_SUMMARIES,
  HEART_SUTRA_CHAPTER,
  SUTRA_FONTS,
  PANORAMA_WAYPOINTS,
  BELL_VERSES,
  getCurrentShichen,
  DHARMA_NAMES,
  INCENSE_TYPES,
  OFFERING_TYPES,
  BOW_STEPS,
  WISH_CATEGORIES,
  AMBIENT_COMMUNITY_WISHES,
  INITIAL_WALL_LAMPS,
  GUQIN_STRINGS,
  CULTIVATION_REALMS,
  getCultivationProgress,
} from './data.js?v=34';
import { assetUrl } from './config.js?v=1';
import { renderOraclePoster, renderCopyPoster, savePosterImage } from './poster.js?v=8';
import {
  getAccount,
  register as registerAccount,
  login as loginAccount,
  logout as logoutAccount,
  pushNow as pushArchiveNow,
  scheduleSync as scheduleArchiveSync,
  adoptArchive,
  normalizeNo,
  changeNumber as changeAccountNumber,
} from './account.js?v=2';
import { ORACLE_SLIPS_50, ORACLE_DISCLAIMER } from './claude-content.js?v=1';
import { initSanctuaryTheaters } from './theaters.js?v=6';
import {
  DAILY_PRACTICE_SESSIONS,
  MALA_MATERIALS,
  MALA_MANTRAS,
  DEDICATION_TARGETS,
  DEDICATION_VERSE,
  GUQIN_SCORES,
  annotateSutraPinyin,
  getChapterVernacular,
} from './phase2-data.js?v=6';
import { buildChantTiming, placeChantAnchor, sanitizeChantAnchors, applyTableAnchors } from './chant-timing.js?v=4';
import { CHANT_TABLES } from './chant-table.js?v=1';
import { buildSutraIndex, searchSutra, splitSutraParagraph, sutraSnippet } from './sutra-search.js?v=2';
import {
  loadState,
  saveState,
  formatDate,
  formatClock,
  getSealText,
  vibrate,
} from './store.js?v=4';
import { zenAudio } from './audio.js?v=40';
import {
  MistAndBellCanvas,
  ObsidianLotusCanvas,
  StoneRimlightCanvas,
  SutraScrollCopyCanvas,
} from './world-canvas.js?v=48';

import { scatterBowGold } from './bow-gold.js?v=6';

const phoneViewport = window.matchMedia('(max-width: 640px)');

// 两侧的金屑位置固定，大小与角度错落，每一拜逐层添入。
const SANCTUARY_GOLD_FLECKS = [
  // [横向百分比, 纵向百分比, 粒径, 角度]
  [28, 48, 4.5, -21], [73, 43, 4, 18],
  [16, 36, 4, 34], [32, 65, 3.2, 16], [21, 55, 3, -36],
  [78, 58, 5, -14], [86, 34, 3.3, 31], [68, 28, 3, -41],
  [9, 46, 4, 12], [20, 23, 5.2, -16], [35, 31, 3.2, 46],
  [11, 68, 3.2, -24], [26, 78, 4, 25], [89, 66, 3.5, 14],
  [94, 49, 4.2, -32], [81, 22, 5, 23], [72, 75, 3.4, -19],
  [13, 27, 2.5, 27], [24, 36, 3.2, -43], [29, 56, 2.3, 17],
  [35, 59, 3, -9], [17, 63, 2.5, 36], [24, 70, 2.7, -26],
  [33, 80, 2.2, 39], [19, 83, 3, 12], [10, 77, 2.2, -20],
  [6, 58, 2.4, 28], [16, 46, 3.1, -17], [31, 23, 2.6, 35],
  [67, 38, 2.6, 41], [76, 31, 3.1, -22], [89, 24, 2.3, 19],
  [82, 44, 2.4, -33], [91, 56, 3, 13], [79, 68, 2.2, 29],
  [85, 76, 2.8, -42], [70, 85, 2.4, 37], [94, 80, 2.6, 16],
];

class GuanyinWorldApp {
  constructor() {
    this.state = loadState();
    // 编号档案同步钩子：saveState 之后合并上传（未登录编号时为空操作）
    globalThis.__gyArchiveSync = (nextState) => scheduleArchiveSync(nextState);
    this._lastRankLevel = getCultivationProgress(this._calcMeritScore()).current.level;
    this.realmIdx = 0;
    this.hallCamIdx = 0;
    this.bowStepIdx = 0;
    this.weatherId = 'mist';
    this.mobilePreview = false;
    this.transitioning = false;

    // 《妙法莲华经》全书七卷二十八品数据（首次进入诵经堂/抄经室/经义百科时按需懒加载）
    this.lotusSutra = null;
    this._sutraLoadPromise = null;
    this._chantLoadTimer = null;
    this.currentPinNo = 25;
    this.chantDialect = 'mandarin_ai';
    this.aiChanting = false;
    this.aiUtterance = null;
    this.aiGlideRaf = null;
    this.aiVoice = null;
    this.chapterWindow = { start: 0, end: 1 };
    this.sentences = []; // [{ text, chars, charWeights, startRatio, endRatio, el }]
    this.activeSentIdx = 0;
    this.activeCharIdx = -1;
    this.subtitleRaf = null;

    // 抄经室选品与段落
    this.copyPinNo = 25;
    this.copyParaIdx = 0;
    this.copySentenceIdx = null;
    this.copyPageIdx = 0;
    this.currentFontId = 'handwrite';

    this.selectedIncense = this.state.incenseType || INCENSE_TYPES[0].id;
    this.selectedOfferings = new Set(
      this.state.activeOfferings && this.state.activeOfferings.length > 0
        ? this.state.activeOfferings
        : ['water']
    );
    this.selectedWishTag = WISH_CATEGORIES[0].label;

    this.toastTimer = null;
    this.bellBannerTimer = null;
    this.meditating = false;
    this.meditateSeconds = 0;
    this.meditateTimer = null;
    this.autoMuyuTimer = null;
    this.copyAutoMuyuTimer = null;
    this.lampWallPage = 0; // 万佛长明灯墙翻页（每壁24龛，无限扩殿）
    this.bowTimer = null;
    this.currentOracleSlip = null;
    this.currentPosterDataUrl = null;
    this.currentPosterFilename = 'guanyin-sanctuary.png';
    this._oracleShakeTimer = null;
    this._oracleShaking = false;
    this.showSutraPinyin = false;
    this.showSutraVernacular = false;
    this.guqinScoreId = 'free';
    this.guqinStepIdx = 0;
    this.guqinAutoPlaying = false;
    this._guqinAutoTimer = null;
    this.dailyTab = new Date().getHours() < 14 ? 'morning' : 'evening';
    this.malaRoundCount = 0;
    this.malaMaterialId = MALA_MATERIALS[0].id;
    this.malaMantraId = MALA_MANTRAS[0].id;
    this.dedicationTargets = new Set([DEDICATION_TARGETS[0]]);
    this.dedicationContextLabel = '日常静修';

    this._initCanvases();
    this._initFirstGestureSoundUnlock();
    this._initParallax();
    this._initTopHud();
    this._initRegistryFlow();
    this._initPilgrimageAxis();
    this._initRealmSwipe();
    const viewportEl = document.getElementById('worldViewport');
    const pilgrimageDock = viewportEl.querySelector('.pilgrimage-dock');
    const syncDockHeight = () => {
      const height = pilgrimageDock.getBoundingClientRect().height;
      viewportEl.style.setProperty('--pilgrimage-dock-height', `${height}px`);
    };
    syncDockHeight();
    new ResizeObserver(syncDockHeight).observe(pilgrimageDock);

    const isSutraCopyZone = (target) =>
      target instanceof Element && Boolean(target.closest('#chantSutraScroll, .sutra-vernacular-panel'));
    const isEditableField = (target) =>
      target instanceof Element && Boolean(target.closest('input, textarea, [contenteditable="true"]'));
    const isSavablePoster = (target) =>
      target instanceof Element && Boolean(target.closest('#posterPreviewImg'));

    viewportEl.addEventListener('selectstart', (event) => {
      if (!isSutraCopyZone(event.target) && !isEditableField(event.target)) {
        event.preventDefault();
      }
    });
    viewportEl.addEventListener('contextmenu', (event) => {
      if (!isSutraCopyZone(event.target) && !isEditableField(event.target) && !isSavablePoster(event.target)) {
        event.preventDefault();
      }
    });
    viewportEl.addEventListener('copy', (event) => {
      if (!isSutraCopyZone(event.target) && !isEditableField(event.target)) {
        event.preventDefault();
      }
    });
    viewportEl.addEventListener('paste', (event) => {
      if (!isEditableField(event.target)) {
        event.preventDefault();
      }
    });
    this._initPanoramaLayer();
    this._initGateLayer();
    this._initPondLayer();
    this._initSanctuaryLayer();
    this._initChantHallLayer();
    this._initCopyRoomLayer();
    this._initHutLayer();
    this._initPhase2Features();
    this._initModals();
    this._initVisibilityLifecycle();
    this._initGlobalKeyboardShortcuts();

    this._applyRealmState(0);
    this._syncUserUI();

    // 若上次已敬香或供奉，进殿即可见到三炷燃香与 3D 佛前供品
    if (this.state.incenseLit) {
      this._renderPhysicalIncense(true, this.selectedIncense);
    }
    if (this.state.activeOfferings && this.state.activeOfferings.length > 0) {
      this._renderAltarOfferings(this.state.activeOfferings);
    }

    window.addEventListener('resize', () => this._resizeAllCanvases());
  }

  _initCanvases() {
    this.mistCanvas = new MistAndBellCanvas(document.getElementById('mistAndBellCanvas'));
    this.mistCanvas.start();

    this.lotusCanvas = new ObsidianLotusCanvas(
      document.getElementById('obsidianLotusCanvas'),
      (lantern) => this._openLanternDetail(lantern)
    );

    // 传入获取三炷真香红火顶端屏幕坐标的函数，让青烟从真实香头精准升起！
    this.stoneCanvas = new StoneRimlightCanvas(
      document.getElementById('stoneRimlightCanvas'),
      () => this._getPhysicalEmberCoords()
    );

    this.copyCanvas = new SutraScrollCopyCanvas(
      document.getElementById('sutraScrollCopyCanvas'),
      document.getElementById('copyCharPad'),
      {
        onCommitChar: (pageComplete) => {
          zenAudio.playPaperStroke();
          vibrate(8);
          if (REALMS[this.realmIdx].id !== 'copy' || zenAudio.muted
            || this.copyAutoMuyuTimer !== null || this.state.copyMuyuEnabled === false) return;
          const sectionComplete = pageComplete && this._isCopySectionComplete();
          zenAudio.playWoodenFish(sectionComplete
            ? { volumeScale: 0.52, pitchScale: 0.85 }
            : { volumeScale: 0.36 });
        },
        onProgressChange: ({ done, total, index, char, completedStrokes, strokeCount, loading, error }) => {
          const tag = document.getElementById('copyCurrentCharTag');
          const action = document.getElementById('commitCopyCharBtn');
          const reset = document.getElementById('redoCopyCharBtn');
          tag.textContent = char
            ? `「${char}」 · ${index + 1}/${total} 字${strokeCount ? ` · ${completedStrokes}/${strokeCount} 笔` : ''}`
            : `全节 ${done}/${total} 字已落卷`;
          const status = document.getElementById('copyBrushStatus');
          status.textContent = error ? '笔画加载失败，可点「重试」'
            : loading ? '正在展开字帖…'
            : char && !strokeCount ? '此字可自由临写'
            : char && completedStrokes === strokeCount ? '此字已完成，可重写此字'
            : '';
          action.textContent = error ? '重试' : strokeCount || loading ? '落一笔' : '落字入卷';
          action.disabled = loading || !char || (strokeCount > 0 && completedStrokes === strokeCount);
          reset.disabled = loading || !char;
          if (this.copyCanvas && this.copyPassageKey && !this.restoringCopy) {
            this._saveCopyDraft();
          }
        },
      }
    );
    this.threeWorld = null;
  }

  _getPhysicalEmberCoords() {
    const canvasEl = document.getElementById('stoneRimlightCanvas');
    if (!canvasEl) return [];
    const cRect = canvasEl.getBoundingClientRect();
    const tips = [];
    ['emberTip0', 'emberTip1', 'emberTip2'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0) {
          tips.push({
            x: r.left - cRect.left + r.width * 0.5,
            y: r.top - cRect.top + r.height * 0.5,
          });
        }
      }
    });
    return tips;
  }

  /**
   * 浏览器音频解锁：兼容 iOS Safari / 微信 / 桌面端，首次触碰或点击立刻在 0.2 秒内出声
   */
  _initFirstGestureSoundUnlock() {
    const unlock = () => {
      if (!document.getElementById('registryModal').classList.contains('hidden')) return;
      if (zenAudio.muted) return;
      zenAudio.startTempleAmbience();
      zenAudio.ensureUnlockedAndPlaying();
      // 仅在 AudioContext 真正进入 running 状态后才移除监听，避免 iOS 首次 pointerdown 未解锁就丢弃后续 click/touchend
      if (zenAudio.ctx && zenAudio.ctx.state === 'running') {
        ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'].forEach((ev) => {
          window.removeEventListener(ev, unlock, true);
        });
      }
    };
    ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'].forEach((ev) => {
      window.addEventListener(ev, unlock, { capture: true, passive: true });
    });
  }

  /**
   * 切后台/锁屏省电生命周期：暂停所有 Canvas 60fps 动画与环境音，切回前台平滑恢复
   */
  _initVisibilityLifecycle() {
    const suspend = () => {
      this._pauseChant('已暂停 · 返回后可继续跟诵');
      this._stopCopyAutoMuyu?.();
      zenAudio.suspendForBackground();
    };
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', () => {
      if (!document.hidden) zenAudio.resumeFromBackground();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.mistCanvas?.stop();
        this.lotusCanvas?.stop();
        this.stoneCanvas?.stop();
        suspend();
      } else {
        zenAudio.resumeFromBackground();
        const realm = REALMS[this.realmIdx];
        if (realm) {
          this.mistCanvas?.setMode(realm.id);
          this.mistCanvas?.start();
          if (realm.id === 'pond') {
            this.lotusCanvas?.start();
          } else if (realm.id === 'sanctuary') {
            this.stoneCanvas?.start();
          }
        }
      }
    });
  }

  /**
   * 全局键盘无障碍支持：按 Esc 关闭当前打开的仪式或经义弹窗
   */
  _initGlobalKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const drawer = document.getElementById('sanctuaryNavDrawer');
      if (drawer && drawer.classList.contains('open')) {
        document.getElementById('closeNavDrawerBtn').click();
        return;
      }
      const openModal = document.querySelector('.modal-backdrop.open');
      if (openModal) {
        const closeBtn = openModal.querySelector('.close-btn');
        if (closeBtn) {
          closeBtn.click();
        } else if (openModal.id) {
          this._closeModal(openModal.id);
        } else {
          openModal.classList.remove('open');
        }
      }
    });
  }

  _resizeAllCanvases() {
    this.mistCanvas.resize();
    this.lotusCanvas.resize();
    this.stoneCanvas.resize();
    if (this.threeWorld) this.threeWorld.resize();
    this._revealCurrentRealm();
    if (this.realmIdx === 2) {
      this._refreshPondLanterns();
    }
  }

  _initParallax() {
    // 保持七重道场实景背景沉稳静止，不随鼠标或手写笔迹晃动倾斜
    document.querySelectorAll('.photo-backdrop[data-parallax]').forEach((el) => {
      el.style.transform = 'none';
    });
  }

  _updateSanctuaryBackdrop(nx = 0, ny = 0) {
    const bd = document.getElementById('sanctuaryBackdrop');
    if (!bd) return;
    bd.classList.toggle('hall-alt', this.hallCamIdx === 1);
    const originalCloseup = this.hallCamIdx === 2;
    const goldCloseup = this.hallCamIdx === 3;
    bd.classList.toggle('hall-closeup', originalCloseup);
    bd.classList.toggle('hall-gold-closeup', goldCloseup);
    const sec = document.getElementById('realm-sanctuary');
    if (sec) sec.classList.toggle('closeup-mode', originalCloseup || goldCloseup);

    if (this.hallCamIdx === 0) {
      bd.style.transform = `scale(1.03) translate3d(${(-nx * 10).toFixed(1)}px, ${(-ny * 6).toFixed(1)}px, 0) rotateY(${(nx * 1.8).toFixed(2)}deg) rotateX(${(-ny * 1.2).toFixed(2)}deg)`;
    } else if (this.hallCamIdx === 1) {
      bd.style.transform = `scale(1.04) translate3d(${(-nx * 10).toFixed(1)}px, ${(-ny * 6).toFixed(1)}px, 0) rotateY(${(nx * 1.8).toFixed(2)}deg) rotateX(${(-ny * 1.2).toFixed(2)}deg)`;
    } else {
      bd.style.transform = `scale(1.07) translate3d(${(-nx * 12).toFixed(1)}px, ${(-ny * 8).toFixed(1)}px, 0) rotateY(${(nx * 2.1).toFixed(2)}deg) rotateX(${(-ny * 1.5).toFixed(2)}deg)`;
    }
  }

  showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  /* ========================================================================
     顶部抬头栏（寺院环境音 + 殿堂真人诵经声独立控制）
     ======================================================================== */
  _initTopHud() {
    const vp = document.getElementById('worldViewport');
    const menuBtn = document.getElementById('hudMenuBtn');
    const drawer = document.getElementById('sanctuaryNavDrawer');
    const closeDrawerBtn = document.getElementById('closeNavDrawerBtn');
    const drawerList = document.getElementById('drawerRealmsList');
    const drawerMuteBtn = document.getElementById('drawerMuteBtn');
    const drawerMuteState = document.getElementById('drawerMuteState');
    const drawerAmbienceBtn = document.getElementById('drawerAmbienceBtn');
    const drawerAmbienceState = document.getElementById('drawerAmbienceState');
    const drawerViewportBtn = document.getElementById('drawerViewportBtn');
    const drawerViewportState = document.getElementById('drawerViewportState');
    const drawerTpLink = document.getElementById('drawerThirdPersonLink');

    const syncDrawerState = () => {
      if (drawerList) {
        drawerList.querySelectorAll('.nav-drawer-realm-btn').forEach((btn, i) => {
          btn.classList.toggle('active', i === this.realmIdx);
        });
      }
      drawerMuteState.textContent = zenAudio.muted ? '已静音' : '未静音';
      drawerMuteBtn.setAttribute('aria-pressed', String(zenAudio.muted));
      drawerAmbienceState.textContent = zenAudio.ambienceEnabled ? '开' : '关';
      drawerAmbienceBtn.setAttribute('aria-pressed', String(zenAudio.ambienceEnabled));
      if (drawerViewportState) drawerViewportState.textContent = this.mobilePreview || phoneViewport.matches ? '竖屏' : '宽屏全景';
      const heroPanLabel = document.getElementById('heroPanoramaLabel');
      if (heroPanLabel) heroPanLabel.textContent = this.mobilePreview ? '宽屏全景' : '竖屏预览';
      const thirdPersonUrl = this.mobilePreview || phoneViewport.matches ? './third-person/?view=mobile' : './third-person/';
      drawerTpLink.href = thirdPersonUrl;
      const dockThirdPerson = document.querySelector('.third-person-entry');
      if (dockThirdPerson) dockThirdPerson.href = thirdPersonUrl;
    };

    let drawerTrigger = null;
    const setDrawerOpen = (open, trigger = null) => {
      if (open) drawerTrigger = trigger;
      drawer.classList.toggle('open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      if (menuBtn) menuBtn.setAttribute('aria-expanded', String(open));
      drawer.inert = !open;
      if (open) {
        syncDrawerState();
        closeDrawerBtn.focus({ preventScroll: true });
      } else if (drawerTrigger) {
        drawerTrigger.focus({ preventScroll: true });
        drawerTrigger = null;
      }
    };
    this._setNavDrawerOpen = setDrawerOpen;

    if (drawerList) {
      // 每一重只保留一个名字（场景名），抽屉里序号与名字各占一栏，不再并列两套名称
      const drawerSteps = ['第一重', '第二重', '第三重', '第四重', '第五重', '第六重', '第七重'];
      drawerList.innerHTML = '';
      REALMS.forEach((realm, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `nav-drawer-realm-btn ${idx === this.realmIdx ? 'active' : ''}`;
        // 抽屉里只放「第X重 + 动作」，与页面其他位置不重复
        const action = realm.step.split('·')[1].trim();
        btn.innerHTML = `<small>${drawerSteps[idx]} ${action}</small><strong>${realm.name}</strong>`;
        btn.addEventListener('click', () => {
          setDrawerOpen(false);
          this.goToRealm(idx);
        });
        drawerList.appendChild(btn);
      });
    }

    setDrawerOpen(false);

    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => {
        setDrawerOpen(!drawer.classList.contains('open'), menuBtn);
      });
    }
    if (closeDrawerBtn) {
      closeDrawerBtn.addEventListener('click', () => setDrawerOpen(false));
    }
    if (drawer) {
      drawer.addEventListener('click', (e) => {
        if (e.target === drawer) setDrawerOpen(false);
      });
      drawer.addEventListener('keydown', (event) => this._trapDialogTab(event, drawer));
    }

    const toggleMobileMode = () => {
      this.mobilePreview = !this.mobilePreview;
      vp.classList.toggle('mobile-preview', this.mobilePreview);
      syncDrawerState();
      setTimeout(() => this._resizeAllCanvases(), 460);
    };

    const syncPhoneLayout = () => {
      if (phoneViewport.matches && this.mobilePreview) toggleMobileMode();
      else syncDrawerState();
    };
    phoneViewport.addEventListener('change', syncPhoneLayout);
    syncPhoneLayout();

    drawerMuteBtn.addEventListener('click', () => {
      if (!zenAudio.muted) {
        this._pauseChant('全局静音已开启');
        this._stopCopyAutoMuyu?.();
      }
      const muted = zenAudio.toggleMute();
      if (!muted) {
        zenAudio.startTempleAmbience();
        if (this.realmIdx === 4 && this.chantStatusMessage === '全局静音已开启') {
          this._setChantStatus('可继续跟诵');
        }
      }
      syncDrawerState();
      this.showToast(muted ? '所有声音已静音' : '已解除全局静音');
    });

    drawerAmbienceBtn.addEventListener('click', () => {
      zenAudio.toggleAmbience();
      syncDrawerState();
      this.showToast(zenAudio.ambienceEnabled ? '环境声已开启' : '环境声已关闭');
    });

    if (drawerViewportBtn) {
      drawerViewportBtn.addEventListener('click', () => {
        toggleMobileMode();
      });
    }

    const panoramaBtn = document.getElementById('heroPanoramaBtn');
    if (panoramaBtn) {
      panoramaBtn.addEventListener('click', toggleMobileMode);
    }

    const searchBtn = document.getElementById('searchHudBtn');
    if (searchBtn) {
      searchBtn.addEventListener('click', () => {
        this.goToRealm(4, () => {
          this._setSutraCatalogOpen(true);
          document.getElementById('sutraSearchInput').focus({ preventScroll: true });
        });
      });
    }

    document.getElementById('userBadgeBtn').addEventListener('click', () => {
      this._openAccountModal();
    });

    this._initAccountModal();
    this._initNoCard();
    this._applyNoFromHash();
  }

  _initAccountModal() {
    const nameInput = document.getElementById('accountNameInput');
    const solidPrev = document.getElementById('accSealSolid');
    const hollowPrev = document.getElementById('accSealHollow');
    if (!nameInput) return;

    let chosenSeal = this.state.user?.sealStyle || 'solid';

    const syncSealText = () => {
      const t = getSealText(nameInput.value || '听松');
      if (solidPrev) solidPrev.textContent = t;
      if (hollowPrev) hollowPrev.textContent = t;
    };

    nameInput.addEventListener('input', syncSealText);

    document.querySelectorAll('[data-acc-seal]').forEach((el) => {
      el.addEventListener('click', () => {
        chosenSeal = el.dataset.accSeal;
        document.querySelectorAll('[data-acc-seal]').forEach((n) => n.classList.toggle('active', n === el));
      });
    });

    document.getElementById('accountRandomNameBtn')?.addEventListener('click', () => {
      nameInput.value = DHARMA_NAMES[Math.floor(Math.random() * DHARMA_NAMES.length)];
      syncSealText();
    });

    document.getElementById('accountGoHutBtn')?.addEventListener('click', () => {
      this._closeModal('accountModal');
      this.goToRealm(6);
    });

    document.getElementById('accountEditBtn')?.addEventListener('click', () => {
      this._showAccountForm(true);
    });

    document.getElementById('accountCancelEditBtn')?.addEventListener('click', () => {
      this._openAccountModal();
    });

    document.getElementById('accountLogoutBtn')?.addEventListener('click', () => {
      logoutAccount();
      this.state.user = null;
      saveState(this.state);
      this._syncUserUI();
      this._showAccountForm(false);
      this.showToast('已退出当前居士账号，可重新录名登录');
    });

    document.getElementById('accountSubmitBtn')?.addEventListener('click', () => {
      const name = nameInput.value.trim() || DHARMA_NAMES[0];
      const joinedAt = this.state.user?.joinedAt || Date.now();
      this.state.user = { name, sealStyle: chosenSeal, joinedAt };
      saveState(this.state);
      zenAudio.startTempleAmbience();
      zenAudio.playSealStamp();
      this._syncUserUI();
      this._closeModal('accountModal');
      this.showToast(`善哉，已以「${name}」钤印登录`);
    });

    /* ---------- 编号档案：注册新号 / 用编号登录 ---------- */
    const accNoInput = document.getElementById('accNoInput');
    const accPassInput = document.getElementById('accPassInput');
    const accTip = document.getElementById('accRemoteTip');
    const accLoginModeBtn = document.getElementById('accLoginModeBtn');
    const accRegisterBtn = document.getElementById('accRegisterBtn');
    const setTip = (txt) => {
      if (accTip) accTip.textContent = txt;
    };

    accNoInput?.addEventListener('input', () => {
      const cleaned = accNoInput.value.replace(/\s/g, '').toUpperCase().slice(0, 14);
      if (accNoInput.value !== cleaned) accNoInput.value = cleaned;
      if (/^\d{6}$/.test(cleaned)) accPassInput?.focus();
    });

    accRegisterBtn?.addEventListener('click', async () => {
      const name = nameInput.value.trim() || DHARMA_NAMES[0];
      const pass = (accPassInput?.value || '').trim();
      if (pass.length < 6) {
        setTip('口令至少 6 位，换设备时凭「编号＋口令」取回档案');
        accPassInput?.focus();
        return;
      }
      accRegisterBtn.disabled = true;
      setTip('正在为这卷修行建档…');
      try {
        this.state.user = { name, sealStyle: chosenSeal, joinedAt: this.state.user?.joinedAt || Date.now() };
        saveState(this.state);
        const res = await registerAccount({ name, sealStyle: chosenSeal, pass, state: this.state });
        if (accPassInput) accPassInput.value = '';
        this._syncUserUI();
        setTip('编号已生成，档案已存入。');
        this._closeModal('accountModal');
        this._showNoCard(res.no, { fresh: true });
      } catch (err) {
        setTip(err.message || '注册失败，请稍后再试');
      } finally {
        accRegisterBtn.disabled = false;
      }
    });

    accLoginModeBtn?.addEventListener('click', async () => {
      if (!this._accLoginMode) {
        this._accLoginMode = true;
        if (accNoInput) {
          accNoInput.style.display = 'block';
          accNoInput.focus();
        }
        accLoginModeBtn.textContent = '确认登录';
        if (accRegisterBtn) accRegisterBtn.style.display = 'none';
        setTip('输入编号与口令，取回该编号下的经卷、灵签、回向与功德。');
        return;
      }
      const no = (accNoInput?.value || '').trim().toUpperCase();
      const pass = (accPassInput?.value || '').trim();
      if (!no || !pass) {
        setTip('请填写编号与口令');
        return;
      }
      accLoginModeBtn.disabled = true;
      setTip('正在取回档案…');
      try {
        const res = await loginAccount({ no, pass });
        if (res.state) {
          adoptArchive(res.state);
          this.showToast('档案已取回，正在展开你的经卷…');
          setTimeout(() => window.location.reload(), 700);
          return;
        }
        this.state.user = this.state.user || { name: res.name, sealStyle: res.sealStyle, joinedAt: Date.now() };
        saveState(this.state);
        await pushArchiveNow(this.state);
        this._syncUserUI();
        this._openAccountModal();
        this.showToast(`已登录编号 ${res.no}`);
      } catch (err) {
        setTip(err.message || '登录失败，请检查编号与口令');
      } finally {
        accLoginModeBtn.disabled = false;
      }
    });

    document.getElementById('accountBindBtn')?.addEventListener('click', () => {
      this._showAccountForm(true);
      this._accLoginMode = false;
      if (accNoInput) accNoInput.style.display = 'none';
      if (accLoginModeBtn) accLoginModeBtn.textContent = '用编号登录';
      const acc = getAccount();
      setTip(acc ? `当前编号 ${acc.no}，可改用其他编号登录。` : '尚未绑定编号：注册后即可跨设备恢复。');
    });
  }

  _showAccountForm(isEditing) {
    const loggedInView = document.getElementById('accountLoggedInView');
    const loginForm = document.getElementById('accountLoginForm');
    const titleEl = document.getElementById('accountModalTitle');
    const cancelBtn = document.getElementById('accountCancelEditBtn');
    const submitBtn = document.getElementById('accountSubmitBtn');
    const nameInput = document.getElementById('accountNameInput');

    if (loggedInView) loggedInView.style.display = 'none';
    if (loginForm) loginForm.style.display = 'block';
    if (titleEl) titleEl.textContent = isEditing ? '修改法号与私印' : '居士录名登录';
    if (cancelBtn) cancelBtn.style.display = isEditing ? 'block' : 'none';
    if (submitBtn) submitBtn.textContent = isEditing ? '保存度牒修改' : '钤印登录';

    this._accLoginMode = false;
    const noField = document.getElementById('accNoInput');
    const modeBtn = document.getElementById('accLoginModeBtn');
    const regBtn = document.getElementById('accRegisterBtn');
    const bound = Boolean(getAccount());
    if (noField) noField.style.display = 'none';
    if (modeBtn) modeBtn.textContent = bound ? '改用编号登录' : '用编号登录';
    if (regBtn) regBtn.style.display = bound ? 'none' : '';

    if (!isEditing && this._pendingNo && !bound) {
      this._prefillNoLogin(this._pendingNo);
      this._pendingNo = null;
    }

    if (nameInput) {
      nameInput.value = this.state.user?.name || DHARMA_NAMES[Math.floor(Math.random() * DHARMA_NAMES.length)];
      const sealTxt = getSealText(nameInput.value);
      const s1 = document.getElementById('accSealSolid');
      const s2 = document.getElementById('accSealHollow');
      if (s1) s1.textContent = sealTxt;
      if (s2) s2.textContent = sealTxt;
      const style = this.state.user?.sealStyle || 'solid';
      document.querySelectorAll('[data-acc-seal]').forEach((n) => n.classList.toggle('active', n.dataset.accSeal === style));
    }
  }

  /* ---------- 编号卡：六位数字，存图即记住 ---------- */
  _initNoCard() {
    const modal = document.getElementById('noCardModal');
    if (!modal) return;

    document.getElementById('noCardCopyBtn')?.addEventListener('click', () => this._copyNo());
    document.getElementById('noCardSaveBtn')?.addEventListener('click', () => this._saveNoCard());
    document.getElementById('noCardChangeBtn')?.addEventListener('click', () => {
      const panel = document.getElementById('noCardCustomPanel');
      if (!panel) return;
      panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
      document.getElementById('noCardCustomInput')?.focus();
    });

    const applyBtn = document.getElementById('noCardCustomApply');
    applyBtn?.addEventListener('click', async () => {
      const input = document.getElementById('noCardCustomInput');
      const next = normalizeNo(input?.value);
      if (!next) {
        this.showToast('请填六位数字');
        return;
      }
      applyBtn.disabled = true;
      try {
        const no = await changeAccountNumber(next);
        const panel = document.getElementById('noCardCustomPanel');
        if (panel) panel.style.display = 'none';
        if (input) input.value = '';
        this._syncUserUI();
        this._showNoCard(no, { renamed: true });
        this.showToast(`已换成新编号 ${no}，旧号作废`);
      } catch (err) {
        this.showToast(err.message || '改号失败，请稍后再试');
      } finally {
        applyBtn.disabled = false;
      }
    });

    document.getElementById('accountCopyNoBtn')?.addEventListener('click', () => this._copyNo());
    document.getElementById('accountCardBtn')?.addEventListener('click', () => {
      const acc = getAccount();
      if (acc) this._showNoCard(acc.no);
    });
    document.getElementById('accountRenameBtn')?.addEventListener('click', () => {
      const acc = getAccount();
      if (!acc) return;
      this._showNoCard(acc.no);
      const panel = document.getElementById('noCardCustomPanel');
      if (panel) panel.style.display = 'block';
      document.getElementById('noCardCustomInput')?.focus();
    });
  }

  _showNoCard(no, opts = {}) {
    if (!no) return;
    this._cardNo = no;
    const acc = getAccount();
    const name = acc?.name || this.state.user?.name || '有缘居士';
    document.getElementById('noCardDigits').textContent = no;
    document.getElementById('noCardMeta').textContent = `${name} · ${this.state.user?.sealStyle === 'hollow' ? '空心印' : '朱砂印'}`;
    document.getElementById('noCardTitle').textContent = opts.renamed
      ? '编号已更换'
      : opts.fresh
        ? '你的编号已生成'
        : '你的编号卡';
    document.getElementById('noCardLead').textContent = opts.renamed
      ? '旧号码即刻作废，请把新号码同步到你的每一台设备。'
      : opts.fresh
        ? '六个数字，就是你在这座山的门牌。记不住，就把这张卡存进相册。'
        : '把这张卡存进相册；换手机时凭它与口令回来。';
    const panel = document.getElementById('noCardCustomPanel');
    if (panel) panel.style.display = 'none';
    this._openModal('noCardModal');
  }

  _copyNo() {
    const no = this._cardNo || getAccount()?.no;
    if (!no) return;
    const done = () => this.showToast(`编号 ${no} 已复制`);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(no).then(done).catch(done);
    } else {
      done();
    }
  }

  async _saveNoCard() {
    const no = this._cardNo || getAccount()?.no;
    if (!no) return;
    this.showToast('正在装裱编号卡…');
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      const canvas = document.getElementById('noCardCanvas');
      const ctx = canvas.getContext('2d');
      const W = canvas.width;
      const H = canvas.height;

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#1d1915');
      bg.addColorStop(0.55, '#141110');
      bg.addColorStop(1, '#0b0a09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(217, 176, 102, 0.34)';
      ctx.lineWidth = 2;
      ctx.strokeRect(46, 46, W - 92, H - 92);
      ctx.strokeStyle = 'rgba(217, 176, 102, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(62, 62, W - 124, H - 124);

      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(231, 214, 182, 0.9)';
      ctx.font = '400 30px "Kai Zen", "STKaiti", serif';
      ctx.fillText('观 自 在 境', W / 2, 190);

      ctx.fillStyle = 'rgba(217, 176, 102, 0.52)';
      ctx.font = '400 18px "Noto Serif SC", "Songti SC", serif';
      ctx.fillText('编 号 卡', W / 2, 232);

      // 六位数字，逐字排布
      const digits = String(no).split('');
      const gap = 132;
      const startX = W / 2 - ((digits.length - 1) * gap) / 2;
      ctx.fillStyle = '#e5c07b';
      ctx.font = '400 104px "Noto Serif SC", "Songti SC", serif';
      digits.forEach((d, i) => ctx.fillText(d, startX + i * gap, 430));

      ctx.strokeStyle = 'rgba(217, 176, 102, 0.28)';
      ctx.beginPath();
      ctx.moveTo(W / 2 - 90, 486);
      ctx.lineTo(W / 2 + 90, 486);
      ctx.stroke();

      const name = getAccount()?.name || this.state.user?.name || '有缘居士';
      ctx.fillStyle = 'rgba(231, 214, 182, 0.78)';
      ctx.font = '400 40px "Kai Zen", "STKaiti", serif';
      ctx.fillText(name, W / 2, 566);

      const sealTxt = getSealText(name);
      const hollow = this.state.user?.sealStyle === 'hollow';
      const box = 96;
      const sx = W / 2 - box / 2;
      const sy = 636;
      if (hollow) {
        ctx.strokeStyle = '#b3341f';
        ctx.lineWidth = 4;
        ctx.strokeRect(sx, sy, box, box);
      } else {
        ctx.fillStyle = '#b3341f';
        ctx.fillRect(sx, sy, box, box);
      }
      ctx.fillStyle = hollow ? '#c63e2c' : '#f6ecdb';
      ctx.font = '400 34px "Kai Zen", "STKaiti", serif';
      ctx.textAlign = 'center';
      ctx.fillText(sealTxt, W / 2, sy + box / 2 + 12);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.font = '400 24px "Noto Serif SC", "Songti SC", serif';
      ctx.fillText('换设备时，输入这六个数字 + 你的口令', W / 2, 866);
      ctx.fillText('经卷 · 灵签 · 回向 · 功德，尽数归位', W / 2, 914);

      ctx.strokeStyle = 'rgba(217, 176, 102, 0.22)';
      ctx.beginPath();
      ctx.moveTo(W / 2 - 120, 990);
      ctx.lineTo(W / 2 + 120, 990);
      ctx.stroke();

      ctx.fillStyle = 'rgba(217, 176, 102, 0.66)';
      ctx.font = '400 21px "Noto Serif SC", "Songti SC", serif';
      ctx.fillText('guanyin.dpdns.org', W / 2, 1046);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.font = '400 17px "Noto Serif SC", "Songti SC", serif';
      ctx.fillText('口令由你保管，我们不保存明文，也无法代你找回', W / 2, 1096);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
      this._openPosterPreview(`编号卡 · ${no}`, dataUrl, `观自在境编号卡_${no}.jpg`);
    } catch (err) {
      console.warn('编号卡生成失败', err);
      this.showToast('编号卡生成失败，可直接截图');
    }
  }

  _applyNoFromHash() {
    const m = String(window.location.hash || '').match(/[#&?]n=(\d{6})/);
    if (m) this._pendingNo = m[1];
  }

  _prefillNoLogin(no) {
    this._accLoginMode = true;
    const noField = document.getElementById('accNoInput');
    const modeBtn = document.getElementById('accLoginModeBtn');
    if (noField) {
      noField.style.display = 'block';
      noField.value = no;
    }
    if (modeBtn) modeBtn.textContent = '确认登录';
    const regBtn = document.getElementById('accRegisterBtn');
    if (regBtn) regBtn.style.display = 'none';
    document.getElementById('accPassInput')?.focus();
  }

  _calcMeritScore() {
    const s = this.state.stats || {};
    return (
      (s.worships || 0) +
      (s.incenses || 0) +
      (s.bells || 0) +
      (this.state.wishes?.length || 0) +
      (this.state.userLamps?.length || 0) * 2 +
      (this.state.copies?.length || 0) * 2 +
      (s.meditateMins || 0) * 2 +
      (s.chantsCompleted || 0) * 5
    );
  }

  _openAccountModal() {
    const u = this.state.user;
    if (!u) {
      this._showAccountForm(false);
      this._openModal('accountModal');
      return;
    }

    const prog = getCultivationProgress(this._calcMeritScore());

    document.getElementById('accountModalTitle').textContent = '居士账户与度牒';
    document.getElementById('accountLoggedInView').style.display = 'block';
    document.getElementById('accountLoginForm').style.display = 'none';
    document.getElementById('accountUserName').textContent = u.name;
    document.getElementById('accountUserRank').textContent = prog.current.title;
    document.getElementById('accountJoinInfo').textContent = `结缘于 ${formatDate(u.joinedAt)}`;
    const acc = getAccount();
    const noEl = document.getElementById('accountUserNo');
    if (noEl) {
      noEl.textContent = acc
        ? `编号 ${acc.no}${acc.syncedAt ? ` · 已同步 ${new Date(acc.syncedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}` : ''}`
        : '未绑定编号 · 仅存本机';
      noEl.classList.toggle('is-bound', Boolean(acc));
    }
    const noTools = document.getElementById('accountNoTools');
    if (noTools) noTools.style.display = acc ? 'flex' : 'none';
    const sealEl = document.getElementById('accountSealPreview');
    sealEl.textContent = getSealText(u.name);
    sealEl.classList.toggle('hollow', u.sealStyle === 'hollow');

    document.getElementById('accountMeritLabel').textContent = `当前静修功德：${prog.score}`;
    document.getElementById('accountNextRankHint').textContent = prog.next
      ? `距「${prog.next.title.split(' · ')[1]}」还差 ${prog.remaining}`
      : '已臻第九品圆满';
    document.getElementById('accountRankFill').style.width = `${prog.pct}%`;

    const ladderEl = document.getElementById('accountRankLadder');
    if (ladderEl) {
      ladderEl.innerHTML = CULTIVATION_REALMS.map((r) => {
        const reached = prog.score >= r.min;
        const isCurrent = r.level === prog.current.level;
        return `<span class="rank-pill ${reached ? 'reached' : ''} ${isCurrent ? 'current' : ''}">${r.title}<em>${r.min}+</em></span>`;
      }).join('');
    }

    document.getElementById('accStatWorship').textContent = this.state.stats.worships;
    document.getElementById('accStatIncense').textContent = this.state.stats.incenses;
    document.getElementById('accStatWishes').textContent = this.state.wishes.length;
    document.getElementById('accStatCopies').textContent = this.state.copies.length;

    this._openModal('accountModal');
  }

  /* ========================================================================
     度牒注册（点击即开启真实寺院环境音与真人开经偈梵呗）
     ======================================================================== */
  _initRegistryFlow() {
    const modal = document.getElementById('registryModal');
    const nameInput = document.getElementById('dharmaNameInput');
    const solidPrev = document.getElementById('sealPreviewSolid');
    const hollowPrev = document.getElementById('sealPreviewHollow');
    let chosenSeal = 'solid';
    const sound = document.getElementById('registrySound');
    sound.checked = !zenAudio.muted;

    const enter = () => {
      this.state.hasEntered = true;
      saveState(this.state);
      if (sound.checked === zenAudio.muted) zenAudio.toggleMute();
      if (!zenAudio.muted) zenAudio.startTempleAmbience();
      modal.classList.add('hidden');
      modal.inert = true;
      this._syncUserUI();
      document.getElementById('nextRealmBtn').focus({ preventScroll: true, focusVisible: false });
    };
    document.getElementById('guestEnterBtn').addEventListener('click', enter);
    document.getElementById('heroEnterBtn')?.addEventListener('click', enter);

    const defaultName = DHARMA_NAMES[Math.floor(Math.random() * DHARMA_NAMES.length)];
    nameInput.value = defaultName;

    const syncPreview = () => {
      const txt = getSealText(nameInput.value || '听松');
      solidPrev.textContent = txt;
      hollowPrev.textContent = txt;
    };
    syncPreview();
    nameInput.addEventListener('input', syncPreview);

    document.getElementById('randomNameBtn').addEventListener('click', () => {
      nameInput.value = DHARMA_NAMES[Math.floor(Math.random() * DHARMA_NAMES.length)];
      syncPreview();
    });

    document.querySelectorAll('.seal-choice').forEach((el) => {
      el.addEventListener('click', () => {
        document.querySelectorAll('.seal-choice').forEach((c) => c.classList.remove('active'));
        el.classList.add('active');
        chosenSeal = el.dataset.seal;
      });
    });

    document.getElementById('confirmRegisterBtn').addEventListener('click', () => {
      const name = nameInput.value.trim() || defaultName;
      this.state.user = { name, sealStyle: chosenSeal, joinedAt: Date.now() };
      if (this.state.wishes.length === 0) {
        this.state.wishes.push({
          id: 'w_init',
          tag: '内心澄明',
          text: '初入苍山道场，愿心无挂碍，所念之人皆平安顺遂。',
          createdAt: Date.now(),
          fulfilled: false,
          gratitude: '',
        });
      }
      enter();
      zenAudio.playSealStamp();
      setTimeout(() => zenAudio.playSingingBowl(216, 4.2), 180);
    });

    const syncEntrance = () => {
      // 手机直接浏览，雅号和私印仍可从居士账户设置。
      const show = !phoneViewport.matches && !this.state.user && !this.state.hasEntered;
      modal.inert = !show;
      modal.classList.toggle('hidden', !show);
    };
    phoneViewport.addEventListener('change', syncEntrance);
    syncEntrance();
  }

  /* ========================================================================
     由外及内「七重道场」穿梭引擎
     ======================================================================== */
  _initPilgrimageAxis() {
    const axis = document.getElementById('realmAxis');
    axis.innerHTML = '';
    const numerals = ['一', '二', '三', '四', '五', '六', '七'];

    REALMS.forEach((r, idx) => {
      if (idx > 0) {
        const conn = document.createElement('span');
        conn.className = 'axis-connector';
        axis.appendChild(conn);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `axis-node ${idx === 0 ? 'active' : ''}`;
      btn.textContent = `${numerals[idx]}·${r.name}`;
      btn.addEventListener('click', () => this.goToRealm(idx));
      axis.appendChild(btn);
    });

    const prevRealmBtn = document.getElementById('prevRealmBtn');
    if (prevRealmBtn) prevRealmBtn.addEventListener('click', () => {
      if (this.realmIdx > 0) this.goToRealm(this.realmIdx - 1);
    });
    document.getElementById('chantToCopyBtn').addEventListener('click', () => {
      this._rememberReading();
      this.goToRealm(5, () => document.getElementById('copyChapterSelect').focus({ preventScroll: true }));
    });
    document.getElementById('copyToHutBtn').addEventListener('click', () => {
      this.goToRealm(6, () => document.getElementById('hutGoChantBtn').focus({ preventScroll: true }));
    });
    document.getElementById('nextRealmBtn').addEventListener('click', () => {
      if (this.realmIdx < REALMS.length - 1) this.goToRealm(this.realmIdx + 1);
    });
  }

  _initRealmSwipe() {
    const viewport = document.getElementById('worldViewport');
    const stage = document.getElementById('realmsStage');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const controls = 'input, select, textarea, summary, [contenteditable], '
      + '#sutraScrollCopyCanvas, #copyCharPad, .sutra-catalog-panel, .chant-audio-bar, .guqin-strings, .bow-center-wrap';
    const scrollAreas = '.chant-room-layout, .copy-desk-scroll, .hut-layout-grid';
    let swipe = null;
    let suppressClick = false;

    const reset = () => {
      const pointerId = swipe?.pointerId;
      swipe = null;
      stage.classList.remove('realm-dragging');
      stage.style.removeProperty('--realm-swipe-offset');
      if (pointerId !== undefined && viewport.hasPointerCapture(pointerId)) {
        viewport.releasePointerCapture(pointerId);
      }
    };

    const begin = (target, point, isTouch) => {
      reset();
      suppressClick = false;
      if ((!phoneViewport.matches && !this.mobilePreview) || this.transitioning) return;
      if (!target.closest('#realmsStage, .pilgrimage-dock') || target.closest(controls)) return;
      if (!isTouch && target.closest('.chant-sutra-scroll')) return;

      const bounds = viewport.getBoundingClientRect();
      if (isTouch && (point.clientX - bounds.left < 20 || bounds.right - point.clientX < 20)) return;

      swipe = {
        startX: point.clientX,
        startY: point.clientY,
        pointerId: isTouch ? undefined : point.pointerId,
        touchId: isTouch ? point.identifier : undefined,
        threshold: Math.max(32, Math.min(48, bounds.width * .1)),
        allowVertical: !target.closest(scrollAreas),
        axis: null,
      };
    };

    const move = (point, event) => {
      const dx = point.clientX - swipe.startX;
      const dy = point.clientY - swipe.startY;
      const x = Math.abs(dx);
      const y = Math.abs(dy);

      // 在场景区先保留触摸序列；阅读、目录和书写表面仍使用各自的滚动或笔迹。
      if (swipe.touchId !== undefined && (swipe.allowVertical || swipe.axis === 'x') && event.cancelable) {
        event.preventDefault();
      }

      if (!swipe.axis) {
        if (x >= 8 && x >= y * 1.25) swipe.axis = 'x';
        else if (y >= 8 && y >= x * 1.25) {
          if (!swipe.allowVertical) {
            reset();
            return;
          }
          swipe.axis = 'y';
        }
        if (!swipe.axis) return;
        suppressClick = true;
        if (swipe.pointerId !== undefined) viewport.setPointerCapture(swipe.pointerId);
        else if (!swipe.allowVertical && event.cancelable) event.preventDefault();
      }

      if (!reduceMotion.matches) {
        const movement = swipe.axis === 'x' ? dx : dy;
        const edge = (movement > 0 && this.realmIdx === 0)
          || (movement < 0 && this.realmIdx === REALMS.length - 1);
        const offset = Math.max(-90, Math.min(90, movement * (edge ? .17 : .63)));
        stage.classList.add('realm-dragging');
        stage.style.setProperty('--realm-swipe-offset', swipe.axis === 'x' ? `${offset}px 0` : `0 ${offset}px`);
      }
    };

    const finish = (point) => {
      const dx = point.clientX - swipe.startX;
      const dy = point.clientY - swipe.startY;
      const movement = swipe.axis === 'y' ? dy : dx;
      const crossMovement = swipe.axis === 'y' ? dx : dy;
      const shouldSwitch = swipe.axis && Math.abs(movement) >= swipe.threshold
        && Math.abs(movement) >= Math.abs(crossMovement) * 1.25;
      reset();
      if (shouldSwitch) this.goToRealm(this.realmIdx + (movement < 0 ? 1 : -1));
    };

    const matchingTouch = (touches) => Array.from(touches).find((point) => point.identifier === swipe.touchId);
    viewport.addEventListener('touchstart', (event) => {
      if (event.touches.length !== 1) {
        reset();
        return;
      }
      begin(event.target, event.touches[0], true);
    }, { passive: true });

    viewport.addEventListener('touchmove', (event) => {
      if (swipe?.touchId === undefined || event.touches.length !== 1) return;
      const point = matchingTouch(event.touches);
      if (point) move(point, event);
    }, { passive: false });

    window.addEventListener('touchend', (event) => {
      if (swipe?.touchId === undefined) return;
      const point = matchingTouch(event.changedTouches);
      if (point) finish(point);
    });
    window.addEventListener('touchcancel', reset);

    // 桌面竖屏预览使用鼠标拖动，真机分支不依赖浏览器是否继续派发 pointermove。
    viewport.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button === 0) begin(event.target, event, false);
    });
    viewport.addEventListener('pointermove', (event) => {
      if (event.pointerId === swipe?.pointerId) move(event, event);
    });
    window.addEventListener('pointerup', (event) => {
      if (event.pointerId === swipe?.pointerId) finish(event);
    });
    const cancelPointer = (event) => {
      if (event.pointerId === swipe?.pointerId) reset();
    };
    viewport.addEventListener('lostpointercapture', cancelPointer);
    window.addEventListener('pointercancel', cancelPointer);
    window.addEventListener('blur', reset);

    viewport.addEventListener('click', (event) => {
      if (!suppressClick || event.detail === 0) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  _revealCurrentRealm() {
    const axis = document.getElementById('realmAxis');
    const current = axis.querySelector('[aria-current="step"]');
    if (!current || axis.scrollWidth <= axis.clientWidth) return;

    const axisBounds = axis.getBoundingClientRect();
    const currentBounds = current.getBoundingClientRect();
    const left = axis.scrollLeft + currentBounds.left - axisBounds.left;
    axis.scrollLeft = left - (axis.clientWidth - currentBounds.width) / 2;
  }

  goToRealm(targetIdx, onArrival) {
    if (targetIdx < 0 || targetIdx >= REALMS.length) return;
    if (this.transitioning) {
      this.pendingRealmAction = () => this.goToRealm(targetIdx, onArrival);
      return;
    }
    if (targetIdx === this.realmIdx) {
      onArrival?.();
      return;
    }

    if (!zenAudio.muted) zenAudio.startTempleAmbience();
    const inward = targetIdx > this.realmIdx;
    if (REALMS[this.realmIdx].id === 'chant') this._pauseChant('已暂停 · 可继续跟诵');
    this._stopCopyAutoMuyu?.();
    this.transitioning = true;

    const currentRealm = REALMS[this.realmIdx];
    const currentEl = document.getElementById(`realm-${currentRealm.id}`);
    const veil = document.getElementById('cloudVeil');

    zenAudio.playRealmTransition(inward);
    if (this.threeWorld) this.threeWorld.triggerWalkStep();
    currentEl.classList.add(inward ? 'zooming-in' : 'zooming-out');
    veil.classList.add('active');

    setTimeout(() => {
      currentEl.classList.remove('active', 'zooming-in', 'zooming-out');
      this._applyRealmState(targetIdx);
      veil.classList.remove('active');
      this.transitioning = false;
      onArrival?.();
      const pending = this.pendingRealmAction;
      this.pendingRealmAction = null;
      pending?.();
    }, 430);
  }

  _applyRealmState(idx) {
    if (idx !== 6 && this.guqinAutoPlaying) {
      this._stopGuqinAutoPlay();
    }
    // 离开第一重即收起入境题词；重回第一重再播一次。
    if (idx !== 0) {
      document.getElementById('heroInscription')?.classList.remove('visible');
      document.getElementById('inscriptionVeil')?.classList.remove('visible');
    } else this._showHeroInscription?.();
    this.realmIdx = idx;
    const realm = REALMS[idx];
    const shichen = getCurrentShichen();

    const hudStep = document.getElementById('hudRealmStep');
    const hudName = document.getElementById('hudRealmName');
    if (hudStep) hudStep.textContent = `${realm.step} · ${shichen.name}`;
    if (hudName) hudName.textContent = realm.name;
    if (this.threeWorld) this.threeWorld.setRealm(realm.id);

    // 同步空间声场比例（山林鸟鸣 vs 大殿清净梵呗）
    zenAudio.setRealmAmbience(realm.id);

    const prevBtn = document.getElementById('prevRealmBtn');
    const nextBtn = document.getElementById('nextRealmBtn');
    if (prevBtn) {
      prevBtn.style.display = realm.prevLabel ? 'inline-flex' : 'none';
      if (realm.prevLabel) prevBtn.textContent = realm.prevLabel;
    }

    nextBtn.style.display = realm.nextLabel ? 'inline-flex' : 'none';
    if (realm.nextLabel) {
      nextBtn.textContent = realm.nextLabel;
    }

    document.querySelectorAll('.axis-node').forEach((node, i) => {
      node.classList.toggle('active', i === idx);
      if (i === idx) node.setAttribute('aria-current', 'step');
      else node.removeAttribute('aria-current');
    });
    this._revealCurrentRealm();

    REALMS.forEach((realm, i) => {
      const section = document.getElementById(`realm-${realm.id}`);
      section.classList.toggle('active', i === idx);
      section.inert = i !== idx;
    });

    const mistCanvasEl = document.getElementById('mistAndBellCanvas');

    // 全部七重皆保持背景图固定不动，同时按篇章运行专属流云、日影与风叶灵动氛围
    mistCanvasEl.style.display = 'block';
    this.mistCanvas.setMode(realm.id);
    this.mistCanvas.start();

    if (realm.id === 'panorama' || realm.id === 'gate' || realm.id === 'hut') {
      this.lotusCanvas.stop();
      this.stoneCanvas.stop();
    } else if (realm.id === 'pond') {
      this.stoneCanvas.stop();
      this.lotusCanvas.resize();
      this._refreshPondLanterns();
      this.lotusCanvas.start();
    } else if (realm.id === 'sanctuary') {
      this.lotusCanvas.stop();
      this.stoneCanvas.resize();
      this._updateSanctuaryBackdrop(0, 0);
      this.stoneCanvas.start();

    } else if (realm.id === 'chant') {
      this.lotusCanvas.stop();
      this.stoneCanvas.stop();
      this._ensureLotusSutraLoaded();
    } else if (realm.id === 'copy') {
      this.lotusCanvas.stop();
      this.stoneCanvas.stop();
      this._ensureLotusSutraLoaded();
      this.copyCanvas.loadBrushInk();
      this.copyCanvas.redraw();
    }


    if (realm.id === 'hut') {
      this._syncUserUI();
    }
  }

  /* ========================================================================
     按需懒加载《妙法莲华经》七卷二十八品全典（首屏零阻塞，首次进入诵/抄经堂加载并缓存）
     ======================================================================== */
  _ensureLotusSutraLoaded() {
    if (this.lotusSutra) return Promise.resolve(this.lotusSutra);
    if (this._sutraLoadPromise) return this._sutraLoadPromise;
    this._sutraLoadPromise = this._loadFullLotusSutra();
    return this._sutraLoadPromise;
  }

  async _loadFullLotusSutra() {
    try {
      const resp = await fetch(assetUrl('data/miaofa-lianhua-jing.json?v=17'));
      this.lotusSutra = await resp.json();
      if (!this.lotusSutra.chapters.some((c) => c.no === HEART_SUTRA_CHAPTER.no)) {
        this.lotusSutra.chapters = [HEART_SUTRA_CHAPTER, ...this.lotusSutra.chapters];
      }
      this.sutraIndex = buildSutraIndex(this.lotusSutra.chapters);
      this._selectChantChapter(25, null, { remember: false });
      this._populateCopyRoomSelector();
      this._renderEncyclopediaModal();
      return this.lotusSutra;
    } catch (err) {
      this._sutraLoadPromise = null;
      console.error('Failed to load Lotus Sutra JSON:', err);
      this.showToast('经文典籍加载稍缓，请稍后重试');
      return null;
    }
  }

  /* ========================================================================
     第一、二、三重交互
     ======================================================================== */
  _initPanoramaLayer() {
    const box = document.getElementById('waypointsOverlay');
    const realmIdToIdx = Object.fromEntries(REALMS.map((r, i) => [r.id, i]));

    // 绑定门面主界面的极简直达入口
    document.querySelectorAll('[data-goto-realm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.gotoRealm);
        if (Number.isFinite(idx)) this.goToRealm(idx);
      });
    });

    PANORAMA_WAYPOINTS.forEach((wp) => {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'waypoint-pin';
      pin.style.left = `${wp.xPct}%`;
      pin.style.top = `${wp.yPct}%`;
      pin.innerHTML = `
        <span class="waypoint-dot" aria-hidden="true"></span>
        <span class="waypoint-card">
          <small>${wp.tag}</small>
          <strong>${wp.title}</strong>
        </span>
      `;
      pin.addEventListener('click', () => {
        const idx = realmIdToIdx[wp.realmId];
        if (typeof idx === 'number') this.goToRealm(idx);
      });
      box.appendChild(pin);
    });
  }

  _initGateLayer() {
    // 沉浸式古刹钟亭实时动态物理引擎（流雾、灯笼暖晕、声波震颤与檐尘飘落）
    const bellModalEl = document.getElementById('bellRitualModal');
    const bellCanvas = document.getElementById('bellAtmosphereCanvas');
    const bCtx = bellCanvas.getContext('2d');
    const pullBtn = document.getElementById('pullBellRamBtn');
    const fillBar = document.getElementById('bellTensionFill');
    const bellImg = document.getElementById('bellSceneImg');
    const strikePoint = { x: 0.463, y: 0.587 };
    let pullTimer = null;
    let tension = 0;
    let bellRaf = null;
    let impactFlash = 0;
    const bellWaves = [];
    const rafterDust = [];
    const pavilionMist = Array.from({ length: 5 }, (_, i) => ({
      x: 0.55 + i * 0.14,
      y: 0.45 + (i % 3) * 0.16,
      r: 95 + i * 24,
      speed: 0.00018 + i * 0.00004,
      alpha: 0.06 + (i % 2) * 0.03,
    }));

    const triggerBellVisualStrike = (force) => {
      const w = bellCanvas.width || 600;
      const h = bellCanvas.height || 375;
      // 精准对准青铜洪钟右下方的圆形莲花撞座
      const bx = w * strikePoint.x;
      const by = h * strikePoint.y;
      impactFlash = 0.85 * force;

      for (let i = 0; i < 3; i++) {
        setTimeout(() => {
          bellWaves.push({
            x: bx,
            y: by,
            r: 8 + i * 6,
            maxR: w * (0.52 + i * 0.12),
            alpha: (0.48 - i * 0.11) * force,
            speed: 3.4 - i * 0.45,
          });
        }, i * 160);
      }

      // 钟声震落古木梁上的微细金尘
      const dustCount = Math.round(18 + force * 18);
      for (let i = 0; i < dustCount; i++) {
        rafterDust.push({
          x: w * (0.14 + Math.random() * 0.42),
          y: h * (0.06 + Math.random() * 0.28),
          vx: (Math.random() - 0.5) * 0.25,
          vy: 0.22 + Math.random() * 0.45,
          r: 0.8 + Math.random() * 1.4,
          life: 1.0,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const drawBellFrame = (now) => {
      if (!bellModalEl.classList.contains('open')) {
        bellRaf = null;
        return;
      }
      const rect = bellCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round(rect.width * dpr));
      const ch = Math.max(1, Math.round(rect.height * dpr));
      if (bellCanvas.width !== cw || bellCanvas.height !== ch) {
        bellCanvas.width = cw;
        bellCanvas.height = ch;
      }
      bCtx.clearRect(0, 0, cw, ch);

      // 1. 窗外山谷缓缓流动的真实薄雾
      for (const m of pavilionMist) {
        m.x -= m.speed * 16;
        if (m.x < 0.42) m.x = 1.18;
        const gx = m.x * cw;
        const gy = m.y * ch + Math.sin(now * 0.0006 + m.r) * 6 * dpr;
        const rad = m.r * dpr;
        const mg = bCtx.createRadialGradient(gx, gy, 4, gx, gy, rad);
        mg.addColorStop(0, `rgba(191, 199, 191, ${m.alpha})`);
        mg.addColorStop(1, 'rgba(191, 199, 191, 0)');
        bCtx.fillStyle = mg;
        bCtx.beginPath();
        bCtx.ellipse(gx, gy, rad * 1.35, rad * 0.55, 0, 0, Math.PI * 2);
        bCtx.fill();
      }

      // 蓄力和余波从新构图中的钟侧撞点发出。
      const bx = cw * strikePoint.x;
      const by = ch * strikePoint.y;
      if (tension > 0.05) {
        const tg = bCtx.createRadialGradient(bx, by, 2, bx, by, 38 * dpr);
        tg.addColorStop(0, `rgba(255, 224, 152, ${(tension * 0.34).toFixed(3)})`);
        tg.addColorStop(1, 'rgba(255, 200, 108, 0)');
        bCtx.fillStyle = tg;
        bCtx.beginPath();
        bCtx.arc(bx, by, 38 * dpr, 0, Math.PI * 2);
        bCtx.fill();
      }

      if (impactFlash > 0.01) {
        impactFlash *= 0.88;
        const fg = bCtx.createRadialGradient(bx, by, 2, bx, by, 68 * dpr);
        fg.addColorStop(0, `rgba(255, 236, 180, ${(impactFlash * 0.72).toFixed(3)})`);
        fg.addColorStop(0.45, `rgba(242, 188, 96, ${(impactFlash * 0.28).toFixed(3)})`);
        fg.addColorStop(1, 'rgba(242, 188, 96, 0)');
        bCtx.fillStyle = fg;
        bCtx.beginPath();
        bCtx.arc(bx, by, 68 * dpr, 0, Math.PI * 2);
        bCtx.fill();
      }

      for (let i = bellWaves.length - 1; i >= 0; i--) {
        const bw = bellWaves[i];
        bw.r += bw.speed * dpr;
        bw.alpha *= 0.968;
        if (bw.r > bw.maxR || bw.alpha < 0.01) {
          bellWaves.splice(i, 1);
          continue;
        }
        bCtx.beginPath();
        bCtx.arc(bw.x, bw.y, bw.r, 0, Math.PI * 2);
        bCtx.strokeStyle = `rgba(246, 214, 146, ${bw.alpha.toFixed(3)})`;
        bCtx.lineWidth = 1.4 * dpr;
        bCtx.stroke();
      }

      // 4. 钟声震落的古木微尘缓慢飘散
      for (let i = rafterDust.length - 1; i >= 0; i--) {
        const pt = rafterDust[i];
        pt.x += (pt.vx + Math.sin(now * 0.002 + pt.phase) * 0.16) * dpr;
        pt.y += pt.vy * dpr;
        pt.life -= 0.0065;
        if (pt.life <= 0) {
          rafterDust.splice(i, 1);
          continue;
        }
        bCtx.beginPath();
        bCtx.arc(pt.x, pt.y, pt.r * dpr, 0, Math.PI * 2);
        bCtx.fillStyle = `rgba(248, 224, 170, ${(pt.life * 0.55).toFixed(3)})`;
        bCtx.fill();
      }

      bellRaf = requestAnimationFrame(drawBellFrame);
    };

    const startBellCanvas = () => {
      if (!bellRaf) bellRaf = requestAnimationFrame(drawBellFrame);
    };

    // 点击「登亭撞钟」打开古刹钟亭实景仪式台
    document.getElementById('strikeBellBtn').addEventListener('click', () => {
      this._openModal('bellRitualModal');
      startBellCanvas();
    });

    const startPull = (e) => {
      e.preventDefault();
      if (pullTimer) return;
      tension = 0.15;
      pullBtn.textContent = '正在蓄力聚气……松手撞响青铜洪钟';
      pullTimer = setInterval(() => {
        tension = Math.min(1, tension + 0.055);
        fillBar.style.width = `${Math.round(tension * 100)}%`;
        bellImg.style.transform = `scale(${(1 + tension * 0.055).toFixed(4)}) translateX(${(-tension * 4).toFixed(1)}px)`;
      }, 36);
    };

    const releaseStrike = () => {
      if (!pullTimer) return;
      clearInterval(pullTimer);
      pullTimer = null;
      const force = Math.max(0.35, tension);
      tension = 0;
      bellImg.style.transform = '';
      pullBtn.textContent = '按住蓄力聚气 · 松手撞响洪钟';

      setTimeout(() => {
        zenAudio.playGiantBell(force);
        this.mistCanvas.strikeBell();
        triggerBellVisualStrike(force);
        vibrate([50, 45, 70]);

        bellImg.classList.remove('bell-struck');
        void bellImg.offsetWidth;
        bellImg.classList.add('bell-struck');

        this.state.stats.bells += 1;
        this._markDailyTask('gate');
        saveState(this.state);

        const verse = BELL_VERSES[(this.state.stats.bells - 1) % BELL_VERSES.length];
        document.getElementById('bellModalVerse').textContent = verse;
        const banner = document.getElementById('bellVerseBanner');
        banner.textContent = verse;
        banner.classList.add('visible');
        clearTimeout(this.bellBannerTimer);
        this.bellBannerTimer = setTimeout(() => banner.classList.remove('visible'), 5200);
        document.getElementById('bellCountHint').textContent = `已撞古钟 ${this.state.stats.bells} 响 · 余音彻松谷`;

        setTimeout(() => {
          fillBar.style.width = '0%';
        }, 220);
      }, 80);
    };

    pullBtn.addEventListener('mousedown', startPull);
    pullBtn.addEventListener('touchstart', startPull, { passive: false });
    window.addEventListener('mouseup', releaseStrike);
    window.addEventListener('touchend', releaseStrike);
    pullBtn.addEventListener('keydown', (event) => {
      if (!event.repeat && (event.key === ' ' || event.key === 'Enter')) startPull(event);
    });
    pullBtn.addEventListener('keyup', (event) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      releaseStrike();
    });
    pullBtn.addEventListener('blur', () => {
      clearInterval(pullTimer);
      pullTimer = null;
      tension = 0;
      fillBar.style.width = '0%';
      bellImg.style.transform = '';
      pullBtn.textContent = '按住拉动撞木蓄力 · 松手撞响洪钟';
    });

    // 山泉三步净手，每一步都在石盆水面泛起涟漪。
    let springStep = 0;
    const stepLabels = [
      '执木杓 · 掬山泉净左手',
      '换手执杓 · 掬山泉净右手',
      '掬清泉 · 涤心去尘劳',
      '三净圆满 · 再次掬水净手',
    ];
    const syncSpringUI = () => {
      for (let i = 0; i < 3; i++) {
        document.getElementById(`springStep${i}`).classList.toggle('done', i < springStep);
      }
      document.getElementById('scoopWaterBtn').textContent = stepLabels[Math.min(3, springStep)];
    };

    const springRipples = document.getElementById('springRipples');

    document.getElementById('cleanseSpringBtn').addEventListener('click', () => {
      syncSpringUI();
      this._openModal('springRitualModal');
    });

    document.getElementById('scoopWaterBtn').addEventListener('click', () => {
      if (springStep >= 3) springStep = 0;
      zenAudio.playRealSpringPour();
      this.mistCanvas.triggerDewCleanse();
      vibrate([20, 30, 20]);
      springRipples.classList.remove('rippling');
      void springRipples.offsetWidth;
      springRipples.classList.add('rippling');

      springStep += 1;
      syncSpringUI();

      if (springStep === 1) {
        document.getElementById('springModalHint').textContent = '清泉淌过左手，凉意沁心，请继续净右手';
      } else if (springStep === 2) {
        document.getElementById('springModalHint').textContent = '清泉淌过右手，尘劳渐息，请行第三净涤心';
      } else {
        this.state.stats.cleansed += 1;
        saveState(this.state);
        setTimeout(() => zenAudio.playLotusChime(true), 600);
        document.getElementById('springModalHint').textContent = '身心三净圆满，可收步登石阶入玄岩莲池';
        document.getElementById('springCleanseHint').textContent = '双手已三净 · 宜拾级登云';
        this.showToast('山泉三步净手圆满，尘劳尽涤');
      }
    });
  }

  _initPondLayer() {
    const wishInputEl = document.getElementById('wishInput');
    const slipPreviewEl = document.getElementById('wishSlipPreview');
    const slipTagEl = document.getElementById('wishSlipTag');
    const writeStepEl = document.getElementById('wishWriteStep');
    const ceremonyStepEl = document.getElementById('wishCeremonyStep');
    const wishModalTitle = document.getElementById('wishModalTitle');

    const syncWishSlipPreview = () => {
      slipTagEl.textContent = `【${this.selectedWishTag}】`;
      document.getElementById('wishSlipDate').textContent = formatDate();
      const uname = this.state.user?.name || '听松居士';
      document.getElementById('wishSlipAuthor').textContent = `${uname} 敬祈`;
      const seal = document.getElementById('wishSlipSeal');
      seal.textContent = getSealText(uname);
      seal.classList.toggle('hollow', this.state.user?.sealStyle === 'hollow');
      const v = wishInputEl.value.trim();
      slipPreviewEl.textContent = v || '于玄岩镜水前，静心写下所祈之愿……';
    };

    const tagBox = document.getElementById('wishCategoryTags');
    WISH_CATEGORIES.forEach((cat) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `tag-chip ${cat.label === this.selectedWishTag ? 'active' : ''}`;
      chip.textContent = cat.label;
      chip.addEventListener('click', () => {
        this.selectedWishTag = cat.label;
        tagBox.querySelectorAll('.tag-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        syncWishSlipPreview();
      });
      tagBox.appendChild(chip);
    });

    wishInputEl.addEventListener('input', syncWishSlipPreview);

    document.getElementById('openWishComposerBtn').addEventListener('click', () => {
      wishInputEl.value = '';
      writeStepEl.style.display = 'block';
      ceremonyStepEl.style.display = 'none';
      ceremonyStepEl.classList.remove('drifting');
      wishModalTitle.textContent = '熟宣书愿 · 捧莲放灯';
      syncWishSlipPreview();
      this._openModal('wishModal');
    });

    document.getElementById('openWishScrollBtn').addEventListener('click', () => {
      this._renderWishList();
      this._openModal('wishScrollModal');
    });

    document.getElementById('finishWishCeremonyBtn').addEventListener('click', () => {
      this._closeModal('wishModal');
    });

    document.getElementById('launchLanternBtn').addEventListener('click', () => {
      const text = wishInputEl.value.trim();
      if (!text) {
        this.showToast('请先写下您的心愿');
        return;
      }
      this.state.wishes.unshift({
        id: `w_${Date.now()}`,
        tag: this.selectedWishTag,
        text,
        createdAt: Date.now(),
        fulfilled: false,
        gratitude: '',
      });
      this._markDailyTask('wish');
      saveState(this.state);

      // 第一步：钤朱砂印声效 -> 切换进入真实放灯仪式画面
      zenAudio.playSealStamp();
      vibrate([20, 40, 25]);
      wishModalTitle.textContent = '捧莲入水 · 愿灯远行';
      writeStepEl.style.display = 'none';
      ceremonyStepEl.style.display = 'block';
      ceremonyStepEl.classList.remove('drifting');
      document.getElementById('wishCeremonyQuote').textContent = `「${text.slice(0, 36)}${text.length > 36 ? '…' : ''}」`;
      document.getElementById('wishCeremonyStatus').textContent = '正将您的朱印愿笺安放于流金莲灯中，缓缓推入镜水……';

      // 第二步：3D 流金莲灯缓缓滑入玄岩镜水深处，伴真实水声与颂钵清音
      requestAnimationFrame(() => {
        setTimeout(() => {
          ceremonyStepEl.classList.add('drifting');
          if (REALMS[this.realmIdx].id === 'pond') zenAudio.playWaterDrop();
          setTimeout(() => {
            document.getElementById('wishCeremonyStatus').textContent = '金莲已载愿远行，微光长明于玄岩镜水之中';
          }, 2200);
        }, 120);
      });

      this._refreshPondLanterns();
      this.lotusCanvas.burstWishGold();
      this.lotusCanvas.addRipple();
      this._syncUserUI();
      this.showToast('心愿已化作金莲浮于镜水');
    });
  }

  _refreshPondLanterns() {
    this.lotusCanvas.setLanterns(this.state.wishes, AMBIENT_COMMUNITY_WISHES);
    const total = this.state.wishes.length;
    const done = this.state.wishes.filter((w) => w.fulfilled).length;
    document.getElementById('pondSummaryChip').textContent =
      `玄岩镜水 · 我的金莲 ${total} 盏（已还愿 ${done} 盏）· 点击水面金莲可观愿`;
  }

  _renderWishList() {
    const list = document.getElementById('wishScrollList');
    if (this.state.wishes.length === 0) {
      list.innerHTML = `<p style="text-align:center;color:var(--text-mist);padding:28px 0;">尚无祈愿金莲</p>`;
      return;
    }
    list.innerHTML = '';
    this.state.wishes.forEach((w) => {
      const card = document.createElement('div');
      card.className = `wish-card ${w.fulfilled ? 'fulfilled' : ''}`;
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:11px;">
          <span style="color:var(--gold-bright);">【${w.tag}】</span>
          <span style="color:${w.fulfilled ? 'var(--gold-bright)' : 'var(--text-mist)'};">
            ${w.fulfilled ? '已还愿 · 金莲盛放' : '祈愿中 · 流金微明'}
          </span>
        </div>
        <p style="font-size:14px;line-height:1.75;margin-bottom:8px;">${this._escape(w.text)}</p>
        ${w.gratitude ? `<p style="font-size:12px;color:var(--gold-bright);margin-bottom:8px;">感恩记：${this._escape(w.gratitude)}</p>` : ''}
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--text-dim);">
          <span>${formatDate(w.createdAt)}</span>
          ${!w.fulfilled ? `<button class="gold-btn ghost" data-fulfill="${w.id}" type="button" style="padding:4px 12px;font-size:11px;">点亮还愿</button>` : '<span>愿力圆满</span>'}
        </div>
      `;
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'gold-btn ghost wish-delete-btn';
      removeBtn.textContent = '删除愿文';
      removeBtn.addEventListener('click', () => {
        if (!window.confirm('删除这盏金莲及其愿文、还愿记录？')) return;
        this.state.wishes = this.state.wishes.filter(({ id }) => id !== w.id);
        saveState(this.state);
        this._renderWishList();
        this._refreshPondLanterns();
        this._syncUserUI();
        document.getElementById('wishScrollModal').querySelector('[data-close]').focus();
        this.showToast('愿文已删除');
      });
      card.appendChild(removeBtn);
      const fBtn = card.querySelector('[data-fulfill]');
      if (fBtn) {
        fBtn.addEventListener('click', () => {
          this._closeModal('wishScrollModal');
          this._openLanternDetail({ type: 'user', data: w });
        });
      }
      list.appendChild(card);
    });
  }

  _openLanternDetail(lantern) {
    zenAudio.playWaterDrop();
    const titleEl = document.getElementById('lanternDetailTitle');
    const bodyEl = document.getElementById('lanternDetailBody');

    if (lantern.type === 'community') {
      const cw = lantern.data;
      const extra = this.state.communityLights[cw.id] || 0;
      titleEl.textContent = `同修金莲 · ${cw.tag}`;
      bodyEl.innerHTML = `
        <p style="font-size:15px;line-height:1.85;margin-bottom:10px;">「${this._escape(cw.text)}」</p>
        <p style="font-size:12px;color:var(--text-mist);margin-bottom:18px;">—— ${cw.author} · 已聚 ${cw.lights + extra} 份随喜微光</p>
        <button class="gold-btn primary" id="blessOtherBtn" type="button" style="width:100%;">随喜添光 · 共结善缘</button>
      `;
      bodyEl.querySelector('#blessOtherBtn').addEventListener('click', () => {
        this.state.communityLights[cw.id] = extra + 1;
        saveState(this.state);
        zenAudio.playLotusChime(true);
        this.lotusCanvas.addRipple(lantern.x, lantern.y);
        this._closeModal('lanternDetailModal');
        this.showToast('已为远方有缘人的金莲添一分微光');
      });
    } else {
      const uw = lantern.data;
      titleEl.textContent = uw.fulfilled ? `金莲盛放 · ${uw.tag}` : `我的祈愿金莲 · ${uw.tag}`;
      bodyEl.innerHTML = `
        <p style="font-size:15px;line-height:1.85;margin-bottom:8px;">${this._escape(uw.text)}</p>
        <p style="font-size:11px;color:var(--text-mist);margin-bottom:14px;">许愿于 ${formatDate(uw.createdAt)}</p>
        ${uw.gratitude ? `<p style="font-size:12px;color:var(--gold-bright);margin-bottom:14px;">感恩记：${this._escape(uw.gratitude)}</p>` : ''}
        ${
          !uw.fulfilled
            ? `<textarea class="zen-textarea" id="gratitudeInput" placeholder="若所求之事已有回响，可写下一句感恩，点亮金莲还愿……" style="min-height:72px;"></textarea>
               <button class="gold-btn primary" id="confirmFulfillBtn" type="button" style="width:100%;">还愿 · 绽放流金莲华</button>`
            : `<button class="gold-btn ghost" data-close="lanternDetailModal" type="button" style="width:100%;">合十感恩</button>`
        }
      `;
      const fBtn = bodyEl.querySelector('#confirmFulfillBtn');
      if (fBtn) {
        fBtn.addEventListener('click', () => {
          const note = bodyEl.querySelector('#gratitudeInput').value.trim() || '感恩大士慈悲护念，所愿圆满。';
          uw.fulfilled = true;
          uw.gratitude = note;
          saveState(this.state);
          this._closeModal('lanternDetailModal');
          this._refreshPondLanterns();
          this.lotusCanvas.burstWishGold();
          zenAudio.playLotusChime(true);
          setTimeout(() => zenAudio.playSingingBowl(240, 4), 300);
          this.showToast('还愿圆满 · 镜水金莲盛放');
        });
      }
      const cBtn = bodyEl.querySelector('[data-close]');
      if (cBtn) cBtn.addEventListener('click', () => this._closeModal('lanternDetailModal'));
    }

    this._openModal('lanternDetailModal');
  }

  /* ========================================================================
     第四重：慈颜圣境（烧香真切见三炷高香、红火头与青烟 + 至诚三拜）
     ======================================================================== */
  _initSanctuaryLayer() {
    document.querySelectorAll('.cam-btn[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._setHallCamera(Number(btn.dataset.cam));
        zenAudio.playWaterDrop();
      });
    });

    const incenseBox = document.getElementById('incenseChoices');
    INCENSE_TYPES.forEach((item) => {
      const card = document.createElement('div');
      card.className = `choice-card ${item.id === this.selectedIncense ? 'selected' : ''}`;
      card.innerHTML = `<strong>${item.name}</strong><small>${item.desc}</small>`;
      card.addEventListener('click', () => {
        this.selectedIncense = item.id;
        incenseBox.querySelectorAll('.choice-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        zenAudio.playWaterDrop();
      });
      incenseBox.appendChild(card);
    });

    const offerBox = document.getElementById('offeringChoices');
    OFFERING_TYPES.forEach((item) => {
      const card = document.createElement('div');
      card.className = `choice-card ${this.selectedOfferings.has(item.id) ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="offering-3d-thumb-wrap">
          <img class="offering-3d-thumb" src="${item.img}" alt="${item.name}" draggable="false" />
        </div>
        <strong>${item.name}</strong>
        <small>${item.desc}</small>
      `;
      card.addEventListener('click', () => {
        if (this.selectedOfferings.has(item.id)) {
          this.selectedOfferings.delete(item.id);
          card.classList.remove('selected');
        } else {
          this.selectedOfferings.add(item.id);
          card.classList.add('selected');
        }
        zenAudio.playWaterDrop();
      });
      offerBox.appendChild(card);
    });

    // 点击实体香炉、任意 3D 供品或燃香按钮均可打开择香献供面板
    document.querySelectorAll('#physicalCenserStage, .altar-offering-3d').forEach((control) => {
      control.addEventListener('click', () => this._openModal('incenseModal'));
      control.addEventListener('keydown', (event) => {
        if (event.repeat || (event.key !== ' ' && event.key !== 'Enter')) return;
        event.preventDefault();
        control.click();
      });
    });
    document.getElementById('openIncenseBtn').addEventListener('click', () => {
      this._openModal('incenseModal');
    });

    document.getElementById('lightIncenseConfirmBtn').addEventListener('click', () => {
      const chosen = INCENSE_TYPES.find((i) => i.id === this.selectedIncense) || INCENSE_TYPES[0];
      const offeringsArr = Array.from(this.selectedOfferings);
      this._renderPhysicalIncense(true, chosen.id);
      this._renderAltarOfferings(offeringsArr);

      this.state.incenseLit = true;
      this.state.incenseType = chosen.id;
      this.state.activeOfferings = offeringsArr;
      this.state.stats.incenses += 1;
      this._markDailyTask('sanctuary');
      saveState(this.state);
      this._syncUserUI();
      this._closeModal('incenseModal');

      zenAudio.playIncenseLight();
      vibrate([20, 40, 20]);
      const offerNames = offeringsArr
        .map((id) => OFFERING_TYPES.find((o) => o.id === id)?.name)
        .filter(Boolean);
      const caption = offerNames.length
        ? `已敬${chosen.name}，清供已奉`
        : `已敬${chosen.name}`;
      document.getElementById('hallStatusCaption').textContent = caption;
      const offerPhrase = offerNames.length ? `及${offerNames.join('、')}` : '';
      this.showToast(`三炷${chosen.name}${offerPhrase}已奉于佛前`);
    });

    document.getElementById('openLampWallBtn').addEventListener('click', () => {
      this._renderLampWall();
      this._openModal('lampWallModal');
      this._syncLampVowState();
    });

    // 愿笺：有字则灭掉空态高亮，无字则亮起，引导先落笔再点灯
    const lampVowInputEl = document.getElementById('lampVowInput');
    if (lampVowInputEl) {
      lampVowInputEl.addEventListener('input', () => this._syncLampVowState());
    }

    document.getElementById('prevLampWallBtn').addEventListener('click', () => {
      if (this.lampWallPage > 0) {
        this.lampWallPage -= 1;
        this._renderLampWall();
        zenAudio.playWaterDrop();
      }
    });

    document.getElementById('nextLampWallBtn').addEventListener('click', () => {
      this.lampWallPage += 1;
      this._renderLampWall();
      zenAudio.playWaterDrop();
    });

    document.getElementById('hallToChantQuickBtn').addEventListener('click', () => {
      this.goToRealm(4); // 直达第五重：梵音诵经堂
    });

    document.getElementById('openOracleBtn').addEventListener('click', () => {
      this._openOracleShakeRitual();
    });

    this._initOracleShakeControls();
    this._initPosterPreviewControls();

    const bowBtn = document.getElementById('bowBtn');
    const resetProgress = () => bowBtn.style.setProperty('--bow-pct', '0%');
    let progressResetTimer;
    let heldBowCompleted = false;
    let activeBowTouch = null;

    const completeBow = () => {
      bowBtn.style.setProperty('--bow-pct', '100%');
      this._completeOneBow();
      clearTimeout(progressResetTimer);
      progressResetTimer = setTimeout(resetProgress, 750);
    };

    const stopHold = () => {
      if (!this.bowTimer) return;
      clearInterval(this.bowTimer);
      this.bowTimer = null;
      bowBtn.classList.remove('pressing');
      resetProgress();
    };

    const startHold = () => {
      clearTimeout(progressResetTimer);
      heldBowCompleted = false;
      bowBtn.classList.add('pressing');
      vibrate(15);

      const startedAt = performance.now();
      this.bowTimer = setInterval(() => {
        const progress = Math.min(1, (performance.now() - startedAt) / 925);
        bowBtn.style.setProperty('--bow-pct', `${Math.round(progress * 100)}%`);
        if (progress < 1) return;
        heldBowCompleted = true;
        stopHold();
        completeBow();
      }, 32);
    };

    // 触屏以抬指完成轻触，避免依赖长按后浏览器合成的 click。
    const matchingTouch = (touches) => Array.from(touches)
      .find((touch) => touch.identifier === activeBowTouch);
    const isOverBow = ({ clientX, clientY }) => {
      const { left, right, top, bottom } = bowBtn.getBoundingClientRect();
      return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
    };
    const cancelTouch = () => {
      activeBowTouch = null;
      stopHold();
    };
    bowBtn.addEventListener('touchstart', (event) => {
      if (event.touches.length !== 1) {
        cancelTouch();
        return;
      }
      if (this.bowTimer || activeBowTouch !== null) return;
      event.preventDefault();
      activeBowTouch = event.changedTouches[0].identifier;
      startHold();
    }, { passive: false });
    bowBtn.addEventListener('touchmove', (event) => {
      const touch = matchingTouch(event.changedTouches);
      if (touch && !isOverBow(touch)) cancelTouch();
    }, { passive: true });
    bowBtn.addEventListener('touchend', (event) => {
      const touch = matchingTouch(event.changedTouches);
      if (!touch) return;
      event.preventDefault();
      cancelTouch();
      if (!heldBowCompleted && isOverBow(touch)) completeBow();
    }, { passive: false });
    bowBtn.addEventListener('touchcancel', cancelTouch);
    bowBtn.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0 && !this.bowTimer) {
        startHold();
      }
    });
    const stopPointerHold = (event) => {
      if (event.pointerType !== 'touch' && activeBowTouch === null) stopHold();
    };
    window.addEventListener('pointerup', stopPointerHold);
    window.addEventListener('pointercancel', stopPointerHold);
    bowBtn.addEventListener('pointerleave', stopPointerHold);
    bowBtn.addEventListener('blur', cancelTouch);
    window.addEventListener('blur', cancelTouch);
    bowBtn.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat && !this.bowTimer) completeBow();
    });
    bowBtn.addEventListener('click', (event) => {
      if (event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents) return;
      if (event.detail === 0 || !heldBowCompleted) completeBow();
    });
  }

  _renderPhysicalIncense(lit, incenseId) {
    const bundle = document.getElementById('realIncenseBundle');
    const chosen = INCENSE_TYPES.find((i) => i.id === incenseId) || INCENSE_TYPES[0];
    bundle.style.setProperty('--stick-body', chosen.stickColor);
    bundle.classList.toggle('lit', lit);
    this.stoneCanvas.setIncense(lit);
    const cap = document.getElementById('hallStatusCaption');
    if (cap && lit) {
      cap.textContent = `已敬${chosen.name}`;
    }
  }

  _renderAltarOfferings(offeringIds = []) {
    const set = new Set(offeringIds);
    OFFERING_TYPES.forEach((o) => {
      const el = document.getElementById(`altar-${o.id}`);
      if (!el) return;
      const visible = set.has(o.id);
      el.classList.toggle('lit', visible);
      el.inert = !visible;
    });
  }

  _setHallCamera(camIdx) {
    this.hallCamIdx = camIdx;
    document.querySelectorAll('.cam-btn[data-cam]').forEach((b) => {
      const selected = Number(b.dataset.cam) === camIdx;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    this._updateSanctuaryBackdrop(0, 0);
  }

  _playSanctuaryBowLight(tier) {
    const effects = document.getElementById('sanctuaryBowEffects');
    if (!effects) return;
    const aura = effects.querySelector('.sanctuary-bow-aura');
    const bloom = effects.querySelector('.sanctuary-bow-bloom');
    const glints = effects.querySelector('.sanctuary-bow-glints');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._sanctuaryBowLight?.forEach?.((a) => a.cancel());
    this._sanctuaryBowLight?.cancel?.();
    glints.classList.remove('is-raining');
    glints.replaceChildren();
    const afterglow = effects.querySelector('.sanctuary-bow-afterglow');
    if (afterglow) {
      afterglow.classList.remove('is-visible');
      afterglow.style.setProperty('--halo-peak', tier === 3 ? '0.18' : '0.10');
      void afterglow.offsetWidth;
      if (tier === 3 && !reducedMotion) afterglow.classList.add('is-visible');
    }

    // 佛光取自造像本身的图像：把当前殿堂原图提亮后叠回原位，
    // 光只从鎏金本身透出来，没有额外的光片、光斑、光圈。
    const backdrop = effects.parentElement;
    if (aura && backdrop) {
      const bcs = getComputedStyle(backdrop);
      [aura, bloom].forEach((layer) => {
        if (!layer) return;
        layer.style.backgroundImage = bcs.backgroundImage;
        layer.style.backgroundSize = bcs.backgroundSize;
        layer.style.backgroundPosition = bcs.backgroundPosition;
      });
    }

    const [peak, duration, fleckCount] = [
      [0.30, 2400, 4],
      [0.40, 2900, 15],
      [0.52, 7200, SANCTUARY_GOLD_FLECKS.length],
    ][tier - 1];
    const breathe = (value) => reducedMotion ? 'none' : `scale(${value})`;

    this._sanctuaryBowLight = [];
    if (aura) {
      this._sanctuaryBowLight.push(aura.animate(reducedMotion ? [
        { opacity: 0, easing: 'ease-out' },
        { opacity: peak * 0.82, offset: 0.32 },
        { opacity: 0 },
      ] : tier === 3 ? [
        // 三拜圆满：光自莲座升起、漫过全身，久久不散
        { opacity: 0, transform: breathe(1.0), easing: 'cubic-bezier(0.22, 0.61, 0.24, 1)' },
        { opacity: peak * 0.62, offset: 0.12, transform: breathe(1.006) },
        { opacity: peak, offset: 0.3, transform: breathe(1.012), easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
        { opacity: peak * 0.86, offset: 0.52, transform: breathe(1.016) },
        { opacity: peak * 0.46, offset: 0.74, transform: breathe(1.02) },
        { opacity: 0, transform: breathe(1.024) },
      ] : [
        { opacity: 0, transform: breathe(1.0), easing: 'cubic-bezier(0.22, 0.61, 0.24, 1)' },
        { opacity: peak * 0.55, offset: 0.16, transform: breathe(1.004) },
        { opacity: peak, offset: 0.42, transform: breathe(1.01), easing: 'cubic-bezier(0.32, 0, 0.24, 1)' },
        { opacity: peak * 0.7, offset: 0.66 },
        { opacity: 0, transform: breathe(1.016) },
      ], { duration }));
    }
    if (bloom) {
      this._sanctuaryBowLight.push(bloom.animate([
        { opacity: 0, transform: breathe(1.0), easing: 'cubic-bezier(0.25, 0.6, 0.25, 1)' },
        { opacity: peak * 0.34, offset: 0.18, transform: breathe(1.004) },
        { opacity: peak * 0.62, offset: 0.4, transform: breathe(1.01), easing: 'cubic-bezier(0.32, 0, 0.24, 1)' },
        { opacity: peak * 0.44, offset: 0.62 },
        { opacity: 0, transform: breathe(1.03) },
      ], { duration, fill: 'backwards' }));
    }

    if (tier === 3) {
      // 金尘围绕当前视角的佛像生成：读取该视角已校准的光源中心与光晕半径，
      // 使四个造像各自落在自己的金尘中心，而不是统一铺满屏幕。
      const cs = getComputedStyle(effects);
      const num = (name, fallback) => {
        const v = parseFloat(cs.getPropertyValue(name));
        return Number.isFinite(v) ? v : fallback;
      };
      scatterBowGold(document.getElementById('sanctuaryGold'), {
        x: num('--aura-x', 50),
        y: num('--aura-y', 36),
        rx: num('--aura-rx', 26),
        ry: num('--aura-ry', 24),
      });
      return;
    }

    SANCTUARY_GOLD_FLECKS.slice(0, fleckCount).forEach(([x, y, size, angle], index) => {
      const fleck = document.createElement('span');
      fleck.className = 'sanctuary-bow-fleck';
      fleck.style.left = `${x}%`;
      fleck.style.top = `${y}%`;
      fleck.style.setProperty('--fleck-size', `${size}px`);
      fleck.style.setProperty('--fleck-angle', `${angle}deg`);
      glints.append(fleck);

      const drift = x < 50 ? -4 : 5;
      const delay = 90 + (index % 9) * duration * 0.024;
      fleck.animate([
        { opacity: 0, transform: reducedMotion ? 'none' : 'translateY(-3px)', easing: 'ease-out' },
        { opacity: 0.88 + (index % 3) * 0.06, offset: 0.18 + (index % 4) * 0.06, easing: 'ease-in-out' },
        { opacity: 0.67, offset: 0.72, easing: 'ease-in-out' },
        { opacity: 0, transform: reducedMotion ? 'none' : `translate(${drift}px, 5px)` },
      ], { delay, duration: (duration - delay) * 0.93 });
    });
  }

  /**
   * 领诵音轨失败的统一出口。
   * `error` 事件与「duration 无效」两条路径都汇聚到这里，避免两处逻辑漂移。
   * 每次只消费一个备用源；备用链耗尽则明确告知用户停止重试。
   */
  _handleChantTrackFailure(reason = '音轨不可用') {
    clearTimeout(this._chantLoadTimer);
    if (this.chantDialect === 'mandarin_ai') return;
    const fallback = this.chantFallbacks?.shift();
    if (!fallback) {
      this._failNativeChant(`领诵音源暂不可用（${reason}），已停止重试。`);
      return;
    }
    const shouldPlay = zenAudio.chantRequested;
    this.pendingAudioSentence = this.activeSentIdx;
    zenAudio.loadChantTrack(fallback.url);
    this._describeNativeChant(fallback.remote);
    this._syncAnchorForm();
    this._setChantStatus('正在切换备用领诵…');
    if (shouldPlay) {
      document.getElementById('toggleChantPlayBtn').textContent = '取消准备';
      zenAudio.playChant().then((playing) => {
        if (playing) this._startSubtitleRaf();
      }).catch(() => this._handleChantTrackFailure('备用源不可用'));
    }
  }




  _completeOneBow() {
    const stepInfo = BOW_STEPS[this.bowStepIdx];
    const completedTier = this.bowStepIdx + 1;

    this.state.stats.worships += 1;
    this._markDailyTask('sanctuary');
    saveState(this.state);
    this._syncUserUI();
    this._playSanctuaryBowLight(completedTier);

    const caption = document.getElementById('hallStatusCaption');
    if (completedTier < BOW_STEPS.length) {
      zenAudio.playSingingBowl(216 + this.bowStepIdx * 24, 4.6);
      vibrate([22, 42, 22]);
      caption.textContent = `${stepInfo.title}圆满`;
      this.showToast(`${stepInfo.title}圆满`);
    } else {
      zenAudio.playGiantBell();
      setTimeout(() => zenAudio.playSingingBowl(261.6, 5.5), 260);
      vibrate([40, 60, 40, 60, 50]);
      caption.textContent = `三拜圆满 · 累计 ${this.state.stats.worships} 拜`;
      this.showToast('三拜圆满');
    }

    this.bowStepIdx = completedTier % BOW_STEPS.length;
    document.getElementById('bowBtnLabel').textContent = ['初拜', '再拜', '三拜'][this.bowStepIdx];
  }

  /* 供灯引导：愿笺空/有字的状态同步，以及未落笔就点龛时的轻提示 */
  _syncLampVowState() {
    const block = document.getElementById('lampVowBlock');
    const input = document.getElementById('lampVowInput');
    if (!block || !input) return;
    block.classList.toggle('is-empty', !input.value.trim());
  }

  _nudgeLampVow() {
    const block = document.getElementById('lampVowBlock');
    const input = document.getElementById('lampVowInput');
    if (!block || !input) return;
    block.classList.add('is-empty', 'is-warn');
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    setTimeout(() => block.classList.remove('is-warn'), 520);
    vibrate(12);
    this.showToast('请先在愿笺写下祈愿，再点选龛位供灯');
  }

  _renderLampWall() {
    const grid = document.getElementById('lampWallGrid');
    grid.innerHTML = '';
    const pageSize = 24;
    const startSlot = this.lampWallPage * pageSize + 1;
    const endSlot = startSlot + pageSize - 1;

    const wallNames = ['第一壁·东殿', '第二壁·西殿', '第三壁·南轩', '第四壁·北阁', '第五壁·云崖'];
    const wallTitle = wallNames[this.lampWallPage] || `第 ${this.lampWallPage + 1} 壁`;
    document.getElementById('lampWallPageLabel').textContent =
      `${wallTitle}（${startSlot}～${endSlot}号龛）`;
    document.getElementById('prevLampWallBtn').style.opacity = this.lampWallPage === 0 ? '0.35' : '1';

    const presetMap = new Map(INITIAL_WALL_LAMPS.map((l) => [l.slot, l]));
    const myMap = new Map(this.state.userLamps.map((l) => [l.slot, l]));

    for (let slot = startSlot; slot <= endSlot; slot++) {
      const mine = myMap.get(slot);
      const preset = this.lampWallPage === 0 ? presetMap.get(slot) : null;
      const cell = document.createElement('div');
      const isLit = Boolean(mine || preset);
      cell.className = `niche-cell ${isLit ? 'lit' : ''} ${mine ? 'mine' : ''}`;

      if (mine) {
        cell.innerHTML = `<img class="niche-lamp-3d" src="./assets/offering-lantern-3d.png" alt="流金莲灯" draggable="false" /><span class="niche-owner" style="color:var(--gold-bright);">${this._escape(this.state.user?.name || '我')}</span>`;
      } else if (preset) {
        cell.innerHTML = `<img class="niche-lamp-3d" src="./assets/offering-lantern-3d.png" alt="流金莲灯" draggable="false" /><span class="niche-owner">${preset.owner}</span>`;
      } else {
        cell.innerHTML = `<span class="niche-dot"></span><span class="niche-owner">${slot}号空龛</span>`;
      }

      cell.addEventListener('click', () => {
        if (mine) {
          this.showToast(`第 ${slot} 号龛长明灯：${mine.vow}`);
          return;
        }
        if (preset) {
          zenAudio.playWaterDrop();
          this.showToast(`同修「${preset.owner}」供灯：${preset.vow}`);
          return;
        }
        const vowInput = document.getElementById('lampVowInput');
        const vow = vowInput.value.trim();
        if (!vow) {
          this._nudgeLampVow();
          return;
        }
        this.state.userLamps.push({ slot, vow, date: formatDate() });
        this._markDailyTask('wish');
        saveState(this.state);
        zenAudio.playIncenseLight();
        setTimeout(() => zenAudio.playLotusChime(true), 180);
        vibrate(25);
        this._renderLampWall();
        this._syncUserUI();
        this.showToast(`已在${wallTitle}点亮第 ${slot} 尊长明金灯`);
      });

      grid.appendChild(cell);
    }
  }

  _openOracleShakeRitual() {
    this._resetOracleShakeUI();
    this._openModal('oracleModal');
  }

  _resetOracleShakeUI() {
    clearInterval(this._oracleShakeTimer);
    this._oracleShakeTimer = null;
    this._oracleShaking = false;
    const shakeStep = document.getElementById('oracleShakeStep');
    const resultStep = document.getElementById('oracleResultStep');
    const wrap = document.getElementById('oracleCylinderWrap');
    const slipEl = document.getElementById('oracleFlyingSlip');
    const stage = document.getElementById('oracleCylinderStage');
    const status = document.getElementById('oracleShakeStatus');
    const btn = document.getElementById('shakeOracleBtn');
    if (shakeStep) shakeStep.style.display = 'flex';
    if (resultStep) resultStep.style.display = 'none';
    if (wrap) wrap.classList.remove('shaking');
    if (stage) {
      stage.classList.remove('is-shaking');
      stage.style.setProperty('--hold', '0');
    }
    if (slipEl) slipEl.classList.remove('ejecting');
    if (status) status.textContent = '默念心中所问之事，长按下方木牌摇动签筒；亦可轻摇手机，静候灵签跃出。';
    if (btn) {
      btn.disabled = false;
      btn.classList.remove('is-holding');
      btn.classList.add('is-idle');
      btn.style.setProperty('--hold', '0');
      const labelEl = btn.querySelector('.oracle-hold-label');
      const subEl = btn.querySelector('.oracle-hold-sub');
      if (labelEl) labelEl.textContent = '长按摇筒';
      if (subEl) subEl.textContent = '诚心祈问 · 静候灵签';
    }
  }

  _initOracleShakeControls() {
    const btn = document.getElementById('shakeOracleBtn');
    const stage = document.getElementById('oracleCylinderStage');
    const wrap = document.getElementById('oracleCylinderWrap');
    const status = document.getElementById('oracleShakeStatus');
    const redrawBtn = document.getElementById('redrawOracleBtn');
    const exportBtn = document.getElementById('exportOraclePosterBtn');
    if (!btn) return;

    // 签文字号：A− / A＋ 微调，窗口尺寸变化后重新收口
    const fontMinus = document.getElementById('oracleFontMinus');
    const fontPlus = document.getElementById('oracleFontPlus');
    if (fontMinus) fontMinus.addEventListener('click', () => this._adjustOracleFont(-0.08));
    if (fontPlus) fontPlus.addEventListener('click', () => this._adjustOracleFont(0.08));
    if (!this._oracleResizeBound) {
      this._oracleResizeBound = true;
      let pending = 0;
      window.addEventListener('resize', () => {
        const step = document.getElementById('oracleResultStep');
        if (!step || step.style.display === 'none') return;
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(() => this._fitOracleVerse());
      });
    }
    const labelEl = btn.querySelector('.oracle-hold-label');
    const subEl = btn.querySelector('.oracle-hold-sub');

    let power = 0;
    let heldFinished = false;
    let lastSoundAt = 0;

    const setLabel = (main, sub) => {
      if (labelEl) labelEl.textContent = main;
      if (subEl) subEl.textContent = sub;
    };
    // 长按力度以香火晕浓淡与签筒起伏体现，不再用数字进度条
    const setHold = (value) => {
      const p = Math.max(0, Math.min(1, value));
      btn.style.setProperty('--hold', p.toFixed(3));
      if (stage) stage.style.setProperty('--hold', p.toFixed(3));
    };

    const finishShake = () => {
      if (this._oracleShaking === 'ejecting') return;
      clearInterval(this._oracleShakeTimer);
      this._oracleShakeTimer = null;
      this._oracleShaking = 'ejecting';
      heldFinished = true;
      btn.disabled = true;
      btn.classList.remove('is-holding', 'is-idle');
      if (stage) stage.classList.remove('is-shaking');
      if (wrap) wrap.classList.remove('shaking');
      setLabel('灵签跃出', '一签落案 · 正在展卷');
      setHold(1);
      if (status) status.textContent = '一签落案，正为您展阅宋韵白描签纸……';

      const slipEl = document.getElementById('oracleFlyingSlip');
      if (slipEl) {
        slipEl.classList.remove('ejecting');
        void slipEl.offsetWidth;
        slipEl.classList.add('ejecting');
      }
      zenAudio.playSlipDrop();
      vibrate([25, 40, 25]);

      setTimeout(() => {
        this._drawOracleSlip();
      }, 680);
    };

    const startShake = () => {
      if (this._oracleShaking) return;
      this._oracleShaking = true;
      heldFinished = false;
      power = Math.max(power, 12);
      btn.classList.remove('is-idle');
      btn.classList.add('is-holding');
      if (wrap) wrap.classList.add('shaking');
      if (stage) stage.classList.add('is-shaking');
      setHold(power / 100);
      if (status) status.textContent = '竹签轻响，默念所愿，按住莫松手……';
      setLabel('摇动签筒', '勿松手 · 静候灵签');
      zenAudio.playBambooShake(0.9);
      vibrate(14);
      lastSoundAt = performance.now();

      this._oracleShakeTimer = setInterval(() => {
        power = Math.min(100, power + 6);
        setHold(power / 100);
        const now = performance.now();
        if (now - lastSoundAt >= 220) {
          zenAudio.playBambooShake(0.75 + (power / 100) * 0.45);
          vibrate(10);
          lastSoundAt = now;
        }
        if (power >= 100) finishShake();
      }, 70);
    };

    const stopShake = () => {
      if (this._oracleShaking !== true) return;
      clearInterval(this._oracleShakeTimer);
      this._oracleShakeTimer = null;
      this._oracleShaking = false;
      btn.classList.remove('is-holding');
      if (wrap) wrap.classList.remove('shaking');
      if (stage) stage.classList.remove('is-shaking');
      if (power >= 45) {
        finishShake();
      } else {
        power = 0;
        setHold(0);
        btn.classList.add('is-idle');
        setLabel('长按摇筒', '诚心祈问 · 静候灵签');
        if (status) status.textContent = '再长按片刻，摇足三息，灵签方出。';
      }
    };

    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      startShake();
    });
    window.addEventListener('pointerup', stopShake);
    window.addEventListener('pointercancel', stopShake);

    // 键盘回车（无障碍）：一次按到底，直接演完摇签
    btn.addEventListener('click', (e) => {
      if (heldFinished || this._oracleShaking) return;
      if (e.detail === 0) {
        power = 100;
        startShake();
        finishShake();
      }
    });

    // 移动端摇一摇触发摇签
    let lastMotionAt = 0;
    window.addEventListener('devicemotion', (event) => {
      const modal = document.getElementById('oracleModal');
      const shakeStep = document.getElementById('oracleShakeStep');
      if (!modal?.classList.contains('open') || shakeStep?.style.display === 'none') return;
      if (this._oracleShaking === 'ejecting') return;
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
      const now = performance.now();
      if (mag > 21 && now - lastMotionAt > 260) {
        lastMotionAt = now;
        power = Math.min(100, power + 34);
        setHold(power / 100);
        if (stage) stage.classList.add('is-shaking');
        if (wrap) {
          wrap.classList.add('shaking');
          setTimeout(() => { if (this._oracleShaking !== true) wrap.classList.remove('shaking'); }, 320);
        }
        zenAudio.playBambooShake(1.1);
        vibrate(18);
        if (power >= 100) finishShake();
      }
    });

    if (redrawBtn) {
      redrawBtn.addEventListener('click', () => {
        power = 0;
        this._resetOracleShakeUI();
        zenAudio.playWaterDrop();
      });
    }

    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        if (this.currentOracleSlip) {
          this._exportOraclePoster(this.currentOracleSlip);
        }
      });
    }
  }

  _oracleVerseScale() {
    const scale = Number(this.state.oracleFontScale);
    return Number.isFinite(scale) && scale > 0 ? Math.min(1.8, Math.max(0.7, scale)) : 1;
  }

  _fitOracleVerse() {
    const wrap = document.getElementById('oracleVerse');
    if (!wrap) return;
    const lines = [...wrap.querySelectorAll('.oracle-verse-line')];
    if (!lines.length) return;
    const cs = getComputedStyle(wrap);
    const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const avail = Math.max(120, wrap.clientWidth - pad - 4);
    const widest = Math.max(...lines.map((el) => Array.from(el.textContent).length));
    // 中文近似「一字宽 = 一个字号」，再留 6% 余量给字距
    const byWidth = avail / Math.max(1, widest * 1.06);
    // 自适应上限：保证一句一行时的最大字号；默认留一成余量，便于 A+ 继续放大
    const fit = Math.min(34, Math.max(13, byWidth));
    const factor = Math.min(1, Math.max(0.6, this._oracleVerseScale() * 0.95));
    const base = fit * factor;
    wrap.style.setProperty('--oracle-verse-size', `${base.toFixed(1)}px`);
    lines.forEach((el) => {
      el.style.fontSize = '';
    });
    // 个别行（含标点）仍溢出时单独收，保证始终一句一行
    lines.forEach((el) => {
      let size = base;
      let guard = 0;
      while (el.scrollWidth > el.clientWidth + 1 && size > 11 && guard < 60) {
        size -= 0.5;
        el.style.fontSize = `${size.toFixed(1)}px`;
        guard += 1;
      }
    });
  }

  _adjustOracleFont(delta) {
    const next = Math.round(Math.min(1.2, Math.max(0.6, this._oracleVerseScale() + delta)) * 100) / 100;
    this.state.oracleFontScale = next;
    saveState(this.state);
    this._fitOracleVerse();
    const factor = Math.min(1, Math.max(0.6, next * 0.95));
    if (delta > 0 && factor >= 0.999) this.showToast('已是单行最大字号');
    else this.showToast(`签文字号 ${Math.round(factor * 100)}%`);
  }

  _drawOracleSlip() {
    const raw = ORACLE_SLIPS_50[Math.floor(Math.random() * ORACLE_SLIPS_50.length)];
    const dateText = formatDate();
    const record = {
      no: `第${raw.no}签`,
      grade: raw.grade,
      title: `${raw.grade} · ${raw.title}`,
      poem: raw.poem,
      verse: Array.isArray(raw.poem) ? raw.poem.join('\n') : '',
      meaning: raw.meaning,
      note: raw.meaning,
      practice: raw.practice,
      date: dateText,
    };
    this.currentOracleSlip = record;

    this.state.oracles.unshift(record);
    if (this.state.oracles.length > 50) this.state.oracles.pop();
    saveState(this.state);

    this._presentOracleSlip(record);
    zenAudio.playLotusChime(true);
    setTimeout(() => zenAudio.playSealStamp(), 360);
  }

  _presentOracleSlip(slip) {
    this.currentOracleSlip = slip;
    const shakeStep = document.getElementById('oracleShakeStep');
    const resultStep = document.getElementById('oracleResultStep');
    if (shakeStep) shakeStep.style.display = 'none';
    if (resultStep) resultStep.style.display = 'flex';

    const slipNo = typeof slip.no === 'number' ? `第${slip.no}签` : String(slip.no || '');
    const slipTitle = slip.grade && !String(slip.title || '').includes('·')
      ? `${slip.grade} · ${slip.title}`
      : (slip.title || '');
    const slipVerse = Array.isArray(slip.poem) ? slip.poem.join('\n') : (slip.verse || '');
    const slipNote = slip.meaning || slip.note || '';

    document.getElementById('oracleNo').textContent = `宋韵白描观音灵签 · ${slipNo}`;
    document.getElementById('oracleTitle').textContent = slipTitle;
    const verseEl = document.getElementById('oracleVerse');
    const verseLines = String(slipVerse).split('\n').map((line) => line.trim()).filter(Boolean);
    verseEl.innerHTML = verseLines
      .map((line) => `<span class="oracle-verse-line">${this._escape(line)}</span>`)
      .join('');
    // 等弹窗布局落定后再按容器宽度收字号，避免量到 0 宽度
    requestAnimationFrame(() => this._fitOracleVerse());

    const sourceEl = document.getElementById('oracleSource');
    if (slip.source) {
      sourceEl.textContent = `—— ${slip.source}`;
      sourceEl.style.display = 'block';
    } else {
      sourceEl.textContent = '';
      sourceEl.style.display = 'none';
    }

    document.getElementById('oracleNote').textContent = slipNote;
    document.getElementById('oracleDateText').textContent = slip.date || formatDate();

    const practiceBox = document.getElementById('oraclePracticeBox');
    const practiceText = document.getElementById('oraclePracticeText');
    if (practiceBox && practiceText) {
      if (slip.practice) {
        practiceText.textContent = slip.practice;
        practiceBox.hidden = false;
      } else {
        practiceBox.hidden = true;
      }
    }

    const disclaimerEl = document.getElementById('oracleDisclaimer');
    if (disclaimerEl) disclaimerEl.textContent = ORACLE_DISCLAIMER;

    const aspectsBox = document.getElementById('oracleAspectsGrid');
    if (aspectsBox) {
      if (!slip.practice && slip.aspects) {
        const entries = [
          ['心境', slip.aspects.mind],
          ['事业', slip.aspects.career],
          ['家宅', slip.aspects.family],
          ['善缘', slip.aspects.affinity],
        ];
        aspectsBox.innerHTML = entries
          .map(([k, v]) => `<div class="oracle-aspect-item"><strong>${k}</strong><span>${this._escape(v)}</span></div>`)
          .join('');
        aspectsBox.style.display = 'grid';
      } else {
        aspectsBox.innerHTML = '';
        aspectsBox.style.display = 'none';
      }
    }

    const seal = document.getElementById('oracleSeal');
    seal.textContent = getSealText(this.state.user?.name);
    seal.classList.toggle('hollow', this.state.user?.sealStyle === 'hollow');
  }

  _initPosterPreviewControls() {
    const downloadBtn = document.getElementById('downloadPosterBtn');
    const isTouchMobile =
      /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent || '')
      || (navigator.maxTouchPoints > 1 && window.matchMedia?.('(pointer: coarse)').matches);

    if (downloadBtn) {
      if (isTouchMobile && typeof navigator.share === 'function') {
        downloadBtn.textContent = '保存到相册 / 分享';
      }
      downloadBtn.addEventListener('click', async () => {
        if (!this.currentPosterDataUrl) return;
        const title = document.getElementById('posterPreviewTitle')?.textContent || '观自在境高清海报';
        const res = await savePosterImage(this.currentPosterDataUrl, this.currentPosterFilename, title);
        zenAudio.playWaterDrop();
        if (res.method === 'share') {
          this.showToast('请在弹出菜单中选择「存储图像」即可存入相册');
        } else if (res.method === 'download') {
          this.showToast(
            res.isTouchMobile
              ? '已下载到手机「文件」中；如需存入相册，请直接长按上方图片选择「存储图像」'
              : '高清海报已开始下载'
          );
        }
      });
    }
  }

  _openPosterPreview(title, dataUrl, filename) {
    this.currentPosterDataUrl = dataUrl;
    this.currentPosterFilename = filename;
    document.getElementById('posterPreviewTitle').textContent = title;
    document.getElementById('posterPreviewImg').src = dataUrl;
    this._openModal('posterPreviewModal');
  }

  async _exportOraclePoster(slip) {
    this.showToast('正在装裱宋韵白描灵签长图…');
    try {
      const dataUrl = await renderOraclePoster({
        slip,
        userName: this.state.user?.name || '有缘居士',
        sealText: getSealText(this.state.user?.name),
        sealHollow: this.state.user?.sealStyle === 'hollow',
        dateText: slip.date || formatDate(),
      });
      this._openPosterPreview(`观音灵签 · ${slip.no}`, dataUrl, `观音灵签_${slip.no}.png`);
    } catch (err) {
      console.error('Oracle poster export failed:', err);
      this.showToast('海报生成稍遇阻滞，请稍后重试');
    }
  }

  async _exportCopyPoster() {
    if (!this.copyCanvas.hasWritten) {
      this.showToast('请先在米字格落笔写经，再导出墨宝长图');
      return;
    }
    const { done, total } = this.copyCanvas.getProgress();
    const complete = done === total && this._isCopySectionComplete();
    const ch = this._getCopyChapter();
    const chapterTitle = ch ? ch.title : '妙法蓮華經';
    this.showToast('正在装裱熟宣抄经墨宝长图…');
    try {
      const dataUrl = await renderCopyPoster({
        sourceCanvas: this.copyCanvas.canvas,
        chapterTitle,
        verseExcerpt: complete ? this.copyCanvas.verseText : '',
        draftProgress: complete ? '' : `本页已写完 ${done} / ${total} 字`,
        userName: this.state.user?.name || '有缘居士',
        sealText: this.copyCanvas.sealText,
        sealHollow: this.state.user?.sealStyle === 'hollow',
        dateText: formatDate(),
      });
      this._openPosterPreview(`${complete ? "熟宣墨宝" : "抄写中"} · ${chapterTitle}`, dataUrl, `观自在境抄经_${chapterTitle}.png`);
    } catch (err) {
      console.error('Copy poster export failed:', err);
      this.showToast('墨宝长图生成稍遇阻滞，请稍后重试');
    }
  }

  /* ========================================================================
     第五重：梵音诵经堂（《妙法莲华经》二十八品全本 · 观成法师真人读诵同步跟诵）
     ======================================================================== */
  _setSutraCatalogOpen(open) {
    document.getElementById('chantRoomLayout').classList.toggle('catalog-open', open);
    const toggle = document.getElementById('toggleMobileCatalogBtn');
    toggle.setAttribute('aria-expanded', String(open));
  }

  _initChantHallLayer() {
    document.getElementById('openSutraEncyclopediaBtn').addEventListener('click', () => {
      this._openModal('sutraEncyclopediaModal');
    });

    // 手机版：二十八品目录抽屉开关（默认收起，给经文内容留出整屏阅读空间）
    const mobileCatBtn = document.getElementById('toggleMobileCatalogBtn');
    const chantLayout = document.getElementById('chantRoomLayout');
    [
      ['toggleChantIntroBtn', 'intro-open', '导读', '收起导读'],
      ['toggleChantOptionsBtn', 'options-open', '更多', '收起'],
    ].forEach(([id, stateClass, closedLabel, openLabel]) => {
      const toggle = document.getElementById(id);
      toggle.addEventListener('click', () => {
        const open = chantLayout.classList.toggle(stateClass);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? openLabel : closedLabel;
      });
    });
    mobileCatBtn.addEventListener('click', () => {
      this._setSutraCatalogOpen(true);
      document.getElementById('closeSutraCatalogBtn').focus();
    });
    document.getElementById('closeSutraCatalogBtn').addEventListener('click', () => {
      this._setSutraCatalogOpen(false);
      mobileCatBtn.focus();
    });

    // 盘坐蒲团 · 打坐诵经沉浸模式
    const medBtn = document.getElementById('toggleMeditateModeBtn');
    medBtn.addEventListener('click', () => {
      this.meditating = !this.meditating;
      this._setSutraCatalogOpen(false);
      chantLayout.classList.toggle('meditating', this.meditating);
      medBtn.textContent = this.meditating ? '起座' : '盘坐打坐';

      if (this.meditating) {
        zenAudio.playSingingBowl(216, 5.0);
        this.meditateSeconds = 0;
        document.getElementById('meditateTimerText').textContent = '00:00';
        clearInterval(this.meditateTimer);
        this.meditateTimer = setInterval(() => {
          this.meditateSeconds += 1;
          document.getElementById('meditateTimerText').textContent = formatClock(this.meditateSeconds);
          if (this.meditateSeconds % 60 === 0) {
            this.state.stats.meditateMins = (this.state.stats.meditateMins || 0) + 1;
            saveState(this.state);
            this._syncUserUI();
          }
          const phase = this.meditateSeconds % 12;
          const cue =
            phase < 4
              ? '盘坐蒲团 · 吸气纳清凉'
              : phase < 6
                ? '盘坐蒲团 · 屏息守中道'
                : '盘坐蒲团 · 呼气放挂碍';
          document.getElementById('breathCueText').textContent = cue;
        }, 1000);
        this.showToast('已盘坐蒲团，可点下方「开始跟诵」随法师真人梵音静心诵经');
      } else {
        clearInterval(this.meditateTimer);
        this.meditateTimer = null;
        zenAudio.playSingingBowl(261.6, 3.6);
        this.showToast(`打坐诵经圆满（本次静坐 ${formatClock(this.meditateSeconds)}）`);
      }
    });

    document.getElementById('sutraSearchInput').addEventListener('input', (e) => {
      this._renderSutraCatalog(e.target.value.trim());
    });

    // 统一锁定唯一手写体（霞鹜文楷），不展示字体切换控件
    document.documentElement.style.setProperty('--font-sutra-active', SUTRA_FONTS[0].css);
    this.copyCanvas.setFont(SUTRA_FONTS[0].css);

    // AI 普通话逐字版 ↔ 观成法师粤语原声 切换
    document.querySelectorAll('[data-dialect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = btn.dataset.dialect;
        if (d === this.chantDialect) return;
        this._stopAIChant();
        this.chantDialect = d;
        document.querySelectorAll('[data-dialect]').forEach((b) => {
          b.classList.toggle('active', b.dataset.dialect === d);
        });
        this._selectChantChapter(this.currentPinNo, this.activeSentIdx);
        const toastMap = {
          mandarin_ai: '已切换为「AI 人声普通话版 · 逐字精准跟随」',
          cantonese: '已切换为「观成法师 · 粤语原声28品跟读版」',
        };
        this.showToast(toastMap[d] || '已切换诵经声音版本');
      });
    });

    if (window.speechSynthesis) {
      this._pickBestMandarinAIVoice();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => this._pickBestMandarinAIVoice());
    }

    document.getElementById('sendPinToCopyRoomBtn').addEventListener('click', () => {
      const sentence = this.sentences[this.activeSentIdx];
      if (!sentence) return;
      this._openCopyDraft({
        pinNo: this.currentPinNo,
        paragraphIndex: sentence.paragraphIndex,
        sentenceIndex: sentence.sentenceInParagraph,
        pageIndex: 0,
      });
    });

    const playBtn = document.getElementById('toggleChantPlayBtn');
    const range = document.getElementById('chantProgressRange');
    const audio = zenAudio.chantAudio;

    playBtn.addEventListener('click', async () => {
      if (this.transitioning) return;
      if (zenAudio.muted) {
        this._setChantStatus('全局静音已开启');
        return;
      }
      if (this.chantDialect === 'mandarin_ai') {
        if (this.aiChanting) {
          this._pauseChant('已暂停');
        } else {
          this._startAIChant(this.aiChapterComplete ? 0 : this.activeSentIdx);
          this.aiChapterComplete = false;
        }
        return;
      }
      if (zenAudio.chantRequested) {
        this._pauseChant('已暂停');
        return;
      }
      if (audio.ended) audio.currentTime = this.chapterWindow.start * audio.duration;
      if (audio.error) audio.load();
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
        // 领诵音轨仍在整轨预取（Blob 化后才能拖动定位），先等它就绪再播
        playBtn.textContent = '载入领诵…';
        this._setChantStatus('正在载入领诵音轨…');
        await zenAudio.whenChantReady();
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) await zenAudio.waitChantPlayable();
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
          this._handleChantTrackFailure('音轨未就绪');
          return;
        }
      }
      playBtn.textContent = '取消准备';
      this._setChantStatus('正在准备领诵…');
      try {
        if (await zenAudio.playChant()) this._startSubtitleRaf();
      } catch {
        if (!audio.error) this._failNativeChant();
      }
    });

    // 支持居士导入本地任意法师分品 MP3 录音，从 00:00 精准逐字跟诵
    const importBtn = document.getElementById('importMasterAudioBtn');
    const importInput = document.getElementById('importMasterAudioInput');
    importBtn.addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (this.importedChantUrl) URL.revokeObjectURL(this.importedChantUrl);
      const objUrl = URL.createObjectURL(file);
      this.importedChantUrl = objUrl;
      this.chantFallbacks = [];
      this.pendingAudioSentence = null;
      this._setChantStatus('');
      this._stopAIChant();
      zenAudio.stopChantPlay();
      this._stopSubtitleRaf();
      this.chantDialect = 'custom_local';
      this.importedChantAnchors = [];
      this._fillAnchorForm();
      document.querySelectorAll('[data-dialect]').forEach((b) => b.classList.remove('active'));
      this.chapterWindow = { start: 0, end: 1 };
      zenAudio.loadChantTrack(objUrl);
      document.getElementById('toggleChantPlayBtn').textContent = '开始跟诵（本地音频）';
      document.getElementById('chantReciterTag').textContent = `本机录音 · 字幕为估算：${file.name.slice(0, 18)}`;
      this.showToast(`已载入「${file.name}」，点击开始跟诵即可从头播放`);
      importInput.value = '';
    });

    // 字幕微调校准（-2s / +2s / 对齐此句）
    document.getElementById('calMinusBtn').addEventListener('click', () => this._adjustCalibration(-2));
    document.getElementById('calPlusBtn').addEventListener('click', () => this._adjustCalibration(2));
    document.getElementById('calSyncHereBtn').addEventListener('click', () => this._markChantSentence());
    const target = document.getElementById('chantAnchorTarget');
    target.addEventListener('change', () => this._syncAnchorForm());
    document.getElementById('removeChantAnchorBtn').addEventListener('click', () => {
      const anchors = this._getChantAnchors().filter(({ index }) => index !== Number(target.value));
      this._saveChantAnchors(anchors);
      this.showToast('此句标记已清除');
    });

    audio.addEventListener('loadedmetadata', () => {
      if (this.chantDialect === 'mandarin_ai') return;
      // 0 字节音轨会以 HTTP 200 + audio/mp4 返回，canPlayType 通过、error 不触发，
      // 唯一的征兆是 duration 为 NaN/0。此处必须显式判定并转交降级链。
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
        this._handleChantTrackFailure('音轨无有效时长');
        return;
      }
      this._rebuildChantTiming();
      const win = this.chapterWindow;
      const segDur = audio.duration * (win.end - win.start);
      document.getElementById('chantTimeDur').textContent = formatClock(segDur);
      if (win.start > 0 && audio.currentTime < audio.duration * win.start) {
        audio.currentTime = audio.duration * win.start;
      }
      if (this.pendingAudioSentence !== null && this.pendingAudioSentence !== undefined) {
        const index = this.pendingAudioSentence;
        this.pendingAudioSentence = null;
        this._jumpToSentence(index);
      }
    });

    audio.addEventListener('timeupdate', () => {
      if (this.chantDialect !== 'mandarin_ai' && audio.duration > 0) {
        const win = this.chapterWindow;
        const winStartSec = audio.duration * win.start;
        const winDurSec = Math.max(1, audio.duration * (win.end - win.start));
        const localSec = Math.max(0, audio.currentTime - winStartSec);
        const ratio = Math.max(0, Math.min(1, localSec / winDurSec));
        document.getElementById('chantTimeCur').textContent = formatClock(localSec);
        range.value = Math.round(ratio * 1000);
        // rAF 在后台标签页会被浏览器降频/停摆，timeupdate 作为低频兜底，保证高亮不掉队
        if (zenAudio.chantRequested) {
          try {
            this._syncWordByWord();
          } catch (error) {
            console.warn('[chant] 字幕高亮同步异常', error);
          }
        }
      }
    });

    audio.addEventListener('waiting', () => {
      if (!zenAudio.chantRequested) return;
      clearTimeout(this._chantLoadTimer);
      playBtn.textContent = '取消缓冲';
      this._setChantStatus('领诵缓冲中…');
      this._chantLoadTimer = setTimeout(() => {
        if (zenAudio.chantRequested && audio.readyState < 3) this._failNativeChant('领诵连接较慢。');
      }, 8000);
    });

    audio.addEventListener('playing', () => {
      if (this.chantDialect === 'mandarin_ai' || !zenAudio.chantRequested) return;
      this._setChantStatus('');
      clearTimeout(this._chantLoadTimer);
      playBtn.textContent = '暂停领诵';
    });

    audio.addEventListener('error', () => this._handleChantTrackFailure('音源加载失败'));

    audio.addEventListener('pause', () => {
      if (zenAudio.isChantingRoomPlaying && !audio.ended && !audio.error) {
        this._pauseChant('领诵已暂停');
      }
    });

    document.getElementById('chantUseMandarinBtn').addEventListener('click', () => {
      document.querySelector('[data-dialect="mandarin_ai"]').click();
      playBtn.focus();
    });
    document.getElementById('chantReadSilentlyBtn').addEventListener('click', () => {
      this._setChantStatus('');
      document.getElementById('chantSutraScroll').focus({ preventScroll: true });
    });

    audio.addEventListener('ended', () => {
      this._stopSubtitleRaf();
      zenAudio.stopChantPlay();
      playBtn.textContent = '重诵本品（真人读诵）';
      this.state.stats.chantsCompleted = (this.state.stats.chantsCompleted || 0) + 1;
      this._markDailyTask('chant');
      saveState(this.state);
      this._syncUserUI();
      zenAudio.playSingingBowl(240, 4.5);
      this.showToast('本品跟诵圆满，静修功德 +5');
    });

    range.addEventListener('input', () => {
      if (this.chantDialect === 'mandarin_ai' && this.sentences.length > 0) {
        const ratio = Number(range.value) / 1000;
        const targetIdx = Math.min(this.sentences.length - 1, Math.floor(ratio * this.sentences.length));
        this._jumpToSentence(targetIdx);
        return;
      }
      if (audio.duration > 0) {
        const win = this.chapterWindow;
        const targetRatio = win.start + (Number(range.value) / 1000) * (win.end - win.start);
        audio.currentTime = targetRatio * audio.duration;
        this._syncWordByWord();
      }
    });

    const alignModeBtn = document.getElementById('chantAlignModeBtn');
    if (alignModeBtn) alignModeBtn.addEventListener('click', () => this._toggleAlignMode());

    document.getElementById('prevParaBtn').addEventListener('click', () => {
      this._jumpToSentence(Math.max(0, this.activeSentIdx - 1));
    });
    document.getElementById('nextParaBtn').addEventListener('click', () => {
      const maxIdx = Math.max(0, this.sentences.length - 1);
      this._jumpToSentence(Math.min(maxIdx, this.activeSentIdx + 1));
    });

    // 伴诵法器：引磬与木鱼
    document.getElementById('chantBellBtn').addEventListener('click', () => this._ringPracticeBell());

    this._syncMuyuCount();
    const strikeMuyu = () => {
      this._strikePracticeMuyu();
      this._spawnFloatMerit();
    };

    document.getElementById('tapMuyuBtn').addEventListener('click', strikeMuyu);

    const autoMuyuBtn = document.getElementById('autoMuyuToggleBtn');
    const stopAutoMuyu = () => {
      if (this.autoMuyuTimer) {
        clearInterval(this.autoMuyuTimer);
        this.autoMuyuTimer = null;
      }
      autoMuyuBtn.classList.remove('active-sound');
      autoMuyuBtn.textContent = '自动木鱼：关';
    };
    this._stopAutoMuyu = stopAutoMuyu;

    autoMuyuBtn.addEventListener('click', () => {
      if (this.autoMuyuTimer) {
        stopAutoMuyu();
      } else {
        strikeMuyu();
        // 禅堂标准从容木鱼节拍（约 0.92 秒一叩）
        this.autoMuyuTimer = setInterval(strikeMuyu, 920);
        autoMuyuBtn.classList.add('active-sound');
        autoMuyuBtn.textContent = '自动木鱼：开';
      }
    });
  }

  _renderSutraCatalog(query) {
    if (!this.lotusSutra) return;
    const box = document.getElementById('catalogChapterList');
    box.innerHTML = '';

    const results = searchSutra(this.sutraIndex, query);
    const feedback = document.getElementById('sutraSearchFeedback');
    feedback.textContent = query
      ? (results.length ? `找到 ${results.length} 品` : '暂未找到。可试试缩短经句，或输入品名。')
      : '';

    results.forEach(({ chapter: ch, sentenceIndex, text }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chapter-item-btn ${ch.no === this.currentPinNo ? 'active' : ''} ${ch.isStandalone ? 'standalone-sutra' : ''}`;
      if (ch.isStandalone) {
        btn.innerHTML = `
          <span>日常短经 · ${this._escape(ch.title)}</span>
          <small>唐玄奘譯 · ${ch.charCount}字</small>
        `;
      } else {
        btn.innerHTML = `
          <span>第${ch.no}品 · ${this._escape(ch.title.replace(/第.*$/, ''))}</span>
          <small>卷${ch.fascicle} · ${ch.charCount}字</small>
        `;
      }
      if (text) {
        const snippet = document.createElement('span');
        snippet.className = 'sutra-search-snippet';
        const { before, match, after } = sutraSnippet(text, query);
        const highlight = document.createElement('mark');
        highlight.textContent = match;
        snippet.append(before, highlight, after);
        btn.append(snippet);
      }
      btn.addEventListener('click', () => {
        this._setSutraCatalogOpen(false);
        this._selectChantChapter(ch.no, sentenceIndex);
        const target = this.sentences[sentenceIndex]?.el || document.getElementById('lecternPinTitle');
        target.focus({ preventScroll: true });
      });
      box.appendChild(btn);
    });
  }

  _selectChantChapter(pinNo, sentenceIndex = null, { remember = true } = {}) {
    if (!this.lotusSutra) return;
    const ch = this.lotusSutra.chapters.find((c) => c.no === pinNo);
    if (!ch) return;

    this._stopSubtitleRaf();
    this._stopAIChant();
    this.pendingAudioSentence = null;
    zenAudio.stopChantPlay();
    document.getElementById('toggleChantPlayBtn').textContent =
      this.chantDialect === 'mandarin_ai' ? '开始跟诵（AI逐字）' : '开始跟诵（真人读诵）';
    document.getElementById('chantProgressRange').value = 0;
    document.getElementById('chantTimeCur').textContent = '00:00';
    document.getElementById('chantTimeDur').textContent = '--:--';

    this.currentPinNo = ch.no;
    this.aiChapterComplete = false;
    this.activeSentIdx = 0;
    this.activeCharIdx = -1;

    this._renderSutraCatalog(document.getElementById('sutraSearchInput').value.trim());

    document.getElementById('lecternFascicleTag').textContent = ch.isStandalone
      ? `${ch.translator || '经典单行本'} · 全經 ${ch.charCount} 字`
      : `妙法蓮華經 · 卷第${['一', '二', '三', '四', '五', '六', '七'][ch.fascicle - 1]} · 全品 ${ch.charCount} 字`;
    document.getElementById('lecternPinTitle').textContent = ch.title;
    document.getElementById('lecternPinSummary').textContent =
      `【本品导读】${CHAPTER_SUMMARIES[ch.no] || ''}`;

    // 按标点节奏加权拆分「逐句」与「逐字」时间权重，精准贴合真人诵经停顿节奏
    const charWeight = (c) => {
      if (/[。！？；]/.test(c)) return 1.55;
      if (/[，、：]/.test(c)) return 0.70;
      if (c === '　') return 1.05;
      if (/[「」『』（）《》]/.test(c)) return 0.1;
      return 1.0;
    };

    const scrollBox = document.getElementById('chantSutraScroll');
    scrollBox.innerHTML = '';
    this.sentences = [];
    let totalWeight = 0;

    ch.paragraphs.forEach((p, paragraphIndex) => {
      const pDiv = document.createElement('div');
      pDiv.className = `sutra-para ${p.type === 'verse' ? 'verse' : ''}`;

      splitSutraParagraph(p).forEach((clean, sentenceInParagraph) => {
        const chars = Array.from(clean);
        const weights = chars.map(charWeight);
        const sWeight = weights.reduce((a, b) => a + b, 0);

        const span = document.createElement('span');
        span.className = 'sutra-sentence';
        span.tabIndex = -1;
        const displayText = p.type === 'verse' ? `${clean}　` : clean;
        if (this.showSutraPinyin) {
          span.innerHTML = annotateSutraPinyin(displayText);
        } else {
          span.textContent = displayText;
        }
        const sIdx = this.sentences.length;
        span.addEventListener('click', () => this._handleSentenceClick(sIdx));
        pDiv.appendChild(span);

        this.sentences.push({
          text: clean,
          paragraphIndex,
          sentenceInParagraph,
          displayText,
          chars,
          weights,
          weightSum: sWeight,
          startWeight: totalWeight,
          endWeight: totalWeight + sWeight,
          el: span,
        });
        totalWeight += sWeight;
      });

      scrollBox.appendChild(pDiv);
    });

    const norm = Math.max(1, totalWeight);
    this.sentences.forEach((s) => {
      s.startRatio = s.startWeight / norm;
      s.endRatio = s.endWeight / norm;
    });

    scrollBox.scrollTop = 0;
    this.chantTiming = [];
    this._timingSelfHealed = false;
    this._updateCalibrationTag();
    this._setChantStatus('');
    this._renderActiveSentenceWordHighlight(0, -1, false, false);

    // 根据所选版本加载对应音频（AI 普通话逐字版 / 观成法师粤语原声）
    this.chantFallbacks = [];
    if (ch.isStandalone && this.chantDialect === 'cantonese') {
      this.chantDialect = 'mandarin_ai';
      document.querySelectorAll('[data-dialect]').forEach((b) => {
        b.classList.toggle('active', b.dataset.dialect === 'mandarin_ai');
      });
      document.getElementById('toggleChantPlayBtn').textContent = '开始跟诵（AI逐字）';
      this.showToast('《心经》已为您切换至普通话逐字领诵');
    }
    if (this.chantDialect === 'mandarin_ai') {
      this.chapterWindow = { start: 0, end: 1 };
      const estSec = Math.floor(totalWeight * 0.31);
      document.getElementById('chantTimeDur').textContent = formatClock(estSec);
      const voiceName = this.aiVoice ? this.aiVoice.name.split(' ')[0] : '普通话人声';
      document.getElementById('chantReciterTag').textContent =
        `AI人声普通话（${voiceName} · 随句高亮）`;
    } else {
      // 完整保留：观成法师粤语 28 品全经跟读原声（本地优先 + 云端自动兜底）
      this.chapterWindow = { start: 0, end: 1 };
      this.pendingAudioSentence = null;
      const tracks = [];
      if (ch.no === 25 && zenAudio.chantAudio.canPlayType('audio/mp4; codecs="mp4a.40.2"')) {
        tracks.push({ url: assetUrl('assets/audio/lotus_ch25_pumenpin_human.m4a'), remote: false });
      }
      if (ch.localAudioUrl) tracks.push({ url: assetUrl(ch.localAudioUrl), remote: false });
      if (ch.remoteAudioUrl) tracks.push({ url: ch.remoteAudioUrl, remote: true });
      const track = tracks.shift();
      if (this.importedChantUrl) {
        URL.revokeObjectURL(this.importedChantUrl);
        this.importedChantUrl = null;
      }
      this.chantFallbacks = tracks;
      zenAudio.loadChantTrack(track?.url);
      this._describeNativeChant(track?.remote);
    }

    this._fillAnchorForm();
    this._renderVernacularPanel();
    if (sentenceIndex !== null && this.sentences[sentenceIndex]) this._jumpToSentence(sentenceIndex);
    else if (remember) this._rememberReading();
  }

  _getCalibrationKey() {
    return `${this.chantDialect}_${this.currentPinNo}`;
  }

  _getCalibrationOffsetSec() {
    const key = this._getCalibrationKey();
    const saved = this.state.chantCalibrations[key];
    // 只接受合理区间内的历史校准值：极端值会把整篇压缩进最后几十秒，
    // 表现为「高亮不跟读、直接跳到末尾」。
    if (typeof saved === 'number' && Number.isFinite(saved) && Math.abs(saved) <= 60) {
      return saved;
    }
    if (typeof saved === 'number') delete this.state.chantCalibrations[key];
    // 有逐句对齐表的品，表里已包含开头报品题，偏移默认 0
    if (CHANT_TABLES[this._getAnchorKey()]) return 0;
    // 其余粤语分品录音开头约有 8 秒报品题，默认微调 -8 秒让第一句精准落点
    return this.chantDialect === 'cantonese' ? -8 : 0;
  }

  _updateCalibrationTag() {
    const off = this._getCalibrationOffsetSec();
    const el = document.getElementById('calOffsetTag');
    if (el) el.textContent = `${off >= 0 ? '+' : ''}${Math.round(off)}s`;
  }

  _adjustCalibration(deltaSec) {
    const key = this._getCalibrationKey();
    const next = Math.round((this._getCalibrationOffsetSec() + deltaSec) * 10) / 10;
    this.state.chantCalibrations[key] = next;
    saveState(this.state);
    this._updateCalibrationTag();
    this._rebuildChantTiming();
    this._syncWordByWord();
    this.showToast(`字幕已校准：${next >= 0 ? '+' : ''}${next} 秒`);
  }

  _getAnchorKey() {
    const source = this.isRemoteChant ? 'remote' : 'local';
    return `${this.currentPinNo}:${source}`;
  }

  _getChantAnchors() {
    if (this.chantDialect === 'custom_local') return this.importedChantAnchors || [];
    return this.state.chantAnchors?.[this._getAnchorKey()] || [];
  }

  _saveChantAnchors(anchors) {
    if (this.chantDialect === 'custom_local') this.importedChantAnchors = anchors;
    else {
      this.state.chantAnchors ||= {};
      this.state.chantAnchors[this._getAnchorKey()] = anchors;
      saveState(this.state);
    }
    this._rebuildChantTiming();
    this._syncAnchorForm();
    this._syncWordByWord();
  }

  _fillAnchorForm() {
    const form = document.getElementById('chantAnchorTools');
    form.hidden = this.chantDialect === 'mandarin_ai';
    if (form.hidden) return;
    const target = document.getElementById('chantAnchorTarget');
    const options = this.sentences.flatMap(({ text }, index) => /[\p{L}\p{N}]/u.test(text)
      ? [new Option(`${index + 1} · ${Array.from(text).slice(0, 20).join('')}`, index)]
      : []);
    target.replaceChildren(...options);
    target.value = options.find(({ value }) => Number(value) >= this.activeSentIdx)?.value || '';
    if (target.selectedIndex < 0 && options.length) target.selectedIndex = 0;
    this._syncAnchorForm();
  }

  _syncAnchorForm() {
    const anchors = this._getChantAnchors();
    const target = Number(document.getElementById('chantAnchorTarget').value);
    document.getElementById('removeChantAnchorBtn').disabled = !anchors.some(({ index }) => index === target);
    document.getElementById('chantAnchorCount').textContent =
      anchors.length ? `已标记 ${anchors.length} 句，其余句子按相邻标记估算。` : '当前字幕按录音时长估算。';
  }

  _handleSentenceClick(index) {
    const audio = zenAudio.chantAudio;
    // 逐句对齐模式：点哪句就把那句的起点记成当前播放位置（只校准，不跳转）
    if (this.chantAlignMode && Number.isFinite(audio.duration) && audio.duration > 0
      && this.chantDialect !== 'mandarin_ai') {
      const target = document.getElementById('chantAnchorTarget');
      if (target) target.value = String(index);
      this._markChantSentence();
      return;
    }
    this._jumpToSentence(index);
  }

  _toggleAlignMode() {
    this.chantAlignMode = !this.chantAlignMode;
    const btn = document.getElementById('chantAlignModeBtn');
    if (btn) {
      btn.textContent = `逐句对齐：${this.chantAlignMode ? '开' : '关'}`;
      btn.classList.toggle('active', this.chantAlignMode);
      btn.setAttribute('aria-pressed', String(this.chantAlignMode));
    }
    this.showToast(this.chantAlignMode
      ? '逐句对齐已开：听到哪句就点哪句，只记时间不跳转'
      : '逐句对齐已关：点句子恢复为跳转播放');
  }

  _markChantSentence() {
    const audio = zenAudio.chantAudio;
    const target = Number(document.getElementById('chantAnchorTarget').value);
    if (!this.sentences[target] || !Number.isFinite(audio.duration) || audio.duration <= 0
      || this.chantDialect === 'mandarin_ai') return;
    const time = Math.min(audio.duration - 0.01, Math.round(audio.currentTime * 100) / 100);
    const anchors = placeChantAnchor(this._getChantAnchors(), target, time);
    if (!anchors) {
      this.showToast('此时间点与前后标记顺序冲突');
      return;
    }
    const span = audio.duration * (this.chapterWindow.end - this.chapterWindow.start);
    if (sanitizeChantAnchors(this.sentences, span, this._getCalibrationOffsetSec(), anchors).dropped > 0) {
      this.showToast('这句与当前音频进度相差太大，未记录；请先拖到该句所在位置再标记');
      return;
    }
    this._saveChantAnchors(anchors);
    this.showToast(`已标记第 ${target + 1} 句起点 · ${formatClock(time)}`);
  }

  _rebuildChantTiming() {
    const audio = zenAudio.chantAudio;
    const span = audio.duration * (this.chapterWindow.end - this.chapterWindow.start);
    this.chantTimingDuration = Number.isFinite(span) && span > 0 ? span : 0;
    const offset = this._getCalibrationOffsetSec();
    const raw = this._getChantAnchors();
    const { anchors, dropped } = sanitizeChantAnchors(this.sentences, span, offset, raw);
    // 失效锚点会把整篇挤进几十秒（高亮狂跳到末尾），这里直接清掉并落盘，避免反复踩坑
    // 一组标记里只要有一条失效，整组都不可信：全部作废，回到按时长估算
    const safe = dropped > 0 ? [] : anchors;
    if (dropped > 0) {
      this._saveSanitizedAnchors(safe, dropped);
    }
    const table = this._getChantTable(span);
    if (table) {
      // 有逐句对齐表：直接用它，标记点作为微调叠加，精度优于按时长估算
      this.chantTiming = applyTableAnchors(table.starts, safe, span)
        .map((sec) => Math.max(0, sec - offset));
      return;
    }
    this.chantTiming = buildChantTiming(this.sentences, span, offset, safe);
  }

  _getChantTable(span) {
    const table = CHANT_TABLES[this._getAnchorKey()];
    if (!table || !Number.isFinite(span) || span <= 0) return null;
    if (Math.abs(table.duration - span) > 1.5) return null;
    if (table.starts.length !== this.sentences.length) return null;
    return table;
  }

  _saveSanitizedAnchors(anchors, dropped, silent = false) {
    if (this.chantDialect === 'custom_local') {
      this.importedChantAnchors = anchors;
    } else {
      this.state.chantAnchors ||= {};
      this.state.chantAnchors[this._getAnchorKey()] = anchors;
      saveState(this.state);
    }
    this._syncAnchorForm();
    if (!silent) this.showToast(`已清理 ${dropped} 个失效的句子标记，字幕恢复按时长跟随`);
  }

  _startSubtitleRaf() {
    this._stopSubtitleRaf();
    const tick = () => {
      this.subtitleRaf = null;
      if (zenAudio.chantAudio.paused) return;
      // 单帧异常不能终止整条跟随链，否则高亮会停住而音频继续走
      try {
        this._syncWordByWord();
      } catch (error) {
        console.warn('[chant] 字幕高亮同步异常', error);
      }
      this.subtitleRaf = requestAnimationFrame(tick);
    };
    this.subtitleRaf = requestAnimationFrame(tick);
    if (!this._subtitleVisibilityBound) {
      this._subtitleVisibilityBound = true;
      // 切回前台时 rAF 可能已被浏览器丢弃，重新起跟随链并立即对齐
      document.addEventListener('visibilitychange', () => {
        if (document.hidden || !zenAudio.chantRequested) return;
        try {
          this._syncWordByWord();
        } catch (error) {
          console.warn('[chant] 字幕高亮同步异常', error);
        }
        this._startSubtitleRaf();
      });
    }
  }

  _stopSubtitleRaf() {
    if (this.subtitleRaf) {
      cancelAnimationFrame(this.subtitleRaf);
      this.subtitleRaf = null;
    }
  }

  _syncWordByWord() {
    const audio = zenAudio.chantAudio;
    if (!Number.isFinite(audio.duration) || audio.duration <= 0 || this.sentences.length === 0) return;

    const win = this.chapterWindow;
    const span = audio.duration * (win.end - win.start);
    // 时间轴与当前音轨/当前品必须同源；任何一项不匹配就重建，避免沿用旧时长把整篇压到末尾
    const stale = !this.chantTiming?.length
      || Math.abs((this.chantTimingDuration || 0) - span) > 1
      || this.chantTiming.length !== this.sentences.length;
    if (stale) {
      this._rebuildChantTiming();
      if (!this.chantTiming?.length) return;
    }

    const time = audio.currentTime - audio.duration * win.start;
    // 自愈：音频还在一半以内，字幕却已顶到末句 —— 句标记把时间轴压扁了，整组作废重算
    if (!this._timingSelfHealed && span > 0 && time / span < 0.6
      && (this._getChantAnchors() || []).length > 0) {
      const starts0 = this.chantTiming;
      const next0 = starts0.findIndex((start) => start > time);
      const idx0 = next0 === -1 ? starts0.length - 1 : next0 - 1;
      if (idx0 >= this.sentences.length - 1) {
        this._timingSelfHealed = true;
        this._saveSanitizedAnchors([], 0, true);
        this._rebuildChantTiming();
        return this._syncWordByWord();
      }
    }
    const starts = this.chantTiming;
    const next = starts.findIndex((start) => start > time);
    const sIdx = Math.min(
      this.sentences.length - 1,
      Math.max(0, next === -1 ? starts.length - 1 : next - 1),
    );
    if (sIdx !== this.activeSentIdx || this.activeCharIdx !== -1) {
      this._renderActiveSentenceWordHighlight(sIdx, -1, sIdx !== this.activeSentIdx);
    }
  }

  _renderActiveSentenceWordHighlight(sIdx, cIdx, shouldScroll, remember = true) {
    const prevSent = this.sentences[this.activeSentIdx];
    const nextSent = this.sentences[sIdx];
    if (!nextSent) return;

    // 离开旧句时恢复纯文本或注音节点，保证上万字长品 60fps 零卡顿
    if (prevSent && prevSent !== nextSent) {
      prevSent.el.classList.remove('sentence-active');
      if (this.showSutraPinyin) {
        prevSent.el.innerHTML = annotateSutraPinyin(prevSent.displayText);
      } else {
        prevSent.el.textContent = prevSent.displayText;
      }
    }

    this.activeSentIdx = sIdx;
    this.activeCharIdx = cIdx;
    if (remember) this._rememberReading();

    nextSent.el.classList.add('sentence-active');
    nextSent.el.innerHTML = nextSent.chars
      .map((ch, i) => {
        const cls = i < cIdx ? 'sutra-char char-passed' : i === cIdx ? 'sutra-char char-current' : 'sutra-char';
        return `<span class="${cls}">${this._escape(ch)}</span>`;
      })
      .join('');

    // 同步更新底部单句大字逐字提词条
    const strip = document.getElementById('liveSubtitleStrip');
    if (strip) {
      strip.innerHTML = nextSent.chars
        .map((ch, i) => {
          const cls = i < cIdx ? 'sub-passed' : i === cIdx ? 'sub-current' : '';
          return `<span class="${cls}">${this._escape(ch)}</span>`;
        })
        .join('');
    }

    if (shouldScroll) {
      const reader = document.getElementById('chantSutraScroll');
      const readerBounds = reader.getBoundingClientRect();
      const sentenceBounds = nextSent.el.getBoundingClientRect();
      reader.scrollTo({
        top: reader.scrollTop + sentenceBounds.top - readerBounds.top
          - (reader.clientHeight - sentenceBounds.height) / 2,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
  }

  _rememberReading() {
    const point = this.state.readingPoint;
    if (point?.pinNo === this.currentPinNo && point.sentenceIndex === this.activeSentIdx) return;
    this.state.readingPoint = { pinNo: this.currentPinNo, sentenceIndex: this.activeSentIdx };
    saveState(this.state);
  }

  _setChantStatus(message, options = false) {
    this.chantStatusMessage = message;
    document.getElementById('chantPlaybackStatus').textContent = message;
    document.getElementById('chantFailureActions').hidden = !options;
  }

  _pauseChant(message) {
    this._stopAutoMuyu?.();
    const wasActive = this.aiChanting || zenAudio.chantRequested;
    if (!wasActive) return;
    clearTimeout(this._chantLoadTimer);
    if (this.aiChanting) this._stopAIChant();
    zenAudio.stopChantPlay();
    this._stopSubtitleRaf();
    document.getElementById('toggleChantPlayBtn').textContent = '继续跟诵';
    this._setChantStatus(message);
  }

  _failNativeChant(message = '领诵暂不可用。') {
    zenAudio.stopChantPlay();
    this._stopSubtitleRaf();
    this._stopAutoMuyu?.();
    clearTimeout(this._chantLoadTimer);
    document.getElementById('toggleChantPlayBtn').textContent = '重试领诵';
    this._setChantStatus(message, true);
  }

  _describeNativeChant(remote) {
    this.isRemoteChant = remote;
    document.getElementById('chantReciterTag').textContent =
      `观成法师 · 粤语${remote ? '远端' : '本地'}领诵 · 字幕时间可校准`;
  }

  _pickBestMandarinAIVoice() {
    if (!window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    const preferred = [
      (v) => /zh[-_]CN/i.test(v.lang) && /enhanced|premium|neural|natural|xiaoxiao|yunjian|yunxi|tingting/i.test(v.name),
      (v) => /zh[-_]CN/i.test(v.lang) && /tingting|sinji|meijia|google/i.test(v.name),
      (v) => /zh[-_]CN/i.test(v.lang),
      (v) => /^zh/i.test(v.lang),
    ];
    for (const rule of preferred) {
      const hit = voices.find(rule);
      if (hit) {
        this.aiVoice = hit;
        return hit;
      }
    }
    return null;
  }

  _stopAIChant() {
    this.aiChanting = false;
    clearTimeout(this.aiStartTimeout);
    clearTimeout(this.aiNextTimeout);
    zenAudio.setExternalChantActive(false);
    if (this.aiGlideRaf) {
      cancelAnimationFrame(this.aiGlideRaf);
      this.aiGlideRaf = null;
    }
    if (this.aiUtterance) {
      this.aiUtterance.onstart = null;
      this.aiUtterance.onend = null;
      this.aiUtterance.onerror = null;
      this.aiUtterance.onboundary = null;
      this.aiUtterance = null;
    }
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  _updateAIProgress(sentence, elapsed = 0) {
    const total = this.sentences.at(-1)?.endWeight || 1;
    const position = Math.min(sentence.endWeight, sentence.startWeight + elapsed / 0.31);
    document.getElementById('chantProgressRange').value = Math.round(position / total * 1000);
    document.getElementById('chantTimeCur').textContent = formatClock(position * 0.31);
  }

  _failAIChant(message) {
    this._stopAIChant();
    const play = document.getElementById('toggleChantPlayBtn');
    play.textContent = '重试跟诵';
    this._setChantStatus(message);
  }

  _startAIChant(startIdx = 0) {
    if (zenAudio.muted || document.hidden || REALMS[this.realmIdx].id !== 'chant') return;
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function') {
      this._failAIChant('此浏览器暂不支持普通话语音。可继续默读，或在「更多」切换粤语领诵。');
      return;
    }
    if (!this.sentences.length) return;
    this._stopAIChant();
    zenAudio.stopChantPlay();
    this._stopSubtitleRaf();
    if (!this.aiVoice) this._pickBestMandarinAIVoice();
    this.aiChanting = true;
    document.getElementById('toggleChantPlayBtn').textContent = '取消准备';
    this._setChantStatus('正在准备普通话语音…');
    this._speakAISentence(Math.max(0, Math.min(this.sentences.length - 1, startIdx)));
  }

  _speakAISentence(sIdx) {
    if (!this.aiChanting) return;
    const sent = this.sentences[sIdx];
    if (!sent) {
      this._stopAIChant();
      this.aiChapterComplete = true;
      document.getElementById('toggleChantPlayBtn').textContent = '重诵本品（AI逐字）';
      this._setChantStatus('本品跟诵完成');
      this.state.stats.chantsCompleted = (this.state.stats.chantsCompleted || 0) + 1;
      this._markDailyTask('chant');
      saveState(this.state);
      this._syncUserUI();
      zenAudio.playSingingBowl(240, 4.5);
      return;
    }

    this._renderActiveSentenceWordHighlight(sIdx, -1, true);
    this._updateAIProgress(sent);
    const utt = new SpeechSynthesisUtterance(sent.text);
    utt.lang = 'zh-CN';
    utt.rate = 0.78;
    utt.pitch = 0.90;
    if (this.aiVoice) utt.voice = this.aiVoice;
    this.aiUtterance = utt;

    const active = () => this.aiChanting && this.aiUtterance === utt;
    const estimate = Math.max(0.9, sent.weightSum * 0.31);
    let startedAt = null;
    let lastChar = -1;
    const highlight = (char) => {
      if (char <= lastChar) return;
      lastChar = char;
      this._renderActiveSentenceWordHighlight(sIdx, char, false);
    };
    const failed = () => {
      if (active()) this._failAIChant('普通话语音未能播放。可重试、继续默读，或在「更多」切换粤语领诵。');
    };

    const tick = (now) => {
      if (!active()) return;
      const elapsed = Math.max(0, (now - startedAt) / 1000);
      this._updateAIProgress(sent, Math.min(elapsed, estimate));
      this.aiGlideRaf = requestAnimationFrame(tick);
    };

    utt.onstart = () => {
      if (!active()) return;
      clearTimeout(this.aiStartTimeout);
      startedAt = performance.now();
      zenAudio.setExternalChantActive(true);
      document.getElementById('toggleChantPlayBtn').textContent = '暂停跟诵（AI逐字）';
      this._setChantStatus('');
      this.aiGlideRaf = requestAnimationFrame(tick);
    };

    utt.onboundary = (event) => {
      if (!active() || !Number.isInteger(event.charIndex) || event.charIndex < 0) return;
      if (event.charIndex === 0) return;
      const index = Array.from(sent.text.slice(0, event.charIndex)).length;
      highlight(Math.min(index, sent.chars.length - 1));
    };

    utt.onend = () => {
      if (!active()) return;
      clearTimeout(this.aiStartTimeout);
      cancelAnimationFrame(this.aiGlideRaf);
      this.aiGlideRaf = null;
      if (lastChar >= 0) highlight(sent.chars.length - 1);
      this._updateAIProgress(sent, estimate);
      this.aiNextTimeout = setTimeout(() => this._speakAISentence(sIdx + 1), 160);
    };

    utt.onerror = failed;
    this.aiStartTimeout = setTimeout(failed, 5000);
    try {
      window.speechSynthesis.speak(utt);
    } catch {
      failed();
    }
  }

  _jumpToSentence(sIdx) {
    const sent = this.sentences[sIdx];
    if (!sent) return;
    if (this.chantDialect === 'mandarin_ai') {
      if (this.aiChanting) {
        this._startAIChant(sIdx);
      } else {
        this._renderActiveSentenceWordHighlight(sIdx, -1, true);
        this._updateAIProgress(sent);
      }
      return;
    }
    this._renderActiveSentenceWordHighlight(sIdx, -1, true);
    const audio = zenAudio.chantAudio;
    if (audio.duration > 0) {
      const win = this.chapterWindow;
      const winStartSec = audio.duration * win.start;
      const winDurSec = Math.max(1, audio.duration * (win.end - win.start));
      const position = this.chantTiming?.[sIdx] ?? (sent.startRatio * winDurSec - this._getCalibrationOffsetSec());
      const targetSec = Math.max(0, Math.min(audio.duration - 0.01, winStartSec + position));
      audio.currentTime = targetSec;
      // 音轨若不可定位（服务端不支持分段 Range），currentTime 会被钳回原处，
      // 此时必须把高亮拉回真实位置，否则文字会停在末尾而声音还在开头。
      if (Math.abs(audio.currentTime - targetSec) > 1.5) {
        this.showToast('当前音轨暂不支持跳转定位，已按实际进度对齐');
        this._syncWordByWord();
      }
    } else {
      this.pendingAudioSentence = sIdx;
    }
  }

  _ringPracticeBell() {
    zenAudio.playSingingBowl(523.25, 3.2);
    vibrate(15);
  }

  _syncMuyuCount() {
    document.getElementById('muyuCountBadge').textContent = this.state.stats.muyuTaps;
    document.getElementById('copyMuyuCountBadge').textContent = this.state.stats.muyuTaps;
  }

  _strikePracticeMuyu(options) {
    zenAudio.playWoodenFish(options);
    vibrate(12);
    this.state.stats.muyuTaps += 1;
    saveState(this.state);
    this._syncMuyuCount();
  }

  _spawnFloatMerit() {
    const words = ['梵音清净 +1', '功德 +1', '心安 +1', '法喜 +1'];
    const span = document.createElement('span');
    span.className = 'float-merit';
    span.textContent = words[Math.floor(Math.random() * words.length)];
    document.getElementById('chantAudioBar').appendChild(span);
    setTimeout(() => span.remove(), 950);
  }

  _renderEncyclopediaModal() {
    const body = document.getElementById('sutraEncyclopediaBody');
    const ov = LOTUS_SUTRA_OVERVIEW;
    body.innerHTML = `
      <div class="info-section-block">
        <h4>一、译本与法藏地位</h4>
        <p><strong>${ov.meta}</strong></p>
        <p style="margin-top:6px;">${ov.essence}</p>
      </div>
      <div class="info-section-block">
        <h4>二、全经七卷二十八品结构</h4>
        <ul style="padding-left:18px;">
          ${ov.fasciclesInfo.map((f) => `<li><strong style="color:var(--gold-bright);">${f.vol}（${f.pins}）</strong>：${f.theme}</li>`).join('')}
        </ul>
      </div>
      <div class="info-section-block">
        <h4>三、著名的「法华七喻」全解</h4>
        <ul style="padding-left:18px;">
          ${ov.sevenParables.map((p) => `<li><strong style="color:var(--gold-bright);">${p.name}</strong>：${p.desc}</li>`).join('')}
        </ul>
      </div>
    `;
  }

  /* ========================================================================
     第六重：熟宣抄经室（独立写经房间 · 乌丝栏手写体长卷 · 二十八品任选）
     ======================================================================== */
  _initCopyRoomLayer() {
    document.getElementById('copyBellBtn').addEventListener('click', () => this._ringPracticeBell());
    document.getElementById('tapCopyMuyuBtn').addEventListener('click', () => {
      this._strikePracticeMuyu({ volumeScale: 0.55 });
    });

    const muyuToggle = document.getElementById('copyMuyuToggleBtn');
    const syncMuyuToggle = () => {
      const enabled = this.state.copyMuyuEnabled !== false;
      muyuToggle.setAttribute('aria-pressed', String(enabled));
      muyuToggle.classList.toggle('is-active', enabled);
      muyuToggle.firstElementChild.textContent = enabled ? '：开' : '：关';
    };
    syncMuyuToggle();
    muyuToggle.addEventListener('click', () => {
      this.state.copyMuyuEnabled = this.state.copyMuyuEnabled === false;
      saveState(this.state);
      syncMuyuToggle();
    });

    const autoMuyu = document.getElementById('copyAutoMuyuBtn');
    const syncAutoMuyu = (running) => {
      autoMuyu.setAttribute('aria-pressed', String(running));
      autoMuyu.classList.toggle('is-active', running);
      autoMuyu.firstElementChild.textContent = running ? '：开' : '：关';
      muyuToggle.disabled = running;
      muyuToggle.firstElementChild.textContent = running ? '：伴奏中' : this.state.copyMuyuEnabled === false ? '：关' : '：开';
    };
    this._stopCopyAutoMuyu = () => {
      if (this.copyAutoMuyuTimer === null) return;
      clearInterval(this.copyAutoMuyuTimer);
      this.copyAutoMuyuTimer = null;
      syncAutoMuyu(false);
    };
    const playAutoMuyu = () => {
      if (zenAudio.muted || document.hidden || REALMS[this.realmIdx].id !== 'copy') {
        this._stopCopyAutoMuyu();
        return;
      }
      zenAudio.playWoodenFish({ volumeScale: 0.30 });
    };
    autoMuyu.addEventListener('click', () => {
      if (this.copyAutoMuyuTimer !== null) {
        this._stopCopyAutoMuyu();
        return;
      }
      if (zenAudio.muted) {
        this.showToast('请先解除全局静音');
        return;
      }
      this.copyAutoMuyuTimer = setInterval(playAutoMuyu, 1200);
      syncAutoMuyu(true);
      playAutoMuyu();
    });

    document.getElementById('copyChapterSelect').addEventListener('change', (event) => {
      this.copyPinNo = Number(event.target.value);
      this.copyParaIdx = 0;
      this.copySentenceIdx = null;
      this.copyPageIdx = 0;
      this._syncCopyScrollContent();
      zenAudio.playWaterDrop();
    });

    document.getElementById('prevCopyVerseBtn').addEventListener('click', () => this._stepCopyPassage(-1));
    document.getElementById('nextCopyVerseBtn').addEventListener('click', () => this._stepCopyPassage(1));

    const quickHeartBtn = document.getElementById('quickCopyHeartSutraBtn');
    if (quickHeartBtn) {
      quickHeartBtn.addEventListener('click', () => {
        this.copyPinNo = HEART_SUTRA_CHAPTER.no;
        this.copyParaIdx = 0;
        this.copySentenceIdx = null;
        this.copyPageIdx = 0;
        const sel = document.getElementById('copyChapterSelect');
        if (sel) sel.value = String(this.copyPinNo);
        this._syncCopyScrollContent();
        zenAudio.playWaterDrop();
        this.showToast('已展卷《般若波罗蜜多心经》全本 260 字');
      });
    }

    const exportCopyBtn = document.getElementById('exportCopyPosterBtn');
    if (exportCopyBtn) {
      exportCopyBtn.addEventListener('click', () => this._exportCopyPoster());
    }

    document.getElementById('clearCopyScrollBtn').addEventListener('click', () => {
      this.copyCanvas.clear();
      zenAudio.playWaterDrop();
    });

    const redoCharBtn = document.getElementById('redoCopyCharBtn');
    if (redoCharBtn) {
      redoCharBtn.addEventListener('click', () => {
        this.copyCanvas.clearCurrentChar();
        zenAudio.playWaterDrop();
      });
    }

    const commitCharBtn = document.getElementById('commitCopyCharBtn');
    if (commitCharBtn) {
      commitCharBtn.addEventListener('click', () => {
        if (!this.copyCanvas.writeNextStroke()) {
          this.showToast('请先在米字格运笔');
        }
      });
    }

    document.getElementById('saveCopyScrollBtn').addEventListener('click', () => {
      if (!this.copyCanvas.hasWritten) {
        this.showToast('请先在米字格落笔');
        return;
      }
      const sealTxt = getSealText(this.state.user?.name);
      this.copyCanvas.stampSeal(sealTxt);
      zenAudio.playSealStamp();
      setTimeout(() => zenAudio.playLotusChime(true), 220);

      const ch = this._getCopyChapter();
      const { done, total } = this.copyCanvas.getProgress();
      const complete = done === total && this._isCopySectionComplete();
      const excerpt = complete
        ? this.copyCanvas.verseText.slice(0, 18) + (total > 18 ? '……' : '')
        : `抄写中 · 本页已写完 ${done} / ${total} 字`;
      this._saveCopyDraft();
      const chapterTitle = ch ? ch.title : '妙法莲华经';
      const record = {
        id: `cp_${Date.now()}`,
        verse: `《${chapterTitle}》手写卷：${excerpt}`,
        date: formatDate(),
        chapterTitle,
        excerpt: complete ? this.copyCanvas.verseText : `本页已写完 ${done} / ${total} 字`,
        progress: complete ? '' : `本页已写完 ${done} / ${total} 字`,
        complete,
      };
      this._markDailyTask('copy');
      this.showToast('已钤朱砂印，抄经记录收入藏经匣');
      // 钤印落定后取一帧经卷画布存为缩略图，藏经匣里可回看并下载原卷
      requestAnimationFrame(() => {
        record.thumb = this._copyScrollThumb();
        this.state.copies.unshift(record);
        this._trimCopyThumbs();
        saveState(this.state);
        this._syncUserUI();
      });
    });
  }

  /* 经卷画布 → 压缩缩略图（JPEG，宽 640），用于藏经匣回看与下载 */
  _copyScrollThumb() {
    const src = this.copyCanvas?.canvas;
    if (!src || !src.width) return '';
    try {
      const w = 640;
      const h = Math.max(1, Math.round((src.height / src.width) * w));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#efe2c6';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(src, 0, 0, w, h);
      return c.toDataURL('image/jpeg', 0.72);
    } catch (err) {
      console.warn('经卷缩略图生成失败', err);
      return '';
    }
  }

  /* 只保留最近 12 卷缩略图，避免本地存储被撑满 */
  _trimCopyThumbs() {
    let kept = 0;
    this.state.copies.forEach((c) => {
      if (!c.thumb) return;
      kept += 1;
      if (kept > 12) delete c.thumb;
    });
  }

  async _thumbToCanvas(dataUrl) {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = dataUrl;
    });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || 640;
    c.height = img.naturalHeight || 310;
    c.getContext('2d').drawImage(img, 0, 0);
    return c;
  }

  /* 藏经匣里下载手写经卷长图 */
  async _exportCopyRecord(idx) {
    const rec = this.state.copies[idx];
    if (!rec) return;
    this.showToast('正在装裱手写经卷长图…');
    // 与匣内展示同一套字段解析，保证「看到的」和「下载的」同字同体
    const legacy = /^《(.+?)》手写卷[：:]\s*([\s\S]*)$/.exec(rec.verse || '');
    const title = rec.chapterTitle || (legacy ? legacy[1] : '妙法蓮華經');
    const body = rec.excerpt || (legacy ? legacy[2] : rec.verse || '');
    let source = null;
    if (rec.thumb) {
      try {
        source = await this._thumbToCanvas(rec.thumb);
      } catch (err) {
        console.warn('经卷缩略图读取失败', err);
      }
    }
    try {
      const dataUrl = await renderCopyPoster({
        sourceCanvas: source,
        chapterTitle: title,
        verseExcerpt: body,
        draftProgress: source ? '' : rec.progress || '',
        userName: this.state.user?.name || '有缘居士',
        sealText: getSealText(this.state.user?.name),
        sealHollow: this.state.user?.sealStyle === 'hollow',
        dateText: rec.date || formatDate(),
      });
      this._openPosterPreview(
        `手写经卷 · ${title}`,
        dataUrl,
        `观自在境抄经_${title}.png`
      );
    } catch (err) {
      console.error('Copy scroll export failed:', err);
      this.showToast('经卷长图生成稍遇阻滞，请稍后重试');
    }
  }

  _populateCopyRoomSelector() {
    if (!this.lotusSutra) return;
    const sel = document.getElementById('copyChapterSelect');
    sel.innerHTML = this.lotusSutra.chapters
      .map((ch) => {
        const label = ch.isStandalone
          ? `${ch.title}（全本 260 字 · 日常推荐）`
          : `第${ch.no}品 · ${ch.title}`;
        return `<option value="${ch.no}" ${ch.no === this.copyPinNo ? 'selected' : ''}>${label}</option>`;
      })
      .join('');
    this._syncCopyScrollContent();
  }

  _getCopyChapter() {
    if (!this.lotusSutra) return null;
    return this.lotusSutra.chapters.find((c) => c.no === this.copyPinNo)
      || this.lotusSutra.chapters.find((c) => c.no === 25)
      || this.lotusSutra.chapters[0];
  }

  async _openCopyDraft(point = this.state.copyPoint) {
    if (!await this._ensureLotusSutraLoaded()) return;
    if (point) {
      this.copyPinNo = point.pinNo;
      this.copyParaIdx = point.paragraphIndex;
      this.copySentenceIdx = point.sentenceIndex;
      this.copyPageIdx = point.pageIndex;
      document.getElementById('copyChapterSelect').value = String(this.copyPinNo);
      this._syncCopyScrollContent();
      this._saveCopyDraft(true);
    }
    this.goToRealm(5, () => document.getElementById('copyChapterSelect').focus({ preventScroll: true }));
  }

  _getCopyPassage() {
    const chapter = this._getCopyChapter();
    if (!chapter) return null;
    const paragraph = chapter.paragraphs[this.copyParaIdx];
    if (!paragraph) return null;
    const text = this.copySentenceIdx === null
      ? paragraph.text
      : splitSutraParagraph(paragraph)[this.copySentenceIdx] || paragraph.text;
    return { chapter, chars: Array.from(text.matchAll(/[\p{Unified_Ideograph}〇]/gu), ([char]) => char) };
  }

  _stepCopyPassage(delta) {
    const passage = this._getCopyPassage();
    if (!passage) return;
    const nextPage = this.copyPageIdx + delta;
    if (nextPage >= 0 && nextPage * 42 < passage.chars.length) {
      this.copyPageIdx = nextPage;
    } else {
      const nextParagraph = this.copyParaIdx + delta;
      if (nextParagraph < 0 || nextParagraph >= passage.chapter.paragraphs.length) return;
      this.copyParaIdx = nextParagraph;
      this.copySentenceIdx = null;
      this.copyPageIdx = 0;
    }
    this._syncCopyScrollContent();
    zenAudio.playWaterDrop();
  }

  _syncCopyScrollContent() {
    const passage = this._getCopyPassage();
    if (!passage) return;
    const { chapter, chars } = passage;
    const pageCount = Math.max(1, Math.ceil(chars.length / 42));
    const excerpt = chars.slice(this.copyPageIdx * 42, (this.copyPageIdx + 1) * 42).join('');
    const point = this._getCopyPoint();
    this.copyPassageKey = this._copyPointKey(point);
    document.getElementById('copyProgressLabel').textContent =
      `第 ${this.copyParaIdx + 1} / ${chapter.paragraphs.length} 节`
      + (this.copySentenceIdx === null ? '' : ' · 当前经句')
      + (pageCount > 1 ? ` · 第 ${this.copyPageIdx + 1} / ${pageCount} 页` : '');
    document.getElementById('prevCopyVerseBtn').textContent = this.copyPageIdx ? '上一页' : '上一节经文';
    document.getElementById('nextCopyVerseBtn').textContent =
      this.copyPageIdx + 1 < pageCount ? '下一页' : '下一节经文';
    const draft = this.state.copyDrafts[this.copyPassageKey];
    this.restoringCopy = true;
    try {
      this.copyCanvas.setPassage(excerpt, chapter.title, draft);
    } finally {
      this.restoringCopy = false;
    }
  }

  _isCopySectionComplete() {
    const passage = this._getCopyPassage();
    if (!passage) return false;
    const point = this._getCopyPoint();
    const pageCount = Math.ceil(passage.chars.length / 42);
    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
      if (pageIndex === point.pageIndex) continue;
      const key = this._copyPointKey({ ...point, pageIndex });
      if (this.state.copyDrafts[key]?.activeIdx !== -1) return false;
    }
    return true;
  }

  _getCopyPoint() {
    return {
      pinNo: this.copyPinNo,
      paragraphIndex: this.copyParaIdx,
      sentenceIndex: this.copySentenceIdx,
      pageIndex: this.copyPageIdx,
    };
  }

  _copyPointKey(point) {
    return `${point.pinNo}:${point.paragraphIndex}:${point.sentenceIndex ?? 'all'}:${point.pageIndex}`;
  }

  _saveCopyDraft(rememberEmpty = false) {
    const key = this.copyPassageKey;
    const drafts = this.state.copyDrafts;
    const draft = this.copyCanvas.getDraft();
    if (!rememberEmpty && !draft.cells.length && !draft.activeIdx && !drafts[key]) return;
    if (JSON.stringify(drafts[key]) === JSON.stringify(draft)
      && this._copyPointKey(this.state.copyPoint || {}) === key) return;
    delete drafts[key];
    drafts[key] = draft;
    if (Object.keys(drafts).length > 8) delete drafts[Object.keys(drafts)[0]];
    this.state.copyPoint = this._getCopyPoint();
    saveState(this.state);
  }

  /* ========================================================================
     第七重：苍松崖舍
     ======================================================================== */
  _initHutLayer() {
    const qinBox = document.getElementById('guqinStrings');
    const stringEntries = [];
    this._guqinEntries = stringEntries;
    this._guqinLastAt = new Map();

    GUQIN_STRINGS.forEach((st) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'qin-string-row';
      row.dataset.stringIdx = String(st.idx);
      row.innerHTML = `<span class="qin-string-label">${st.name}</span><span class="qin-wire" aria-hidden="true"></span>`;
      const entry = { idx: st.idx, row, wire: row.querySelector('.qin-wire'), timer: null };
      stringEntries.push(entry);
      row.addEventListener('click', (event) => {
        if (event.detail === 0) this._playGuqinString(st.idx, { velocity: 0.95 });
      });
      qinBox.appendChild(row);
    });

    this._triggerGuqinString = (entry, opts = {}) => this._playGuqinString(entry.idx, opts);

    const nearestIndex = (clientY) => {
      let best = -1;
      let bestD = Infinity;
      stringEntries.forEach((e) => {
        const r = e.row.getBoundingClientRect();
        const d = Math.abs(clientY - (r.top + r.height / 2));
        if (d < bestD) { bestD = d; best = e.idx; }
      });
      return bestD <= 30 ? best : -1;
    };

    // 扫弦：沿轨迹插值逐弦触发，快速上下扫不会跳过中间任何一弦
    const strumBetween = (fromY, toY, clientX) => {
      const dist = Math.abs(toY - fromY);
      if (dist < 4) return;
      const steps = Math.max(1, Math.round(dist / 5));
      const velocity = Math.min(1.2, Math.max(0.6, dist / 16));
      const fired = new Set();
      for (let k = 1; k <= steps; k++) {
        const y = fromY + ((toY - fromY) * k) / steps;
        const idx = nearestIndex(y);
        if (idx >= 0 && !fired.has(idx)) {
          fired.add(idx);
          this._playGuqinString(idx, { clientX, velocity });
        }
      }
    };

    let pointerDown = false;
    let lastY = 0;
    let startX = 0;
    let startIdx = -1;
    let tapAt = 0;
    let tapY = 0;

    qinBox.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointerDown = true;
      lastY = e.clientY;
      startX = e.clientX;
      startIdx = nearestIndex(e.clientY);
      const now = performance.now();
      const isDouble = now - tapAt < 280 && Math.abs(e.clientY - tapY) < 30;
      tapAt = now;
      tapY = e.clientY;
      if (startIdx >= 0) {
        this._playGuqinString(startIdx, { clientX: e.clientX, velocity: 0.95, harmonic: isDouble });
        if (isDouble) tapAt = 0;
      }
      try { qinBox.setPointerCapture(e.pointerId); } catch {}
    }, { passive: true });

    qinBox.addEventListener('pointermove', (e) => {
      if (!pointerDown) return;
      const dy = e.clientY - lastY;
      const dx = e.clientX - startX;

      // 走手：同一弦上横向拖动，音高随之滑走
      if (startIdx >= 0 && Math.abs(dx) > 16 && Math.abs(dy) < 18) {
        const voice = this._guqinVoice;
        if (voice && zenAudio.ctx) {
          const semis = Math.max(-3, Math.min(3, dx / 70));
          const rate = Math.pow(2, semis / 12) * (this._guqinVoiceBase || 1);
          try { voice.playbackRate.setTargetAtTime(rate, zenAudio.ctx.currentTime, 0.02); } catch {}
        }
        return;
      }

      if (Math.abs(dy) >= 5) {
        strumBetween(lastY, e.clientY, e.clientX);
        lastY = e.clientY;
      }
    }, { passive: true });

    const endPointer = () => {
      pointerDown = false;
      startIdx = -1;
      this._guqinVoice = null;
    };
    qinBox.addEventListener('pointerup', endPointer);
    qinBox.addEventListener('pointercancel', endPointer);

    document.getElementById('hutGoChantBtn').addEventListener('click', () => {
      const point = this.state.readingPoint;
      this.goToRealm(4, async () => {
        if (point && await this._ensureLotusSutraLoaded() && this.realmIdx === 4) {
          this._selectChantChapter(point.pinNo, point.sentenceIndex);
          this.sentences[this.activeSentIdx]?.el.focus({ preventScroll: true });
        }
      });
    });

    document.getElementById('hutGoCopyBtn').addEventListener('click', () => this._openCopyDraft());
    document.getElementById('collectionStartCopyBtn').addEventListener('click', () => {
      this._closeModal('collectionModal');
      this._openCopyDraft();
    });

    document.getElementById('openCollectionBtn').addEventListener('click', () => {
      this._renderCollection();
      this._openModal('collectionModal');
    });

    document.getElementById('hutDepartBtn').addEventListener('click', () => {
      zenAudio.playSingingBowl(216, 4.2);
      this._showEpilogue?.();
    });
  }

  /* ========================================================================
     第二阶段深度静修：注音白话 · 古琴跟弹 · 每日定课莲花历 · 108佛珠 · 功德回向
     ======================================================================== */
  _initPhase2Features() {
    this._initSutraStudyTools();
    this._initGuqinScoreTools();
    this._initDailyPracticeModal();
    this._initMalaModal();
    this._initDedicationModal();
    this.theaters = initSanctuaryTheaters(this);

    // 侧边抽屉与苍松崖舍快捷入口
    const bindNavOpen = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', () => {
        this._setNavDrawerOpen?.(false);
        fn();
      });
    };
    bindNavOpen('drawerDailyBtn', () => this._openDailyPracticeModal());
    bindNavOpen('drawerMalaBtn', () => this._openMalaModal());
    bindNavOpen('drawerDedicationBtn', () => this._openDedicationModal('日常静修'));
  }

  // ---------- 1. 诵经堂：生僻字注音 & 白话义解 ----------
  _initSutraStudyTools() {
    const pinyinBtn = document.getElementById('toggleSutraPinyinBtn');
    const vernacularBtn = document.getElementById('toggleSutraVernacularBtn');

    if (pinyinBtn) {
      pinyinBtn.addEventListener('click', () => {
        this.showSutraPinyin = !this.showSutraPinyin;
        pinyinBtn.setAttribute('aria-pressed', String(this.showSutraPinyin));
        pinyinBtn.classList.toggle('is-active', this.showSutraPinyin);
        this.sentences.forEach((s) => {
          if (this.showSutraPinyin) {
            s.el.innerHTML = annotateSutraPinyin(s.displayText);
          } else {
            s.el.textContent = s.displayText;
          }
        });
        zenAudio.playWaterDrop();
        this.showToast(this.showSutraPinyin ? '已开启佛经生僻字与多音字注音' : '已关闭经文注音');
      });
    }

    if (vernacularBtn) {
      vernacularBtn.addEventListener('click', () => {
        this.showSutraVernacular = !this.showSutraVernacular;
        vernacularBtn.setAttribute('aria-pressed', String(this.showSutraVernacular));
        vernacularBtn.classList.toggle('is-active', this.showSutraVernacular);
        this._renderVernacularPanel();
        zenAudio.playWaterDrop();
      });
    }
  }

  _renderVernacularPanel() {
    const panel = document.getElementById('sutraVernacularPanel');
    if (!panel) return;
    if (!this.showSutraVernacular || !this.lotusSutra) {
      panel.hidden = true;
      return;
    }
    const ch = this.lotusSutra.chapters.find((c) => c.no === this.currentPinNo);
    const data = getChapterVernacular(ch, CHAPTER_SUMMARIES[this.currentPinNo]);
    if (!data) {
      panel.hidden = true;
      return;
    }
    panel.innerHTML = `
      <h4>${this._escape(data.title)}</h4>
      ${data.paragraphs.map((p) => `<p>${this._escape(p)}</p>`).join('')}
    `;
    panel.hidden = false;
  }

  // ---------- 2. 第七重七弦古琴：琴谱跟弹 & 自动伴禅 ----------
  _playGuqinString(idx, { clientX = null, velocity = 1, harmonic = false, bend = 1 } = {}) {
    const entry = this._guqinEntries?.[idx];
    if (!entry) return;
    const now = performance.now();
    const last = (this._guqinLastAt?.get(idx)) || 0;
    if (now - last < 48) return;
    this._guqinLastAt.set(idx, now);

    let position = 0.55;
    if (clientX !== null && entry.wire) {
      const r = entry.wire.getBoundingClientRect();
      if (r.width > 0) {
        position = Math.max(0.06, Math.min(0.94, (clientX - r.left) / r.width));
        entry.row.style.setProperty('--pluck-x', `${(position * 100).toFixed(1)}%`);
      }
    }

    this._guqinVoice = zenAudio.playGuqinNote(idx, { velocity, position, harmonic, bend });
    this._guqinVoiceBase = harmonic ? 2 : 1;
    vibrate(8);

    clearTimeout(entry.timer);
    entry.row.classList.remove('plucked');
    void entry.row.offsetWidth;
    entry.row.classList.add('plucked');
    entry.timer = setTimeout(() => entry.row.classList.remove('plucked'), 480);

    if (!this.guqinAutoPlaying) this._handleGuqinManualPluck(idx);
  }

  // 按谱面指法发音：散音 / 按音 / 泛音 / 撮 / 拂
  _guqinPlayNote(note) {
    if (!note) return;
    const type = note.t || 'san';
    const vel = note.vel || 1;
    if (type === 'cuo' && note.s2 >= 0) {
      this._playGuqinString(note.s, { velocity: vel });
      setTimeout(() => this._playGuqinString(note.s2, { velocity: vel * 0.86 }), 16);
      return;
    }
    if (type === 'fu' && note.s2 >= 0) {
      const from = Math.min(note.s, note.s2);
      const to = Math.max(note.s, note.s2);
      for (let i = from; i <= to; i++) {
        const k = i - from;
        setTimeout(() => this._playGuqinString(i, { velocity: 0.68 + k * 0.07 }), k * 54);
      }
      return;
    }
    this._playGuqinString(note.s, { velocity: vel, harmonic: type === 'fan', bend: note.bend || 1 });
  }


  _initGuqinScoreTools() {
    const sel = document.getElementById('guqinScoreSelect');
    const autoBtn = document.getElementById('guqinAutoPlayBtn');
    if (!sel || !autoBtn) return;

    sel.innerHTML = GUQIN_SCORES
      .map((sc) => `<option value="${sc.id}">${sc.name}</option>`)
      .join('');

    sel.addEventListener('change', () => {
      this._stopGuqinAutoPlay();
      this.guqinScoreId = sel.value;
      this.guqinStepIdx = 0;
      this._updateGuqinGuideUI();
      zenAudio.playWaterDrop();
    });

    autoBtn.addEventListener('click', () => {
      if (this.guqinAutoPlaying) {
        this._stopGuqinAutoPlay();
      } else {
        if (this.guqinScoreId === 'free') {
          this.guqinScoreId = GUQIN_SCORES[1].id;
          sel.value = this.guqinScoreId;
          this.guqinStepIdx = 0;
        }
        this._startGuqinAutoPlay();
      }
    });

    this._updateGuqinGuideUI();
  }

  _getActiveGuqinScore() {
    return GUQIN_SCORES.find((s) => s.id === this.guqinScoreId) || GUQIN_SCORES[0];
  }

  _updateGuqinGuideUI() {
    const hint = document.getElementById('guqinGuideHint');
    const score = this._getActiveGuqinScore();
    const entries = this._guqinEntries || [];
    entries.forEach((e) => e.row.classList.remove('guide-next'));

    if (!score || !score.notes.length) {
      if (hint) hint.textContent = '轻拨或滑过琴弦听云海松风 · 选择琴谱可亮弦跟弹';
      return;
    }
    const notes = score.notes;
    const step = this.guqinStepIdx % notes.length;
    const note = notes[step];
    const target = entries[note.s];
    if (target) target.row.classList.add('guide-next');

    const techLabel = { san: '散音', an: '按音', fan: '泛音', cuo: '撮（双弦）', fu: '拂（连扫）' }[note.t || 'san'];
    const stringName = GUQIN_STRINGS[note.s]?.name || `第${note.s + 1}弦`;
    const next = notes[(step + 1) % notes.length];
    const nextName = next ? (GUQIN_STRINGS[next.s]?.name || `第${next.s + 1}弦`) : '';

    if (hint) {
      hint.textContent = this.guqinAutoPlaying
        ? `自动抚琴中 · ${score.name}（${step + 1}/${notes.length}）`
        : `第 ${step + 1}/${notes.length} 音 · ${techLabel} · 轻拨「${stringName}」${nextName ? ` · 随后「${nextName}」` : ''}`;
    }
  }

  _handleGuqinManualPluck(stringIdx) {
    const score = this._getActiveGuqinScore();
    if (!score || !score.notes.length) return;
    const notes = score.notes;
    const note = notes[this.guqinStepIdx % notes.length];
    if (!note) return;

    const accept = [note.s];
    if (note.s2 >= 0) {
      if (note.t === 'fu') {
        const from = Math.min(note.s, note.s2);
        const to = Math.max(note.s, note.s2);
        for (let i = from; i <= to; i++) accept.push(i);
      } else {
        accept.push(note.s2);
      }
    }

    if (!accept.includes(stringIdx)) {
      zenAudio.playGuqinMute();
      const hint = document.getElementById('guqinGuideHint');
      if (hint) {
        hint.classList.remove('nudge');
        void hint.offsetWidth;
        hint.classList.add('nudge');
      }
      return;
    }

    this.guqinStepIdx += 1;
    if (this.guqinStepIdx >= notes.length) {
      this.guqinStepIdx = 0;
      zenAudio.playLotusChime(true);
      this.showToast(`${score.name} 一曲清音圆满`);
    }
    this._updateGuqinGuideUI();
  }

  _startGuqinAutoPlay() {
    this._stopGuqinAutoPlay();
    this.guqinAutoPlaying = true;
    const autoBtn = document.getElementById('guqinAutoPlayBtn');
    if (autoBtn) {
      autoBtn.textContent = '暂停抚琴';
      autoBtn.setAttribute('aria-pressed', 'true');
      autoBtn.classList.add('is-active');
    }

    const score = this._getActiveGuqinScore();
    if (!score || !score.notes.length) {
      this._stopGuqinAutoPlay();
      return;
    }

    const playNext = () => {
      if (!this.guqinAutoPlaying) return;
      const active = this._getActiveGuqinScore();
      const list = active.notes;
      const note = list[this.guqinStepIdx % list.length];
      this._guqinPlayNote(note);
      this._updateGuqinGuideUI();
      this.guqinStepIdx = (this.guqinStepIdx + 1) % list.length;
      // 轻微伸缩速度与随机的呼吸感，听来更像人在弹
      const rubato = 0.93 + Math.random() * 0.14;
      this._guqinAutoTimer = setTimeout(playNext, Math.max(320, note.ms * rubato));
    };

    playNext();
  }

  _stopGuqinAutoPlay() {
    this.guqinAutoPlaying = false;
    clearTimeout(this._guqinAutoTimer);
    this._guqinAutoTimer = null;
    const autoBtn = document.getElementById('guqinAutoPlayBtn');
    if (autoBtn) {
      autoBtn.textContent = '自动抚琴';
      autoBtn.setAttribute('aria-pressed', 'false');
      autoBtn.classList.remove('is-active');
    }
    this._updateGuqinGuideUI();
  }

  // ---------- 3. 每日早晚定课与莲花日历 ----------
  _todayKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  _markDailyTask(key) {
    const today = this._todayKey();
    if (!this.state.dailyLogs || typeof this.state.dailyLogs !== 'object') {
      this.state.dailyLogs = {};
    }
    const prevLog = this.state.dailyLogs[today] || {};
    const prevCount = Object.values(prevLog).filter(Boolean).length;
    if (prevLog[key]) return;
    this.state.dailyLogs[today] = { ...prevLog, [key]: true };
    const nextCount = Object.values(this.state.dailyLogs[today]).filter(Boolean).length;
    saveState(this.state);
    if (prevCount < 2 && nextCount >= 2) {
      setTimeout(() => {
        zenAudio.playLotusChime(true);
        this.showToast('今日定课已圆满，莲花日历为您绽放金莲');
      }, 450);
    }
  }

  _calcDailyStats() {
    const logs = this.state.dailyLogs || {};
    const isBloomed = (key) => Object.values(logs[key] || {}).filter(Boolean).length >= 2;
    const today = new Date();
    const todayKey = this._todayKey(today);
    const todayCount = Object.values(logs[todayKey] || {}).filter(Boolean).length;

    // 计算连续静修天数
    let streak = 0;
    const cursor = new Date(today);
    if (!isBloomed(todayKey)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (streak < 365) {
      const k = this._todayKey(cursor);
      if (!isBloomed(k)) break;
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    // 计算本月绽放天数
    const ymPrefix = todayKey.slice(0, 7);
    let monthCount = 0;
    Object.keys(logs).forEach((k) => {
      if (k.startsWith(ymPrefix) && isBloomed(k)) monthCount += 1;
    });

    return { todayKey, todayCount, streak, monthCount, isBloomed };
  }

  _initDailyPracticeModal() {
    document.querySelectorAll('[data-daily-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.dailyTab = tab.dataset.dailyTab;
        this._renderDailyPracticeModal();
        zenAudio.playWaterDrop();
      });
    });

    const dedBtn = document.getElementById('dailyToDedicationBtn');
    if (dedBtn) {
      dedBtn.addEventListener('click', () => {
        this._closeModal('dailyPracticeModal');
        this._openDedicationModal(this.dailyTab === 'morning' ? '晨钟早课' : '暮鼓晚课');
      });
    }
  }

  _openDailyPracticeModal() {
    this._renderDailyPracticeModal();
    this._openModal('dailyPracticeModal');
  }

  _renderDailyPracticeModal() {
    const { todayKey, todayCount, streak, monthCount, isBloomed } = this._calcDailyStats();
    const todayLog = this.state.dailyLogs?.[todayKey] || {};

    document.getElementById('dailyStreakCount').textContent = `${streak} 天`;
    document.getElementById('dailyMonthCount').textContent = `${monthCount} 天`;
    document.getElementById('dailyTodayProgress').textContent = `${todayCount} 项`;
    document.getElementById('dailyTodayStatus').textContent = todayCount >= 2
      ? '今日已完成 · 金莲已绽放'
      : '今日已完成 · 满 2 项绽放金莲';

    document.querySelectorAll('[data-daily-tab]').forEach((tab) => {
      const active = tab.dataset.dailyTab === this.dailyTab;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    const session = DAILY_PRACTICE_SESSIONS[this.dailyTab] || DAILY_PRACTICE_SESSIONS.morning;
    document.getElementById('dailySessionSub').textContent = session.subtitle;

    const listEl = document.getElementById('dailyTaskList');
    listEl.innerHTML = '';
    session.tasks.forEach((task) => {
      const done = Boolean(todayLog[task.key]);
      const row = document.createElement('div');
      row.className = `daily-task-row ${done ? 'done' : ''}`;
      row.innerHTML = `
        <div class="daily-task-info">
          <strong>${done ? '✓ ' : ''}${task.title}</strong>
          <small>${task.desc}</small>
        </div>
        <button class="daily-task-badge" type="button">${done ? '已圆满' : '前往静修'}</button>
      `;
      const btn = row.querySelector('.daily-task-badge');
      btn.disabled = done;
      if (!done) {
        btn.addEventListener('click', () => {
          this._closeModal('dailyPracticeModal');
          if (task.action === 'mala') {
            this._openMalaModal();
          } else if (typeof task.realmIdx === 'number') {
            this.goToRealm(task.realmIdx);
          }
        });
      }
      listEl.appendChild(row);
    });

    // 渲染当月莲花日历
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    document.getElementById('dailyCalendarMonth').textContent = `${year}年${month + 1}月 · 莲花修行历`;
    const grid = document.getElementById('dailyCalendarGrid');
    grid.innerHTML = '';
    ['日', '一', '二', '三', '四', '五', '六'].forEach((w) => {
      const el = document.createElement('div');
      el.className = 'cal-weekday';
      el.textContent = w;
      grid.appendChild(el);
    });

    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let i = 0; i < firstWeekday; i++) {
      grid.appendChild(document.createElement('div'));
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const bloomed = isBloomed(key);
      const cell = document.createElement('div');
      cell.className = `cal-day ${key === todayKey ? 'today' : ''} ${bloomed ? 'bloomed' : ''}`;
      cell.innerHTML = bloomed
        ? `<span class="cal-lotus" aria-hidden="true">🪷</span><span>${day}</span>`
        : `<span>${day}</span>`;
      grid.appendChild(cell);
    }
  }

  // ---------- 4. 108 颗电子佛珠拨珠计数 ----------
  _initMalaModal() {
    const mantraBar = document.getElementById('malaMantraBar');
    const materialRow = document.getElementById('malaMaterialRow');
    const stage = document.getElementById('malaStage');
    const resetBtn = document.getElementById('malaResetRoundBtn');
    const dedBtn = document.getElementById('malaDedicateBtn');
    if (!stage) return;

    MALA_MANTRAS.forEach((m) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `tag-chip ${m.id === this.malaMantraId ? 'active' : ''}`;
      chip.textContent = m.text.replace(/\s+/g, '');
      chip.addEventListener('click', () => {
        this.malaMantraId = m.id;
        mantraBar.querySelectorAll('.tag-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        this._renderMalaUI();
        zenAudio.playWaterDrop();
      });
      mantraBar.appendChild(chip);
    });

    MALA_MATERIALS.forEach((mat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mala-material-btn ${mat.id === this.malaMaterialId ? 'active' : ''}`;
      btn.textContent = mat.name;
      btn.addEventListener('click', () => {
        this.malaMaterialId = mat.id;
        materialRow.querySelectorAll('.mala-material-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this._renderMalaUI();
        zenAudio.playBeadClick(false, this.malaMaterialId);
      });
      materialRow.appendChild(btn);
    });

    let swipeStartY = null;
    stage.addEventListener('pointerdown', (e) => {
      swipeStartY = e.clientY;
    });
    stage.addEventListener('pointerup', (e) => {
      if (swipeStartY === null) return;
      const dy = swipeStartY - e.clientY;
      swipeStartY = null;
      if (dy > -18) {
        this._advanceMalaBead();
      }
    });
    stage.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') {
        e.preventDefault();
        this._advanceMalaBead();
      }
    });

    resetBtn?.addEventListener('click', () => {
      this.malaRoundCount = 0;
      stage.classList.remove('round-complete');
      this._renderMalaUI();
      zenAudio.playWaterDrop();
    });

    dedBtn?.addEventListener('click', () => {
      this._closeModal('malaModal');
      this._openDedicationModal('108颗佛珠念佛静修');
    });

    window.addEventListener('resize', () => {
      if (document.getElementById('malaModal')?.classList.contains('open')) this._paintMalaScene(0);
    });

    this._renderMalaUI();
  }

  _openMalaModal() {
    this._renderMalaUI();
    this._openModal('malaModal');
    setTimeout(() => {
      document.getElementById('malaStage')?.focus({ preventScroll: true });
      this._paintMalaScene(0);
    }, 90);
  }

  _advanceMalaBead() {
    const stage = document.getElementById('malaStage');
    if (this.malaRoundCount >= 108) {
      this.malaRoundCount = 0;
      stage?.classList.remove('round-complete');
    }
    this.malaRoundCount += 1;
    this.state.stats.malaBeads = (this.state.stats.malaBeads || 0) + 1;

    const isRoundDone = this.malaRoundCount === 108;
    if (isRoundDone) {
      this.state.stats.malaRounds = (this.state.stats.malaRounds || 0) + 1;
      this._markDailyTask('mala');
      zenAudio.playBeadClick(true, this.malaMaterialId);
      setTimeout(() => zenAudio.playSingingBowl(256, 4.8), 120);
      vibrate([30, 50, 30]);
      stage?.classList.add('round-complete');
      this.showToast('善哉！108 颗佛珠圆满一圈，可合十功德回向');
    } else {
      zenAudio.playBeadClick(false, this.malaMaterialId);
      vibrate(8);
      if (this.malaRoundCount >= 9) {
        this._markDailyTask('mala');
      }
    }

    saveState(this.state);
    this._renderMalaUI();
    this._animateMalaAdvance();
  }

  // ---------- 108 颗佛珠：写实笔触绘制（木纹 / 石纹 / 穿绳 / 三通 / 流苏） ----------
  _malaPalette() {
    const mat = MALA_MATERIALS.find((m) => m.id === this.malaMaterialId) || MALA_MATERIALS[0];
    return { ...mat.scene, grain: mat.grain };
  }

  _seedRandom(seed) {
    let s = (seed * 9301 + 49297) % 233280;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  _paintMalaBead(ctx, x, y, r, pal, seed, { active = false, guru = false } = {}) {
    const rnd = this._seedRandom(seed + (guru ? 977 : 0));
    const lx = x - r * 0.34;
    const ly = y - r * 0.4;

    // 落影
    ctx.save();
    ctx.translate(x, y + r * 0.94);
    ctx.scale(1, 0.32);
    const sh = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.05);
    sh.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
    sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 球体主光
    const body = ctx.createRadialGradient(lx, ly, r * 0.06, x, y, r * 1.16);
    body.addColorStop(0, pal.light);
    body.addColorStop(0.36, pal.mid);
    body.addColorStop(0.78, pal.dark);
    body.addColorStop(1, pal.grain === 'stone' ? pal.dark : '#0b0805');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // 纹理（裁进球体，每颗按自身角度旋转，避免整串年轮平行）
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.995, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(((rnd() - 0.5) * 1.15) + (seed % 7) * 0.03);
    ctx.translate(-x, -y);

    if (pal.grain === 'stone') {
      // 石/玉：极淡的云絮 + 细石脉，不能出现脏灰斑
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 22; i++) {
        const px = x + (rnd() - 0.5) * r * 1.85;
        const py = y + (rnd() - 0.5) * r * 1.85;
        const pr = r * (0.12 + rnd() * 0.22);
        const blot = ctx.createRadialGradient(px, py, 0, px, py, pr);
        blot.addColorStop(0, rnd() > 0.55 ? pal.grainA : pal.grainB);
        blot.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = blot;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 7; i++) {
        const sy = y + (rnd() - 0.5) * r * 1.7;
        const amp = r * (0.05 + rnd() * 0.1);
        ctx.strokeStyle = pal.grainB;
        ctx.globalAlpha = 0.14 + rnd() * 0.16;
        ctx.lineWidth = 0.5 + rnd() * 0.5;
        ctx.beginPath();
        for (let t = -1; t <= 1; t += 0.08) {
          const px = x + t * r * 1.02;
          const py = sy + Math.sin(t * 4.2 + i) * amp;
          if (t === -1) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      // 木纹：细密年轮 + 两三道宽色带 + 棕眼
      const rings = 18 + Math.floor(rnd() * 8);
      for (let i = 0; i < rings; i++) {
        const off = (i / rings - 0.5) * r * 1.85;
        const wobble = (rnd() - 0.5) * r * 0.34;
        ctx.strokeStyle = i % 5 === 0 ? pal.grainB : pal.grainA;
        ctx.globalAlpha = 0.16 + rnd() * 0.22;
        ctx.lineWidth = 0.4 + rnd() * 0.55;
        ctx.beginPath();
        for (let t = -1; t <= 1; t += 0.1) {
          const px = x + t * r * 1.05;
          const py = y + off + Math.sin(t * 3.1 + rnd() * 0.16) * r * 0.1 + wobble * Math.abs(t * t);
          if (t === -1) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 34; i++) {
        const px = x + (rnd() - 0.5) * r * 1.9;
        const py = y + (rnd() - 0.5) * r * 1.9;
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(20, 10, 4, 0.18)' : 'rgba(255, 232, 190, 0.1)';
        ctx.beginPath();
        ctx.ellipse(px, py, r * (0.012 + rnd() * 0.02), r * (0.03 + rnd() * 0.05), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 边缘环境遮蔽（压低，别把珠子压成金属球）
    const ao = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.02);
    ao.addColorStop(0, 'rgba(0, 0, 0, 0)');
    ao.addColorStop(0.88, 'rgba(0, 0, 0, 0.18)');
    ao.addColorStop(1, 'rgba(0, 0, 0, 0.44)');
    ctx.fillStyle = ao;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.995, 0, Math.PI * 2);
    ctx.fill();

    // 轮廓反光
    const rim = ctx.createLinearGradient(x - r, y - r, x + r * 0.7, y + r);
    rim.addColorStop(0, `rgba(255, 238, 202, ${0.22 + pal.sheen * 0.24})`);
    rim.addColorStop(0.45, 'rgba(255, 238, 202, 0.04)');
    rim.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.975, 0, Math.PI * 2);
    ctx.stroke();

    // 高光（小而柔，木珠不该像玻璃）
    const spec = ctx.createRadialGradient(lx, ly, 0, lx, ly, r * 0.34);
    spec.addColorStop(0, `rgba(255, 250, 236, ${0.28 + pal.sheen * 0.42})`);
    spec.addColorStop(0.6, `rgba(255, 246, 224, ${0.06 + pal.sheen * 0.10})`);
    spec.addColorStop(1, 'rgba(255, 246, 224, 0)');
    ctx.fillStyle = spec;
    ctx.beginPath();
    ctx.arc(lx, ly, r * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // 底部环境反光（桌面暖光的回弹）
    const bounce = ctx.createRadialGradient(x + r * 0.22, y + r * 0.62, 0, x + r * 0.22, y + r * 0.62, r * 0.8);
    bounce.addColorStop(0, 'rgba(255, 196, 126, 0.16)');
    bounce.addColorStop(1, 'rgba(255, 196, 126, 0)');
    ctx.fillStyle = bounce;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.98, 0, Math.PI * 2);
    ctx.fill();

    // 穿绳孔（顶部）
    const holeW = r * 0.19;
    const holeH = r * 0.11;
    const holeY = y - r * 0.84;
    ctx.fillStyle = 'rgba(8, 5, 2, 0.92)';
    ctx.beginPath();
    ctx.ellipse(x, holeY, holeW, holeH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 238, 205, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(x, holeY - holeH * 0.45, holeW * 0.96, holeH * 0.7, 0, Math.PI * 0.1, Math.PI * 1.15);
    ctx.stroke();

    if (active) {
      const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.7);
      glow.addColorStop(0, 'rgba(255, 214, 140, 0.22)');
      glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _paintMalaCord(ctx, x, y0, y1, pal) {
    ctx.strokeStyle = pal.cord;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.18)';
    ctx.lineWidth = 1;
    for (let y = y0; y < y1; y += 4.2) {
      ctx.beginPath();
      ctx.moveTo(x - 1.5, y);
      ctx.lineTo(x + 1.5, y + 2.4);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    for (let y = y0 + 2.1; y < y1; y += 4.2) {
      ctx.beginPath();
      ctx.moveTo(x + 1.5, y);
      ctx.lineTo(x - 1.5, y + 2.4);
      ctx.stroke();
    }
  }

  _paintMalaTassel(ctx, x, yTop, r, pal) {
    // 佛头（三通）：与珠子同一套光影，略扁，下接金线
    this._paintMalaBead(ctx, x, yTop, r, pal, 7, { guru: true });
    const collarY = yTop + r * 0.9;
    ctx.strokeStyle = 'rgba(232, 196, 128, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.42, collarY);
    ctx.quadraticCurveTo(x, collarY + r * 0.16, x + r * 0.42, collarY);
    ctx.stroke();

    // 束口
    const knotY = collarY + r * 0.2;
    ctx.fillStyle = pal.knot;
    ctx.beginPath();
    ctx.ellipse(x, knotY, r * 0.3, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 缠线颈箍
    ctx.fillStyle = 'rgba(226, 190, 126, 0.9)';
    ctx.beginPath();
    ctx.ellipse(x, knotY + r * 0.1, r * 0.24, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 88, 44, 0.5)';
    ctx.lineWidth = 0.7;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * r * 0.1, knotY);
      ctx.lineTo(x + i * r * 0.1, knotY + r * 0.2);
      ctx.stroke();
    }

    // 流苏丝线
    const len = r * 1.7;
    for (let i = 0; i < 27; i++) {
      const spread = i / 26 - 0.5;
      const sway = spread * r * 0.78;
      ctx.strokeStyle = i % 2 === 0 ? pal.tassel : 'rgba(255, 246, 226, 0.2)';
      ctx.globalAlpha = 0.42 + (i % 4) * 0.13;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(x + spread * r * 0.42, knotY + r * 0.18);
      ctx.quadraticCurveTo(x + sway * 0.5, knotY + len * 0.6, x + sway, knotY + len * (0.88 + (i % 5) * 0.028));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  _paintMalaScene(shift = 0) {
    const canvas = document.getElementById('malaStringCanvas');
    const track = document.getElementById('malaStringTrack');
    if (!canvas || !track) return;
    const w = track.clientWidth;
    const h = track.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const pal = this._malaPalette();
    const cx = w * 0.5;
    const spacing = Math.min(h * 0.146, 35);
    const baseR = Math.min(spacing * 0.47, 17.5);
    const centerY = h * 0.335;
    const ornamentY = centerY + spacing * 2 + baseR * 1.9;

    // 案前暖光（把珠串托起来，避免大片空暗）
    const lamp = ctx.createRadialGradient(cx, centerY + spacing * 1.1, 0, cx, centerY + spacing * 1.1, Math.max(w * 0.42, h * 0.62));
    lamp.addColorStop(0, 'rgba(255, 205, 140, 0.14)');
    lamp.addColorStop(0.5, 'rgba(255, 190, 120, 0.05)');
    lamp.addColorStop(1, 'rgba(255, 190, 120, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, w, h);

    // 案面落影
    ctx.save();
    ctx.translate(cx, h * 0.93);
    ctx.scale(1, 0.22);
    const floor = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.3);
    floor.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    floor.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floor;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this._paintMalaCord(ctx, cx, 0, ornamentY, pal);

    const order = [-2, 2, -1, 1, 0];
    order.forEach((offset) => {
      const idx = (this.malaRoundCount + offset + 108) % 108;
      const isGuru = idx === 0;
      const y = centerY + offset * spacing + shift;
      const wobble = Math.sin((offset + this.malaRoundCount) * 0.55) * baseR * 0.45;
      const r = isGuru ? baseR * 1.16 : baseR * (offset === 0 ? 1.07 : (0.96 + (idx % 5) * 0.016));
      const depth = Math.abs(offset) === 2 ? 0.7 : (Math.abs(offset) === 1 ? 0.88 : 1);
      if (y + r < -4 || y - r > h + 4) return;
      ctx.save();
      ctx.globalAlpha = depth;
      this._paintMalaBead(ctx, cx + wobble, y, r, pal, idx, { active: offset === 0, guru: isGuru });
      ctx.restore();
    });

    this._paintMalaTassel(ctx, cx, ornamentY, baseR * 1.34, pal);
  }

  _animateMalaAdvance() {
    const track = document.getElementById('malaStringTrack');
    if (!track || !track.clientHeight) {
      this._paintMalaScene(0);
      return;
    }
    const spacing = Math.min(track.clientHeight * 0.186, 44);
    const started = performance.now();
    const duration = 200;
    const step = (now) => {
      const p = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      this._paintMalaScene(spacing * (1 - eased));
      if (p < 1) requestAnimationFrame(step);
      else this._paintMalaScene(0);
    };
    requestAnimationFrame(step);
  }

  _renderMalaUI() {
    const mantra = MALA_MANTRAS.find((m) => m.id === this.malaMantraId) || MALA_MANTRAS[0];
    const mat = MALA_MATERIALS.find((m) => m.id === this.malaMaterialId) || MALA_MATERIALS[0];
    document.getElementById('malaMantraText').textContent = mantra.text;
    document.getElementById('malaMantraHint').textContent =
      this.malaRoundCount === 108 ? '一圈圆满 · 功德无量' : mantra.hint;
    document.getElementById('malaRoundCount').textContent = String(this.malaRoundCount);
    document.getElementById('malaTotalRounds').textContent = String(this.state.stats.malaRounds || 0);
    document.getElementById('malaTotalBeads').textContent = String(this.state.stats.malaBeads || 0);

    this._paintMalaScene(0);
  }

  // ---------- 5. 至诚功德回向仪式 ----------
  _initDedicationModal() {
    const tagsEl = document.getElementById('dedicationTargetTags');
    const previewEl = document.getElementById('dedicationPreviewLine');
    const selfInput = document.getElementById('dedicationSelfInput');
    const selfWrap = selfInput?.closest('.dedication-self-wrap');
    const selfCount = document.getElementById('dedicationSelfCount');
    const confirmBtn = document.getElementById('confirmDedicationBtn');
    if (!tagsEl || !confirmBtn) return;

    // 回向文只出一句：选一个词条，或自己写一句；两者择一，不并列、不叠加附言。
    const dedicationLine = (target) => `愿以此功德，回向${target}。`;
    const currentTarget = () => {
      const first = Array.from(this.dedicationTargets)[0];
      return first || DEDICATION_TARGETS[0];
    };
    const customText = () => (selfInput?.value || '').trim().replace(/[。，、；]+$/, '');
    const normalizeSelf = (text) => {
      if (!text) return '';
      const clean = text.trim().replace(/[。，、；!！]+$/, '');
      // 已经写成回向句的，原样保留；只写心愿的，补上回向前缀，保证仍然只有一句。
      if (clean.includes('回向')) return `${clean}。`;
      return `愿以此功德，回向${clean.replace(/^愿/, '').trim()}。`;
    };
    const currentLine = () => (customText() ? normalizeSelf(customText()) : dedicationLine(currentTarget()));
    const updatePreview = () => {
      if (!previewEl) return;
      const line = currentLine();
      if (previewEl.textContent !== line) {
        previewEl.textContent = line;
        previewEl.classList.remove('ink-in');
        void previewEl.offsetWidth;
        previewEl.classList.add('ink-in');
      }
      previewEl.classList.toggle('is-long', line.length > 13);
      this._fitOneLine(previewEl, window.matchMedia('(max-width: 640px)').matches ? 20 : 24, 13);
      if (selfWrap) selfWrap.classList.toggle('has-text', customText().length > 0);
    };
    this._updateDedicationPreview = updatePreview;

    // 单选：点选即替换，永远只保留一个词条；自书优先于词条。
    const chips = DEDICATION_TARGETS.map((target) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'tag-chip';
      chip.textContent = target;
      chip.dataset.target = target;
      chip.addEventListener('click', () => {
        this.dedicationTargets = new Set([target]);
        if (selfInput) selfInput.value = '';
        chips.forEach((c) => c.classList.toggle('active', c.dataset.target === target));
        updatePreview();
        zenAudio.playWaterDrop();
      });
      tagsEl.appendChild(chip);
      return chip;
    });
    chips.forEach((c) => c.classList.toggle('active', c.dataset.target === currentTarget()));

    // 自书一句：写入后词条退选，宣纸上即时改为自己写的这一句。
    const syncCount = () => {
      const n = (selfInput?.value || '').length;
      if (selfCount) selfCount.textContent = `${n} / 22`;
      if (selfWrap) selfWrap.classList.toggle('is-full', n >= 30);
    };
    selfInput?.addEventListener('input', () => {
      const has = customText().length > 0;
      chips.forEach((c) => c.classList.toggle('active', !has && c.dataset.target === currentTarget()));
      syncCount();
      updatePreview();
    });
    // 回车即合十回向，不必再去点按钮
    selfInput?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      // 别让这次回车继续冒泡到「按任意键收起蒙版」的监听
      event.stopPropagation();
      confirmBtn.click();
    });

    // 回向圆满蒙版：归档成功后以毛笔手写体呈现整段回向文，点击/按键收起。
    const dedicationVeil = document.getElementById('dedicationVeil');
    const veilVerse = document.getElementById('dedicationVeilVerse');
    const veilTarget = document.getElementById('dedicationVeilTarget');
    let veilTimer = null;
    let veilEpilogueTimer = null;
    const hideDedicationVeil = (withEpilogue = true) => {
      if (!dedicationVeil) return;
      clearTimeout(veilTimer);
      dedicationVeil.classList.remove('visible');
      dedicationVeil.setAttribute('aria-hidden', 'true');
      if (withEpilogue) {
        clearTimeout(veilEpilogueTimer);
        veilEpilogueTimer = setTimeout(() => this._showEpilogue?.(), 500);
      }
    };
    const showDedicationVeil = (line) => {
      if (!dedicationVeil) {
        setTimeout(() => this._showEpilogue?.(), 900);
        return;
      }
      clearTimeout(veilTimer);
      clearTimeout(veilEpilogueTimer);
      if (veilVerse) veilVerse.textContent = '';
      if (veilTarget) {
        veilTarget.textContent = line;
        this._fitOneLine(veilTarget, window.matchMedia('(max-width: 640px)').matches ? 23 : 36, 14);
      }
      dedicationVeil.classList.add('visible');
      dedicationVeil.setAttribute('aria-hidden', 'false');
      veilTimer = setTimeout(() => hideDedicationVeil(true), 6200);
    };
    dedicationVeil?.addEventListener('click', () => hideDedicationVeil(true));
    document.addEventListener('keydown', (event) => {
      if (['Escape', 'Enter', ' '].includes(event.key)
          && dedicationVeil?.classList.contains('visible')) {
        hideDedicationVeil(true);
      }
    });

    confirmBtn.addEventListener('click', () => {
      const custom = customText();
      const line = currentLine();
      const record = {
        id: `ded_${Date.now()}`,
        source: this.dedicationContextLabel,
        targets: custom ? [] : [currentTarget()],
        text: line,
        note: '',
        date: formatDate(),
      };
      this.state.dedications = Array.isArray(this.state.dedications) ? this.state.dedications : [];
      this.state.dedications.unshift(record);
      if (this.state.dedications.length > 40) this.state.dedications.pop();
      saveState(this.state);

      if (selfInput) selfInput.value = '';
      syncCount();
      updatePreview();
      this._closeModal('dedicationModal');
      zenAudio.playSingingBowl(240, 4.6);
      setTimeout(() => zenAudio.playSealStamp(), 240);
      vibrate([20, 40, 20]);
      this.showToast('已回向 · 功德入藏经匣');
      // 回向圆满：以毛笔手写蒙版呈现这一句回向文，收起后再安静呈现离境结语。
      showDedicationVeil(line);
    });

    updatePreview();
  }

  /* 单句排版：竖屏窄、字数多时自动收字号，保证一句只占一行 */
  _fitOneLine(el, maxPx, minPx = 12) {
    if (!el || !el.textContent.trim()) return;
    // 一句一行：先强制不断行，再按可用宽度逐步收字号；
    // 量字期间关掉字号过渡，否则 computed 值滞后会把字号一路收到底。
    const prevTransition = el.style.transition;
    el.style.transition = 'none';
    el.style.whiteSpace = 'nowrap';
    let size = maxPx;
    el.style.fontSize = `${size}px`;
    void el.offsetWidth;
    const fits = () => el.scrollWidth <= el.clientWidth + 1;
    let guard = 0;
    while (!fits() && size > minPx && guard < 90) {
      size -= 0.5;
      el.style.fontSize = `${size}px`;
      guard += 1;
    }
    el.dataset.fitSize = size;
    el.style.transition = prevTransition;
  }

  _openDedicationModal(contextLabel = '日常静修') {
    this.dedicationContextLabel = contextLabel;
    this._openModal('dedicationModal');
    // 弹窗显示后才有真实宽度，此时再做单行收字
    this._updateDedicationPreview?.();
  }

  _renderCollection() {
    const box = document.getElementById('collectionList');
    const copies = this.state.copies.map((c, idx) => ({ type: 'copy', copyIdx: idx, rec: c }));
    const oracles = this.state.oracles.map((o, idx) => ({ type: 'oracle', oracleIdx: idx, kind: `白描灵签 · ${o.title}`, text: o.verse, date: o.date }));
    const dedications = (this.state.dedications || []).map((d) => ({
      type: 'dedication',
      kind: `功德回向 · ${d.source || '日常静修'}`,
      text: d.text || `愿以此功德，回向${(d.targets || [])[0] || '一切众生'}。`,
      date: d.date,
    }));
    const total = copies.length + oracles.length + dedications.length;
    document.getElementById('collectionStartCopyBtn').hidden = total > 0;
    if (total === 0) {
      box.innerHTML = `<p class="collection-empty">藏经匣尚空。抄完一段并钤印，就能在这里找到经卷。</p>`;
      return;
    }
    const sealText = getSealText(this.state.user?.name);
    const hollow = this.state.user?.sealStyle === 'hollow' ? 'hollow' : '';

    // 手写经卷：缩略图回看 + 一键下载墨宝长图
    const copyHtml = copies
      .map(({ copyIdx, rec }) => {
        // 旧记录只有一句 verse，从中还原品名与正文，保证展示与下载同源同字
        const legacy = /^《(.+?)》手写卷[：:]\s*([\s\S]*)$/.exec(rec.verse || '');
        const title = rec.chapterTitle || (legacy ? legacy[1] : '妙法蓮華經');
        const body = rec.excerpt || (legacy ? legacy[2] : rec.verse || '');
        const note = rec.complete === true ? '全卷已毕' : rec.complete === false ? rec.progress || '抄写中' : '';
        return `
        <div class="collection-item collection-item--scroll">
          <div class="collection-scroll-body">
            ${rec.thumb
              ? `<img class="collection-scroll-thumb" src="${rec.thumb}" alt="手写经卷《${this._escape(title)}》" loading="lazy" decoding="async" />`
              : `<p class="collection-copy-text">${this._escape(body)}</p>`}
            <small class="collection-caption"><span class="cc-part">手写经卷 · 《${this._escape(title)}》</span><span class="cc-part">${this._escape(rec.date || '')}${note ? ` · ${this._escape(note)}` : ''}</span></small>
            <div class="collection-item-actions">
              <button class="collection-export-btn" type="button" data-export-copy="${copyIdx}">下载经卷长图</button>
            </div>
          </div>
          <div class="cinnabar-seal ${hollow}">${sealText}</div>
        </div>`;
      })
      .join('');

    const otherHtml = [...oracles, ...dedications]
      .map(
        (it) => `
        <div class="collection-item">
          <div>
            <p class="collection-plain-text ${it.type === 'dedication' ? 'is-li' : ''}">${this._escape(it.text)}</p>
            <small class="collection-caption">${this._escape(it.kind)} · ${this._escape(it.date || '')}</small>
            ${it.type === 'oracle' ? `<div class="collection-item-actions"><button class="collection-export-btn" type="button" data-export-oracle="${it.oracleIdx}">导出灵签长图</button></div>` : ''}
          </div>
          <div class="cinnabar-seal ${hollow}">${sealText}</div>
        </div>`
      )
      .join('');

    box.innerHTML = copyHtml + otherHtml;

    box.querySelectorAll('[data-export-copy]').forEach((btn) => {
      btn.addEventListener('click', () => this._exportCopyRecord(Number(btn.dataset.exportCopy)));
    });
    box.querySelectorAll('[data-export-oracle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slip = this.state.oracles[Number(btn.dataset.exportOracle)];
        if (slip) this._exportOraclePoster(slip);
      });
    });
  }

  _trapDialogTab(event, dialog) {
    if (event.key !== 'Tab') return;
    const controls = [...dialog.querySelectorAll('button, input, textarea, select, a[href], [tabindex="0"]')]
      .filter((control) => !control.disabled && control.getClientRects().length
        && getComputedStyle(control).visibility === 'visible');
    const first = controls[0] || dialog;
    const last = controls[controls.length - 1] || dialog;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog)) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  _initModals() {
    this.dialogTriggers = new WeakMap();
    document.querySelectorAll('[data-close]').forEach((button) => {
      if (!button.hasAttribute('aria-label')) button.setAttribute('aria-label', '关闭窗口');
      button.addEventListener('click', () => this._closeModal(button.dataset.close));
    });
    document.querySelectorAll('.modal-backdrop').forEach((dialog) => {
      dialog.inert = true;
      dialog.tabIndex = -1;
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      const title = dialog.querySelector('h3, .ritual-scene-footer strong');
      if (title) {
        if (!title.id) title.id = `${dialog.id}Title`;
        dialog.setAttribute('aria-labelledby', title.id);
      }
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) this._closeModal(dialog.id);
      });
      dialog.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          this._closeModal(dialog.id);
          return;
        }
        this._trapDialogTab(event, dialog);
      });
    });
  }

  _openModal(id) {
    const dialog = document.getElementById(id);
    if (dialog.classList.contains('open')) return;
    this.dialogTriggers.set(dialog, document.activeElement);
    dialog.inert = false;
    dialog.classList.add('open');
    const initialControl = dialog.querySelector('[data-close]') || dialog;
    initialControl.focus({ preventScroll: true });
    if (!dialog.contains(document.activeElement)) {
      requestAnimationFrame(() => {
        if (dialog.classList.contains('open') && !dialog.contains(document.activeElement)) {
          initialControl.focus({ preventScroll: true });
        }
      });
    }
  }

  _closeModal(id) {
    const dialog = document.getElementById(id);
    if (!dialog.classList.contains('open')) return;
    if (id === 'oracleModal') {
      clearInterval(this._oracleShakeTimer);
      this._oracleShakeTimer = null;
      this._oracleShaking = false;
    } else if (id === 'universalGateModal') {
      this.theaters?.stopTimers?.();
    }
    dialog.classList.remove('open');
    dialog.inert = true;
    const trigger = this.dialogTriggers.get(dialog);
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    this.dialogTriggers.delete(dialog);
  }

  _syncUserUI() {
    const u = this.state.user;
    const prog = getCultivationProgress(this._calcMeritScore());
    const rank = prog.current.title;

    if (typeof this._lastRankLevel === 'number' && prog.current.level > this._lastRankLevel) {
      this._lastRankLevel = prog.current.level;
      zenAudio.playLotusChime(true);
      setTimeout(() => {
        this.showToast(`善哉！静修晋阶至「${prog.current.title}」`);
      }, 420);
    } else {
      this._lastRankLevel = prog.current.level;
    }

    if (u) {
      document.getElementById('hudUserName').textContent = u.name;
      document.getElementById('hutRealmRank').textContent = rank;
      document.getElementById('hutUserTitle').textContent = `${u.name}的苍松崖舍`;
      document.getElementById('hutJoinDate').textContent = `结缘于 ${formatDate(u.joinedAt)} · 叩钟 ${this.state.stats.bells} 响`;
      const seal = document.getElementById('hutUserSeal');
      seal.textContent = getSealText(u.name);
      seal.classList.toggle('hollow', u.sealStyle === 'hollow');
    } else {
      document.getElementById('hudUserName').textContent = '居士录名';
      document.getElementById('hutRealmRank').textContent = rank;
      document.getElementById('hutUserTitle').textContent = '游客的苍松崖舍';
      document.getElementById('hutJoinDate').textContent = '记录保存在当前浏览器，录名后会沿用。';
      const seal = document.getElementById('hutUserSeal');
      seal.textContent = '访客';
      seal.classList.remove('hollow');
    }

    document.getElementById('hutGoChantBtn').textContent =
      this.state.readingPoint ? '继续诵经' : '前往诵经堂';
    document.getElementById('hutGoCopyBtn').textContent =
      this.state.copyPoint ? '继续抄写' : '前往抄经室';

    document.getElementById('statWorship').textContent = this.state.stats.worships;
    document.getElementById('statIncense').textContent = this.state.stats.incenses;
    document.getElementById('statWishes').textContent = this.state.wishes.length;
    document.getElementById('statCopies').textContent = this.state.copies.length;
  }

  _escape(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

/**
 * 精神题词系统：入境题词、离境结语。
 * 纯 opacity 过渡，pointer-events 可控；任何交互可跳过，不阻塞操作。
 */
function setupInscriptionSystem(app) {
  const hero = document.getElementById('heroInscription');
  const epilogue = document.getElementById('departureEpilogue');
  const veil = document.getElementById('inscriptionVeil');
  const dockLine = document.querySelector('.dock-inscription');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const portraitQuery = matchMedia('(orientation: portrait), (max-width: 640px)');
  let heroTimer = null;
  let epiTimer = null;

  // 暗幕跟随题词：只在题词出现时压暗实景，任何情况下都不遮页面文字。
  // 离境结语在第七重使用独立暗幕区域（横屏夕照天空 / 竖屏蒲团暗部）。
  const syncVeil = () => {
    const epilogueVisible = !!epilogue?.classList.contains('visible');
    veil?.classList.toggle(
      'visible',
      !!(hero?.classList.contains('visible') || epilogueVisible)
    );
    veil?.classList.toggle('epilogue', epilogueVisible);
  };

  const hideHero = () => {
    if (!hero) return;
    clearTimeout(heroTimer);
    hero.classList.remove('visible');
    syncVeil();
  };
  const hideEpilogue = () => {
    if (!epilogue) return;
    clearTimeout(epiTimer);
    epilogue.classList.remove('visible');
    epilogue.setAttribute('aria-hidden', 'true');
    dockLine?.classList.remove('suppressed');
    syncVeil();
  };

  // 竖屏弹出层在脚本层也彻底禁用，避免样式缓存导致旧题词重现。
  const hideHeroOnPortrait = () => { if (portraitQuery.matches) hideHero(); };
  hideHeroOnPortrait();
  portraitQuery.addEventListener?.('change', hideHeroOnPortrait);

  // 入境题词：进入第一重时淡入，停留后淡出；调试 hash 下不显示。
  app._showHeroInscription = () => {
    // 用户要求首页不再弹出这两行题词，横竖屏统一关闭。
    return;
    if (!hero || location.hash || portraitQuery.matches) return;
    if (epilogue?.classList.contains('visible')) hideEpilogue();
    clearTimeout(heroTimer);
    hero.classList.add('visible');
    syncVeil();
    heroTimer = setTimeout(hideHero, reduce ? 2200 : 6200);
  };

  // 离境结语：主动离境、回向完成时呈现。
  app._showEpilogue = () => {
    if (!epilogue) return;
    clearTimeout(epiTimer);
    // 同屏互斥：收起入境题词与导览落款，只保留结语一种声音。
    hideHero();
    dockLine?.classList.add('suppressed');
    epilogue.classList.add('visible');
    epilogue.setAttribute('aria-hidden', 'false');
    syncVeil();
    // 竖屏窄屏：三句各自收字，保证每句一行
    const portrait = window.matchMedia('(max-width: 640px)').matches;
    app._fitOneLine?.(epilogue.querySelector('.departure-epilogue-verse'), portrait ? 19 : 32, 12);
    app._fitOneLine?.(epilogue.querySelector('.departure-epilogue-target'), portrait ? 22 : 36, 12);
    epiTimer = setTimeout(hideEpilogue, reduce ? 3600 : 10000);
  };
  app._hideEpilogue = hideEpilogue;

  // 用户一有操作就跳过题词，绝不强制等待；结语同理。
  document.addEventListener('pointerdown', () => {
    if (hero?.classList.contains('visible')) hideHero();
    if (epilogue?.classList.contains('visible')) hideEpilogue();
  }, { passive: true });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
      if (hero?.classList.contains('visible')) hideHero();
      if (epilogue?.classList.contains('visible')) hideEpilogue();
    }
  });
  epilogue?.addEventListener('click', hideEpilogue);
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new GuanyinWorldApp();
  let refitTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(refitTimer);
    refitTimer = setTimeout(() => {
      app._fitOneLine?.(document.getElementById('dedicationPreviewLine'),
        window.matchMedia('(max-width: 640px)').matches ? 19 : 24, 12);
      if (document.getElementById('dedicationVeil')?.classList.contains('visible')) {
        app._fitOneLine?.(document.getElementById('dedicationVeilTarget'),
          window.matchMedia('(max-width: 640px)').matches ? 22 : 36, 13);
      }
      const epi = document.getElementById('departureEpilogue');
      if (epi?.classList.contains('visible')) {
        const portrait = window.matchMedia('(max-width: 640px)').matches;
        app._fitOneLine?.(epi.querySelector('.departure-epilogue-verse'), portrait ? 19 : 32, 12);
        app._fitOneLine?.(epi.querySelector('.departure-epilogue-target'), portrait ? 22 : 36, 12);
      }
    }, 180);
  });
  setupInscriptionSystem(app);
  // 首屏入境题词：已入境者直接显示；入口卡未关闭时，等用户入寺后再显示。
  const registry = document.getElementById('registryModal');
  if (registry?.classList.contains('hidden')) {
    setTimeout(() => app._showHeroInscription(), 700);
  } else {
    document.getElementById('guestEnterBtn')?.addEventListener('click', () => {
      setTimeout(() => app._showHeroInscription(), 380);
    });
  }
  // Direct visual review: use the real third-bow effect, without counting a worship.
  if (location.hash === '#bow-gold') {
    app.goToRealm(3, () => {
      const replay = document.getElementById('replayBowGold');
      replay.hidden = false;
      const preview = () => app._playSanctuaryBowLight(3);
      replay.addEventListener('click', preview);
      // 用 setTimeout 而非 rAF：无头/后台标签页里 rAF 可能不触发，回看应始终可用。
      setTimeout(preview, 120);
    });
  }
});
