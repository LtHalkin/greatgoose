import type { LevelDef } from '../types.ts';
import { TILE } from '../types.ts';
import { Builder } from './builder.ts';

function level1(): LevelDef {
  const b = new Builder({ id: 1, name: 'Puddlewick Meadow', tagline: 'A lovely day for a coffee', w: 188, h: 16, liquid: 13.6, zones: [[0, 'meadow']] });
  b.ground(0, 22, 12).start(3, 12)
    .deco('cafe', 7.5, 12, 1.7).deco('cafetable', 7.5, 12).deco('sign', 1, 12)
    .npc('gooise', 6, 12, 'HONK! The pond is nearly empty and I have only had four baths today.', 'sad')
    .npc('pengiu', 9, 12, 'Find the Moon Pearls, fill the pond. Then we finish the sandwiches. Probably.', 'happy')
    .npc('fredo', 13, 12, 'Ribbit-hello! {MOVE} to run, {JUMP} to jump. Hold it to jump higher!', 'happy')
    .block(17, 11, 2, 1).block(19, 10, 3, 2).coins(14, 10, 3).coins(19, 8, 3)
    .decos('flower', 12, [2, 5, 11, 15]).deco('tree', 15, 12, 1.1).deco('tree', 0, 12, 0.9);
  b.coins(23, 9, 3, 1);
  b.ground(26, 58, 12)
    .npc('fredo', 28, 12, 'Mudlings! Bop them with {ATTACK}. Cian swings an oar, Sarah fires stars. Or just jump on their heads!', 'happy')
    .enemy('mud', 34, 12).enemy('mud', 40, 12)
    .plat(33, 36, 9).coins(33, 8, 4).plat(39, 41, 7).coins(39, 6, 3).plat(35, 37, 4).power('golden', 36, 2)
    .npc('fredo', 42, 12, 'Cracked wall! Cian, charge right through it with {SPECIAL}. Mind your eyebrows.', 'surprised')
    .block(46, 0, 2, 9).crack(46, 9, 2, 3).coins(48, 11, 3)
    .checkpoint(51, 12)
    .npc('fredo', 55, 12, 'Big gap! Sarah, press {SPECIAL} to draw a star bridge. Works in mid-air too! It holds both of you.', 'happy')
    .decos('flower', 12, [27, 31, 38, 49, 53]).deco('bush', 32, 12).deco('tree', 44, 12, 1.2).deco('mushroom', 50, 12);
  b.coins(60, 10, 6, 1);
  b.ground(67, 100, 12)
    .power('shield', 69, 10).enemy('mud', 72, 12)
    .npc('fredo', 75, 12, 'One of you stands on the lily plate, the other runs through. Teamwork! I would help, but, um, short legs.', 'happy')
    .plate(78, 12, 'a').gate(82, 9, 3, ['a']).plate(86, 12, 'a', true).coins(83, 10, 3)
    .checkpoint(90, 12).enemy('buzz', 95, 10).coins(93, 8, 4, 1)
    .decos('flower', 12, [68, 73, 84, 88, 97]).deco('tree', 71, 12).deco('bush', 80, 12).deco('windmill', 92, 12);
  b.mover(101, 12, 3, 4.6, 0, 260).ground(109, 111, 12).mover(112.4, 12, 3, 0, -4, 260).coins(102, 9, 6, 1).coins(113, 6, 2);
  b.ground(117, 140, 9)
    .carve(117, 10, 5, 2).secret(117, 10, 5, 2).power('golden', 120, 10).coins(118, 11, 2)
    .enemy('mud', 124, 9).enemy('mud', 130, 9).enemy('buzz', 134, 6)
    .spring(122, 9, 20).plat(124, 128, 3).power('golden', 127, 1).coins(124, 2, 2)
    .power('heart', 137, 7).coins(130, 7, 4)
    .decos('flower', 9, [119, 126, 133, 139]).deco('tree', 128, 9, 1.2).deco('mushroom', 136, 9);
  b.crumble(142, 9, 2).crumble(145.3, 9.6, 2).coins(142, 7, 5, 0.6);
  b.ground(148, 187, 11)
    .checkpoint(150, 11)
    .npc('fredo', 153, 11, 'Two plates, two heroes! Stand on both at once. I will supervise. Supervising is very hard.', 'happy')
    .plate(156, 11, 'b').plate(161, 11, 'c').gate(165, 8, 3, ['b', 'c'], true)
    .enemy('mud', 170, 11).enemy('buzz', 172, 8).coins(168, 9, 5, 1)
    .npc('gooise', 176, 11, 'A PEARL! A SHINY PEARL! HONK HONK HONK!', 'happy').npc('pengiu', 183, 11, 'Stand together on the lily altar, heroes.', 'happy')
    .decos('flower', 11, [149, 159, 167, 174, 185]).deco('tree', 169, 11, 1.1).deco('bush', 178, 11)
    .exit(180, 11, 'pearl');
  return b.d;
}

