import type {
  AuthorProfile,
  BookSettings,
  Poem,
  PoetryCategory,
  PoetryCollection,
} from '../types';

export const HERO_BOOK_IMAGE = '/src/assets/images/hero_poetry_book_1796872834082.jpg';
export const DEFAULT_AUTHOR_IMAGE = '/src/assets/images/author_vivek_portrait_1798692635970.jpg';

export const DEFAULT_BOOK_SETTINGS: BookSettings = {
  authorName: 'Vivek Sinha',
  authorSubtitle: 'B.Tech in Computer Science & Engineering · Poet',
  authorImage: DEFAULT_AUTHOR_IMAGE,
  aboutHeading: 'About the Author',
  aboutBio:
    'By education, I am a B.Tech graduate in Computer Science & Engineering—trained to think in logic, structure, and clean lines of code. Yet somewhere between algorithms and quiet late-night silences, poetry became the truer language I kept returning to.\n\nWhere code solves what can be measured, verse holds everything that cannot: unspoken affection, memory, solitude, and the small ache of being human. Magical Love is my living digital poetry book—a quiet place where real feelings and imagined worlds rest side by side on unhurried pages.',
  bookBrief:
    'Living through poetry, and sometimes living a gentle lie inside a fictional world of my own making—each page holds a feeling too quiet for ordinary conversation.',
  linkedinUrl: 'https://www.linkedin.com/',
};

export const DEMO_CATEGORIES: PoetryCategory[] = [
  {
    categoryId: 'cat-love',
    name: 'Love',
    slug: 'love',
    description: 'Devotion, tenderness, and the quiet wonder of being truly known.',
    isDemo: true,
  },
  {
    categoryId: 'cat-heartbreak',
    name: 'Heartbreak',
    slug: 'heartbreak',
    description: 'Elegies for unfinished rooms, quiet departures, and tender grief.',
    isDemo: true,
  },
  {
    categoryId: 'cat-loneliness',
    name: 'Loneliness',
    slug: 'loneliness',
    description: 'Solitary evenings, rain-streaked windows, and the echo of stillness.',
    isDemo: true,
  },
  {
    categoryId: 'cat-healing',
    name: 'Healing',
    slug: 'healing',
    description: 'Returning gently to yourself after seasons of weather and change.',
    isDemo: true,
  },
  {
    categoryId: 'cat-hope',
    name: 'Hope',
    slug: 'hope',
    description: 'Lanterns kept lit at dawn and promises whispered to tomorrow.',
    isDemo: true,
  },
  {
    categoryId: 'cat-life',
    name: 'Life',
    slug: 'life',
    description: 'Ordinary mornings, passing decades, and the grace of small rituals.',
    isDemo: true,
  },
  {
    categoryId: 'cat-nature',
    name: 'Nature',
    slug: 'nature',
    description: 'Orchards, tides, autumn cedar, and the unhurried grammar of earth.',
    isDemo: true,
  },
  {
    categoryId: 'cat-friendship',
    name: 'Friendship',
    slug: 'friendship',
    description: 'Kindred companions who hold a chair warm across miles and years.',
    isDemo: true,
  },
  {
    categoryId: 'cat-spirituality',
    name: 'Spirituality',
    slug: 'spirituality',
    description: 'Sacred silence, gratitude, and the invisible thread beneath all things.',
    isDemo: true,
  },
  {
    categoryId: 'cat-motivation',
    name: 'Motivation',
    slug: 'motivation',
    description: 'Steady courage for the steep climb and belief in the next step.',
    isDemo: true,
  },
  {
    categoryId: 'cat-memories',
    name: 'Memories',
    slug: 'memories',
    description: 'Pressed photographs, old train tickets, and summers kept in amber.',
    isDemo: true,
  },
  {
    categoryId: 'cat-unspoken',
    name: 'Unspoken Feelings',
    slug: 'unspoken-feelings',
    description: 'Letters folded into coat pockets and truths carried in silence.',
    isDemo: true,
  },
];

