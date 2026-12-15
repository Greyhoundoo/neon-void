/* ===================================================================
   НЕОН БЕЗДНА — весь игровой контент: оружие, пилоты, лаборатория,
   улучшения забега, реликвии, враги, боссы, достижения, мутаторы.
   =================================================================== */
(function () {
  'use strict';
  const VR = window.VR;

  /* ================= ОРУЖИЕ ================= */
  VR.WEAPONS = {
    blaster: {
      id: 'blaster', name: 'ИМПУЛЬС', desc: 'Импульсник орбитальной гвардии. Ровный темп.',
      cd: 0.19, dmg: 10, speed: 300, count: 1, spread: 0.06, jitter: 0.03,
      life: 1.15, size: 2, color: '#7df9ff', sfx: 'blaster', cost: 0,
      perk: 'КОПЬЁ', perkDesc: 'снаряды пробивают +2 врага',
      perkApply: function (o) { o.pierce = (o.pierce || 0) + 2; }
    },
    shotgun: {
      id: 'shotgun', name: 'ДРОБОВИК', desc: 'Картечь не прощает промахов. И не прощает близости.',
      cd: 0.62, dmg: 7.5, speed: 265, count: 5, spread: 0.62, jitter: 0.05,
      life: 0.44, size: 2, color: '#ffd166', sfx: 'shotgun', cost: 100,
      perk: 'КАРТЕЧЬ', perkDesc: '+2 картечины в залпе',
      perkApply: function (o) { o.count += 2; }
    },
    smg: {
      id: 'smg', name: 'РОЙ', desc: 'Роевой автомат подполья. Быстро и без прицела.',
      cd: 0.075, dmg: 5.5, speed: 340, count: 1, spread: 0.16, jitter: 0.09,
      life: 0.9, size: 1.6, color: '#b6ff6a', sfx: 'smg', cost: 160,
      perk: 'ОСА', perkDesc: '+12% крит и +1 пробитие',
      perkApply: function (o) { o.pierce = (o.pierce || 0) + 1; o.critBonus = 0.12; }
    },
    rail: {
      id: 'rail', name: 'РЕЛЬСА', desc: 'Игла, которая не замечает броню.',
      cd: 0.95, dmg: 52, speed: 820, count: 1, spread: 0.005, jitter: 0.004,
      life: 1.2, size: 1.5, pierce: 8, color: '#c08bff', sfx: 'rail', cost: 280,
      perk: 'ГАРПУН', perkDesc: '+40% урона и +3 пробития',
      perkApply: function (o) { o.dmg *= 1.4; o.pierce = (o.pierce || 0) + 3; }
    },
    rocket: {
      id: 'rocket', name: 'РАКЕТА', desc: 'Площадь — тоже цель.',
      cd: 0.85, dmg: 24, speed: 215, count: 1, spread: 0.02, jitter: 0.01,
      life: 1.5, size: 3, explode: 24, color: '#ff8a5b', sfx: 'rocket', cost: 380,
      perk: 'ТАКТИКА', perkDesc: '+50% радиус взрыва',
      perkApply: function (o) { o.explode = (o.explode || 0) * 1.5; }
    },
    laser: {
      id: 'laser', name: 'ЛУЧ', desc: 'Режет всё, что успело встать на линию.',
      cd: 0.1, dmg: 6, speed: 560, count: 1, spread: 0.02, jitter: 0.01,
      life: 0.55, size: 1.3, pierce: 2, color: '#ff5ea8', sfx: 'laser', cost: 520,
      perk: 'РЕЗАК', perkDesc: '+1 снаряд и +2 пробития',
      perkApply: function (o) { o.count += 1; o.pierce = (o.pierce || 0) + 2; }
    },
    tesla: {
      id: 'tesla', name: 'ТЕСЛА', desc: 'Молния ищет следующего.',
      cd: 0.34, dmg: 9, speed: 430, count: 1, spread: 0.08, jitter: 0.06,
      life: 0.5, size: 2.2, color: '#8be9ff', sfx: 'tesla', cost: 640,
      chain: true, pierce: 1,
      perk: 'ШТОРМ', perkDesc: 'разряд цепляет ещё +2 цели',
      perkApply: function (o) { o.chainExtra = 2; }
    },
    plasma: {
      id: 'plasma', name: 'ПЛАЗМА', desc: 'Медленно. Больно. Необратимо.',
      cd: 0.7, dmg: 26, speed: 190, count: 1, spread: 0.02, jitter: 0.01,
      life: 1.6, size: 4, pierce: 3, explode: 20, color: '#b78bff', sfx: 'plasma', cost: 760,
      perk: 'СИНГУЛЯРНОСТЬ', perkDesc: 'взрыв вдвое больше и замедляет',
      perkApply: function (o) { o.explode = (o.explode || 0) * 2; o.freeze = 0.35; }
    }
  };
  VR.WEAPON_LIST = ['blaster', 'shotgun', 'smg', 'rail', 'rocket', 'laser', 'tesla', 'plasma'];

  /* --- оружие второго поколения --- */
  VR.WEAPONS.mines = {
    id: 'mines', name: 'МИНЁР', desc: 'Ты не гонишься. Ты ждёшь.',
    cd: 1.05, dmg: 30, speed: 125, count: 1, spread: 0.06, jitter: 0.02,
    life: 1.0, size: 3, explode: 30, mine: true, color: '#ffcf5c', sfx: 'rocket', cost: 820,
    perk: 'ЗАСАДА', perkDesc: 'мины крупнее и бьют сильнее',
    perkApply: function (o) { o.explode *= 1.35; o.dmg *= 1.25; }
  };
  VR.WEAPONS.boomerang = {
    id: 'boomerang', name: 'БУМЕРАНГ', desc: 'Уходит — чтобы вернуться. И забрать.',
    cd: 0.55, dmg: 11, speed: 300, count: 1, spread: 0.03, jitter: 0.01,
    life: 1.15, size: 2.4, pierce: 99, boomerang: true, color: '#5cffb0', sfx: 'laser', cost: 900,
    perk: 'ВИХРЬ', perkDesc: '+2 бумеранга в залпе',
    perkApply: function (o) { o.count += 2; }
  };
  VR.WEAPON_LIST.push('mines', 'boomerang');

  /* ================= ПИЛОТЫ ================= */
  VR.CHARS = {
    vega: {
      id: 'vega', name: 'ВЕГА', role: 'Универсал',
      desc: '+10% скорострельности. Ровный старт.',
      cost: 0, color: '#7df9ff',
      mod: function (st) { st.frMul += 0.10; }
    },
    krug: {
      id: 'krug', name: 'КРУГ', role: 'Танк',
      desc: '+60 HP, +2 брони, −10% скорости.',
      cost: 300, color: '#ffb457',
      mod: function (st) { st.hpBonus += 60; st.armor += 2; st.moveMul -= 0.10; }
    },
    zip: {
      id: 'zip', name: 'ЗИП', role: 'Спринтер',
      desc: '+18% скорости, рывок на 35% быстрее.',
      cost: 380, color: '#b6ff6a',
      mod: function (st) { st.moveMul += 0.18; st.dashCdMul *= 0.65; }
    },
    nul: {
      id: 'nul', name: 'НУЛЬ', role: 'Инженер',
      desc: 'Старт с 2 дронами-спутниками. +25% опыта.',
      cost: 550, color: '#c98bff',
      mod: function (st) { st.orbs += 2; st.xpMul += 0.25; }
    },
    rage: {
      id: 'rage', name: 'ЯРОСТЬ', role: 'Берсерк',
      desc: '−20 HP, +15% урона, ещё +25% при HP ниже 50%.',
      cost: 750, color: '#ff5c7a',
      mod: function (st) { st.hpBonus -= 20; st.dmgMul += 0.15; st.berserk += 1; }
    }
  };
  VR.CHAR_LIST = ['vega', 'krug', 'zip', 'nul', 'rage'];

  /* ================= ЛАБОРАТОРИЯ ================= */
  VR.META = [
    { id: 'plate', name: 'ПЛАСТИНЫ', desc: '+18 макс. HP', max: 8, cost: function (l) { return 25 + 15 * l; }, apply: function (st) { st.hpBonus += 18; } },
    { id: 'cal', name: 'КАЛИБРОВКА', desc: '+6% урона', max: 10, cost: function (l) { return 30 + 18 * l; }, apply: function (st) { st.dmgMul += 0.06; } },
    { id: 'cool', name: 'СМАЗКА', desc: '+5% скорострельности', max: 10, cost: function (l) { return 30 + 18 * l; }, apply: function (st) { st.frMul += 0.05; } },
    { id: 'thrust', name: 'ДВИГАТЕЛЬ', desc: '+4% скорости', max: 8, cost: function (l) { return 28 + 16 * l; }, apply: function (st) { st.moveMul += 0.04; } },
    { id: 'nano', name: 'НАНОРЕГЕН', desc: '+0.3 HP в секунду', max: 6, cost: function (l) { return 45 + 25 * l; }, apply: function (st) { st.regen += 0.3; } },
    { id: 'grav', name: 'ГРАВИТОН', desc: '+20% радиус подбора', max: 5, cost: function (l) { return 25 + 15 * l; }, apply: function (st) { st.magnet += 7; } },
    { id: 'luck', name: 'УДАЧА', desc: '+8% шанс редких карт', max: 5, cost: function (l) { return 40 + 30 * l; }, apply: function (st) { st.rareBias += 0.08; } },
    { id: 'reserve', name: 'РЕЗЕРВ', desc: '+1 заряд рывка', max: 2, cost: function (l) { return l === 0 ? 120 : 300; }, apply: function (st) { st.dashMax += 1; } },
    { id: 'shield', name: 'ЩИТ', desc: 'Щит поглощает один удар', max: 2, cost: function (l) { return l === 0 ? 150 : 380; }, apply: function (st) { st.shield += 1; } },
    { id: 'greed', name: 'СБОР', desc: '+12% ядер за забег', max: 6, cost: function (l) { return 50 + 30 * l; }, apply: function (st) { st.coreMul += 0.12; } },
    { id: 'critm', name: 'ОПТИКА', desc: '+4% шанс крита', max: 5, cost: function (l) { return 55 + 35 * l; }, apply: function (st) { st.crit += 0.04; } },
    { id: 'startw', name: 'АРСЕНАЛ', desc: 'Старт с 2 слотами оружия', max: 1, cost: function () { return 250; }, apply: function (st) { st.startSlots += 1; } }
  ];

  /* ================= УЛУЧШЕНИЯ ЗАБЕГА ================= */
  const U = [];
  function up(o) { U.push(o); }

  up({ id: 'dmg', name: 'БОЕГОЛОВКИ', rare: 'common', max: 10, desc: '+12% урона', apply: function (st) { st.dmgMul += 0.12; } });
  up({ id: 'rate', name: 'ОХЛАЖДЕНИЕ', rare: 'common', max: 10, desc: '+11% скорострельности', apply: function (st) { st.frMul += 0.11; } });
  up({ id: 'hp', name: 'ПЛАСТИНЫ', rare: 'common', max: 8, desc: '+18 макс. HP', apply: function (st) { st.hpBonus += 18; } });
  up({ id: 'speed', name: 'ГУСЕНИЦЫ', rare: 'common', max: 6, desc: '+7% скорости движения', apply: function (st) { st.moveMul += 0.07; } });
  up({ id: 'pspeed', name: 'УСКОРИТЕЛЬ', rare: 'common', max: 5, desc: '+16% скорости снарядов', apply: function (st) { st.projSpdMul += 0.16; } });
  up({ id: 'magnet', name: 'ГРАВИТОН', rare: 'common', max: 4, desc: '+12 радиус подбора опыта', apply: function (st) { st.magnet += 12; } });
  up({ id: 'xp', name: 'СИНТЕЗ', rare: 'common', max: 5, desc: '+15% получаемого опыта', apply: function (st) { st.xpMul += 0.15; } });
  up({ id: 'dashcd', name: 'ТУРБИНА', rare: 'common', max: 5, desc: '−12% перезарядки рывка', apply: function (st) { st.dashCdMul *= 0.88; } });
  up({ id: 'armor', name: 'КОМПОЗИТ', rare: 'common', max: 5, desc: '−1 получаемый урон', apply: function (st) { st.armor += 1; } });

  up({ id: 'pierce', name: 'БРОНЕБОЙ', rare: 'rare', max: 3, desc: 'Снаряды пробивают +1 врага', apply: function (st) { st.pierce += 1; } });
  up({ id: 'crit', name: 'ПРИЦЕЛ', rare: 'rare', max: 5, desc: '+8% шанс крита', apply: function (st) { st.crit += 0.08; } });
  up({
    id: 'critdmg', name: 'КАЛИБР', rare: 'rare', max: 3, desc: '+40% урона от критов',
    req: function (st, run) { return (run.upcount.crit || 0) > 0 || (run.upcount.critm || 0) > 0; },
    apply: function (st) { st.critMul += 0.4; }
  });
  up({ id: 'extra', name: 'РАЗВЕТВИТЕЛЬ', rare: 'rare', max: 3, desc: '+1 снаряд в залпе', apply: function (st) { st.extra += 1; } });
  up({ id: 'boom', name: 'ВЗРЫВЧАТКА', rare: 'rare', max: 3, desc: 'Снаряды взрываются (радиус +10)', apply: function (st) { st.explodeR += 10; } });
  up({ id: 'bounce', name: 'ОТРАЖЕНИЕ', rare: 'rare', max: 2, desc: 'Снаряды рикошетят от стен +1', apply: function (st) { st.ricochet += 1; } });
  up({ id: 'freeze', name: 'КРИОЗАРЯД', rare: 'rare', max: 2, desc: 'Попадания замедляют врагов', apply: function (st) { st.freeze += 0.25; } });
  up({ id: 'leech', name: 'ВАМПИРИЗМ', rare: 'rare', max: 4, desc: '2.5% нанесённого урона в HP', apply: function (st) { st.leech += 0.025; } });
  up({ id: 'regen', name: 'РЕМОНТ', rare: 'rare', max: 4, desc: '+0.7 HP в секунду', apply: function (st) { st.regen += 0.7; } });
  up({ id: 'thorn', name: 'ШИПЫ', rare: 'rare', max: 3, desc: 'Враги получают 8 урона в упор', apply: function (st) { st.thorns += 8; } });
  up({ id: 'chain', name: 'ЦЕПЬ', rare: 'rare', max: 3, desc: '18% шанс молнии в соседа', apply: function (st) { st.chain += 0.18; } });
  up({ id: 'shards', name: 'ОСКОЛКИ', rare: 'rare', max: 3, desc: '30% шанс взрыва врага при смерти', apply: function (st) { st.shards += 0.3; } });
  up({ id: 'size', name: 'ТЯЖЁЛЫЙ КАЛИБР', rare: 'rare', max: 2, desc: '+1 размер снарядов, +8% урона', apply: function (st) { st.projSize += 1; st.dmgMul += 0.08; } });

  up({ id: 'multi', name: 'МУЛЬТИВЫСТРЕЛ', rare: 'epic', max: 2, desc: '+2 снаряда в залпе', apply: function (st) { st.extra += 2; } });
  up({ id: 'orb', name: 'СПУТНИК', rare: 'epic', max: 3, desc: '+1 дрон-спутник', apply: function (st) { st.orbs += 1; } });
  up({ id: 'aura', name: 'ПОЛЕ', rare: 'epic', max: 3, desc: 'Аура урона вокруг корпуса', apply: function (st) { st.aura += 1; } });
  up({ id: 'berserk', name: 'БЕРСЕРК', rare: 'epic', max: 2, desc: '+20% урона при HP ниже 50%', apply: function (st) { st.berserk += 1; } });
  up({ id: 'contract', name: 'КОНТРАКТ', rare: 'epic', max: 2, desc: '+35% урона, −10% макс. HP', apply: function (st) { st.dmgMul += 0.35; st.hpMul *= 0.9; } });
  up({ id: 'phase', name: 'ФАНТОМ', rare: 'epic', max: 2, desc: 'Дольше неуязвимость после рывка', apply: function (st) { st.phase += 1; } });
  up({ id: 'overcharge', name: 'ПЕРЕГРУЗКА', rare: 'epic', max: 2, desc: '+25% скорострельности, −8% урона', apply: function (st) { st.frMul += 0.25; st.dmgMul *= 0.92; } });
  up({ id: 'sniper', name: 'СНАЙПЕР', rare: 'epic', max: 2, desc: '+10% крит, +50% урон критов', apply: function (st) { st.crit += 0.10; st.critMul += 0.5; } });
  up({ id: 'dashdmg', name: 'ТАРАН', rare: 'epic', max: 2, desc: 'Рывок наносит урон вокруг', apply: function (st) { st.dashDmg += 25; } });
  up({
    id: 'tachyon', name: 'ТАХИОН', rare: 'epic', max: 2, desc: '+30% урона за пробитие',
    req: function (st, run) { return (run.upcount.pierce || 0) >= 2; },
    apply: function (st) { st.dmgMul += 0.30; }
  });

  VR.UPGRADES = U;
  VR.UP_BY_ID = {};
  for (let i = 0; i < U.length; i++) VR.UP_BY_ID[U[i].id] = U[i];

  /* ================= РЕЛИКВИИ (с боссов) ================= */
  VR.RELICS = [    { id: 'blood', name: 'КРОВАВЫЙ КОНТУР', desc: '+30% урона, −15% макс. HP', color: '#ff5c7a', apply: function (st) { st.dmgMul += 0.30; st.hpMul *= 0.85; } },
    { id: 'chrono', name: 'ХРОНОС', desc: '+15% скорости, рывок быстрее на 35%', color: '#7df9ff', apply: function (st) { st.moveMul += 0.15; st.dashCdMul *= 0.65; } },
    { id: 'reaper', name: 'ЖНЕЦ', desc: 'Убийства восстанавливают 2 HP', color: '#5cffb0', apply: function (st) { st.killHeal += 2; } },
    { id: 'conductor', name: 'СВЕРХПРОВОДНИК', desc: 'Пули цепляют молнией', color: '#8be9ff', apply: function (st) { st.chain += 0.22; } },
    { id: 'gravity', name: 'ГРАВИТАТОР', desc: 'Опыт летит со всей арены', color: '#ffcf5c', apply: function (st) { st.magnet += 500; } },
    { id: 'bounce', name: 'ОТРАЖАТЕЛЬ', desc: 'Пули рикошетят от стен', color: '#c08bff', apply: function (st) { st.ricochet += 2; } },
    { id: 'ash', name: 'ПЕПЕЛ', desc: 'Враги взрываются при смерти', color: '#ff8a5b', apply: function (st) { st.shards += 0.45; } },
    { id: 'bulwark', name: 'ОПЛОТ', desc: '+30 HP и +2 брони', color: '#9dc6ff', apply: function (st) { st.hpBonus += 30; st.armor += 2; } },
    { id: 'vampire', name: 'ВАМПИР', desc: '+5% вампиризма', color: '#ff4d6d', apply: function (st) { st.leech += 0.05; } },
    { id: 'frost', name: 'АБСОЛЮТ', desc: 'Попадания сильно замедляют', color: '#a6e9ff', apply: function (st) { st.freeze += 0.35; } },
    { id: 'glass', name: 'СТЕКЛЯННАЯ ПУШКА', desc: '+55% урона, −30% макс. HP', color: '#ff9d3c', apply: function (st) { st.dmgMul += 0.55; st.hpMul *= 0.7; } },
    { id: 'engine', name: 'ФОРСАЖ', desc: '+1 заряд рывка и +8% скорости', color: '#b6ff6a', apply: function (st) { st.dashMax += 1; st.moveMul += 0.08; } },
    { id: 'vulture', name: 'СТЕРВЯТНИК', desc: 'Элита и боссы дают больше ядер', color: '#ffcf5c', apply: function (st) { st.coreMul += 0.25; } },
    { id: 'aegis', name: 'ЭГИДА', desc: '+1 щит, поглощающий удар', color: '#54e6ff', apply: function (st) { st.shield += 1; } },
    { id: 'core', name: 'ЯДРО', desc: '+1 дрон-спутник', color: '#c98bff', apply: function (st) { st.orbs += 1; } },
    { id: 'precision', name: 'ТОЧНОСТЬ', desc: '+8% крит и +30% урон критов', color: '#ffd166', apply: function (st) { st.crit += 0.08; st.critMul += 0.3; } },
    { id: 'relay', name: 'РЕЛЕ', desc: '+12% скорострельности', color: '#5cffb0', apply: function (st) { st.frMul += 0.12; } },
    { id: 'breaker', name: 'ЩИТОЛОМ', desc: 'Урон по щитам врагов удвоен', color: '#ff8a5b', apply: function (st) { st.shieldBreak += 1; } }
  ];

  /* ================= ВРАГИ ================= */
  VR.ENEMIES = {
    grunt: { hp: 15, speed: 44, r: 5, dmg: 9, xp: 2, color: '#ff3ea5', score: 10, shape: 'diamond' },
    swarm: { hp: 5, speed: 86, r: 3, dmg: 5, xp: 1, color: '#ff8ad0', score: 5, shape: 'dot' },
    runner: { hp: 11, speed: 58, r: 4, dmg: 8, xp: 2, color: '#ffd93d', score: 12, shape: 'tri' },
    shooter: { hp: 22, speed: 30, r: 5, dmg: 7, xp: 3, color: '#59d8ff', score: 16, shape: 'hex' },
    splitter: { hp: 34, speed: 40, r: 6, dmg: 9, xp: 3, color: '#8cff6a', score: 18, shape: 'oct' },
    tank: { hp: 80, speed: 26, r: 8, dmg: 14, xp: 5, color: '#ff9d3c', score: 30, shape: 'square' },
    bomber: { hp: 26, speed: 54, r: 6, dmg: 8, xp: 3, color: '#c07bff', score: 20, shape: 'bomb' },
    sniper: { hp: 20, speed: 22, r: 5, dmg: 12, xp: 4, color: '#ff5e5e', score: 26, shape: 'cross' },
    healer: { hp: 30, speed: 32, r: 6, dmg: 6, xp: 5, color: '#5cffb0', score: 28, shape: 'heal' },
    orbiter: { hp: 26, speed: 64, r: 5, dmg: 9, xp: 4, color: '#ffb0ff', score: 24, shape: 'orbit' },
    boss: { hp: 420, speed: 24, r: 16, dmg: 18, xp: 26, color: '#ff4d6d', score: 250, shape: 'boss' }
  };

  VR.ENEMIES.hopper = { hp: 26, speed: 62, r: 5, dmg: 11, xp: 3, color: '#ffcf5c', score: 22, shape: 'hopper' };
  VR.ENEMIES.shield = { hp: 58, speed: 30, r: 7, dmg: 12, xp: 6, color: '#59d8ff', score: 34, shape: 'shield' };

  VR.ENEMY_NAMES = {
    grunt: 'ПЕХОТА', swarm: 'РОЙ', runner: 'БЕГУН', shooter: 'СТРЕЛОК',
    splitter: 'ДЕЛЯЩИЙСЯ', tank: 'ТАНК', bomber: 'БОМБЕР', sniper: 'СНАЙПЕР',
    healer: 'ЛЕКАРЬ', orbiter: 'ОРБИТЕР', hopper: 'ПРЫГУН', shield: 'ЩИТОНОС'
  };

  /* ================= БОССЫ ================= */
  VR.BOSSES = [
    {
      id: 0, name: 'МАТКА', color: '#ff4d6d', r: 23,
      hpBase: 340, hpPer: 62, speed: 26,
      attacks: ['radial', 'spiral', 'charge', 'summon']
    },
    {
      id: 1, name: 'КАРАТЕЛЬ', color: '#ff9d3c', r: 21,
      hpBase: 400, hpPer: 70, speed: 30,
      attacks: ['charge', 'spread', 'summon', 'charge']
    },
    {
      id: 2, name: 'ХАОС', color: '#c98bff', r: 24,
      hpBase: 440, hpPer: 76, speed: 22,
      attacks: ['teleport', 'ring', 'spiral', 'summon']
    }
  ];

  VR.BOSSES.push({
    id: 3, name: 'МАЯК', color: '#5cffb0', r: 22,
    hpBase: 470, hpPer: 84, speed: 20,
    attacks: ['laser', 'ring', 'spread', 'summon']
  });

  /* ================= ДОСТИЖЕНИЯ ================= */
  VR.ACH = [
    { id: 'first', name: 'ПЕРВАЯ КРОВЬ', desc: 'Убить 100 врагов', reward: 40, check: function (s) { return s.kills >= 100; } },
    { id: 'boss1', name: 'ГРОМОБОЙ', desc: 'Убить первого босса', reward: 60, check: function (s) { return s.bosses >= 1; } },
    { id: 'wave10', name: 'ГЛУБЖЕ', desc: 'Дойти до 10-й волны', reward: 80, check: function (s) { return s.bestWave >= 10; } },
    { id: 'wave15', name: 'БЕЗДОННЫЙ', desc: 'Дойти до 15-й волны', reward: 120, check: function (s) { return s.bestWave >= 15; } },
    { id: 'wave20', name: 'ЗА ГОРИЗОНТОМ', desc: 'Дойти до 20-й волны', reward: 200, check: function (s) { return s.bestWave >= 20; } },
    { id: 'kills500', name: 'МЯСОРУБКА', desc: '500 убийств всего', reward: 60, check: function (s) { return s.kills >= 500; } },
    { id: 'kills2000', name: 'ЧИСТИЛИЩЕ', desc: '2000 убийств всего', reward: 150, check: function (s) { return s.kills >= 2000; } },
    { id: 'runs10', name: 'ПРИВЫЧКА', desc: '10 забегов', reward: 80, check: function (s) { return s.runs >= 10; } },
    { id: 'runs25', name: 'ОБРЕЧЁННЫЙ', desc: '25 забегов', reward: 150, check: function (s) { return s.runs >= 25; } },
    { id: 'combo30', name: 'СЕРИЯ', desc: 'Комбо из 30 убийств', reward: 100, check: function (s) { return (s.maxCombo || 0) >= 30; } },
    { id: 'relic3', name: 'КОЛЛЕКЦИОНЕР', desc: '3 реликвии за один забег', reward: 80, check: function (s) { return (s.maxRelics || 0) >= 3; } },
    { id: 'lab5', name: 'ИНЖЕНЕР', desc: '5 улучшений лаборатории', reward: 100, check: function (s, S) { return totalMeta(S) >= 5; } },
    { id: 'lab15', name: 'МАГИСТР', desc: '15 улучшений лаборатории', reward: 220, check: function (s, S) { return totalMeta(S) >= 15; } },
    { id: 'allw', name: 'АРСЕНАЛ', desc: 'Открыть всё оружие', reward: 200, check: function (s, S) { return S.weapons.length >= VR.WEAPON_LIST.length; } },
    { id: 'allc', name: 'ЭКИПАЖ', desc: 'Открыть всех пилотов', reward: 250, check: function (s, S) { return S.chars.length >= VR.CHAR_LIST.length; } },
    { id: 'threat3', name: 'МАЗОХИСТ', desc: 'Выжить на угрозе 3+', reward: 180, check: function (s, S, run) { return (S.threat || 0) >= 3 && run && run.wave >= 10; } },
    { id: 'wave25', name: 'ПРЕДЕЛ', desc: 'Дойти до 25-й волны', reward: 260, check: function (s) { return s.bestWave >= 25; } },
    { id: 'wave30', name: 'ЛЕГЕНДА', desc: 'Дойти до 30-й волны', reward: 400, check: function (s) { return s.bestWave >= 30; } },
    { id: 'kills5000', name: 'ПОЖИРАТЕЛЬ', desc: '5000 убийств всего', reward: 300, check: function (s) { return s.kills >= 5000; } },
    { id: 'relic5', name: 'СОБИРАТЕЛЬ', desc: '5 реликвий за один забег', reward: 180, check: function (s) { return (s.maxRelics || 0) >= 5; } },
    { id: 'allboss', name: 'ОХОТНИК', desc: 'Встретить всех боссов', reward: 300, check: function (s, S) { return Object.keys(S.codex.b || {}).length >= 4; } },
    { id: 'endClosed', name: 'ТИШИНА', desc: 'Закрыть разлом', reward: 250, check: function (s) { return (s.closed || 0) >= 1; } },
    { id: 'endOpen', name: 'ОТКРЫТЫЙ КАНАЛ', desc: 'Оставить разлом открытым', reward: 250, check: function (s) { return (s.opened || 0) >= 1; } },
    { id: 'bothEnds', name: 'ДВЕ СТОРОНЫ', desc: 'Увидеть оба финала', reward: 500, check: function (s) { return (s.closed || 0) >= 1 && (s.opened || 0) >= 1; } }
  ];
  function totalMeta(S) {
    let n = 0;
    for (const k in S.meta) n += S.meta[k] || 0;
    return n;
  }
  VR.totalMeta = totalMeta;

  /* ================= МУТАТОРЫ ДНЯ ================= */
  VR.DAILY = [
    { name: 'ДВОЙНЫЕ ЯДРА', desc: 'ядра ×2', cores: 2, ehp: 1, edmg: 1, pdmg: 1, espd: 1 },
    { name: 'СТЕКЛО', desc: 'враги бьют больнее, но и вы бьёте сильнее', cores: 1.5, ehp: 1, edmg: 1.35, pdmg: 1.3, espd: 1 },
    { name: 'СПЕШКА', desc: 'все быстрее', cores: 1.5, ehp: 1, edmg: 1, pdmg: 1, espd: 1.3 },
    { name: 'БРОНЯ', desc: 'враги толще, ядер больше', cores: 1.75, ehp: 1.4, edmg: 1, pdmg: 1, espd: 1 },
    { name: 'РОЙ', desc: 'врагов много, они слабее', cores: 1.5, ehp: 0.7, edmg: 0.9, pdmg: 1, espd: 1.1, swarm: true },
    { name: 'ТИТАНЫ', desc: 'меньше врагов, но злее', cores: 1.75, ehp: 1.6, edmg: 1.15, pdmg: 1, espd: 0.95 },
    { name: 'ЯРОСТЬ', desc: 'урон врагов выше, вы быстрее', cores: 1.75, ehp: 1, edmg: 1.45, pdmg: 1, espd: 1, pmove: 1.15 }
  ];
  VR.dailyIndex = function () {
    return Math.floor(Date.now() / 86400000) % VR.DAILY.length;
  };

  VR.RELIC_BY_ID = {};
  for (let i = 0; i < VR.RELICS.length; i++) VR.RELIC_BY_ID[VR.RELICS[i].id] = VR.RELICS[i];

  /* ================= ГОЛОСА ПИЛОТОВ ================= */
  VR.VOICE = {
    vega: {
      start: 'Держу темп. Всё остальное — детали.',
      boss: 'Так. Смотрю на его ритм. Бей между залпами.',
      low: 'Дыши. Отступай в рывок, не в угол.',
      wave10: 'Десятая. Брат был на этом же секторе.',
      wave25: 'Ещё пять. Не отпускаю.',
      bossKill: 'Один сошёл со сцены. Следующий ближе.',
      core: 'Ядро видно. Веди меня, Ирис.',
      death: 'Скажи Кругу: я держала темп до конца.',
      win: 'Ядро замолчало. Впервые за тридцать лет — тишина.',
      winOpen: 'Мы оставили дверь открытой. Теперь надо, чтобы её не выбили.'
    },
    krug: {
      start: 'Я стою. Значит, за тобой не пройдут.',
      boss: 'Тяжёлый. Держу линию, ты стреляй.',
      low: 'Корпус держит, но не испытывай его.',
      wave10: 'Команду с Кронштадта тоже здесь держали до конца.',
      wave25: 'Тонну держу и ещё столько же могу.',
      bossKill: 'Встал. Упал. Слышишь — тишина.',
      core: 'Осталось чуть-чуть. Я рядом.',
      death: 'Линию я держал. Дальше — сами.',
      win: 'Стояли до конца. Теперь можно сесть.',
      winOpen: 'Канал открыт. Значит, надо держать и его.'
    },
    zip: {
      start: 'Ой, сверху красиво. Снизу смешно.',
      boss: 'Он медленный! Обходи справа, это моё.',
      low: 'Скорость — это тоже защита. Жми рывок.',
      wave10: 'Десять волн, а буксиры были быстрее.',
      wave25: 'Я не убегаю. Я опережаю.',
      bossKill: 'Ха! Так и знала. Дальше.',
      core: 'Ядро впереди. Давай быстрее, пока не передумали.',
      death: 'Быстро... получилось только до сюда.',
      win: 'Вот это скорость. Даже звёзды отстали.',
      winOpen: 'Мы не убежали. Мы просто оставили форточку.'
    },
    nul: {
      start: 'Дроны на связи. Почти понимаю, что они делают.',
      boss: 'У него слабое место в ритме. Считаю.',
      low: 'Регенерация работает, но не на всё.',
      wave10: 'Отцовская схема. Тут вход в Кольцо.',
      wave25: 'Всё ломается в одном месте. Нашёл почти.',
      bossKill: 'Схема сошлась. Один элемент вычеркнут.',
      core: 'Ядро — это не машина. Это сигнал. Я вижу.',
      death: 'Схема была верной. Ошибка — во мне.',
      win: 'Сигнал собран. Схема закрыта.',
      winOpen: 'Сигнал ушёл. Схема работает. Это уже немало.'
    },
    rage: {
      start: 'Хочешь мира — сначала отбей его у них.',
      boss: 'Зверь. Мне такие нравятся. Давай.',
      low: 'Я горю. Тебе лучше не стоять рядом.',
      wave10: 'Тёмный ярус помнит каждого. Я помню.',
      wave25: 'Ещё пять. Гори ярче.',
      bossKill: 'Один тушит свет. Остальные не спят.',
      core: 'Ядро. Вот где они нас ломали.',
      death: 'Я горел ярко. Этого хватит.',
      win: 'Свет погас. Но мы ещё здесь.',
      winOpen: 'Свет не погас. Пусть теперь они смотрят.'
    }
  };

  /* ================= СЮЖЕТНЫЕ ВСТАВКИ ================= */
  VR.STORY = {
    1: {
      act: 'АКТ I · ЗОВ', title: 'ТИШИНА НА КАНАЛЕ', who: 'ИРИС ВЕЙН', color: '#54e6ff',
      text: 'Ковчег-9 потерял Землю три часа назад.\n' +
        'В разломе открылся сектор, которого нет на картах станции.\n\n' +
        'Я держу канал. Ты — единственный пилот, кто ещё отвечает.'
    },
    5: {
      act: 'АКТ I · ЗОВ', title: 'МАТКА', who: 'ИРИС ВЕЙН', color: '#ff4d6d',
      text: 'Она отвечает на сигнал. Но голос — мой.\n\n' +
        'Не отвечай ей. И не верь, если она назовёт тебя по имени.'
    },
    10: {
      act: 'АКТ II · ЗАКОН', title: 'ПРИКАЗ 17', who: 'АРХИВ ГАНИНА', color: '#ff9d3c',
      text: '«Если Кольцо пришлёт Карателя, значит, они решили:\n' +
        'свидетели дороже правды.»\n\n' +
        'Запись датирована за год до аварии. Подпись стёрта.'
    },
    15: {
      act: 'АКТ II · ЗАКОН', title: 'ЗЕРКАЛО', who: 'ИРИС ВЕЙН', color: '#c98bff',
      text: 'Разлом повторяет планировку Кронштадта-7.\n' +
        'Каждый коридор — чья-то память о нём.\n\n' +
        'Он не строит новое. Он собирает то, что мы принесли.'
    },
    20: {
      act: 'АКТ III · ПАМЯТЬ', title: 'ИМЯ', who: 'ИРИС ВЕЙН', color: '#54e6ff',
      text: 'Мне было семь, когда Маяк позвал меня.\n' +
        'Я слышала его и молчала об этом тридцать лет.\n\n' +
        'Теперь ты знаешь, почему я не отхожу от пульта.'
    },
    25: {
      act: 'АКТ III · ПАМЯТЬ', title: 'ХАОС', who: 'АРХИВ ГАНИНА', color: '#c98bff',
      text: '«Хаос — не тварь. Это все мы, сложенные вместе.\n' +
        'Он говорит нашими голосами, потому что других у него нет.»\n\n' +
        'Дальше запись обрывается. Почерк дрожит.'
    },
    30: {
      act: 'АКТ IV · ИСТОЧНИК', title: 'МАЯК', who: 'АНДРЕЙ ГАНИН', color: '#5cffb0',
      text: '«Я построил его, чтобы нас услышали.\n' +
        'Я не думал, что ответят так быстро и так близко.»\n\n' +
        'Последняя запись. Дальше — только ядро.'
    }
  };

  VR.SECTOR = function (n) {
    if (n <= 9) return 'ДОКИ КОВЧЕГА-9';
    if (n <= 19) return 'ЛАБОРАТОРИИ КОЛЬЦА';
    if (n <= 25) return 'ТЁМНЫЙ ЯРУС';
    if (n <= 30) return 'ЯДРО РАЗЛОМА';
    return 'ГЛУБИНА';
  };
  VR.SECTOR_BIOME = function (n) {
    if (n <= 9) return 0;
    if (n <= 19) return 2;
    if (n <= 25) return 1;
    return 0;
  };

  VR.BOSS_ORDER = { 5: 0, 10: 1, 15: 2, 20: 1, 25: 2, 30: 3 };
  VR.BOSS_ROLE = {
    0: 'ЖИВОЙ УЗЕЛ РОЯ',
    1: 'ДРОН КОРПОРАЦИИ «КОЛЬЦО»',
    2: 'ПАМЯТЬ ВСЕХ, КТО ВХОДИЛ',
    3: 'БАШНЯ-ПЕРЕДАТЧИК'
  };
  VR.BOSS_ACTS = {
    5: 'АКТ I · ЗОВ', 10: 'АКТ II · ЗАКОН', 15: 'АКТ II · ЗАКОН',
    20: 'АКТ III · ПАМЯТЬ', 25: 'АКТ III · ПАМЯТЬ', 30: 'АКТ IV · ИСТОЧНИК'
  };
  VR.ENDING = {
    closed: {
      title: 'РАЗЛОМ ЗАКРЫТ', color: '#5cffb0',
      sub: 'КОВЧЕГ-9 · КАНАЛ ВОССТАНОВЛЕН',
      body: 'Ядро схлопнулось. Рои осыпались в пыль.\n' +
        'Ирис впервые за тридцать лет услышала Землю — и ответила.',
      reward: 150
    },
    open: {
      title: 'КАНАЛ ОСТАВЛЕН', color: '#54e6ff',
      sub: 'КОВЧЕГ-9 · СИГНАЛ ДАЛЬШЕ',
      body: 'Ты не закрыл разлом. Ты настроил его.\n' +
        'Сигнал ушёл дальше и вернулся чужим — но не враждебным.',
      reward: 220
    }
  };

  /* ================= ЛОР ДЛЯ КОДЕКСА ================= */
  VR.LORE = {
    w: {
      blaster: 'Штатная винтовка орбитальной гвардии «Кольца». Списана в доках Ковчега-9 после третьей партии. Стреляет ровно и не спорит.',
      shotgun: 'Дробовик шахтёров Тёмного яруса. Картечь дешевле ремонта, и её делают там же, где чинят двери.',
      smg: 'Роевой автомат. Название придумали подпольщики: звук напоминает улей, который проснулся рядом с тобой.',
      rail: 'Рельсовая игла Кронштадта-7. Разгоняется настолько, что броня перестаёт быть аргументом.',
      rocket: 'Ракетная установка с завода, закрытого после аварии на Кронштадте. Чертежи уцелели в архиве Ковчега.',
      laser: 'Луч из исследовательского модуля «Маяка». Режет всё, что успело встать на линию, включая то, что не должно было там стоять.',
      tesla: 'Тесла-разряд на базе модулей Никиты Ларина. Молния ищет следующую цель сама, и это не всегда удобно.',
      plasma: 'Плазменная пушка. Инструкцию выпустили без последнего раздела. Пилоты дописывают его сами.',
      mines: 'Минный модуль. Не гонится за врагом, а ждёт, пока тот придёт. Работает быстрее, чем ожидаешь.',
      boomerang: 'Трофей с первой вылазки в разлом. На корпусе стоит клеймо исследователя Ганина. Возвращается сам, и вернуть его не всегда получается без потерь.'
    },
    e: {
      grunt: 'Пехота разлома. Слабая по отдельности, бесконечная вместе. Первые пилоты считали их сбоем, пока не увидели, как они строятся.',
      swarm: 'Рой. Части одного организма, которые не знают страха и не знают жалости. Видят только цель.',
      runner: 'Бегун. Разгоняется быстрее, чем успевают засечь сенсоры. Исчезает из поля зрения раньше, чем его поймают.',
      shooter: 'Стрелок. Держит дистанцию и выбирает момент. Судя по записям Ганина, он учился у людей.',
      splitter: 'Делящийся. Один организм, который при гибели становится двумя. Иногда третьим.',
      tank: 'Танк разлома. Тяжёлый, медленный, с кожей, похожей на обшивку станции.',
      bomber: 'Бомбер. Идёт к цели и взрывается, если не отступить. Отступать нужно вовремя.',
      sniper: 'Снайпер. Рисует линию прицела, и всё, что на ней, в опасности. Вычисляй линию раньше.',
      healer: 'Лекарь. Чинит своих быстрее, чем ты успеваешь их добить. Убирай первым.',
      orbiter: 'Орбитер. Кружит по периметру и ждёт, пока ты ослабеешь. Ведёт себя как падальщик.',
      hopper: 'Прыгун. Перемещается скачками между точками. Бей в момент приземления.',
      shield: 'Щитонос. Носит перед собой барьер, который держится, пока жив носитель.'
    },
    b: {
      0: 'МАТКА. Живой узел роя. Говорит голосом Ирис Вейн, диспетчера Ковчега-9. Не отвечайте ей.',
      1: 'КАРАТЕЛЬ. Дрон корпорации «Кольцо». Зачитывает приказы, записанные до аварии. Приказы не отменены.',
      2: 'ХАОС. Память, собранная из всех, кто входил в разлом. Перемещается между воспоминаниями пилота.',
      3: 'МАЯК. Башня-передатчик, построенная Андреем Ганиным. Не атакует напрямую: зовёт остальные рои.'
    },
    r: {
      blood: 'Контракт Тёмного яруса: за силу платят здоровьем. Подписывают те, кому нечего терять, кроме жизни.',
      chrono: 'Хронограф с Кронштадта-7. Замедляет время для всех, кроме того, кто его носит.',
      reaper: 'Метка Жнеца из отряда подпольщиков. Каждая смерть врага возвращает каплю жизни.',
      conductor: 'Сверхпроводник из модулей Ларина. Пули несут разряд дальше, чем должны.',
      gravity: 'Гравитатор Кольца. Вызывает опыт из всех секторов арены.',
      bounce: 'Отражатель из архивов Ковчега-9. Стены здесь тоже участвуют в бою.',
      ash: 'Пепел выжженного сектора. Каждый погибший враг оставляет после себя взрыв.',
      bulwark: 'Оплот Круга: броня, которую клепали вручную из обшивки шахтёрских станций.',
      vampire: 'Вампирический контур из лаборатории. Питается не кровью, а энергией разлома.',
      frost: 'Криокапсула Кронштадта. Замедляет всё, с чем соприкасается.',
      glass: 'Стеклянная пушка. Бьёт сильнее, держится хуже. Вега говорила, что это самый честный предмет в ангаре.',
      engine: 'Форсажный блок. Один лишний рывок иногда решает, кто выйдет из разлома.',
      vulture: 'Стервятниковый контракт. Платит за каждую крупную цель, не спрашивая, кто её убил.',
      aegis: 'Эгида Ковчега-9. Принимает один удар и гаснет. Потом её перезаряжают.',
      core: 'Ядро-спутник из архива Ирис Вейн. Маленький, верный, с амбициями больше корпуса.',
      precision: 'Линза точности. Крит здесь не случайность, а привычка.',
      relay: 'Реле Ларина. Сокращает паузу между выстрелами до минимума.',
      breaker: 'Щитолом Гаврилова. Чужие барьеры для него не аргумент.'
    }
  };

  /* ================= РЕДКОСТИ ================= */
  VR.RARITY = {
    common: { color: '#8a97a3', label: 'ОБЫЧНОЕ', w: 10 },
    rare: { color: '#7fa88b', label: 'РЕДКОЕ', w: 5 },
    epic: { color: '#c08a4a', label: 'ОСОБОЕ', w: 2.2 },
    relic: { color: '#d8b06a', label: 'РЕЛИКВИЯ', w: 0 }
  };
})();

