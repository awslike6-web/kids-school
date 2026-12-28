/**
 * ⌨️ [공통 답 칸 커서 유지] answer-focus.js — window.AnswerFocus
 *
 * 문제가 바뀌면 답 칸(<input>)이 새로 그려져 커서가 사라진다. 이 부품이 새 답 칸을 찾아 커서를 다시 넣는다.
 * - 화면 쪽 할 일 ①: 답 칸에 `data-answer-input` 속성을 붙인다. 새로 그려지면 저절로 커서가 들어간다.
 *   (답 칸을 새로 그리지 않고 계속 쓰는 화면은 `data-answer-input="manual"`로 두고 AnswerFocus.to(칸)을 부른다)
 * - 화면 쪽 할 일 ②: 정답 처리 첫 줄에서 `window.AnswerFocus?.hold()`를 부른다.
 *   폰은 커서가 한순간이라도 없어지면 자판이 내려가고, 시간이 지난 뒤에는 코드로 다시 올리지 못한다.
 *   그래서 다음 문제가 나올 때까지 보이지 않는 칸이 커서를 맡아 둔다.
 * - 첫 문제: PC(마우스)는 바로 커서를 넣고, 폰·태블릿은 자판이 문제를 가리지 않게 아이가 칸을 누른 뒤부터 이어 간다.
 */
(function () {
    'use strict';
    if (window.AnswerFocus) return;

    const ANY = '[data-answer-input]';
    const AUTO = '[data-answer-input]:not([data-answer-input="manual"])';
    const GONE_MS = 400;        // 답 칸 없는 화면이 이만큼 이어지면 타자가 끝난 것으로 본다
    const EMPTY_ENTER_MS = 700; // 커서를 막 넣은 빈 칸에서 이 시간 안의 엔터는 앞 문제의 엔터로 본다

    let current = null;   // 지금 답 칸
    let typing = false;   // 아이가 답 칸을 쓰는 중인지
    let holder = null;    // 문제가 바뀌는 동안 커서를 맡는 보이지 않는 칸
    let goneTimer = null;
    let focusedAt = 0;

    const usesMouse = () => !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
    const isShown = el => el.getClientRects().length > 0;
    const isEditable = el => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

    function clearGone() {
        if (goneTimer) clearTimeout(goneTimer);
        goneTimer = null;
    }

    function getHolder() {
        if (holder && holder.isConnected) return holder;
        holder = document.createElement('input');
        holder.type = 'text';
        holder.tabIndex = -1;
        holder.autocomplete = 'off';
        holder.setAttribute('aria-label', '다음 문제를 준비하고 있어요');
        // 16px보다 작으면 아이폰이 화면을 확대한다
        holder.style.cssText = 'position:fixed; left:0; width:1px; height:1px; padding:0; border:0; opacity:0; font-size:16px; pointer-events:none;';
        document.body.appendChild(holder);
        return holder;
    }

    function hold() {
        if (!typing || !current || !current.isConnected) return;
        const box = getHolder();
        box.inputMode = current.type === 'number' ? 'numeric' : (current.inputMode || '');
        box.style.top = `${Math.max(0, Math.round(current.getBoundingClientRect().top))}px`;
        box.value = '';
        box.focus({ preventScroll: true });
    }

    function to(input) {
        if (!input) return;
        clearGone();
        current = input;
        if (!typing && !usesMouse()) return;
        // 설정창·요정 대화처럼 다른 칸에 쓰는 중이면 커서를 빼앗지 않는다
        const active = document.activeElement;
        if (active && active !== input && active !== holder && isEditable(active) && !active.matches(ANY)) return;
        const isFirst = !typing;
        focusedAt = Date.now();
        input.focus({ preventScroll: isFirst });
        if (holder) holder.value = '';
    }

    function onGone() {
        goneTimer = null;
        typing = false;
        if (holder && document.activeElement === holder) holder.blur();
    }

    function sync() {
        if (current && current.isConnected && isShown(current)) return;
        const next = Array.from(document.querySelectorAll(AUTO)).find(isShown);
        if (next) { to(next); return; }
        if (!current) return;
        current = null;
        clearGone();
        goneTimer = setTimeout(onGone, GONE_MS);
    }

    document.addEventListener('focusin', event => {
        if (!event.target.matches || !event.target.matches(ANY)) return;
        clearGone();
        current = event.target;
        typing = true;
    });

    // 오답 창이 떠 있으면 [다시 풀기] 단추를 눌러 준다. 떠 있지 않으면 false
    function retryIfWrongOpen() {
        const overlay = document.getElementById('quizWrongChoiceOverlay');
        if (!overlay || overlay.style.display === 'none') return false;
        document.getElementById('quizWrongChoiceRetryBtn')?.click();
        return true;
    }

    // 답 칸의 엔터가 채점으로 가기 전에 거른다
    // ① 앞 문제에서 누른 엔터(꾹 누름·두 번 누름)가 새 빈 칸에서 오답으로 채점되지 않게 막는다
    // ② 오답 창 뒤의 칸에서 같은 오답이 또 채점되지 않게, 엔터를 [다시 풀기]로 쓴다
    document.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || !event.target.matches || !event.target.matches(ANY)) return;
        const isLeftover = !event.target.value.trim() && Date.now() - focusedAt < EMPTY_ENTER_MS;
        if (!event.repeat && !isLeftover && !retryIfWrongOpen()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);

    new MutationObserver(sync).observe(document.documentElement, { childList: true, subtree: true });
    sync();

    window.AnswerFocus = { hold, to, retryIfWrongOpen };
})();
