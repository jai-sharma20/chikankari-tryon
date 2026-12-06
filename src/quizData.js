/**
 * QUIZ_DATA & STITCH_GUIDES
 * Pure content and editorial vector stitch diagrams for Chikankari Discovery.
 * Structured as plain data objects for direct 1:1 porting to Lens Studio 5.x.
 */

export const STITCH_GUIDES = {
  bakhiya: {
    id: 'bakhiya',
    title: 'Bakhiya',
    subtitle: 'Shadow Work · Ulta & Sidha',
    originNote: 'Worked on the reverse of fine mulmul so threads cast an ethereal mist through the translucent weave.',
    description:
      'Tiny interlocking herringbone stitches are worked behind sheer muslin. From the front, only delicate backstitched outlines trace the petal edges while the hidden threads create a soft, luminous shadow.',
    techniquePoints: [
      'Stitched from the wrong side of translucent fabric',
      'Produces a soft, misted silhouette without heavy bulk',
      'Defines petals and leaves in classic Lucknowi florals'
    ],
    diagramSvg: `
      <svg viewBox="0 0 280 132" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Bakhiya shadow work vector diagram">
        <!-- Sheer mulmul weave grid -->
        <g stroke="#6B1D2E" stroke-opacity="0.1" stroke-width="0.75">
          <line x1="20" y1="26" x2="260" y2="26"/>
          <line x1="20" y1="46" x2="260" y2="46"/>
          <line x1="20" y1="66" x2="260" y2="66"/>
          <line x1="20" y1="86" x2="260" y2="86"/>
          <line x1="20" y1="106" x2="260" y2="106"/>
          <line x1="56" y1="14" x2="56" y2="118"/>
          <line x1="98" y1="14" x2="98" y2="118"/>
          <line x1="140" y1="14" x2="140" y2="118"/>
          <line x1="182" y1="14" x2="182" y2="118"/>
          <line x1="224" y1="14" x2="224" y2="118"/>
        </g>
        <!-- Translucent reverse shadow fill -->
        <path d="M52 66 C82 28, 198 28, 228 66 C198 104, 82 104, 52 66 Z" fill="#6B1D2E" fill-opacity="0.06"/>
        <!-- Reverse criss-cross herringbone threads (dashed = behind cloth) -->
        <g stroke="#6B1D2E" stroke-opacity="0.34" stroke-width="1.35" stroke-dasharray="3 2.5" stroke-linecap="round">
          <line x1="72" y1="53" x2="104" y2="82"/>
          <line x1="94" y1="45" x2="132" y2="88"/>
          <line x1="120" y1="41" x2="160" y2="89"/>
          <line x1="148" y1="42" x2="186" y2="86"/>
          <line x1="176" y1="47" x2="206" y2="78"/>
          <line x1="104" y1="46" x2="74" y2="77"/>
          <line x1="132" y1="42" x2="96" y2="86"/>
          <line x1="160" y1="42" x2="122" y2="90"/>
          <line x1="186" y1="46" x2="150" y2="88"/>
          <line x1="208" y1="53" x2="178" y2="82"/>
        </g>
        <!-- Crisp front outline backstitches -->
        <path d="M52 66 C82 28, 198 28, 228 66 C198 104, 82 104, 52 66 Z" stroke="#6B1D2E" stroke-width="1.6" stroke-dasharray="7 3" stroke-linecap="round"/>
        <!-- Anchor needle points -->
        <g fill="#6B1D2E">
          <circle cx="52" cy="66" r="2.2"/>
          <circle cx="228" cy="66" r="2.2"/>
          <circle cx="140" cy="37.5" r="1.8"/>
          <circle cx="140" cy="94.5" r="1.8"/>
        </g>
        <text x="140" y="124" text-anchor="middle" fill="#7A686C" font-family="DM Sans, sans-serif" font-size="8.5" letter-spacing="1.6">REVERSE HERRINGBONE SHADOW</text>
      </svg>
    `
  },

  phanda: {
    id: 'phanda',
    title: 'Phanda',
    subtitle: 'Embossed Millet-Seed Knots',
    originNote: 'Named after its resemblance to tiny jowar (millet) grains clustered at the heart of a blossom.',
    description:
      'Small, spherical knotted stitches are anchored directly onto the surface of the fabric, creating tactile relief that catches light in contrast to flat shadow work.',
    techniquePoints: [
      'Compact raised knots arranged in floral centers or vines',
      'Provides sculptural depth against sheer ground cloth',
      'Smaller and tighter than Murri rice-shaped knots'
    ],
    diagramSvg: `
      <svg viewBox="0 0 280 132" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Phanda millet-seed knot vector diagram">
        <!-- Stem & calyx hairline -->
        <path d="M140 108 C140 88, 140 76, 140 66" stroke="#6B1D2E" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M140 94 C122 90, 110 82, 102 72" stroke="#6B1D2E" stroke-opacity="0.5" stroke-width="1.15" stroke-linecap="round"/>
        <path d="M140 94 C158 90, 170 82, 178 72" stroke="#6B1D2E" stroke-opacity="0.5" stroke-width="1.15" stroke-linecap="round"/>
        <!-- Guide ring -->
        <circle cx="140" cy="54" r="30" stroke="#6B1D2E" stroke-opacity="0.14" stroke-width="1" stroke-dasharray="2 3"/>
        <!-- Cluster of sculpted Phanda knots -->
        <g>
          <!-- Center knot -->
          <circle cx="140" cy="54" r="6.5" fill="#FAF8F8" stroke="#6B1D2E" stroke-width="1.5"/>
          <path d="M136.5 52 C139 49.5, 142 50, 143 53" stroke="#6B1D2E" stroke-width="1.1" stroke-linecap="round"/>
          <!-- Surrounding 6 knots -->
          <circle cx="140" cy="35" r="5.5" fill="#FAF8F8" stroke="#6B1D2E" stroke-width="1.4"/>
          <path d="M137 33.5 C139 31.5, 141.5 32, 142.5 34.5" stroke="#6B1D2E" stroke-width="1" stroke-linecap="round"/>

          <circle cx="156.5" cy="44.5" r="5.5" fill="#FAF8F8" stroke="#6B1D2E" stroke-width="1.4"/>
          <path d="M153.5 43 C155.5 41, 158 41.5, 159 44" stroke="#6B1D2E" stroke-width="1" stroke-linecap="round"/>

          <circle cx="156.5" cy="63.5" r="5.5" fill="#FAF8F8" stroke="#6B1D2E" stroke-width="1.4"/>
          <path d="M153.5 62 C155.5 60, 158 60.5, 159 63" stroke="#6B1D2E" stroke-width="1" stroke-linecap="round"/>

          <circle cx="140" cy="73" r="5.5" fill="#FAF8F8" stroke="#6B1D2E" stroke-width="1.4"/>
          <path d="M137 71.5 C139 69.5, 141.5 70, 142.5 72.5" stroke="#6B1D2E" stroke-width="1" stroke-linecap="round"/>

          <circle cx="123.5" cy="63.5" r="5.5" fill="#FAF8F8" stroke="#6B1D2E" stroke-width="1.4"/>
          <path d="M120.5 62 C122.5 60, 125 60.5, 126 63" stroke="#6B1D2E" stroke-width="1" stroke-linecap="round"/>

          <circle cx="123.5" cy="44.5" r="5.5" fill="#FAF8F8" stroke="#6B1D2E" stroke-width="1.4"/>
          <path d="M120.5 43 C122.5 41, 125 41.5, 126 44" stroke="#6B1D2E" stroke-width="1" stroke-linecap="round"/>
        </g>
        <!-- Outer accent knots -->
        <circle cx="96" cy="54" r="3" fill="#6B1D2E" fill-opacity="0.22" stroke="#6B1D2E" stroke-width="1.1"/>
        <circle cx="184" cy="54" r="3" fill="#6B1D2E" fill-opacity="0.22" stroke="#6B1D2E" stroke-width="1.1"/>
        <text x="140" y="124" text-anchor="middle" fill="#7A686C" font-family="DM Sans, sans-serif" font-size="8.5" letter-spacing="1.6">RAISED MILLET-SEED KNOTS</text>
      </svg>
    `
  },

  jaali: {
    id: 'jaali',
    title: 'Jaali',
    subtitle: 'Thread-Drawn Lace Lattice',
    originNote: 'Unlike cutwork, true Lucknowi Jaali never slices a single warp or weft thread.',
    description:
      'Individual warp and weft threads are gently drawn apart with a needle and bound together with tiny buttonhole wraps, sculpting open geometric apertures directly within the woven cloth.',
    techniquePoints: [
      'Zero cutting, preserving the structural strength of fine muslin',
      'Mirrors Mughal carved-stone lattice screens (jalis)',
      'Often fills the center of leaves and floral medallions'
    ],
    diagramSvg: `
      <svg viewBox="0 0 280 132" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Jaali thread-drawn lattice vector diagram">
        <!-- Outer border frame -->
        <rect x="68" y="16" width="144" height="92" rx="4" stroke="#6B1D2E" stroke-opacity="0.25" stroke-width="1"/>
        <!-- Pulled and bundled lattice grid -->
        <g stroke="#6B1D2E" stroke-width="1.35">
          <!-- Horizontal tensioned thread bundles -->
          <line x1="68" y1="34" x2="212" y2="34"/>
          <line x1="68" y1="53" x2="212" y2="53"/>
          <line x1="68" y1="72" x2="212" y2="72"/>
          <line x1="68" y1="91" x2="212" y2="91"/>
          <!-- Vertical tensioned thread bundles -->
          <line x1="92" y1="16" x2="92" y2="108"/>
          <line x1="116" y1="16" x2="116" y2="108"/>
          <line x1="140" y1="16" x2="140" y2="108"/>
          <line x1="164" y1="16" x2="164" y2="108"/>
          <line x1="188" y1="16" x2="188" y2="108"/>
        </g>
        <!-- Open lattice diamond apertures & bound nodes -->
        <g fill="#FAF8F8" stroke="#6B1D2E" stroke-width="1.2">
          <rect x="100" y="40" width="8" height="8" transform="rotate(45 104 44)"/>
          <rect x="124" y="40" width="8" height="8" transform="rotate(45 128 44)"/>
          <rect x="148" y="40" width="8" height="8" transform="rotate(45 152 44)"/>
          <rect x="172" y="40" width="8" height="8" transform="rotate(45 176 44)"/>

          <rect x="100" y="59" width="8" height="8" transform="rotate(45 104 63)"/>
          <rect x="124" y="59" width="8" height="8" transform="rotate(45 128 63)"/>
          <rect x="148" y="59" width="8" height="8" transform="rotate(45 152 63)"/>
          <rect x="172" y="59" width="8" height="8" transform="rotate(45 176 63)"/>

          <rect x="100" y="78" width="8" height="8" transform="rotate(45 104 82)"/>
          <rect x="124" y="78" width="8" height="8" transform="rotate(45 128 82)"/>
          <rect x="148" y="78" width="8" height="8" transform="rotate(45 152 82)"/>
          <rect x="172" y="78" width="8" height="8" transform="rotate(45 176 82)"/>
        </g>
        <!-- Bound intersection knots -->
        <g fill="#6B1D2E">
          <circle cx="92" cy="34" r="2"/>
          <circle cx="116" cy="34" r="2"/>
          <circle cx="140" cy="34" r="2"/>
          <circle cx="164" cy="34" r="2"/>
          <circle cx="188" cy="34" r="2"/>
          <circle cx="92" cy="53" r="2"/>
          <circle cx="116" cy="53" r="2"/>
          <circle cx="140" cy="53" r="2"/>
          <circle cx="164" cy="53" r="2"/>
          <circle cx="188" cy="53" r="2"/>
          <circle cx="92" cy="72" r="2"/>
          <circle cx="116" cy="72" r="2"/>
          <circle cx="140" cy="72" r="2"/>
          <circle cx="164" cy="72" r="2"/>
          <circle cx="188" cy="72" r="2"/>
          <circle cx="92" cy="91" r="2"/>
          <circle cx="116" cy="91" r="2"/>
          <circle cx="140" cy="91" r="2"/>
          <circle cx="164" cy="91" r="2"/>
          <circle cx="188" cy="91" r="2"/>
        </g>
        <text x="140" y="124" text-anchor="middle" fill="#7A686C" font-family="DM Sans, sans-serif" font-size="8.5" letter-spacing="1.6">DRAWN-THREAD OPEN LATTICE</text>
      </svg>
    `
  }
};

