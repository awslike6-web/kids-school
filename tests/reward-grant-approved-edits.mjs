// 고정 원문에 적용할 공용화 승인 변경. 기대값을 운영 소스에서 만들지 않는다.
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { stampOfFile } from '../scripts/stamp_versions.mjs';

// 2026-11-24부터 ?v= 값은 파일 내용 해시(scripts/stamp_versions.mjs) — 보상 본체를 가리키는 버전은 reward-grant.js의 해시
export const version = stampOfFile('kids/core/reward-grant.js');
export const normalize = text => text.replace(/\r\n/g, '\n').replace(/[\t ]+$/gm, '').replace(/\n+$/, '');
export const beforeReward = fs.readFileSync(new URL('./fixtures/reward-grant-shared/notion-reward.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
export const beforeLogger = fs.readFileSync(new URL('./fixtures/reward-grant-shared/notion-study-logger.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
export function replaceOnce(text, before, after) {
  assert.equal(text.split(before).length, 2, '승인 변경 대상은 정확히 한 번 존재해야 함');
  return text.replace(before, after);
}
export const rewardBody = beforeReward.slice(beforeReward.indexOf('var grantRewardAndShowUI = (function () {'), beforeReward.indexOf('\n\n\nwindow.__sttSession'));
export const loggerBody = beforeLogger.slice(beforeLogger.indexOf('    async function grantRewardAndShowUI('), beforeLogger.indexOf('\n\n    // ----------------------------------------------------', beforeLogger.indexOf('    async function grantRewardAndShowUI(')));

export function wrapper(owner) {
  return `var grantRewardAndShowUI = (function () {
  // 기존 helper가 캐시되어 있어도 지급 모듈을 같은 폴더에서 직접 불러온다.
  const source = typeof document === 'undefined' ? null : document.currentScript?.src
    || Array.from(document.scripts).find(s => (s.src || '').includes('${owner}'))?.src;
  let loading = null;
  function ensureModule() {
    if (window.MinminRewardGrant) return Promise.resolve(window.MinminRewardGrant);
    if (loading) return loading;
    if (!source) return Promise.resolve(null);
    loading = new Promise(resolve => {
      const existing = Array.from(document.scripts).find(s => (s.src || '').includes('/reward-grant.js'));
      const script = existing || document.createElement('script');
      const done = () => resolve(window.MinminRewardGrant || null);
      const failed = () => { script.remove?.(); loading = null; resolve(null); };
      if (existing) {
        script.addEventListener('load', done, { once: true });
        script.addEventListener('error', failed, { once: true });
      } else {
        script.onload = done; script.onerror = failed;
        script.src = new URL('reward-grant.js?v=${version}', source).href;
        script.async = false;
        document.head.appendChild(script);
      }
    });
    return loading;
  }
  ensureModule();
  return async function grantRewardAndShowUI(earned, isSilent = false, customExpType = null) {
    if (['아빠', '엄마', '어른'].includes(localStorage.getItem('currentUserName'))) return true;
    const context = {
      childName: localStorage.getItem('currentUser') === 'son' ? '민수' : '민서',
      currentTheme: localStorage.getItem('currentTheme') || '마인크래프트',
      subject: window.currentSubject || null, createdAt: Date.now()
    };
    const module = await ensureModule();
    return module ? module.grant(earned, isSilent, customExpType, context) : false;
  };
})();`;
}
export const extractedReward = text => adultNamesEdit(stampedLoaderEdit(replaceOnce(normalize(text), normalize(rewardBody), wrapper('notion-reward.js'))), { short: 1, chain: 1 });

// 2026-11-24 승인 변경: 보상 껍데기의 공용 모듈 로더 배열('파일명.js', '?v=값')도 scripts/stamp_versions.mjs가 내용 해시로 찍는다
// (기대값은 운영 파일의 해시에서 만든다 — 해시가 맞는지는 tests/version-stamps.test.mjs가 따로 검사)
function stampedLoaderEdit(text) {
  for (const [file, before] of [['study-activity.js', '20261030-lesson'], ['study-log-store.js', '20261121-learning'], ['learning-log.js', '20261121-learning']]) {
    text = replaceOnce(text, `'${file}', '?v=${before}'`, `'${file}', '?v=${stampOfFile('kids/core/' + file)}'`);
  }
  return text;
}
export function extractedLogger(text) {
  text = replaceOnce(text, loggerBody, wrapper('notion-study-logger.js').split('\n').map(line => '    ' + line).join('\n'));
  text = replaceOnce(text, '//             INVENTORY_DB 보상 지급, 일일 상한선 체크, 소원권/경험치/레벨 연산', '//             보상은 공용 reward-grant.js로 위임, 기존 전역 API 유지');
  text = replaceOnce(text, '// - 골디락스 응집도: ~380줄 컴팩트 독립 모듈', '// - 학습일지·로비 경로·레벨 API와 보상 모듈 자동 로드 껍데기');
  const constants = beforeLogger.slice(beforeLogger.indexOf('    const PROXY_URL'), beforeLogger.indexOf('    // 🕒 전역 학습 시작'));
  text = replaceOnce(text, constants, '');
  // 2026-11-24 승인 변경: 학습일지 모듈 폴백 로더를 자동 로더(notion-helper.js)와 같은 버전으로 (옛 버전이 따로 한 번 더 실리지 않게)
  return adultNamesEdit(replaceOnce(text, 'study-log-store.js?v=20261024-1', 'study-log-store.js?v=' + stampOfFile('kids/core/study-log-store.js')), { short: 1, chain: 1 });
}

export function sharedSource() {
  let body = rewardBody.replace('var grantRewardAndShowUI = (function () {', `(function (window) {
  'use strict';
  if (window.MinminRewardGrant) return;
  const PROXY_URL = typeof APP_CONFIG !== 'undefined' && APP_CONFIG.WORKER_PROXY_URL ? APP_CONFIG.WORKER_PROXY_URL : 'https://minmin-notion.awslike6.workers.dev';
  const INVENTORY_DB_ID = typeof APP_CONFIG !== 'undefined' && APP_CONFIG.INVENTORY_DB_ID ? APP_CONFIG.INVENTORY_DB_ID : '374a27115b688042bb61e6a102242e12';`);
  body = replaceOnce(body, '    if (!entry.subject || isAdmin()) return;', '    if (!entry.subject || isAdmin()) return false;');
  body = replaceOnce(body, '    saveQueue(queue);\n  }', '    saveQueue(queue);\n    return true;\n  }');
  body = replaceOnce(body, '    if (!response.ok) throw Object.assign(new Error(`보상 요청 실패 (${response.status})`), { retryReward: true });', `    if (!response.ok) {
      let detail = '';
      try { detail = await response.text(); } catch {}
      console.error('노션 보상 요청 에러 응답:', detail);
      throw Object.assign(new Error('보상 요청 실패 (' + response.status + '): ' + detail), { retryReward: true });
    }`);
  body = replaceOnce(body, "  if (window.addEventListener) window.addEventListener('load', () => flushQueue());", '');
  body = replaceOnce(body, '        syncQuizFlowFromCloud(props["학습설정"]);\n    }', `        syncQuizFlowFromCloud(props["학습설정"]);
    }
    if (activeChild === userName && props["학습설정"] && typeof SettingsManager !== 'undefined' && typeof SettingsManager.syncFromCloud === 'function') {
        SettingsManager.syncFromCloud(props["학습설정"]);
    }`);
  const fallback = beforeLogger.slice(beforeLogger.indexOf('            if (allowedCurrency > 0) {'), beforeLogger.indexOf('\n\n            let earnedTickets'));
  body = replaceOnce(body, '      () => { if (window.ScreenTimeTracker && allowedCurrency > 0) window.ScreenTimeTracker.recordDailyRewardEarned(allowedCurrency, userName); }', '      () => {\n' + fallback + '\n      }');
  body = body.replaceAll("location.href=window.location.pathname.includes('/kids-school/') ? '/kids-school/lobby.html' : '/lobby.html'", "location.href=(typeof getRelativeLobbyUrl==='function'?getRelativeLobbyUrl():(window.location.pathname.includes('/kids-school/') ? '/kids-school/lobby.html' : '/lobby.html'))");
  body = replaceOnce(body, `    if (err.retryReward && !fromQueue) {
      try { enqueue(entry); } catch (error) { console.warn('[보상 대기열 저장 실패]', error); }
    }`, `    let queued = false;
    if (err.retryReward && !fromQueue) {
      try { queued = enqueue(entry); } catch (error) { console.warn('[보상 대기열 저장 실패]', error); }
    }
    if (queued) {
      if (!isSilent && typeof showRewardModal === 'function' && typeof updateRewardModal === 'function') {
        showRewardModal('<div id="rewardModalContent"></div>');
        updateRewardModal('인터넷이 연결되면 보상이 자동으로 들어가요');
      }
      return false;
    }`);
  body = replaceOnce(body, '  return async function grantRewardAndShowUI(earned, isSilent = false, customExpType = null) {', '  async function grant(earned, isSilent = false, customExpType = null, context = null) {');
  body = replaceOnce(body, '      subject: window.currentSubject || null, earned, customExpType, createdAt: Date.now()', '      subject: window.currentSubject || null, createdAt: Date.now(), ...context, earned, customExpType');
  body = replaceOnce(body, '  };\n})();', `  }
  window.MinminRewardGrant = { grant, flushQueue };
  if (window.addEventListener) window.addEventListener('load', () => flushQueue());
  // 동적 로더가 load 뒤 완료되어도 저장된 보상을 한 번 재시도한다.
  if (typeof document !== 'undefined' && document.readyState === 'complete') flushQueue();
})(typeof window !== 'undefined' ? window : this);`);
  return bonusTicketsEdit(adultNamesEdit(familyKeyHeaderEdit(expCarryEdit(rewardToastEdit('// 보상 지급·오프라인 대기열의 단일 원천. 공개 전역은 MinminRewardGrant 하나입니다.\n' + body + '\n'))), { short: 1, chain: 0 }));
}

// 2026-12-27 승인 변경: 지급 한 번에 소원권을 얹을 수 있게 context.bonusTickets를 받는다 (하루방 놀이 도장판 완주)
export function bonusTicketsEdit(text) {
  return replaceOnce(text, '    let newTickets = tickets + earnedTickets;\n',
    '    // 한 번 지급에 소원권을 얹어 줄 때(놀이 도장판 완주 등) context.bonusTickets로 받는다. 화폐와 같은 PATCH라 따로 어긋나지 않는다\n'
    + '    const bonusTickets = Math.max(0, Math.floor(Number(entry.bonusTickets)) || 0);\n'
    + '    let newTickets = tickets + earnedTickets + bonusTickets;\n');
}

// 2026-11-06 승인 변경: 보상 알림 alert 창을 누를 필요 없는 작은 말풍선으로 바꿈 (공부 흐름 방해 방지)
export function rewardToastEdit(text) {
  text = replaceOnce(text, "  function saveQueue(queue) { localStorage.setItem(QUEUE_KEY, JSON.stringify(queue)); }\n", "  function saveQueue(queue) { localStorage.setItem(QUEUE_KEY, JSON.stringify(queue)); }\n\n  // 🫧 보상 말풍선: 공부 흐름을 막지 않도록 화면 위쪽에 잠깐 떴다가 저절로 사라진다.\n  // 누를 필요가 없고(pointer-events: none) 연달아 오면 한 개를 새 글자로 바꿔 다시 보여 준다(쌓이지 않음).\n  let toastTimer = null;\n  function ensureToastStyle(doc) {\n    if (doc.getElementById('minmin-reward-toast-style')) return;\n    const style = doc.createElement('style');\n    style.id = 'minmin-reward-toast-style';\n    style.textContent = `\n      .minmin-reward-toast { position: fixed; top: 14px; left: 50%; z-index: 2147483000;\n        transform: translate(-50%, -12px); opacity: 0; pointer-events: none;\n        max-width: calc(100vw - 32px); box-sizing: border-box; padding: 9px 16px; border-radius: 999px;\n        background: rgba(15, 23, 42, 0.88); color: #fff; font: 700 0.95rem/1.35 'Jua', 'Nanum Gothic', sans-serif;\n        border: 1px solid rgba(255, 255, 255, 0.28); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25); text-align: center; white-space: pre-line;\n        transition: opacity 0.25s ease, transform 0.25s ease; }\n      .minmin-reward-toast.is-shown { opacity: 1; transform: translate(-50%, 0); }\n      .minmin-reward-toast.is-levelup { background: linear-gradient(135deg, #7c3aed, #db2777); }\n      .minmin-reward-toast.is-info { background: rgba(71, 85, 105, 0.92); }\n      @media (prefers-reduced-motion: reduce) { .minmin-reward-toast { transition: opacity 0.2s ease; transform: translate(-50%, 0); } }`;\n    (doc.head || doc.documentElement).appendChild(style);\n  }\n  function showRewardToast(text, options = {}) {\n    const doc = window.document;\n    if (!doc || !doc.body || !text) return false;\n    ensureToastStyle(doc);\n    let el = doc.getElementById('minminRewardToast');\n    if (!el) {\n      el = doc.createElement('div');\n      el.id = 'minminRewardToast';\n      el.className = 'minmin-reward-toast';\n      el.setAttribute('role', 'status');\n      el.setAttribute('aria-live', 'polite');\n      doc.body.appendChild(el);\n    }\n    el.textContent = String(text);\n    el.classList.toggle('is-levelup', options.tone === 'levelup');\n    el.classList.toggle('is-info', options.tone === 'info');\n    el.classList.remove('is-shown');\n    void el.offsetWidth; // 같은 말풍선을 다시 띄울 때도 나타나는 움직임이 보이게 한다\n    el.classList.add('is-shown');\n    if (toastTimer) clearTimeout(toastTimer);\n    toastTimer = setTimeout(() => el.classList.remove('is-shown'), options.duration || 2400);\n    return true;\n  }\n");
  text = replaceOnce(text, "                alert(msg);", "                showRewardToast(`⏳ 오늘 ${subjectName} 보상은 다 모았어요! (${DAILY_LIMIT}/${DAILY_LIMIT})`, { tone: 'info', duration: 3000 });");
  text = replaceOnce(text, "        // 3️⃣ 기본 알림\n        else {\n            let alertMsg = `🎉 보상 획득 완료!\\n+${allowedCurrency}개 적립! (오늘 ${todayEarned + allowedCurrency}/${DAILY_LIMIT})`;\n            if (levelPropName) {\n                alertMsg += `\\n${subjectName} 레벨: Lv.${currLevelInfo.level}`;\n            } else {\n                alertMsg += `\\n용어 경험치가 상승했습니다!`;\n            }\n            alert(alertMsg);\n        }\n", "        // 3️⃣ 기본: 누를 필요 없는 작은 말풍선 (2026-11-06~, 예전에는 alert 창이라 매번 눌러 닫아야 했음)\n        else {\n            const leveledUp = levelPropName && currLevelInfo.level > prevLevelInfo.level;\n            let toastMsg = `${rewardName} +${allowedCurrency}  ·  오늘 ${todayEarned + allowedCurrency}/${DAILY_LIMIT}`;\n            if (leveledUp) toastMsg += `\\n🎉 ${subjectName} 레벨 업! Lv.${currLevelInfo.level}`;\n            else if (isLimitReached) toastMsg += `\\n오늘 모을 수 있는 만큼 다 모았어요!`;\n            showRewardToast(toastMsg, { tone: leveledUp ? 'levelup' : 'reward', duration: leveledUp ? 3600 : 2400 });\n        }\n");
  text = replaceOnce(text, "  window.MinminRewardGrant = { grant, flushQueue };", "  window.MinminRewardGrant = { grant, flushQueue, toast: showRewardToast };");
  return text;
}

// 2026-11-24 승인 변경: 복습 1.2배 경험치를 반올림하지 않고 소수점 몫을 아이·과목별로 모아 다음 지급에 더한다
// (반올림하면 +3은 4로 약 33%, +1·+2는 그대로라 들쭉날쭉). 몫은 노션 지급이 성공한 뒤에만 저장한다.
export function expCarryEdit(text) {
  text = replaceOnce(text, '    let finalEarnedExp = Math.round(earned * (boostInfo.expMultiplier || 1.0));\n',
    '    const expCarryKey = `MINMIN_EXP_CARRY_${userName}_${subjectName}`;\n'
    + '    const storedCarry = Number(localStorage.getItem(expCarryKey));\n'
    + '    const rawEarnedExp = earned * (boostInfo.expMultiplier || 1.0) + (Number.isFinite(storedCarry) && storedCarry > 0 && storedCarry < 1 ? storedCarry : 0);\n'
    + '    let finalEarnedExp = Math.floor(rawEarnedExp + 1e-9);\n'
    + '    const expCarry = Math.round((rawEarnedExp - finalEarnedExp) * 1000) / 1000;\n');
  text = replaceOnce(text, '      () => localStorage.setItem(lastDateKey, todayStr),\n',
    '      () => localStorage.setItem(lastDateKey, todayStr),\n      () => localStorage.setItem(expCarryKey, String(expCarry)),\n');
  return text;
}

// 2026-12-03 승인 변경: config.js 미로드 페이지(동화·실험실 등)에서도 minmin-notion 가족 인증(X-Family-Key)이 통과하도록
// localStorage('FAMILY_ACCESS_KEY') 직접 폴백 헤더를 부착한다.
export function familyKeyHeaderEdit(text) {
  return replaceOnce(text,
    '  async function requestReward(url, options) {\n    let response;\n    try { response = await fetch(url, options); }\n',
    '  async function requestReward(url, options) {\n'
    + '    const reqOpts = { ...(options || {}) };\n'
    + '    const rawHeaders = reqOpts.headers;\n'
    + '    const headers = Array.isArray(rawHeaders)\n'
    + '      ? Object.fromEntries(rawHeaders)\n'
    + '      : (rawHeaders && typeof rawHeaders.entries === \'function\'\n'
    + '        ? Object.fromEntries(rawHeaders.entries())\n'
    + '        : { ...(rawHeaders || {}) });\n'
    + '    try {\n'
    + '      const fk = ((window.FamilyAuth && typeof window.FamilyAuth.getKey === \'function\' ? window.FamilyAuth.getKey() : \'\') || localStorage.getItem(\'FAMILY_ACCESS_KEY\') || \'\').trim();\n'
    + '      const hasFk = Object.keys(headers).some(k => k.toLowerCase() === \'x-family-key\');\n'
    + '      if (fk && !hasFk) headers[\'X-Family-Key\'] = fk;\n'
    + '    } catch {}\n'
    + '    reqOpts.headers = headers;\n'
    + '    let response;\n'
    + '    try { response = await fetch(url, reqOpts); }\n');
}

// 2026-12-11 승인 변경: 부모 이름 판정을 kids/core 공식 목록 한 벌로 맞춘다 (tests/adult-names.test.mjs가 대조).
// 짧은 목록 ['아빠', '엄마', '어른']과 savedName 하나씩 비교를 같은 목록의 includes로 바꾼다. 동작은 같다(저장되는 부모 이름은 아빠·엄마뿐).
const ADULT_NAMES_CANON = "['아빠', '엄마', '어른', 'admin']";
export function adultNamesEdit(text, expected) {
  // 규칙마다 몇 번 바뀌어야 하는지 따로 검사한다(합계만 보면 엉뚱한 규칙이 대신 맞아도 통과함 — carbon 검토 2026-12-11).
  // wrapper()는 승인 당시 껍데기 원문이라 옛 목록을 그대로 두고, 이 함수가 그 위에 덧입힌다.
  const rules = {
    short: ["['아빠', '엄마', '어른']", ADULT_NAMES_CANON],
    chain: ["savedName === '아빠' || savedName === '엄마' || savedName === '어른'", `${ADULT_NAMES_CANON}.includes(savedName)`],
  };
  for (const [name, [before, after]] of Object.entries(rules)) {
    const n = text.split(before).length - 1;
    assert.equal(n, expected[name], `부모 이름 승인 변경 「${name}」 대상 개수`);
    text = text.replaceAll(before, after);
  }
  return text;
}
