/**
 * 法华互动剧场控制器：
 * 1. 普门圆通 · 观音三十三应化身（五幕沉浸体验 + 三十三龛收集画廊）
 * 2. 第二重 · 火宅三车 + 支线「穷子认亲」
 */
import {
  GUANYIN_33_META,
  GUANYIN_33_FORMS,
  GUANYIN_MOOD_MAP,
  GUANYIN_MOOD_OPTIONS,
} from './claude-content.js?v=1';
import { saveState, formatDate, vibrate } from './store.js?v=4';
import { zenAudio } from './audio.js?v=36';

const FIRE_HOUSE_CARTS = {
  sheep: {
    name: '羊车',
    glyph: '羊',
    tag: '轻便安稳',
    pickLine: '你选了最轻便的那一辆，走得快，也走得稳。',
  },
  deer: {
    name: '鹿车',
    glyph: '鹿',
    tag: '灵巧自在',
    pickLine: '你选了最灵巧的那一辆，行得自在，不被拘束。',
  },
  ox: {
    name: '牛车',
    glyph: '牛',
    tag: '有力远行',
    pickLine: '你选了最有力的那一辆，能载重，能远行。',
  },
};

export function initSanctuaryTheaters(app) {
  let ugTab = 'experience';
  let ugAct = 1; // 1..5
  let ugBreathTimer = null;
  let ugCurrentForm = null;
  let ugSelectedGalleryId = null;

  let fhState = 'enter'; // enter | call | choose | reveal | exit | subplot_1 | subplot_2 | subplot_3 | subplot_4
  let fhChoice = null;

  const esc = (s) => app._escape(s);

  const syncDrawerBadges = () => {
    const metCount = (app.state.metForms || []).length;
    const ugDrawer = document.getElementById('drawerUniversalGateState');
    if (ugDrawer) ugDrawer.textContent = `${metCount} / 33`;
    const ugCount = document.getElementById('ugGalleryCount');
    if (ugCount) ugCount.textContent = String(metCount);
    const fhDrawer = document.getElementById('drawerFireHouseState');
    if (fhDrawer) {
      fhDrawer.textContent = app.state.theaterProgress?.fireHouse ? '已出火宅' : '卷二譬喻';
    }
  };

  /* ========================================================================
     一、普门圆通 · 观音三十三应化身
     ======================================================================== */
  const clearBreathTimer = () => {
    clearTimeout(ugBreathTimer);
    ugBreathTimer = null;
  };

  const renderProgressDots = (containerId, total, current) => {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = Array.from({ length: total }, (_, idx) => {
      const n = idx + 1;
      const cls = n < current ? 'done' : (n === current ? 'active' : '');
      return `<span class="theater-dot ${cls}"></span>`;
    }).join('');
  };

  const encounterFormForMood = (moodKey) => {
    const mapped = GUANYIN_MOOD_MAP[moodKey];
    const matching = GUANYIN_33_FORMS.filter((form) => mapped?.includes(form.id));
    const candidates = matching.length ? matching : GUANYIN_33_FORMS;
    const day = formatDate();
    const recorded = app.state.pumenToday;
    const seenToday = new Set(recorded?.day === day && Array.isArray(recorded.ids) ? recorded.ids : []);
    const fresh = candidates.filter((form) => !seenToday.has(form.id));
    const pool = fresh.length ? fresh : candidates;
    const form = pool[Math.floor(Math.random() * pool.length)];

    seenToday.add(form.id);
    app.state.pumenToday = { day, ids: [...seenToday] };
    if (!app.state.metForms.includes(form.id)) app.state.metForms.push(form.id);
    saveState(app.state);
    syncDrawerBadges();
    return form;
  };

  const renderUgGallery = () => {
    const metSet = new Set(app.state.metForms || []);
    const metSummary = document.getElementById('ugMetSummary');
    if (metSummary) metSummary.textContent = String(metSet.size);
    const sealBadge = document.getElementById('ugYuantongBadge');
    if (sealBadge) sealBadge.hidden = !app.state.yuantongSeal;

    const detailBox = document.getElementById('ugGalleryDetail');
    if (detailBox) {
      const selected = GUANYIN_33_FORMS.find((f) => f.id === ugSelectedGalleryId);
      if (selected && metSet.has(selected.id)) {
        detailBox.hidden = false;
        detailBox.innerHTML = `
          <div class="ug-form-card">
            <div class="ug-form-head">
              <h4 class="ug-form-name">${esc(selected.name)}</h4>
              <span class="ug-form-group">${esc(selected.group)} · 第${selected.id}龛</span>
            </div>
            <p class="ug-form-line">「${esc(selected.line)}」</p>
            <p class="ug-form-practice"><strong>今日小修行：</strong>${esc(selected.practice)}</p>
          </div>
        `;
      } else {
        detailBox.hidden = true;
      }
    }

    const groupsEl = document.getElementById('ugGalleryGroups');
    if (!groupsEl) return;
    groupsEl.innerHTML = '';
    (GUANYIN_33_META.groups || []).forEach((groupName) => {
      const forms = GUANYIN_33_FORMS.filter((f) => f.group === groupName);
      const wrap = document.createElement('div');
      wrap.innerHTML = `<h4 class="ug-group-title">${esc(groupName)}（${forms.filter((f) => metSet.has(f.id)).length}/${forms.length}）</h4>`;
      const grid = document.createElement('div');
      grid.className = 'ug-niche-grid';
      forms.forEach((f) => {
        const lit = metSet.has(f.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `ug-niche-cell ${lit ? 'lit' : ''}`;
        btn.textContent = lit ? f.name : `${f.id} · 未遇`;
        btn.disabled = !lit;
        if (lit) {
          btn.addEventListener('click', () => {
            ugSelectedGalleryId = f.id;
            zenAudio.playWaterDrop();
            renderUgGallery();
          });
        }
        grid.appendChild(btn);
      });
      wrap.appendChild(grid);
      groupsEl.appendChild(wrap);
    });
  };

  const renderUgExperience = () => {
    clearBreathTimer();
    renderProgressDots('ugProgressDots', 5, ugAct);
    const body = document.getElementById('ugStageBody');
    if (!body) return;

    if (ugAct === 1) {
      body.innerHTML = `
        <div class="theater-scene-banner">
          <span class="theater-act-tag">第一幕 · 入阁</span>
          <p class="theater-narrative">这里是观音的道场。无论带着什么来，都可以先在这里坐下。</p>
          <p class="theater-sub-note">黄昏转入月夜，金阁灯火渐亮。不必急着找答案，先安顿身心。</p>
        </div>
        <div class="theater-actions-row">
          <button class="gold-btn primary" id="ugSitBtn" type="button">坐上圣像前蒲团</button>
        </div>
      `;
      body.querySelector('#ugSitBtn').addEventListener('click', () => {
        zenAudio.playSingingBowl(240, 3.6);
        ugAct = 2;
        renderUgExperience();
      });
      return;
    }

    if (ugAct === 2) {
      const cues = [
        { phase: 'inhale', label: '吸气', text: '把今天放下一点。' },
        { phase: 'exhale', label: '呼气', text: '让心里的话慢慢浮出来。' },
        { phase: 'inhale', label: '再一次', text: '不必说出口，在心里轻轻说就好。' },
      ];
      body.innerHTML = `
        <div class="theater-scene-banner">
          <span class="theater-act-tag">第二幕 · 静念（三次呼吸）</span>
          <div class="ug-breath-circle" id="ugBreathOrb">吸气</div>
          <p class="theater-narrative" id="ugBreathCue">${cues[0].text}</p>
          <p class="theater-sub-note" id="ugBreathStepHint">第 1 / 3 次呼吸</p>
        </div>
        <div class="theater-actions-row">
          <button class="gold-btn ghost" id="ugSkipBreathBtn" type="button">心已稍静 · 继续 →</button>
        </div>
      `;
      const orb = body.querySelector('#ugBreathOrb');
      const cueEl = body.querySelector('#ugBreathCue');
      const hintEl = body.querySelector('#ugBreathStepHint');

      let step = 0;
      const runStep = () => {
        if (ugAct !== 2) return;
        const c = cues[step];
        if (orb) {
          orb.textContent = c.label;
          orb.classList.remove('inhale', 'exhale');
          void orb.offsetWidth;
          orb.classList.add(c.phase);
        }
        if (cueEl) cueEl.textContent = c.text;
        if (hintEl) hintEl.textContent = `第 ${step + 1} / 3 次呼吸`;
        step += 1;
        if (step < cues.length) {
          ugBreathTimer = setTimeout(runStep, 3000);
        } else {
          ugBreathTimer = setTimeout(() => {
            if (ugAct === 2) {
              ugAct = 3;
              renderUgExperience();
            }
          }, 3200);
        }
      };
      runStep();

      body.querySelector('#ugSkipBreathBtn').addEventListener('click', () => {
        clearBreathTimer();
        zenAudio.playWaterDrop();
        ugAct = 3;
        renderUgExperience();
      });
      return;
    }

    if (ugAct === 3) {
      body.innerHTML = `
        <div class="theater-scene-banner">
          <span class="theater-act-tag">第三幕 · 闻声</span>
          <p class="theater-narrative">观世音，观的是世间的声音。此刻，你心里最响的是什么？</p>
        </div>
        <div class="ug-mood-list" id="ugMoodList"></div>
      `;
      const list = body.querySelector('#ugMoodList');
      GUANYIN_MOOD_OPTIONS.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `ug-mood-btn ${idx === GUANYIN_MOOD_OPTIONS.length - 1 ? 'full-span' : ''}`;
        btn.textContent = opt.label;
        btn.addEventListener('click', () => {
          ugCurrentForm = encounterFormForMood(opt.key);
          zenAudio.playLotusChime(true);
          vibrate(18);
          ugAct = 4;
          renderUgExperience();
        });
        list.appendChild(btn);
      });
      return;
    }

    if (ugAct === 4 && ugCurrentForm) {
      const f = ugCurrentForm;
      body.innerHTML = `
        <div class="theater-scene-banner">
          <span class="theater-act-tag">第四幕 · 应身（第 ${f.id} 龛已点亮）</span>
          <p class="theater-sub-note">应该以什么身相让你听懂，便以什么身相出现。</p>
        </div>
        <div class="ug-form-card">
          <div class="ug-form-head">
            <h4 class="ug-form-name">${esc(f.name)}</h4>
            <span class="ug-form-group">${esc(f.group)}</span>
          </div>
          <p class="ug-form-line">「${esc(f.line)}」</p>
          <p class="ug-form-practice"><strong>今日小修行：</strong>${esc(f.practice)}</p>
        </div>
        <p class="theater-disclaimer">这是依据你此刻的心境所作的联想，供静心参考；不能替代专业的心理、医疗或其他帮助。</p>
        <div class="theater-actions-row">
          <button class="gold-btn ghost" id="ugCalmAgainBtn" type="button">再静一静</button>
          <button class="gold-btn ghost" id="ugReadPumenBtn" type="button">诵读《普门品》</button>
          <button class="gold-btn primary" id="ugToDedicateBtn" type="button">进入回向 →</button>
        </div>
      `;
      body.querySelector('#ugCalmAgainBtn').addEventListener('click', () => {
        ugAct = 2;
        renderUgExperience();
      });
      body.querySelector('#ugReadPumenBtn').addEventListener('click', () => {
        app._closeModal('universalGateModal');
        app.goToRealm(4, async () => {
          if (await app._ensureLotusSutraLoaded()) {
            app._selectChantChapter(25);
          }
        });
      });
      body.querySelector('#ugToDedicateBtn').addEventListener('click', () => {
        zenAudio.playSingingBowl(256, 4.0);
        ugAct = 5;
        renderUgExperience();
      });
      return;
    }

    // 第五幕 · 回向
    body.innerHTML = `
      <div class="theater-scene-banner">
        <span class="theater-act-tag">第五幕 · 回向圆满</span>
        <p class="theater-narrative">今日所闻所念，尽在此心。</p>
        <p class="theater-dedication-line">愿以此功德，回向一切众生。</p>
        <p class="theater-sub-note">回廊里被遇见的应化身逐龛亮起。确认回向后，将为您钤「圆通」朱印并记入藏经匣。</p>
      </div>
      <div class="theater-actions-row">
        <button class="gold-btn ghost" id="ugViewGalleryAfterBtn" type="button">观览三十三龛画廊</button>
        <button class="gold-btn primary" id="ugFinishBtn" type="button">合十回向 · 钤「圆通」印</button>
      </div>
    `;
    body.querySelector('#ugViewGalleryAfterBtn').addEventListener('click', () => {
      setUgTab('gallery');
    });
    body.querySelector('#ugFinishBtn').addEventListener('click', () => {
      app.state.yuantongSeal = true;
      app.state.dedications = Array.isArray(app.state.dedications) ? app.state.dedications : [];
      app.state.dedications.unshift({
        id: `ded_ug_${Date.now()}`,
        source: `普门圆通 · ${ugCurrentForm ? ugCurrentForm.name : '观音应身'}`,
        targets: ['一切众生'],
        note: '同得安稳，同入圆通',
        date: formatDate(),
      });
      saveState(app.state);
      syncDrawerBadges();
      zenAudio.playSingingBowl(240, 4.8);
      setTimeout(() => zenAudio.playSealStamp(), 240);
      vibrate([25, 45, 25]);
      app._closeModal('universalGateModal');
      app.showToast('已合十回向，授予「圆通」朱印');
    });
  };

  const setUgTab = (nextTab) => {
    ugTab = nextTab;
    clearBreathTimer();
    const expView = document.getElementById('ugExperienceView');
    const galView = document.getElementById('ugGalleryView');
    document.querySelectorAll('[data-ug-tab]').forEach((b) => {
      const active = b.dataset.ugTab === ugTab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    if (expView) expView.hidden = ugTab !== 'experience';
    if (galView) galView.hidden = ugTab !== 'gallery';
    if (ugTab === 'gallery') {
      renderUgGallery();
    } else {
      renderUgExperience();
    }
  };

  const openUniversalGate = (initialTab = 'experience') => {
    ugAct = 1;
    ugCurrentForm = null;
    setUgTab(initialTab);
    app._openModal('universalGateModal');
  };

  document.querySelectorAll('[data-ug-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      zenAudio.playWaterDrop();
      setUgTab(btn.dataset.ugTab);
    });
  });

  /* ========================================================================
     二、第二重 · 火宅三车 + 支线「穷子认亲」
     ======================================================================== */
  const renderFireHouse = () => {
    const stepMap = { enter: 1, call: 2, choose: 3, reveal: 3, exit: 4, subplot_1: 4, subplot_2: 4, subplot_3: 4, subplot_4: 4 };
    renderProgressDots('fhProgressDots', 4, stepMap[fhState] || 1);
    const body = document.getElementById('fhStageBody');
    if (!body) return;

    if (fhState === 'enter') {
      body.innerHTML = `
        <div class="theater-scene-banner fire-twilight">
          <span class="theater-act-tag">第一幕 · 入宅</span>
          <p class="theater-narrative">这是一座很大的老宅。里面的人玩得正欢，没有人发现，屋檐下已经有了暖金色的火光。</p>
          <p class="theater-sub-note">黄昏时分，院里几个小灯影在嬉戏。你也在这里玩了很久。</p>
        </div>
        <div class="theater-actions-row">
          <button class="gold-btn primary" id="fhEnterBtn" type="button">轻触门环 · 步入院中</button>
        </div>
      `;
      body.querySelector('#fhEnterBtn').addEventListener('click', () => {
        zenAudio.playWaterDrop();
        fhState = 'call';
        renderFireHouse();
      });
      return;
    }

    if (fhState === 'call') {
      body.innerHTML = `
        <div class="theater-scene-banner fire-twilight">
          <span class="theater-act-tag">第二幕 · 长者呼唤</span>
          <p class="theater-narrative">长者知道，直接说「着火了」，孩子们未必听得懂。他想了想，换了一种说法。</p>
          <p class="theater-sub-note">门外传来温和的呼唤：「门外有你们一直想要的东西——羊车、鹿车、牛车，快出来拿。」</p>
        </div>
        <div class="theater-actions-row">
          <button class="gold-btn primary" id="fhToGateBtn" type="button">循着光点 · 走向大门</button>
        </div>
      `;
      body.querySelector('#fhToGateBtn').addEventListener('click', () => {
        zenAudio.playLotusChime(true);
        fhState = 'choose';
        renderFireHouse();
      });
      return;
    }

    if (fhState === 'choose') {
      body.innerHTML = `
        <div class="theater-scene-banner fire-twilight">
          <span class="theater-act-tag">第三幕 · 择车</span>
          <p class="theater-narrative">大门外并排停着三辆车。你会选哪一辆？</p>
        </div>
        <div class="fh-carts-grid" id="fhCartsGrid"></div>
      `;
      const grid = body.querySelector('#fhCartsGrid');
      Object.entries(FIRE_HOUSE_CARTS).forEach(([key, cart]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fh-cart-card';
        btn.innerHTML = `
          <span class="fh-cart-glyph">${cart.glyph}</span>
          <strong>${cart.name}</strong>
          <small>${cart.tag}</small>
        `;
        btn.addEventListener('click', () => {
          fhChoice = key;
          zenAudio.playSingingBowl(261.6, 4.2);
          vibrate(20);
          fhState = 'reveal';
          renderFireHouse();
        });
        grid.appendChild(btn);
      });
      return;
    }

    if (fhState === 'reveal') {
      const picked = FIRE_HOUSE_CARTS[fhChoice] || FIRE_HOUSE_CARTS.ox;
      body.innerHTML = `
        <div class="theater-scene-banner">
          <span class="theater-act-tag">三乘归于一佛乘</span>
          <p class="theater-sub-note">${esc(picked.pickLine)}</p>
        </div>
        <div class="fh-white-ox-card">
          <h4>大白牛车</h4>
          <p>所选之车缓缓化作同一辆洁白庄严、缀满莲华光饰的大白牛车。</p>
          <p><strong>「所赐是一，不以三乘。」</strong></p>
          <p>长者给每一个孩子的，是同一辆最好的车。先前说的三种车，只是为了让你们愿意出来。</p>
        </div>
        <div class="theater-actions-row">
          <button class="gold-btn primary" id="fhToExitBtn" type="button">乘大白牛车 · 驶出宅门 →</button>
        </div>
      `;
      body.querySelector('#fhToExitBtn').addEventListener('click', () => {
        zenAudio.playLotusChime(true);
        app.state.theaterProgress = {
          ...(app.state.theaterProgress || {}),
          fireHouse: true,
          fireHouseChoice: fhChoice,
        };
        saveState(app.state);
        syncDrawerBadges();
        fhState = 'exit';
        renderFireHouse();
      });
      return;
    }

    if (fhState === 'exit') {
      body.innerHTML = `
        <div class="theater-scene-banner lotus-water">
          <span class="theater-act-tag">第四幕 · 出宅回向</span>
          <p class="theater-narrative">出来了。能出来，才是最要紧的。</p>
          <p class="theater-sub-note">回头望去，老宅渐渐淡去，化作一片开阔清凉的莲花水域。</p>
          <p class="theater-dedication-line">愿以此功德，回向一切众生。</p>
        </div>
        <div class="theater-actions-row">
          <button class="gold-btn ghost" id="fhReadPiyuBtn" type="button">诵读《譬喻品》</button>
          <button class="gold-btn ghost" id="fhStartSubplotBtn" type="button">支线 · 穷子认亲</button>
          <button class="gold-btn primary" id="fhDoneCloseBtn" type="button">合十回向 · 回到道场</button>
        </div>
      `;
      body.querySelector('#fhReadPiyuBtn').addEventListener('click', () => {
        app._closeModal('fireHouseModal');
        app.goToRealm(4, async () => {
          if (await app._ensureLotusSutraLoaded()) {
            app._selectChantChapter(3);
          }
        });
      });
      body.querySelector('#fhStartSubplotBtn').addEventListener('click', () => {
        zenAudio.playWaterDrop();
        fhState = 'subplot_1';
        renderFireHouse();
      });
      body.querySelector('#fhDoneCloseBtn').addEventListener('click', () => {
        zenAudio.playSingingBowl(240, 4.2);
        app._closeModal('fireHouseModal');
        app.showToast('已出火宅，同乘大白牛车');
      });
      return;
    }

    // 选做支线：穷子认亲（《信解品第四》）
    if (fhState === 'subplot_1') {
      body.innerHTML = `
        <div class="theater-scene-banner">
          <span class="theater-act-tag">支线 · 穷子认亲（信解品）</span>
          <p class="theater-narrative">古老的宅门前，一位衣衫破旧的年轻人远远望着门内，不敢上前。门内的长者一眼认出了他。</p>
          <p class="theater-sub-note">长者立刻派人前去相请，年轻人却因长久流浪而心生惊惧，以为要遭责罚，竟晕倒在地。</p>
        </div>
        <div class="theater-actions-row">
          <button class="gold-btn primary" id="fhSplashWaterBtn" type="button">掬山泉清水 · 洒面唤醒</button>
        </div>
      `;
      body.querySelector('#fhSplashWaterBtn').addEventListener('click', () => {
        zenAudio.playRealSpringPour();
        vibrate([15, 30, 15]);
        fhState = 'subplot_2';
        renderFireHouse();
      });
      return;
    }

    if (fhState === 'subplot_2') {
      body.innerHTML = `
        <div class="theater-scene-banner lotus-water">
          <span class="theater-act-tag">支线 · 循序渐进</span>
          <p class="theater-narrative">清凉的泉水洒下，年轻人醒了过来。长者没有急着相认，而是先请他在门边做些力所能及的活计，一天天地走近。</p>
          <p class="theater-sub-note">孩子离家太久，不敢相信自己是这里的人。父亲一步一步，让他重新走回来。</p>
        </div>
        <div class="theater-actions-row">
          <button class="gold-btn primary" id="fhRecognizeBtn" type="button">岁月渐熟 · 终得相认</button>
        </div>
      `;
      body.querySelector('#fhRecognizeBtn').addEventListener('click', () => {
        zenAudio.playLotusChime(true);
        app.state.theaterProgress = {
          ...(app.state.theaterProgress || {}),
          poorSon: true,
        };
        saveState(app.state);
        fhState = 'subplot_3';
        renderFireHouse();
      });
      return;
    }

    body.innerHTML = `
      <div class="theater-scene-banner">
        <span class="theater-act-tag">支线圆满 · 本具家业</span>
        <p class="theater-narrative">长者当众温言道：「这是我的孩子，此间一切宝藏，本就是你的。」</p>
        <p class="theater-sub-note">意涵：众生本具清净佛性，只因久远漂泊而不自知；循序渐进，终能安然承当。</p>
      </div>
      <div class="theater-actions-row">
        <button class="gold-btn ghost" id="fhReadXinjieBtn" type="button">诵读《信解品》</button>
        <button class="gold-btn primary" data-close="fireHouseModal" type="button">合十回到道场</button>
      </div>
    `;
    body.querySelector('#fhReadXinjieBtn').addEventListener('click', () => {
      app._closeModal('fireHouseModal');
      app.goToRealm(4, async () => {
        if (await app._ensureLotusSutraLoaded()) {
          app._selectChantChapter(4);
        }
      });
    });
    body.querySelector('[data-close="fireHouseModal"]').addEventListener('click', () => {
      app._closeModal('fireHouseModal');
    });
  };

  const openFireHouse = () => {
    fhState = 'enter';
    fhChoice = null;
    renderFireHouse();
    app._openModal('fireHouseModal');
  };

  // 绑定菜单与苍松崖舍入口
  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', () => {
      app._setNavDrawerOpen?.(false);
      fn();
    });
  };
  bind('drawerUniversalGateBtn', () => openUniversalGate('experience'));
  bind('drawerFireHouseBtn', () => openFireHouse());

  syncDrawerBadges();

  return {
    openUniversalGate,
    openFireHouse,
    syncDrawerBadges,
    stopTimers: clearBreathTimer,
  };
}