export const DEMO_AUTHORS: AuthorProfile[] = [
  {
    uid: 'demo-author-clara',
    penName: 'Clara Vance',
    username: 'clara-vance',
    profileImage: '/src/assets/images/author_clara_vance_1796872837460.jpg',
    biography:
      'Fictional demonstration poet. Clara writes intimate lyric verse rooted in domestic light, pressed botanicals, and the quiet choreography of enduring love.',
    country: 'United Kingdom',
    language: 'English',
    genres: ['Love', 'Memories', 'Nature'],
    socialLinks: { instagram: '@claravance.demo' },
    website: '',
    approvalStatus: 'approved',
    isFeatured: true,
    followerCount: 0,
    isDemo: true,
    createdAt: '2026-01-12T10:00:00Z',
    updatedAt: '2026-03-01T10:00:00Z',
  },
  {
    uid: 'demo-author-kabir',
    penName: 'Kabir Mehra',
    username: 'kabir-mehra',
    profileImage: '/src/assets/images/author_kabir_mehra_1796872838130.jpg',
    biography:
      'Fictional demonstration poet. Kabir explores monsoon nostalgia, unspoken longing, and modern ghazal cadences crafted for late-night reading.',
    country: 'India',
    language: 'English',
    genres: ['Unspoken Feelings', 'Heartbreak', 'Spirituality'],
    socialLinks: { instagram: '@kabirmehra.demo' },
    website: '',
    approvalStatus: 'approved',
    isFeatured: true,
    followerCount: 0,
    isDemo: true,
    createdAt: '2026-01-18T10:00:00Z',
    updatedAt: '2026-03-05T10:00:00Z',
  },
  {
    uid: 'demo-author-sora',
    penName: 'Sora Lindqvist',
    username: 'sora-lindqvist',
    biography:
      'Fictional demonstration poet. Sora writes spare northern meditations on solitude, winter sea light, and the gentle architecture of healing.',
    country: 'Sweden',
    language: 'English',
    genres: ['Healing', 'Loneliness', 'Hope'],
    socialLinks: { instagram: '@soralindqvist.demo' },
    website: '',
    approvalStatus: 'approved',
    isFeatured: true,
    followerCount: 0,
    isDemo: true,
    createdAt: '2026-02-02T10:00:00Z',
    updatedAt: '2026-03-10T10:00:00Z',
  },
  {
    uid: 'demo-author-julian',
    penName: 'Julian Osei',
    username: 'julian-osei',
    biography:
      'Fictional demonstration poet. Julian chronicles friendship, resilience, and everyday grace in warm narrative verses shaped for spoken and quiet reading.',
    country: 'Canada',
    language: 'English',
    genres: ['Life', 'Friendship', 'Motivation'],
    socialLinks: { instagram: '@julianosei.demo' },
    website: '',
    approvalStatus: 'approved',
    isFeatured: true,
    followerCount: 0,
    isDemo: true,
    createdAt: '2026-02-14T10:00:00Z',
    updatedAt: '2026-03-14T10:00:00Z',
  },
];