function level2(): LevelDef {
  const b = new Builder({ id: 2, name: 'Windmill Woods', tagline: 'And the very pointy mountain after it', w: 250, h: 20, liquid: 17.6, zones: [[0, 'forest'], [113, 'snow']] });
  b.ground(0, 24, 15).start(3, 15)
    .npc('fredo', 7, 15, 'Second pearl is over the mountain. I packed snacks! I also ate the snacks.', 'happy')
    .enemy('mud', 14, 15).enemy('mud', 19, 15).plat(12, 15, 12).coins(12, 11, 4).plat(18, 21, 9).coins(18, 8, 4)
    .decos('pine', 15, [1, 10, 17, 23], 1.1).decos('mushroom', 15, [5, 21]);
  b.coins(25, 12, 4, 1);
  b.ground(29, 70, 15)
    .plat(33, 35, 12).coins(33, 11, 3).enemy('spit', 38, 15).enemy('mud', 42, 15)
    .npc('fredo', 45, 15, 'See the crystal? Sarah can wake it with a star. Jump and shoot with {ATTACK}!', 'happy')
    .crystal(49, 10, 'cr').gate(53, 12, 3, ['cr'])
    .checkpoint(56, 15)
    .npc('fredo', 59, 15, 'Shellback ahead. Stars bounce right off. Cian should crack the shell, then both of you finish it!', 'surprised')
    .enemy('shell', 64, 15).enemy('shell', 68, 15)
    .plat(58, 60, 12).plat(62, 64, 9).plat(67, 69, 6).power('golden', 68, 4).coins(62, 8, 3)
    .decos('pine', 15, [30, 36, 47, 57, 66], 1.15).decos('mushroom', 15, [32, 44, 61]).deco('windmill', 41, 15, 1.1);
  b.mover(71.4, 15, 3, 8, 0, 330).enemy('buzz', 77, 12).coins(73, 12, 8, 1.4);
  // Split path: high road for the bridge builder, low road for the wall breaker.
  b.ground(83, 111, 13)
    .npc('fredo', 85, 13, 'Two roads! Sarah can bridge up to the ledge. Cian can smash through below. Help each other along!', 'happy')
    .block(89, 7, 17, 3).block(89, 0, 0, 0).crack(90, 10, 1, 3)
    .plate(94, 13, 'up', true).gate(98, 10, 3, ['lo'], false, 9).coins(91, 12, 3).enemy('mud', 102, 13)
    .enemy('spit', 95, 7).gate(100, 4, 3, ['up']).plate(103, 7, 'lo', true).coins(91, 5, 3)
    .checkpoint(108, 13).decos('pine', 13, [84, 87, 107], 1).decos('mushroom', 13, [110]);
  b.ground(112, 119, 13).power('feather', 113, 11).npc('fredo', 116, 13, 'Brrr. Feather boots let you jump again in mid-air. Me? I am cold-blooded. Ha. Ha.', 'happy')
    .ground(120, 129, 10).enemy('shell', 126, 10).coins(121, 8, 5)
    .crumble(130.3, 10, 2).crumble(133.5, 9, 2).enemy('buzz', 134, 6)
    .ground(137, 151, 9).enemy('shell', 142, 9).enemy('spit', 148, 9).coins(138, 7, 4).power('heart', 145, 7)
    .decos('snowpine', 13, [114, 118]).decos('snowpine', 10, [122, 128]).decos('snowpine', 9, [139, 146, 150], 1.1).deco('snowman', 144, 9)
    .mover(153, 9, 3, 0, -4.4, 280).coins(154, 2, 2)
    .ground(159, 180, 5).carve(159, 7, 6, 2).secret(159, 7, 6, 2).power('golden', 163, 7).coins(160, 8, 3)
    .checkpoint(161, 5).crystal(164, 1, 'tm', 170).gate(172, 2, 3, ['tm']).plate(175, 5, 'tm', true)
    .npc('fredo', 162, 5, 'That crystal goes back to sleep! One shoots, one runs. The plate on the far side keeps the door open.', 'surprised')
    .decos('snowpine', 5, [166, 170, 178]).coins(173, 3, 4)
    .plat(186, 188, 2).power('golden', 187, 0)
    .ground(181, 190, 9).enemy('mud', 186, 9).ground(191, 249, 13).spikes(195, 196, 13)
    .checkpoint(200, 13).power('shield', 203, 11).power('heart', 201, 11)
    .npc('fredo', 198, 13, 'That thumping noise is Old Clankshell. Crack his armour, flip him over, then give him everything!', 'surprised')
    .arena('clank', 206, 233, 13, [[['clank', 226, 13]]], 'Old Clankshell').gate(233, 10, 3, ['clank'])
    .decos('snowpine', 13, [193, 199, 236, 241, 247], 1.15).deco('snowman', 239, 13).coins(235, 11, 5)
    .npc('gooise', 240, 13, 'You flipped a beetle. I am so proud I could honk. HONK.', 'happy').npc('pengiu', 246, 13, 'Snow! Finally, somewhere with decent weather.', 'happy')
    .exit(243, 13, 'pearl');
  return b.d;
}

