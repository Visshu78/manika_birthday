// ============================================================================
// ✨ EASY PERSONALIZATION CONFIG ✨
// Edit her name, your name, messages, or drop in custom MP3 songs anytime!
// ============================================================================

window.BIRTHDAY_CONFIG = {
  // Set e.g. "Ananya" to show "Happy Birthday, Ananya ✨", or leave ""
  friendName: "",
  senderName: "Your Friend From Far Away",

  // Optional: If you want to add any MP3 song (e.g. put "birthday.mp3" in assets/),
  // uncomment the example below and it becomes the #1 song automatically!
  customSongs: [
    // { title: "🎵 Special Birthday Song", src: "assets/birthday.mp3" }
  ],

  // Intro screen before portal opens
  introLines: [
    "I heard today wasn't as kind to you as it should've been...",
    "And since distance kept me from bringing a cake & gift in person,",
    "I borrowed a little Doctor Strange magic instead."
  ],

  // Main title after the circular portal materializes
  headlinePrefix: "Happy Birthday",
  subHeadline:
    "Even across miles and rough days — a portal always opens to celebrate you.",

  // 4 Floating Mystical Runes around the circular portal
  sigils: [
    {
      id: "today",
      icon: "🌙",
      shortLabel: "For Today",
      title: "About Your Rough Day...",
      body: "Bad days have terrible timing — today clearly forgot whose birthday it was. Take a slow breath and leave the heavy hours outside this golden circle. A rough day only lasts 24 hours, and the best part of your year hasn't even started yet."
    },
    {
      id: "distance",
      icon: "🌀",
      shortLabel: "Miles Apart",
      title: "If I Actually Had a Sling Ring",
      body: "I'd draw one fiery golden circle right now, skip every city in between, and step through with real cake, your favorite comfort food, and zero tolerance for whatever ruined your mood. Until real portals exist, this one stays open for you."
    },
    {
      id: "magic",
      icon: "✨",
      iconLabel: "Magic",
      shortLabel: "Your Smile",
      title: "Right Inside the Portal",
      body: "Look at you inside that golden ring — sunlit ocean behind you, smiling effortlessly right in the center of the frame. Even when a day feels heavy, never forget the warmth you carry."
    },
    {
      id: "wish",
      icon: "☀️",
      shortLabel: "New Year",
      title: "My Wish For Your Year Ahead",
      body: "May this new chapter bring you calmer mornings, louder laughs, people who show up without being asked, and moments so good they make you forget every tough day before them."
    }
  ],

  // Preset "Bad Vibes" she can toss into the portal sparks to incinerate!
  badVibesPresets: [
    "Today's bad mood 🌧️",
    "Overthinking 🌀",
    "Annoying moments 😤",
    "Feeling drained 🥀",
    "Distance & FOMO 🌍",
    "Unfair stress ⚡"
  ],

  incinerationReplies: [
    "Gone in golden sparks. It can't follow you into your new year ✨",
    "Reduced to stardust across the multiverse. Breathe easy now 🌟",
    "Portal closed on that vibe forever. Only warm energy allowed today 🔥",
    "Turned into 200 golden embers — you're doing better than you think 💛",
    "Poof! Doctor Strange himself approved deleting that from your birthday 🪄"
  ],

  // Personal Birthday Letter
  letter: {
    greeting: "Hey Birthday Girl,",
    paragraphs: [
      "I know birthdays come with expectations, and it genuinely sucks when the day feels heavy instead of happy — especially when friends who care about you live far away.",
      "Since I couldn't hand you a gift or a real cake today, I built a little portal for you instead — complete with golden sparks, candles to blow out, and a cake waiting for your first slice.",
      "Whenever today feels overwhelming, watch those golden sparks keep spinning. Heavy days pass, things turn around, and even from miles away, someone is cheering for your happiness.",
      "Happy, Happy Birthday! Go drink some water, take a deep breath, and keep smiling just like you are inside that portal. ✨"
    ],
    signOff: "Sending warm hugs through the portal,"
  }
};