export const QUIZ_DATA = [
  {
    id: 'q1-origins',
    eyebrow: 'Heritage · Question 01',
    question: 'Which royal court nurtured Chikankari into Lucknow’s signature textile art?',
    optionA: {
      label: 'Nawabs of Awadh',
      sub: '18th–19th century Lucknow courts'
    },
    optionB: {
      label: 'Chola Bronze Guilds',
      sub: 'Early medieval Thanjavur'
    },
    correctSide: 'LEFT',
    questionAudioSrc: './assets/audio/q1_q.mp3',
    audioSrc: './assets/audio/q1.mp3',
    culturalNote:
      'Under the Nawabs of Awadh, white-on-white Chikankari flourished as cool, breathable courtly attire, championed by Empress Nur Jahan and refined in Lucknow’s royal karkhanas.',
    stitchGuideId: null
  },
  {
    id: 'q2-bakhiya',
    eyebrow: 'Signature Stitch · Question 02',
    question: 'How does Bakhiya create its soft, luminous shadow effect on sheer cloth?',
    optionA: {
      label: 'Metallic Couching',
      sub: 'Gold wire laid across velvet'
    },
    optionB: {
      label: 'Reverse Herringbone',
      sub: 'Crossed threads behind muslin'
    },
    correctSide: 'RIGHT',
    questionAudioSrc: './assets/audio/q2_q.mp3',
    audioSrc: './assets/audio/q2.mp3',
    culturalNote:
      'Bakhiya is worked on the underside of translucent fabric with crisscrossing herringbone stitches, leaving only delicate backstitched outlines and a soft shadow visible on the front.',
    stitchGuideId: 'bakhiya'
  },
  {
    id: 'q3-phanda',
    eyebrow: 'Signature Stitch · Question 03',
    question: 'What tactile silhouette characterizes the classic Phanda stitch?',
    optionA: {
      label: 'Millet-Seed Knots',
      sub: 'Tiny raised spherical beads'
    },
    optionB: {
      label: 'Flat Satin Bars',
      sub: 'Long glossy parallel floats'
    },
    correctSide: 'LEFT',
    questionAudioSrc: './assets/audio/q3_q.mp3',
    audioSrc: './assets/audio/q3.mp3',
    culturalNote:
      'Named after millet grains (jowar), Phanda forms compact embossed knots that add sculptural relief to flower centers and delicate vine buds.',
    stitchGuideId: 'phanda'
  },
  {
    id: 'q4-jaali',
    eyebrow: 'Signature Stitch · Question 04',
    question: 'How is an airy Jaali lattice sculpted without weakening the garment?',
    optionA: {
      label: 'Punched Eyelets',
      sub: 'Scissors cut small apertures'
    },
    optionB: {
      label: 'Thread-Drawn Binding',
      sub: 'Warp & weft parted, never cut'
    },
    correctSide: 'RIGHT',
    questionAudioSrc: './assets/audio/q4_q.mp3',
    audioSrc: './assets/audio/q4.mp3',
    culturalNote:
      'True Lucknowi Jaali never cuts the cloth. Artisans gently pry warp and weft threads apart with a needle and bind them into airy geometric meshes.',
    stitchGuideId: 'jaali'
  },
  {
    id: 'q5-mulmul',
    eyebrow: 'Textile Craft · Question 05',
    question: 'Which airy handwoven cloth serves as Chikankari’s traditional translucent canvas?',
    optionA: {
      label: 'Fine Mulmul',
      sub: 'Featherlight cotton muslin'
    },
    optionB: {
      label: 'Heavy Brocade',
      sub: 'Dense silk-and-zari twill'
    },
    correctSide: 'LEFT',
    questionAudioSrc: './assets/audio/q5_q.mp3',
    audioSrc: './assets/audio/q5.mp3',
    culturalNote:
      'Featherlight cotton mulmul gives shadow-work stitches room to breathe and glow, turning Lucknow’s warm summers into an effortless veil of white-on-white craft.',
    stitchGuideId: null
  }
];
