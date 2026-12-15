// Original creature roster: 40 families x 3 stages = 120 critters.
const TYPES = {
  Ember: { c: '#e4572e', beats: ['Moss', 'Frost'] },
  Tide:  { c: '#3b7dd8', beats: ['Ember', 'Stone'] },
  Moss:  { c: '#3a9d5d', beats: ['Tide', 'Stone'] },
  Spark: { c: '#e0b01a', beats: ['Tide', 'Gale'] },
  Frost: { c: '#5fc4d6', beats: ['Moss', 'Gale'] },
  Stone: { c: '#9a7b4f', beats: ['Ember', 'Spark'] },
  Gale:  { c: '#8fa3c7', beats: ['Moss', 'Mind'] },
  Shade: { c: '#5b4a82', beats: ['Mind', 'Spark'] },
  Mind:  { c: '#d264a8', beats: ['Iron', 'Frost'] },
  Iron:  { c: '#7d8791', beats: ['Stone', 'Shade'] },
};
const RARITY = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
// [stage1, stage2, stage3, type1, type2, rarity]
const FAMILIES = [
  ['Pudlet', 'Otterill', 'Riverarch', 'Tide', null, 0],
  ['Sproutle', 'Fernback', 'Grovetusk', 'Moss', null, 0],
  ['Coalcub', 'Emberbear', 'Furnursa', 'Ember', null, 0],
  ['Zapplet', 'Voltmoth', 'Stormwing', 'Spark', 'Gale', 0],
  ['Pebblit', 'Cragpole', 'Boulderoad', 'Stone', null, 0],
  ['Breezling', 'Gustfinch', 'Galecrest', 'Gale', null, 0],
  ['Nibbit', 'Thistlehare', 'Bramblebuck', 'Moss', null, 0],
  ['Flurrit', 'Snowstoat', 'Blizzermine', 'Frost', null, 0],
  ['Rustnip', 'Cogcrab', 'Ironclaw', 'Iron', 'Tide', 0],
  ['Dimwick', 'Gloomgecko', 'Umbrasaur', 'Shade', null, 0],
  ['Muddle', 'Marshnewt', 'Bogwyrm', 'Tide', 'Stone', 0],
  ['Sparkit', 'Jolthog', 'Thunderquill', 'Spark', null, 0],
  ['Dozelet', 'Dreamloris', 'Tranceloris', 'Mind', null, 0],
  ['Ashpip', 'Sootwren', 'Smokeraven', 'Ember', 'Gale', 0],
  ['Shimmot', 'Lumoth', 'Auroramoth', 'Mind', 'Gale', 1],
  ['Tuskit', 'Frostusk', 'Glaciodon', 'Frost', 'Stone', 1],
  ['Vinelet', 'Creepmander', 'Jungleguana', 'Moss', null, 1],
  ['Boltpup', 'Ampjackal', 'Voltdingo', 'Spark', null, 1],
  ['Shellet', 'Reefturt', 'Coralback', 'Tide', 'Stone', 1],
  ['Murkit', 'Duskbat', 'Nocturnwing', 'Shade', 'Gale', 1],
  ['Clanklet', 'Gearmadillo', 'Steelroller', 'Iron', null, 1],
  ['Scaldit', 'Magmanewt', 'Lavamander', 'Ember', 'Stone', 1],
  ['Hazelet', 'Mistlynx', 'Fogprowler', 'Frost', 'Shade', 1],
  ['Thinkit', 'Puzzlowl', 'Sagehoot', 'Mind', 'Gale', 1],
  ['Spikelet', 'Cactipine', 'Thornback', 'Moss', 'Iron', 1],
  ['Driftle', 'Jellume', 'Tidalbloom', 'Tide', 'Mind', 1],
  ['Flarelet', 'Pyrokeet', 'Solarmacaw', 'Ember', 'Gale', 2],
  ['Icelet', 'Rimewolf', 'Glacierfang', 'Frost', null, 2],
  ['Quartzit', 'Geodillo', 'Crystalith', 'Stone', 'Mind', 2],
  ['Wraithlet', 'Phantomink', 'Spectrotter', 'Shade', 'Tide', 2],
  ['Plugbit', 'Dynamole', 'Teslaburrow', 'Spark', 'Stone', 2],
  ['Bladelet', 'Sabremantis', 'Guillomantis', 'Iron', 'Moss', 2],
  ['Squallet', 'Tempestern', 'Cyclonross', 'Gale', 'Tide', 2],
  ['Mosskit', 'Lichenlynx', 'Elderpard', 'Moss', 'Shade', 2],
  ['Novakit', 'Cometlion', 'Quasarmane', 'Ember', 'Mind', 3],
  ['Abysslet', 'Trenchray', 'Leviamanta', 'Tide', 'Shade', 3],
  ['Alloyit', 'Titanorhino', 'Adamantusk', 'Iron', 'Stone', 3],
  ['Borealet', 'Auroryx', 'Polarisoryx', 'Frost', 'Spark', 3],
  ['Dawnlet', 'Solstag', 'Zenithelk', 'Mind', 'Ember', 4],
  ['Voidlet', 'Eclipsowl', 'Umbralord', 'Shade', 'Gale', 4],
];
// Egg tier -> weights over family rarity [C,U,R,E,L]
const EGG_POOL = [
  [80, 20, 0, 0, 0],
  [50, 40, 10, 0, 0],
  [20, 40, 35, 5, 0],
  [0, 25, 45, 25, 5],
  [0, 0, 40, 45, 15],
];
const EGG_LEVEL = [1, 3, 5, 8, 12];
const EGG_COLOR = ['#cfc8b8', '#7fd69a', '#6fb2ff', '#d68bff', '#ffcf4d'];
if (typeof module !== 'undefined') module.exports = { TYPES, RARITY, FAMILIES, EGG_POOL, EGG_LEVEL, EGG_COLOR };
