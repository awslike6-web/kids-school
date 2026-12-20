// 가족 윷놀이 커스텀 맵·이벤트 순수 엔진 모듈. DOM·저장소·통신 없이 동작합니다.
(function (root) {
  'use strict';

  const EVENT_TYPES = Object.freeze(['boost', 'back', 'bonus', 'warp']);
  const EVENT_META = Object.freeze({
    boost: Object.freeze({ icon: '🚀', label: '부스트 +2', short: '+2' }),
    back: Object.freeze({ icon: '🌪️', label: '뒤로 -2', short: '-2' }),
    bonus: Object.freeze({ icon: '🎁', label: '한 번 더', short: '덤' }),
    warp: Object.freeze({ icon: '🌀', label: '순간이동', short: '워프' })
  });
  const FORBIDDEN_CELLS = Object.freeze([20]);
  const MAX_EVENTS = 12;
  const PRESETS = Object.freeze([
    Object.freeze({ id: 'classic', name: '기본 윷판', desc: '전통 규칙 그대로', events: Object.freeze({}) }),
    Object.freeze({
      id: 'adventure',
      name: '모험 윷판',
      desc: '부스트·뒤로·보너스·순간이동 8칸',
      events: Object.freeze({ 3: 'boost', 8: 'back', 12: 'bonus', 17: 'back', 22: 'boost', 24: 'bonus', 6: 'warp', 16: 'warp' })
    }),
    Object.freeze({
      id: 'turbo',
      name: '스피드 윷판',
      desc: '쾌속 부스트·보너스 9칸',
      events: Object.freeze({ 2: 'boost', 7: 'bonus', 11: 'boost', 14: 'bonus', 18: 'boost', 21: 'boost', 23: 'bonus', 4: 'warp', 13: 'warp' })
    })
  ]);

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && Object.prototype.toString.call(value) === '[object Object]';
  }

  function getPreset(id) {
    const found = PRESETS.find(p => p.id === id);
    return found ? { id: found.id, name: found.name, desc: found.desc, events: { ...found.events } } : null;
  }

  function normalizeMap(raw) {
    if (!raw) return null;
    if (!isPlainObject(raw)) throw new Error('맵 설정 형식이 올바르지 않아요.');
    if (!raw.events) return null;
    if (!isPlainObject(raw.events)) throw new Error('맵 이벤트 형식이 올바르지 않아요.');

    const rawKeys = Object.keys(raw.events);
    if (rawKeys.length === 0) return null;
    if (rawKeys.length > MAX_EVENTS) {
      throw new Error(`이벤트 칸은 최대 ${MAX_EVENTS}칸까지 놓을 수 있어요.`);
    }

    const id = raw.id === undefined || raw.id === null || raw.id === '' ? 'custom' : raw.id;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,24}$/.test(id)) {
      throw new Error('맵 ID가 올바르지 않아요.');
    }

    const rawName = raw.name === undefined || raw.name === null || raw.name === '' ? '우리 가족 맵' : raw.name;
    if (typeof rawName !== 'string') throw new Error('맵 이름은 글자여야 해요.');
    const name = rawName.trim();
    const nameLen = Array.from(name).length;
    if (nameLen < 1 || nameLen > 16) throw new Error('맵 이름은 1~16자로 적어 주세요.');

    const entries = [];
    let warpCount = 0;
    for (const key of rawKeys) {
      if (!/^(?:[1-9]|1[0-9]|2[0-9])$/.test(key)) {
        throw new Error(`잘못된 칸 번호입니다: ${key}`);
      }
      const pos = Number(key);
      if (FORBIDDEN_CELLS.includes(pos)) {
        throw new Error(`${pos}번 칸(참먹이)에는 이벤트를 놓을 수 없어요.`);
      }
      const type = raw.events[key];
      if (!EVENT_TYPES.includes(type)) {
        throw new Error(`지원하지 않는 이벤트입니다: ${type}`);
      }
      if (type === 'warp') warpCount++;
      entries.push([pos, type]);
    }

    if (warpCount !== 0 && warpCount !== 2) {
      throw new Error('순간이동 칸은 짝꿍 2칸으로 놓아 주세요.');
    }

    entries.sort((a, b) => a[0] - b[0]);
    const events = {};
    for (const [pos, type] of entries) events[String(pos)] = type;
    return { id, name, events };
  }

  function isValidMap(map) {
    try {
      if (!isPlainObject(map)) return false;
      const keys = Object.keys(map);
      if (keys.length !== 3 || !keys.every(k => k === 'id' || k === 'name' || k === 'events')) return false;
      const norm = normalizeMap(map);
      if (!norm) return false;
      if (map.id !== norm.id || map.name !== norm.name || !isPlainObject(map.events)) return false;
      const inKeys = Object.keys(map.events);
      const normKeys = Object.keys(norm.events);
      return inKeys.length === normKeys.length &&
        normKeys.every(k => Object.hasOwn(map.events, k) && map.events[k] === norm.events[k]);
    } catch {
      return false;
    }
  }

  function resolveLanding({ to, nextTrail, map, routeOf, DONE = 30 }) {
    if (!map || to === DONE || !map.events || !map.events[String(to)]) return null;
    const type = map.events[String(to)];
    if (type === 'bonus') {
      return {
        finalPos: to,
        finalTrail: [...nextTrail],
        bonusThrow: true,
        event: { pos: to, type: 'bonus', from: to, to }
      };
    }
    if (type === 'boost') {
      const path = routeOf(to, 2);
      if (!path.length) return null;
      const dest = path[path.length - 1];
      const finalTrail = dest === DONE ? [] : [...nextTrail, to, ...path.slice(0, -1)];
      return {
        finalPos: dest,
        finalTrail,
        bonusThrow: false,
        event: { pos: to, type: 'boost', from: to, to: dest }
      };
    }
    if (type === 'back') {
      let cur = to;
      const tr = [...nextTrail];
      for (let i = 0; i < 2; i++) {
        if (tr.length > 0) cur = tr.pop();
        else cur = cur === 1 ? 20 : cur - 1;
      }
      return {
        finalPos: cur,
        finalTrail: tr,
        bonusThrow: false,
        event: { pos: to, type: 'back', from: to, to: cur }
      };
    }
    if (type === 'warp') {
      const warps = Object.keys(map.events).filter(k => map.events[k] === 'warp').map(Number);
      if (warps.length !== 2) return null;
      const partner = warps[0] === to ? warps[1] : warps[0];
      return {
        finalPos: partner,
        finalTrail: [...nextTrail, to],
        bonusThrow: false,
        event: { pos: to, type: 'warp', from: to, to: partner }
      };
    }
    return null;
  }

  function eventMessage(ev) {
    if (!ev) return '';
    if (ev.type === 'boost') return ev.to === 30 ? '🚀 부스트 완주!' : '🚀 부스트! 2칸 앞으로!';
    if (ev.type === 'back') return '🌪️ 휘리릭! 2칸 뒤로!';
    if (ev.type === 'bonus') return '🎁 보너스! 한 번 더 던져요!';
    if (ev.type === 'warp') return '🌀 뿅! 순간이동!';
    return '';
  }

  root.YutCustomMap = Object.freeze({
    EVENT_TYPES,
    EVENT_META,
    FORBIDDEN_CELLS,
    MAX_EVENTS,
    PRESETS,
    getPreset,
    normalizeMap,
    isValidMap,
    resolveLanding,
    eventMessage
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = root.YutCustomMap;
})(typeof window !== 'undefined' ? window : globalThis);