function level3(): LevelDef {
  const b = new Builder({ id: 3, name: 'Gloomwater Marsh', tagline: 'Fredo knows a shortcut', w: 234, h: 20, liquid: 17.2, zones: [[0, 'marsh']] });
  b.ground(0, 18, 15).start(3, 15)
    .npc('gooise', 6, 15, 'It smells like old soup in here.', 'sad').npc('pengiu', 8, 15, 'Why does Fredo have a map of my bedroom?', 'surprised')
    .npc('fredo', 12, 15, 'Goose cage? Who said goose cage? I said, um, loose sage. Lovely herb. This way!', 'nervous')
    .decos('reed', 15, [2, 5, 10, 16, 17]).deco('deadtree', 14, 15);
  b.coins(19, 12, 4, 1);
  b.ground(23, 30, 15).enemy('frog', 28, 15).npc('sign', 24, 15, 'CROAKSTONE CASTLE, straight on. Goose deliveries round the back. Signed, F.')
    .ground(33, 35, 14).coins(33, 12, 3).ground(39, 41, 12).enemy('wisp', 38, 9).crumble(42.5, 13, 2).ground(45, 47, 14).coins(45, 12, 3)
    .decos('reed', 15, [25, 29]).decos('lantern', 14, [34]).decos('reed', 12, [40]);
  b.ground(49, 96, 15).enemy('frog', 53, 15).enemy('frog', 58, 15).plat(54, 57, 11).coins(54, 10, 4).plat(51, 52, 13)
    .block(60, 11, 7, 4).carve(60, 13, 6, 2).secret(60, 13, 6, 2).power('golden', 64, 13).coins(61, 14, 2).enemy('wisp', 64, 8)
    .checkpoint(70, 15)
    .npc('fredo', 74, 15, 'This crown? It is a soup bowl. With spikes. For, um, very aggressive soup.', 'nervous')
    .npc('sign', 78, 15, 'WANTED: one goose, one penguin, one Christian. Must fit in cage. Ask for Fr- (the rest has been licked off)')
    .crystal(82, 9, 'm1', 150).plate(85, 15, 'm2').gate(89, 12, 3, ['m1', 'm2'], true).coins(90, 13, 3)
    .decos('reed', 15, [50, 56, 69, 80, 87, 92]).deco('deadtree', 68, 15, 1.2).decos('lantern', 15, [72, 91]).deco('poster', 76, 15);
  // Powered ferry: one holds the plate, the other rides across and switches it on for good.
  b.plate(94, 15, 'ferry').npc('fredo', 92, 15, 'The ferry only runs while someone stands on the plate. Off you pop. I will wait right here with the goose.', 'sly')
    .mover(97, 15, 3, 16.8, 0, 460, 0, 'ferry').enemy('wisp', 106, 11).coins(99, 12, 16, 1.5)
    .ground(117, 178, 15).plate(120, 15, 'ferry', true).checkpoint(123, 15).enemy('spit', 128, 15).enemy('shell', 132, 15).enemy('wisp', 130, 10)
    .decos('reed', 15, [118, 125, 134]).deco('lantern', 121, 15).deco('deadtree', 127, 15);
  b.block(138, 9, 23, 3).crack(139, 12, 1, 3).enemy('frog', 145, 15).plate(150, 15, 'u1').gate(155, 12, 3, ['l1'], false, 11)
    .spikes(143, 144, 9).gate(148, 6, 3, ['u1']).plate(152, 9, 'l1', true).coins(140, 7, 3).coins(141, 14, 3)
    .enemy('spit', 157, 9).plat(157, 160, 3).power('golden', 159, 1).coins(157, 2, 2)
    .deco('lantern', 137, 15).decos('reed', 15, [135, 162, 165, 172])
    .checkpoint(168, 15).power('shield', 170, 13).power('heart', 172, 13)
    .npc('fredo', 165, 15, 'Quiet up ahead! Totally safe! Definitely no ambush that I personally arranged!', 'sly')
    .arena('ambush', 178, 204, 15, [
      [['frog', 183, 15], ['frog', 192, 15], ['frog', 200, 15]],
      [['wisp', 184, 9], ['wisp', 198, 9], ['frog', 200, 15], ['frog', 182, 15]],
      [['shell', 185, 15], ['shell', 197, 15], ['wisp', 191, 8], ['frog', 200, 15]],
    ], 'Ambush!')
    .ground(179, 233, 15).plat(184, 187, 12).plat(195, 198, 12).gate(204, 12, 3, ['ambush']);
  b.plat(206, 207, 13).block(209, 11, 8, 4).carve(209, 13, 7, 2).crack(209, 13, 1, 2).power('golden', 214, 13).coins(211, 14, 3).coins(210, 9, 6)
    .npc('gooise', 221, 15, 'Those froglets asked for me by name. Is that normal?', 'sad').npc('pengiu', 230, 15, 'Third pearl! We are done! Why is Fredo doing a tiny evil dance?', 'surprised')
    .decos('reed', 15, [206, 219, 223, 232]).decos('lantern', 15, [205, 218]).deco('deadtree', 228, 15, 1.2)
    .exit(226, 15, 'pearl');
  return b.d;
}

