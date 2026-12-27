// 나만의 이야기책 글 — 전역 window.MyStoryText (명세: docs/english_spec.md §10)
// 고른 블록(choice)을 저장 글자로 바꾸고, 영어·한국어 문장과 「친구 찾기」 보기를 만든다. 화면·노션을 모르는 순수 계산이다.
(function (root) {
  'use strict';
  const capital = text => text[0].toUpperCase() + text.slice(1);
  /** 받침이 있으면 앞 글자, 없으면 뒤 글자 (과/와, 을/를) */
  const josa = (word, yes, no) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? yes : no);

  function create(data) {
    const keys = data.steps.flatMap(step => step.keys);
    const item = (choice, key) => data.parts[key].items.find(one => one.id === choice[key]);
    const asked = (choice, key) => { const need = data.parts[key].need; return !need || choice[need.key] !== need.not; };

    /** 저장 글자: 고른 id를 차례대로 점으로 잇는다. 묻지 않은 칸은 - */
    const encode = choice => keys.map(key => asked(choice, key) ? choice[key] : '-').join('.');
    /** 저장 글자를 되돌린다. 모르는 값이 있으면 null */
    function decode(code) {
      const values = String(code).split('.');
      if (values.length !== keys.length) return null;
      const choice = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
      for (const key of keys) {
        if (!asked(choice, key)) choice[key] = data.first[key];
        else if (!item(choice, key)) return null;
      }
      return choice;
    }

    // 문장 조각: 고른 낱말은 { t, key }, 나머지는 글자. 화면이 고른 낱말에 색을 입힌다
    const plain = parts => parts.map(part => typeof part === 'string' ? part : part.t).join('');
    const word = (choice, key) => ({ t: item(choice, key).en, key });

    function looks(choice) {
      const en = [`${capital(choice.who)} has `, word(choice, 'length'), ' ', word(choice, 'shape'), ' ', word(choice, 'hair'), ' hair and ', word(choice, 'eyes'), ' eyes.'];
      const ko = `${item(choice, 'length').ko} ${item(choice, 'hair').ko} ${item(choice, 'shape').ko}에 ${item(choice, 'eyes').ko} 눈이에요.`;
      return { en, ko };
    }
    function clothes(choice) {
      const dress = choice.top === 'dress', topKo = `${item(choice, 'topColor').ko} ${item(choice, 'top').ko}`;
      const en = [`${capital(choice.who)} is wearing a `, word(choice, 'topColor'), ' ', word(choice, 'top')];
      if (dress) return { en: [...en, '.'], ko: `${josa(topKo, '을', '를')} 입고 있어요.` };
      en.push(choice.bottom === 'pants' ? ' and ' : ' and a ', word(choice, 'bottomColor'), ' ', word(choice, 'bottom'), '.');
      return { en, ko: `${josa(topKo, '과', '와')} ${josa(`${item(choice, 'bottomColor').ko} ${item(choice, 'bottom').ko}`, '을', '를')} 입고 있어요.` };
    }
    function extras(choice) {
      const glasses = choice.glasses !== 'none', cap = choice.cap !== 'none';
      if (!glasses && !cap) return null;
      const en = [`${capital(choice.who)} is wearing `], ko = [];
      if (glasses) { en.push({ t: 'glasses', key: 'glasses' }); ko.push('안경'); }
      if (glasses && cap) en.push(' and ');
      if (cap) { en.push('a ', word(choice, 'cap'), ' cap'); ko.push(`${item(choice, 'cap').ko} 모자`); }
      return { en: [...en, '.'], ko: `${josa(glasses && cap ? `${josa(ko[0], '과', '와')} ${ko[1]}` : ko[0], '을', '를')} 쓰고 있어요.` };
    }

    /** 책 네 쪽: 표지 · 생김새 · 옷차림 · 친구 찾기 */
    function pages(choice) {
      const { who } = choice, name = item(choice, 'name'), him = who === 'he' ? 'him' : 'her';
      const line = (en, ko) => ({ en: [en], ko });
      return [
        { kind: 'cover', title: `Find ${name.en}!`, lines: [line(`This is my friend, ${name.en}.`, `내 친구 ${name.be}.`)] },
        { kind: 'looks', title: 'Look!', lines: [line(`What does ${who} look like?`, '어떻게 생겼나요?'), looks(choice)] },
        { kind: 'clothes', title: 'Clothes', lines: [line(`What is ${who} wearing?`, '무엇을 입고 있나요?'), clothes(choice), extras(choice)].filter(Boolean) },
        { kind: 'find', title: `Where is ${name.en}?`, lines: [line(`Find my friend, ${name.en}!`, `내 친구 ${josa(name.ko, '을', '를')} 찾아보세요!`)],
          yes: line(`You found ${him}! ${capital(who)} looks cool!`, '찾았어요! 정말 멋져요!') }
      ];
    }
    /** 이 책의 문장을 한 줄씩 (소리·저장 메모용) */
    const script = page => page.lines.map(one => plain(one.en)).join(' ');

    /** 친구 찾기 보기 넷: 주인공 하나와, 한 군데씩만 다른 셋. 셋은 서로 다른 곳이 바뀐다 */
    function lineup(choice, random = Math.random) {
      const shuffle = list => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
      const spots = shuffle(['length', 'shape', 'hair', 'eyes', 'topColor', 'bottomColor', 'glasses', 'cap'].filter(key => asked(choice, key))).slice(0, 3);
      return shuffle([{ choice, right: true }, ...spots.map(key => ({ choice: { ...choice, [key]: item(choice, key).far }, right: false, spot: key }))]);
    }
    return { keys, item, asked, encode, decode, plain, looks, clothes, extras, pages, script, lineup };
  }

  root.MyStoryText = { create, josa };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MyStoryText;
})(typeof window !== 'undefined' ? window : globalThis);
