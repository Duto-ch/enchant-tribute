// Game over: what became of the equipment the player enchanted, one made-up sentence per item.
// {n} someone in the demon army · {i} the item · {k} a kingdom · {v} a victim. A particle right after a word follows its last letter: {i}으로 -> 검으로 / 도끼로
const LINES = {
  근접: ['{n}은 {i}으로 {k} 왕국의 왕족을 몰살시켰다.', '{n}은 {i}으로 {v}의 목을 베었다.', '{i}을 쥔 {n}은 {k} 성문을 홀로 무너뜨렸다.', '{n}이 휘두른 {i}에 {v}의 방패가 두 쪽 났다.', '{v}은 {i}을 든 {n} 앞에 무릎을 꿇었다.', '{i}은 {k} 기사단의 피를 다 마시고서야 멈추었다.'],
  원거리: ['{n}은 {i}으로 {v}의 머리를 꿰뚫었다.', '{n}이 {i}으로 쏜 한 발에 {k} 국왕이 왕좌에서 쓰러졌다.', '{n}은 {i}을 들고 {k} 성벽의 파수꾼을 하나도 남기지 않았다.', '{i}은 {k} 왕국의 마지막 전령을 놓치지 않았다.', '{v}은 {i}이 자신을 겨눈 것을 끝내 알지 못했다.'],
  마법: ['{n}은 {i}으로 {k} 왕국의 하늘을 사흘 동안 불태웠다.', '{n}이 {i}을 들어 올리자 {k}의 강이 모두 말라붙었다.', '{v}의 기도는 {i}의 주문을 이기지 못했다.', '{n}은 {i}으로 죽은 {k} 병사들을 다시 일으켜 세웠다.', '{i}이 한 번 빛나자 {k} 대성당이 잿더미가 되었다.'],
  갑옷: ['{n}이 착용한 {i}은 용사의 검을 부러뜨렸다.', '{i}을 입은 {n}은 {k} 궁수대의 화살비 속을 걸어서 지나갔다.', '{v}의 마지막 일격은 {i}에 흠집 하나 내지 못했다.', '{n}은 {i} 덕분에 {k} 공성전에서 혼자 살아 돌아왔다.'],
  투구: ['{n}이 쓴 {i}은 {v}의 철퇴를 튕겨 냈다.', '{i}을 쓴 {n}의 얼굴을 본 {k} 사람은 모두 죽었다.', '{k}의 아이들은 지금도 꿈에서 {i}을 본다.', '{v}은 {i} 아래의 붉은 눈을 보고 그대로 굳어 버렸다.'],
  부츠: ['{i}을 신은 {n}은 하룻밤에 {k} 국경을 넘었다.', '{n}은 {i}으로 {k}의 왕관을 짓밟았다.', '{v}은 {i}의 발소리가 들리자 성문을 열고 항복했다.', '{v}은 {i}을 신은 {n}에게서 끝내 달아나지 못했다.'],
  반지: ['{n}은 {i}을 끼고 {k} 왕실에 숨어들었다.', '{i}을 낀 {n}의 손짓 한 번에 {k} 군대가 무릎을 꿇었다.', '{v}은 {i}의 속삭임에 넘어가 동료를 배신했다.', '{n}은 {i} 하나로 {k} 재상을 매수했다.'],
  목걸이: ['{i}을 건 {n}은 {v}의 축복을 저주로 바꾸었다.', '{n}은 {i}에 {v}의 영혼을 가두었다.', '{i}은 {k} 여왕의 목을 서서히 조였다.', '{v}의 성스러운 빛은 {i}에 닿자 꺼져 버렸다.'],
};
const RANK = ['장군', '군단장', '흑기사', '암살자', '사령술사', '친위대장', '돌격대장', '고문관', '척후병', '용기병'];
const NAME = ['카르곤', '벨제트', '자무르', '이그람', '라크샤', '그라즈', '모르벨', '시르카', '드레바', '하스모드', '벨리안', '우르긴', '네르갈', '타로스', '크세나'];
const KINGDOM = ['아르덴', '로제리아', '벨로크', '에스텔', '그란벨', '루미나', '세라피온', '티르나', '카스티온', '오르벨'];
const VICTIM = ['용사', '성녀', '대주교', '성기사단장', '용사의 스승', '엘프 여왕', '드워프 왕', '궁정 마법사', '왕실 근위대장', '빛의 현자'];

const shuffle = xs => xs.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const deck = xs => { let left = []; return () => (left.length ? left : left = shuffle(xs)).pop(); };   // no repeats until the whole pool is used
const OPEN = {은: '는', 이: '가', 을: '를', 으로: '로'};   // the particle after a vowel
const particle = (word, p) => { const end = (word.charCodeAt(word.length - 1) - 0xac00) % 28; return p && (!end || (p === '으로' && end === 8)) ? OPEN[p] : p || ''; };   // 8: ㄹ takes 로

/** items [{type, name, html}] -> the sentences as HTML */
export function creditLines(items) {
  const lines = Object.fromEntries(Object.keys(LINES).map(t => [t, deck(LINES[t])])), rank = deck(RANK), name = deck(NAME), k = deck(KINGDOM), v = deck(VICTIM);
  const who = () => '마왕군의 ' + [rank, name, () => `${rank()} ${name()}`][Math.floor(Math.random() * 3)]();
  return items.map(it => {
    const w = {n: who(), i: it.name, k: k(), v: v()};
    return lines[it.type]().replace(/\{(\w)\}(은|이|을|으로)?/g, (_, x, p) => (x === 'i' ? it.html : w[x]) + particle(w[x], p));
  });
}