function level4(): LevelDef {
  const b = new Builder({ id: 4, name: 'Croakstone Castle', tagline: 'Fredo would like a quick word', w: 154, h: 62, liquid: 62, zones: [[0, 'castle']] });
  b.ground(0, 72, 56).start(3, 56)
    .plat(9, 12, 50).power('golden', 10, 48).coins(14, 54, 5).npc('gooise', 6, 56, 'Nobody told me the pond ceremony was in a CASTLE.', 'surprised').npc('pengiu', 9, 56, 'The door says "Fredo\'s Lair". It is laminated.', 'surprised', 'T4')
    .npc('fredo', 25, 56, 'Closer, friends! Bring all three pearls. Closer. Closerrr.', 'sly', 'T4')
    .trigger('T4', 20, { scene: 'betrayal', both: true }).deco('altar', 28, 56).decos('torch', 56, [5, 15, 22, 34]).decos('banner', 50, [8, 18, 26, 33]);
  // The tower. Ooze rises from below.
  b.block(35, 0, 5, 53).block(71, 10, 2, 52).block(40, 0, 32, 1)
    .checkpoint(41, 56).trigger('T5', 43.5, { ooze: true, both: true, y0: 50 });
  b.d.ooze = { from: 61 * TILE, to: 12.6 * TILE, speed: 0.4, x0: 40 * TILE, x1: 71 * TILE };
  b.block(45, 53, 5, 3).plat(52, 55, 50).coins(52, 49, 4).plat(58, 61, 47).block(63, 45, 8, 1).coins(64, 43, 4)
    // six rows up: needs a star bridge
    .block(53, 39, 9, 1).coins(55, 37, 5)
    .plat(48, 50, 36).plat(42, 45, 33).coins(42, 32, 4)
    .carve(36, 31, 4, 2).secret(36, 31, 4, 2).power('golden', 37, 31)
    // cracked wall: needs a charge
    .plat(40, 47, 30).block(48, 30, 13, 1).block(54, 22, 2, 5).crack(54, 27, 2, 3).coins(57, 28, 4)
    .plat(63, 66, 27).block(67, 24, 4, 1)
    // crystal door
    .plat(63, 65, 21).block(44, 21, 19, 1).block(55, 13, 1, 5).crystal(58, 17, 'tw')
    .plat(41, 43, 18).plat(45, 48, 15).coins(45, 14, 4).plat(51, 55, 12).block(59, 10, 12, 1)
    .decos('torch', 45, [66]).decos('torch', 39, [57]).decos('torch', 30, [50, 59]).decos('torch', 21, [47, 58]).decos('banner', 34, [52, 60]);
  b.d.gates.push({ id: 'gtw', x: 55 * TILE, y: 18 * TILE, w: TILE, h: 3 * TILE, chs: ['tw'], latch: false });
  b.d.triggers.push({ id: 'T6', x: 74 * TILE, both: true, y1: 11 * TILE });
  // Castle roof
  b.ground(73, 90, 10).checkpoint(76, 10).power('heart', 78, 8).enemy('shell', 83, 10).spikes(86, 87, 10).coins(85, 7, 4, 1).enemy('spit', 89, 10)
    .mover(91.3, 10, 3, 4.6, 0, 240).enemy('buzz', 95, 6)
    .ground(100, 153, 10).checkpoint(102, 10).plat(103, 105, 4).power('golden', 104, 2).plate(105, 10, 'x1').plate(110, 10, 'x2').gate(113, 7, 3, ['x1', 'x2'], true)
    .enemy('frog', 107, 10).power('shield', 114, 8)
    .arena('guard', 116, 142, 10, [
      [['shell', 121, 10], ['shell', 136, 10], ['frog', 129, 10]],
      [['wisp', 122, 5], ['wisp', 137, 5], ['spit', 129, 10], ['frog', 138, 10]],
      [['shell', 120, 10], ['shell', 138, 10], ['buzz', 125, 6], ['buzz', 133, 6], ['frog', 129, 10]],
    ], 'The Royal Guard')
    .plat(122, 125, 7).plat(132, 135, 7).gate(142, 7, 3, ['guard'])
    .decos('torch', 10, [75, 81, 101, 111, 144, 151]).decos('banner', 6, [80, 108, 118, 128, 138]).coins(144, 8, 3)
    .exit(149, 10, 'door');
  return b.d;
}