export const DEMO_COLLECTIONS: PoetryCollection[] = [
  {
    collectionId: 'demo-col-nocturnes',
    authorId: 'demo-author-clara',
    authorPenName: 'Clara Vance',
    title: 'Nocturnes in Gold Leaf',
    subtitle: 'Three meditations on devotion and evening light',
    description:
      'Demonstration poetry book. A sequence of intimate verses tracing how love settles into ordinary rooms—teacups left cooling, footsteps on floorboards, and quiet promises kept past midnight.',
    coverImage: '/src/assets/images/cover_nocturne_gold_1796872834922.jpg',
    genre: 'Love',
    language: 'English',
    poemIds: ['demo-poem-01', 'demo-poem-05', 'demo-poem-09'],
    publicationDate: '2026-02-14',
    status: 'published',
    isDemo: true,
    createdAt: '2026-02-14T09:00:00Z',
    updatedAt: '2026-02-14T09:00:00Z',
  },
  {
    collectionId: 'demo-col-botanicals',
    authorId: 'demo-author-kabir',
    authorPenName: 'Kabir Mehra',
    title: 'Pressed Between Two Monsoons',
    subtitle: 'Letters never mailed and rains remembered',
    description:
      'Demonstration poetry book. Elegiac lyric poems written between dusk trains and silver rainfall, exploring the tender space between longing and surrender.',
    coverImage: '/src/assets/images/cover_pressed_botanical_1796872835181.jpg',
    genre: 'Unspoken Feelings',
    language: 'English',
    poemIds: ['demo-poem-02', 'demo-poem-06', 'demo-poem-10'],
    publicationDate: '2026-02-28',
    status: 'published',
    isDemo: true,
    createdAt: '2026-02-28T09:00:00Z',
    updatedAt: '2026-02-28T09:00:00Z',
  },
  {
    collectionId: 'demo-col-windows',
    authorId: 'demo-author-sora',
    authorPenName: 'Sora Lindqvist',
    title: 'Rooms That Learned the Sun',
    subtitle: 'Quiet studies in solitude, repair, and dawn',
    description:
      'Demonstration poetry book. Spare architectural verses examining how grief softens into breath, and how empty afternoons slowly welcome light again.',
    coverImage: '/src/assets/images/cover_quiet_window_1796872835541.jpg',
    genre: 'Healing',
    language: 'English',
    poemIds: ['demo-poem-03', 'demo-poem-07', 'demo-poem-11'],
    publicationDate: '2026-03-10',
    status: 'published',
    isDemo: true,
    createdAt: '2026-03-10T09:00:00Z',
    updatedAt: '2026-03-10T09:00:00Z',
  },
  {
    collectionId: 'demo-col-lanterns',
    authorId: 'demo-author-julian',
    authorPenName: 'Julian Osei',
    title: 'A Table Set for Morning',
    subtitle: 'Poems of companionship, courage, and ordinary grace',
    description:
      'Demonstration poetry book. Warm, unhurried verses honoring the friends who stay, the quiet discipline of beginning again, and the luminous weight of a single day.',
    genre: 'Life',
    language: 'English',
    poemIds: ['demo-poem-04', 'demo-poem-08', 'demo-poem-12'],
    publicationDate: '2026-03-22',
    status: 'published',
    isDemo: true,
    createdAt: '2026-03-22T09:00:00Z',
    updatedAt: '2026-03-22T09:00:00Z',
  },
];

