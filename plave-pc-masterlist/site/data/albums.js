/* =============================================================
   PLAVE photocard masterlist: album data
   -------------------------------------------------------------
   This is the only file you edit to add albums.
   Copy the HYPERDRIVE block, change the details, save, upload to GitHub.
   Your ticked cards are saved online, not in this file,
   so editing this file never wipes your collection.
   ============================================================= */

// The password lives on the server now (see README: Change the password).

window.MEMBERS = [
  { id: 'yejun', name: 'Yejun', color: '#3f6df2' },
  { id: 'noah',  name: 'Noah',  color: '#8a55f0' },
  { id: 'bamby', name: 'Bamby', color: '#ef4c92' },
  { id: 'eunho', name: 'Eunho', color: '#e5424d' },
  { id: 'hamin', name: 'Hamin', color: '#27a56a' },
];

window.ALBUMS = [
  {
    // Never change an id after you start logging. It links your saved data.
    id: 'hyperdrive',
    title: 'HYPERDRIVE',
    subtitle: '5th mini album',
    release: 'October 2026',

    // The album versions (covers) you can buy.
    versionType: 'Racer ver.',
    versions: [
      { id: 'yejun', name: 'Yejun', member: 'yejun' },
      { id: 'noah',  name: 'Noah',  member: 'noah' },
      { id: 'bamby', name: 'Bamby', member: 'bamby' },
      { id: 'eunho', name: 'Eunho', member: 'eunho' },
      { id: 'hamin', name: 'Hamin', member: 'hamin' },
    ],

    // What comes randomly inside each album.
    // The first one is the main set shown in the big grid at the top.
    pools: [
      { id: 'pc',    name: 'Photocards',  item: 'Photocard',   perAlbum: 3, note: 'Random 3 of 57 in each album' },
      { id: 'lyric', name: 'Lyric paper', item: 'Lyric paper', perAlbum: 1, note: '1 of 5 in each album, not part of the 57' },
    ],

    // Optional: host your own card photos. Put them in a folder in this
    // project and name each file after the card id, for example
    // images/hyperdrive/starshard-noah.jpg  or  images/hyperdrive/solo-2-bamby.jpg
    // (You can also just add photos inside the site, no editing needed.)
    imageFolder: '',          // e.g. 'images/hyperdrive/'
    imageExt: 'jpg',

    // The card list. Card ids are made from these:
    //   perMember: true          -> starshard-yejun, starshard-noah ...
    //   perMember + rounds: 3    -> solo-1-yejun ... solo-3-hamin
    //   count: 10                -> unit-01 ... unit-10
    sets: [
      { id: 'starshard',  name: 'Starshard',          pool: 'pc', perMember: true },
      { id: 'unit',       name: 'Unit',               pool: 'pc', count: 10 },
      { id: 'group',      name: 'Group',              pool: 'pc', count: 2, allMembers: true },
      { id: 'solo',       name: 'Solo',               pool: 'pc', perMember: true, rounds: 3 },
      { id: 'drawing',    name: 'Drawing',            pool: 'pc', perMember: true },
      { id: 'doodle',     name: 'Self-doodle',        pool: 'pc', perMember: true },
      { id: 'clear',      name: 'Clear',              pool: 'pc', perMember: true },
      { id: 'instant',    name: 'Mini instant photo', pool: 'pc', perMember: true },
      { id: 'lenticular', name: 'Lenticular',         pool: 'pc', perMember: true },
      { id: 'lyric',      name: 'Lyric paper',        pool: 'lyric', perMember: true },
    ],
  },

  /* ---------- Template for your next album ----------
  {
    id: 'next-album',
    title: 'NEXT ALBUM',
    subtitle: '6th mini album',
    release: '2027',
    versionType: 'Photobook ver.',
    versions: [
      { id: 'a', name: 'Ver. A', color: '#3f6df2' },
      { id: 'b', name: 'Ver. B', color: '#e5424d' },
    ],
    pools: [
      { id: 'pc',  name: 'Photocards', item: 'Photocard', perAlbum: 2, note: 'Random 2 of 25' },
      // Shop benefit cards that come with an album from a specific shop:
      { id: 'pob', name: 'Shop benefits', item: 'Benefit card', perAlbum: 1, note: 'Only with some shops' },
    ],
    sets: [
      { id: 'selfie', name: 'Selfie', pool: 'pc', perMember: true },
      // Cards listed one by one, when they don't follow a pattern:
      { id: 'special', name: 'Special', pool: 'pc', cards: [
          { id: 'special-1', label: 'Yejun & Hamin', members: ['yejun', 'hamin'] },
          { id: 'special-2', label: 'Group', members: ['yejun', 'noah', 'bamby', 'eunho', 'hamin'] },
      ] },
      { id: 'ktown4u', name: 'Ktown4u benefit', pool: 'pob', perMember: true },
    ],
  },
  ---------------------------------------------------- */
];