function level5(): LevelDef {
  const b = new Builder({ id: 5, name: 'The Toad Throne', tagline: 'Honk if you need rescuing', w: 114, h: 18, liquid: 16.2, zones: [[0, 'throne']] });
  b.ground(0, 16, 14).start(3, 14).enemy('frog', 11, 14).enemy('frog', 15, 14).coins(6, 12, 4)
    .npc('sign', 7, 14, 'THRONE ROOM. Wipe your feet. No heroes.')
    .mover(17.3, 14, 3, 6.5, 0, 270).enemy('buzz', 22, 10).coins(19, 11, 6, 1)
    .ground(27, 57, 14).enemy('shell', 31, 14).spikes(34, 35, 14).enemy('spit', 39, 14).power('heart', 37, 11).plat(36, 38, 12)
    .block(42, 0, 2, 11).crack(42, 11, 2, 3).coins(44, 12, 3).enemy('wisp', 47, 10)
    .plat(45, 48, 8).power('golden', 47, 6)
    .crystal(49, 9, 'f1', 160).plate(51, 14, 'f2').gate(55, 11, 3, ['f1', 'f2'], true)
    .crumble(58.4, 13, 2).crumble(61.4, 11, 2).crumble(64.4, 13, 2).power('golden', 62, 7)
    .ground(67, 113, 14).carve(67, 15, 5, 2).secret(67, 15, 5, 2).power('golden', 70, 15)
    .checkpoint(69, 14).power('shield', 72, 12).power('heart', 74, 12).power('shield', 76, 12)
    .npc('gooise', 73, 14, '(from far away) HOOOONK! We are up here! The cage has terrible reviews!', 'sad')
    .arena('boss', 79, 109, 14, [[['fredo', 98, 14]]], 'Fredo, the Toad King', 'bossintro')
    .plat(85, 88, 11).plat(99, 102, 11).plate(81, 14, 'honk', false, 'p3').plate(106, 14, 'frost', false, 'p3')
    .deco('throne', 94, 14, 1).deco('cageG', 91, 0, 1).deco('cageP', 97, 0, 1)
    .decos('torch', 14, [2, 9, 29, 46, 53, 71, 80, 107]).decos('banner', 7, [5, 13, 31, 39, 74, 84, 104]);
  b.d.npcs = b.d.npcs.filter((n) => n.who !== 'gooise');
  b.exit(112, 14, 'none');
  return b.d;
}

const makers = [level1, level2, level3, level4, level5];
const cache = new Map<number, LevelDef>();
export const LEVEL_COUNT = makers.length;
export const LEVEL_NAMES = ['Puddlewick Meadow', 'Windmill Woods', 'Gloomwater Marsh', 'Croakstone Castle', 'The Toad Throne'];
export function getLevel(id: number): LevelDef {
  let l = cache.get(id);
  if (!l) { l = makers[id - 1](); cache.set(id, l); }
  return l;
}