export const DEMO_POEMS: Poem[] = [
  {
    poemId: 'demo-poem-01',
    authorId: 'demo-author-clara',
    authorPenName: 'Clara Vance',
    authorUsername: 'clara-vance',
    authorAvatar: '/src/assets/images/author_clara_vance_1796872837460.jpg',
    title: 'Where the Afternoon Keeps Your Name',
    subtitle: 'From Nocturnes in Gold Leaf',
    intro: 'Written on an October Sunday when late sunlight leaned across the kitchen table.',
    content: `You left your coat across the cedar chair,
a pocket full of chestnuts and old rain,
and somehow every quiet corner there
forgot the winter waiting at the pane.

I used to think that love arrived like flame,
a sudden lantern breaking through the dark—
instead it learned the cadence of your name
and kept a gentle, unassuming spark.

It lives inside the kettle's silver hum,
the folded page you marked before you slept,
the patient certainty that you will come
through every promise we have softly kept.

If time should ask what treasure stayed behind
when hurried seasons turned the fields to gold,
I'll show this room, unhurried and aligned,
where holding still was everything to hold.`,
    excerpt:
      'I used to think that love arrived like flame,\na sudden lantern breaking through the dark—\ninstead it learned the cadence of your name\nand kept a gentle, unassuming spark.',
    category: 'Love',
    tags: ['Love', 'Warmth', 'Devotion'],
    language: 'English',
    collectionId: 'demo-col-nocturnes',
    collectionTitle: 'Nocturnes in Gold Leaf',
    coverImage: '/src/assets/images/cover_nocturne_gold_1796872834922.jpg',
    slug: 'where-the-afternoon-keeps-your-name',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: true,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-18T08:00:00Z',
    createdAt: '2026-03-18T08:00:00Z',
    updatedAt: '2026-03-18T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-02',
    authorId: 'demo-author-kabir',
    authorPenName: 'Kabir Mehra',
    authorUsername: 'kabir-mehra',
    authorAvatar: '/src/assets/images/author_kabir_mehra_1796872838130.jpg',
    title: 'The Letter Folded Inside October',
    subtitle: 'For everything we almost said at the platform',
    content: `Between the whistle and the closing door
I held a sentence trembling on my sleeve—
a quiet map of everything before,
a softer way to ask you not to leave.

The station lamps reflected on the glass
like amber lanterns drifting out to sea,
and all the syllables I let go past
still echo where your shadow stood by me.

Some truths are never spoken into air;
they settle in the linen of the chest,
a folded note we carry everywhere
because we loved a fleeting hour best.

Yet when the monsoon brushes past the eaves
and turns the courtyard gravel dark with rain,
I read the tender margins of the leaves
and hear your gentle laughter once again.`,
    excerpt:
      'Some truths are never spoken into air;\nthey settle in the linen of the chest,\na folded note we carry everywhere\nbecause we loved a fleeting hour best.',
    category: 'Unspoken Feelings',
    tags: ['Unspoken Feelings', 'Longing', 'Monsoon'],
    language: 'English',
    collectionId: 'demo-col-botanicals',
    collectionTitle: 'Pressed Between Two Monsoons',
    coverImage: '/src/assets/images/cover_pressed_botanical_1796872835181.jpg',
    slug: 'the-letter-folded-inside-october',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: true,
    isDemo: true,
    publishedAt: '2026-03-21T08:00:00Z',
    createdAt: '2026-03-21T08:00:00Z',
    updatedAt: '2026-03-21T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-03',
    authorId: 'demo-author-sora',
    authorPenName: 'Sora Lindqvist',
    authorUsername: 'sora-lindqvist',
    title: 'How the Porcelain Remembers Gold',
    content: `Do not apologize for taking time
to gather every shard along the floor;
the quiet work of mending has no chime,
no ribbon tied across a bolted door.

First comes the winter when you only breathe,
a single candle steady in the frost—
the roots are working patiently beneath
the silent ground you thought was wholly lost.

Then on an ordinary Tuesday noon,
you open up the shutters to the street,
and find the light arriving, not too soon,
but warm enough to make the morning sweet.

You are not broken glass awaiting glue;
you are a vessel learning how to hold
the clearer water pouring softly through
the seams where patience brushed a line of gold.`,
    excerpt:
      'You are not broken glass awaiting glue;\nyou are a vessel learning how to hold\nthe clearer water pouring softly through\nthe seams where patience brushed a line of gold.',
    category: 'Healing',
    tags: ['Healing', 'Patience', 'Renewal'],
    language: 'English',
    collectionId: 'demo-col-windows',
    collectionTitle: 'Rooms That Learned the Sun',
    coverImage: '/src/assets/images/cover_quiet_window_1796872835541.jpg',
    slug: 'how-the-porcelain-remembers-gold',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-19T08:00:00Z',
    createdAt: '2026-03-19T08:00:00Z',
    updatedAt: '2026-03-19T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-04',
    authorId: 'demo-author-julian',
    authorPenName: 'Julian Osei',
    authorUsername: 'julian-osei',
    title: 'Two Cups Left on the Porch',
    content: `We did not need a grand philosophy
to prove that kinship outlives every mile—
just mismatched mugs of steeped hibiscus tea
and chairs pulled closer for a quiet while.

You told me of the year that nearly broke
your compass on a narrow northern road;
I listened as the evening swallows woke
and helped you lay aside the heavier load.

A faithful friend is shelter without walls,
a lamp that never asks you to explain
why winter lingers or why courage stalls
before the sky consents to clear again.

So when the weeks grow loud and calendars race,
remember there is always room right here:
a wooden bench, a calm unhurried space,
and laughter that makes heavy weather clear.`,
    excerpt:
      'A faithful friend is shelter without walls,\na lamp that never asks you to explain\nwhy winter lingers or why courage stalls\nbefore the sky consents to clear again.',
    category: 'Friendship',
    tags: ['Friendship', 'Shelter', 'Kindness'],
    language: 'English',
    collectionId: 'demo-col-lanterns',
    collectionTitle: 'A Table Set for Morning',
    slug: 'two-cups-left-on-the-porch',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-16T08:00:00Z',
    createdAt: '2026-03-16T08:00:00Z',
    updatedAt: '2026-03-16T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-05',
    authorId: 'demo-author-clara',
    authorPenName: 'Clara Vance',
    authorUsername: 'clara-vance',
    authorAvatar: '/src/assets/images/author_clara_vance_1796872837460.jpg',
    title: 'Orchard After First Rain',
    content: `Every apple bough leans low with silver weight,
breathing cider into cool September dusk.
The stone wall drinks the dark, deliberate rain,
and moss along the gate turns bright as emerald.

Stand here without a clock or errand left—
watch how the meadow asks for no applause
simply to offer mist, and thyme, and hush
to anyone who stops to listen well.`,
    excerpt:
      'Stand here without a clock or errand left—\nwatch how the meadow asks for no applause\nsimply to offer mist, and thyme, and hush.',
    category: 'Nature',
    tags: ['Nature', 'Autumn', 'Stillness'],
    language: 'English',
    collectionId: 'demo-col-nocturnes',
    collectionTitle: 'Nocturnes in Gold Leaf',
    slug: 'orchard-after-first-rain',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-12T08:00:00Z',
    createdAt: '2026-03-12T08:00:00Z',
    updatedAt: '2026-03-12T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-06',
    authorId: 'demo-author-kabir',
    authorPenName: 'Kabir Mehra',
    authorUsername: 'kabir-mehra',
    authorAvatar: '/src/assets/images/author_kabir_mehra_1796872838130.jpg',
    title: 'An Empty Chair at Dusk',
    content: `The hardest part of losing someone dear
is not the sudden storm that breaks the sky,
but how the smaller hours persevere
with half a song that never learned goodbye.

I set two plates before remembering,
and pause beneath the hallway's fading glow;
how strange that grief can be a quiet thing—
a room still warm with footsteps from ago.

Yet I would never trade the ache away
if trading meant erasing all we knew:
the laughter spilled across a coastal day,
the bright and fragile grace of loving you.`,
    excerpt:
      'how strange that grief can be a quiet thing—\na room still warm with footsteps from ago.',
    category: 'Heartbreak',
    tags: ['Heartbreak', 'Elegy', 'Memory'],
    language: 'English',
    collectionId: 'demo-col-botanicals',
    collectionTitle: 'Pressed Between Two Monsoons',
    slug: 'an-empty-chair-at-dusk',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-14T08:00:00Z',
    createdAt: '2026-03-14T08:00:00Z',
    updatedAt: '2026-03-14T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-07',
    authorId: 'demo-author-sora',
    authorPenName: 'Sora Lindqvist',
    authorUsername: 'sora-lindqvist',
    title: 'Night Ferry Across Quiet Water',
    content: `Only the deck lamp and the salt wind speak
as harbor towns fold softly out of sight.
Being alone is not the same as weak—
some compasses can only read at night.

Here on the rail, with no one else to please,
I hear my own pulse steady as the tide,
and find inside the hush of open seas
a gentler friend than any crowd supplied.`,
    excerpt:
      'Being alone is not the same as weak—\nsome compasses can only read at night.',
    category: 'Loneliness',
    tags: ['Loneliness', 'Solitude', 'Sea'],
    language: 'English',
    collectionId: 'demo-col-windows',
    collectionTitle: 'Rooms That Learned the Sun',
    slug: 'night-ferry-across-quiet-water',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-11T08:00:00Z',
    createdAt: '2026-03-11T08:00:00Z',
    updatedAt: '2026-03-11T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-08',
    authorId: 'demo-author-julian',
    authorPenName: 'Julian Osei',
    authorUsername: 'julian-osei',
    title: 'Begin With the Smallest Lantern',
    content: `You do not have to see the summit line
while mist still drapes the cedar at your feet;
a single honest step is wholly fine,
and small beginnings make the road complete.

The oak was once an acorn in the dark,
the river started as a mountain thread—
trust what is patient, steady as a spark,
and walk toward the morning just ahead.`,
    excerpt:
      'You do not have to see the summit line\nwhile mist still drapes the cedar at your feet;\na single honest step is wholly fine.',
    category: 'Motivation',
    tags: ['Motivation', 'Courage', 'Morning'],
    language: 'English',
    collectionId: 'demo-col-lanterns',
    collectionTitle: 'A Table Set for Morning',
    slug: 'begin-with-the-smallest-lantern',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-15T08:00:00Z',
    createdAt: '2026-03-15T08:00:00Z',
    updatedAt: '2026-03-15T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-09',
    authorId: 'demo-author-clara',
    authorPenName: 'Clara Vance',
    authorUsername: 'clara-vance',
    authorAvatar: '/src/assets/images/author_clara_vance_1796872837460.jpg',
    title: 'Postcards From Grandmother’s Tin',
    content: `Ribbon-tied in faded Prussian blue,
stamps from cities changed beyond recall—
each curved line of ink says: I am well,
the figs are sweet, I think of home at dusk.

How tenderly the vanished summers keep
their sunlight folded in a cedar box,
reminding us that every ordinary day
becomes a relic somebody will love.`,
    excerpt:
      'reminding us that every ordinary day\nbecomes a relic somebody will love.',
    category: 'Memories',
    tags: ['Memories', 'Nostalgia', 'Heirloom'],
    language: 'English',
    collectionId: 'demo-col-nocturnes',
    collectionTitle: 'Nocturnes in Gold Leaf',
    slug: 'postcards-from-grandmothers-tin',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-08T08:00:00Z',
    createdAt: '2026-03-08T08:00:00Z',
    updatedAt: '2026-03-08T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-10',
    authorId: 'demo-author-kabir',
    authorPenName: 'Kabir Mehra',
    authorUsername: 'kabir-mehra',
    authorAvatar: '/src/assets/images/author_kabir_mehra_1796872838130.jpg',
    title: 'Temple Bells Before Sunrise',
    content: `Before the marketplace unbolts its wood,
before the sparrows quarrel in the neem,
a single brass bell trembles in the mist
and clears the dust from everything we hold.

No sermon needed when the sky turns rose—
only open palms, a quiet breath,
and gratitude that we were lent this earth
to witness light return without a sound.`,
    excerpt:
      'No sermon needed when the sky turns rose—\nonly open palms, a quiet breath,\nand gratitude that we were lent this earth.',
    category: 'Spirituality',
    tags: ['Spirituality', 'Dawn', 'Gratitude'],
    language: 'English',
    collectionId: 'demo-col-botanicals',
    collectionTitle: 'Pressed Between Two Monsoons',
    slug: 'temple-bells-before-sunrise',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-09T08:00:00Z',
    createdAt: '2026-03-09T08:00:00Z',
    updatedAt: '2026-03-09T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-11',
    authorId: 'demo-author-sora',
    authorPenName: 'Sora Lindqvist',
    authorUsername: 'sora-lindqvist',
    title: 'First Crocus Through Late Snow',
    content: `Even after March has locked the pond
and wind has written frost across the sill,
a violet bud insists upon the sun
and lifts its slender cup against the chill.

Call it stubbornness or call it grace—
something in the world refuses dark,
and plants a quiet banner in the snow
to tell the weary heart: begin again.`,
    excerpt:
      'something in the world refuses dark,\nand plants a quiet banner in the snow\nto tell the weary heart: begin again.',
    category: 'Hope',
    tags: ['Hope', 'Spring', 'Resilience'],
    language: 'English',
    collectionId: 'demo-col-windows',
    collectionTitle: 'Rooms That Learned the Sun',
    slug: 'first-crocus-through-late-snow',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-20T08:00:00Z',
    createdAt: '2026-03-20T08:00:00Z',
    updatedAt: '2026-03-20T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
  {
    poemId: 'demo-poem-12',
    authorId: 'demo-author-julian',
    authorPenName: 'Julian Osei',
    authorUsername: 'julian-osei',
    title: 'The Art of Unhurried Bread',
    content: `Flour on the cuff, warm water in the bowl,
the slow arithmetic of yeast and rest—
so much of living asks us not to rush
the quiet rise that makes a season blest.

We count our lives in milestones and in noise,
forgetting how the richest hours pass:
a window cracked for breeze, a handwritten list,
and evening sunlight amber in a glass.`,
    excerpt:
      'so much of living asks us not to rush\nthe quiet rise that makes a season blest.',
    category: 'Life',
    tags: ['Life', 'Simplicity', 'Presence'],
    language: 'English',
    collectionId: 'demo-col-lanterns',
    collectionTitle: 'A Table Set for Morning',
    slug: 'the-art-of-unhurried-bread',
    status: 'published',
    commentsEnabled: true,
    copyrightDeclaration: true,
    isFeatured: false,
    isDailyVerse: false,
    isDemo: true,
    publishedAt: '2026-03-23T08:00:00Z',
    createdAt: '2026-03-23T08:00:00Z',
    updatedAt: '2026-03-23T08:00:00Z',
    viewCount: 0,
    likeCount: 0,
    bookmarkCount: 0,
    shareCount: 0,
  },
];
