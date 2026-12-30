export type MediaType =
  | 'Spacecraft-derived map'
  | 'Generated artwork'
  | 'Procedural visualization'
  | 'Artist impression';

export interface SourceReference {
  label: string;
  institution: string;
  url: string;
}

export interface PlanetFact {
  label: string;
  value: string;
  unit?: string;
}

export interface PlanetData {
  id: string;
  order: number;
  name: string;
  classification: 'Terrestrial' | 'Gas Giant' | 'Ice Giant';
  tagline: string;
  summary: string;
  distanceAu: string;
  distanceKm: string;
  diameterKm: string;
  dayLength: string;
  yearLength: string;
  temperature: string;
  moons: string;
  gravity: string;
  axialTilt: string;
  atmosphere: string;
  facts: PlanetFact[];
  characteristics: string[];
  visualMode: 'image' | 'procedural';
  imageUrl?: string;
  mediaType: MediaType;
  mediaCredit: string;
  accentHex: string;
  relativeScale: number; // Visual hierarchy hint (not to literal astronomical scale)
  orbitSpeedLabel: string;
  hasRings?: boolean;
  sources: SourceReference[];
}

export interface DeepSpaceObject {
  id: string;
  catalogId: string;
  name: string;
  category: 'Galaxy' | 'Nebula' | 'Black Hole' | 'Star Cluster';
  constellation: string;
  distance: string;
  span: string;
  summary: string;
  highlights: string[];
  visualMode: 'image' | 'procedural';
  imageUrl?: string;
  proceduralType?: 'sgr-a' | 'orion' | 'pillars' | 'pleiades';
  mediaType: MediaType;
  mediaCredit: string;
  observationNote: string;
  accentHex: string;
  sources: SourceReference[];
}

const assetUrl = (relativePath: string): string =>
  `${import.meta.env.BASE_URL}${relativePath.replace(/^\/+/, '')}`;

export const HERO_IMAGE_URL = assetUrl('src/assets/images/hero_orbital_planet_1798611987733.jpg');

export const PLANETS: PlanetData[] = [
  {
    id: 'mercury',
    order: 1,
    name: 'Mercury',
    classification: 'Terrestrial',
    tagline: 'A scorched, iron-hearted world swept bare by the young Sun.',
    summary:
      'The smallest planet in our solar system and the closest to the Sun, Mercury zips around its orbit faster than any other planet. With almost no atmosphere to retain heat, its ancient, cratered surface swings between extreme daylight fire and frigid shadow.',
    distanceAu: '0.39',
    distanceKm: '57.9M km',
    diameterKm: '4,879 km',
    dayLength: '58.6 Earth days',
    yearLength: '88.0 Earth days',
    temperature: '−180 to 430 °C',
    moons: '0',
    gravity: '3.70 m/s²',
    axialTilt: '0.03°',
    atmosphere: 'Ultra-thin exosphere (O₂, Na, H₂, He, K)',
    facts: [
      { label: 'Mean distance from Sun', value: '57.9', unit: 'million km' },
      { label: 'Equatorial diameter', value: '4,879', unit: 'km' },
      { label: 'Orbital period', value: '88.0', unit: 'Earth days' },
      { label: 'Sidereal rotation', value: '58.6', unit: 'Earth days' },
      { label: 'Surface gravity', value: '3.70', unit: 'm/s²' },
      { label: 'Axial tilt', value: '0.03', unit: 'deg' },
    ],
    characteristics: [
      'Its metallic core occupies roughly 85% of the planet’s radius, making Mercury unusually dense for its size.',
      'One full solar day (sunrise to sunrise) lasts 176 Earth days — twice as long as a single Mercurian year.',
      'Water ice survives inside permanently shadowed craters near both poles despite blistering equatorial midday heat.',
      'The Caloris Basin stretches about 1,550 km across, one of the largest known impact basins in the solar system.',
    ],
    visualMode: 'procedural',
    mediaType: 'Spacecraft-derived map',
    mediaCredit:
      '2K equirectangular Mercury surface map derived from NASA MESSENGER / Mariner 10 imagery (CC BY 4.0) with real-time Sobel crater normal shading.',
    accentHex: '#A7B4C9',
    relativeScale: 0.62,
    orbitSpeedLabel: '47.4 km/s orbital velocity',
    sources: [
      {
        label: 'Mercury Fact Sheet',
        institution: 'NASA NSSDCA',
        url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html',
      },
      {
        label: 'Mercury Overview',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/mercury/',
      },
    ],
  },
  {
    id: 'venus',
    order: 2,
    name: 'Venus',
    classification: 'Terrestrial',
    tagline: 'Shrouded in golden sulfuric clouds above a crushing volcanic sea.',
    summary:
      'Nearly identical to Earth in size and bulk mass, Venus took a radically different atmospheric path. A runaway greenhouse effect traps heat beneath dense carbon dioxide clouds, turning it into the hottest planet in the solar system.',
    distanceAu: '0.72',
    distanceKm: '108.2M km',
    diameterKm: '12,104 km',
    dayLength: '243.0 Earth days',
    yearLength: '224.7 Earth days',
    temperature: '464 °C mean',
    moons: '0',
    gravity: '8.87 m/s²',
    axialTilt: '177.4°',
    atmosphere: '96.5% CO₂, 3.5% N₂, sulfuric acid clouds',
    facts: [
      { label: 'Mean distance from Sun', value: '108.2', unit: 'million km' },
      { label: 'Equatorial diameter', value: '12,104', unit: 'km' },
      { label: 'Orbital period', value: '224.7', unit: 'Earth days' },
      { label: 'Sidereal rotation', value: '−243.0', unit: 'Earth days' },
      { label: 'Surface pressure', value: '92', unit: 'bar' },
      { label: 'Mean surface temp', value: '464', unit: '°C' },
    ],
    characteristics: [
      'Venus rotates backward (retrograde), meaning the Sun rises in the west and sets in the east.',
      'Its surface atmospheric pressure matches the crushing weight found about 900 meters beneath Earth’s oceans.',
      'Upper-level clouds super-rotate around the globe in roughly four Earth days, far faster than the solid crust below.',
      'More than 1,600 major volcanoes and vast basaltic lava plains shape its radar-mapped surface.',
    ],
    visualMode: 'procedural',
    mediaType: 'Spacecraft-derived map',
    mediaCredit:
      '2K opaque Venus sulfuric cloud-deck map (CC BY 4.0, NASA-based) layered with a subtle animated upper atmospheric haze shader.',
    accentHex: '#E7C893',
    relativeScale: 0.78,
    orbitSpeedLabel: '35.0 km/s orbital velocity',
    sources: [
      {
        label: 'Venus Fact Sheet',
        institution: 'NASA NSSDCA',
        url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/venusfact.html',
      },
      {
        label: 'Venus Overview',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/venus/',
      },
    ],
  },
  {
    id: 'earth',
    order: 3,
    name: 'Earth',
    classification: 'Terrestrial',
    tagline: 'A fragile ocean biosphere suspended in a narrow ribbon of air.',
    summary:
      'Our home world is the only known body harboring liquid surface oceans and living ecosystems. Shielded by a dynamic magnetic field and a nitrogen-oxygen atmosphere, Earth balances solar energy, plate tectonics, and water cycles across geological epochs.',
    distanceAu: '1.00',
    distanceKm: '149.6M km',
    diameterKm: '12,742 km',
    dayLength: '23.9 hours',
    yearLength: '365.25 days',
    temperature: '15 °C mean',
    moons: '1',
    gravity: '9.81 m/s²',
    axialTilt: '23.4°',
    atmosphere: '78% N₂, 21% O₂, 1% Ar & trace gases',
    facts: [
      { label: 'Mean distance from Sun', value: '149.6', unit: 'million km' },
      { label: 'Equatorial diameter', value: '12,756', unit: 'km' },
      { label: 'Orbital period', value: '365.25', unit: 'days' },
      { label: 'Sidereal rotation', value: '23.93', unit: 'hours' },
      { label: 'Surface gravity', value: '9.81', unit: 'm/s²' },
      { label: 'Axial tilt', value: '23.44', unit: 'deg' },
    ],
    characteristics: [
      'Liquid water covers roughly 71% of Earth’s surface, regulating global climate and chemistry.',
      'A molten iron-nickel outer core drives a magnetosphere that deflects energetic charged particles from the solar wind.',
      'Earth’s 23.4° axial tilt produces the annual progression of seasons as hemispheres lean toward or away from the Sun.',
      'Our unusually large Moon stabilizes Earth’s axial obliquity and raises ocean tides across the globe.',
    ],
    visualMode: 'image',
    imageUrl: assetUrl('src/assets/images/planet_earth_orbital_1798611986963.jpg'),
    mediaType: 'Spacecraft-derived map',
    mediaCredit:
      '4K NASA Blue Marble day map, Black Marble night city lights, normal relief, calibrated ocean roughness, and 2K cloud alpha layer with Rayleigh atmosphere.',
    accentHex: '#38BDF8',
    relativeScale: 0.82,
    orbitSpeedLabel: '29.8 km/s orbital velocity',
    sources: [
      {
        label: 'Earth Fact Sheet',
        institution: 'NASA NSSDCA',
        url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html',
      },
      {
        label: 'Earth Overview',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/earth/',
      },
    ],
  },
  {
    id: 'mars',
    order: 4,
    name: 'Mars',
    classification: 'Terrestrial',
    tagline: 'Iron-dusted canyons and ancient riverbeds beneath a pale sky.',
    summary:
      'The cold desert world preserves dramatic clues of a wetter past: braided river deltas, clay minerals, and polar water-ice caps. Today, thin carbon dioxide winds sculpt sprawling dunes beside the tallest volcanoes in the solar system.',
    distanceAu: '1.52',
    distanceKm: '227.9M km',
    diameterKm: '6,779 km',
    dayLength: '24.6 hours',
    yearLength: '687.0 Earth days',
    temperature: '−65 °C mean',
    moons: '2',
    gravity: '3.72 m/s²',
    axialTilt: '25.2°',
    atmosphere: '95.3% CO₂, 2.6% N₂, 1.9% Ar',
    facts: [
      { label: 'Mean distance from Sun', value: '227.9', unit: 'million km' },
      { label: 'Equatorial diameter', value: '6,792', unit: 'km' },
      { label: 'Orbital period', value: '687.0', unit: 'Earth days' },
      { label: 'Sol (solar day)', value: '24.66', unit: 'hours' },
      { label: 'Surface gravity', value: '3.72', unit: 'm/s²' },
      { label: 'Known moons', value: '2', unit: 'Phobos, Deimos' },
    ],
    characteristics: [
      'Olympus Mons rises roughly 21.9 km above the Martian datum — nearly three times the elevation of Mount Everest.',
      'Valles Marineris cuts across 4,000 km of the equator, spanning a length comparable to the continental United States.',
      'A Martian day (one sol) lasts just 37 minutes longer than a day on Earth.',
      'Iron oxide dust suspended in the atmosphere gives the planet its unmistakable rust-red hue.',
    ],
    visualMode: 'procedural',
    mediaType: 'Spacecraft-derived map',
    mediaCredit:
      '2K equirectangular Mars map derived from NASA Viking / MGS observations (CC BY 4.0) with Sobel elevation normal shading and thin dust-tinted atmosphere.',
    accentHex: '#D97757',
    relativeScale: 0.72,
    orbitSpeedLabel: '24.1 km/s orbital velocity',
    sources: [
      {
        label: 'Mars Fact Sheet',
        institution: 'NASA NSSDCA',
        url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html',
      },
      {
        label: 'Mars Overview',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/mars/',
      },
    ],
  },
  {
    id: 'jupiter',
    order: 5,
    name: 'Jupiter',
    classification: 'Gas Giant',
    tagline: 'A colossal tempest engine sculpted by rapid spin and hydrogen pressure.',
    summary:
      'More than twice as massive as all other solar system planets combined, Jupiter has no solid crust. Fast 10-hour rotation stretches ammonia cloud decks into alternating jet streams punctuated by centuries-old anticyclonic storms.',
    distanceAu: '5.20',
    distanceKm: '778.5M km',
    diameterKm: '139,820 km',
    dayLength: '9.9 hours',
    yearLength: '11.86 Earth years',
    temperature: '−110 °C (1 bar)',
    moons: '95',
    gravity: '24.79 m/s²',
    axialTilt: '3.1°',
    atmosphere: '89.8% H₂, 10.2% He, trace CH₄ & NH₃',
    facts: [
      { label: 'Mean distance from Sun', value: '778.5', unit: 'million km' },
      { label: 'Equatorial diameter', value: '142,984', unit: 'km' },
      { label: 'Orbital period', value: '11.86', unit: 'Earth years' },
      { label: 'Sidereal rotation', value: '9.93', unit: 'hours' },
      { label: 'Gravity (1 bar)', value: '24.79', unit: 'm/s²' },
      { label: 'Known moons', value: '95', unit: 'confirmed' },
    ],
    characteristics: [
      'The Great Red Spot is a high-pressure storm wider than Earth that has been continuously observed for over 150 years.',
      'Deep inside, immense pressure squeezes hydrogen into an electrically conducting liquid metal driving a vast magnetosphere.',
      'Jupiter’s four largest Galilean moons — Io, Europa, Ganymede, and Callisto — each display extraordinary planetary geology.',
      'Europa harbors a global salty ocean hidden beneath an icy shell, a prime target for astrobiology research.',
    ],
    visualMode: 'image',
    imageUrl: assetUrl('src/assets/images/planet_jupiter_orbital_1798611989061.jpg'),
    mediaType: 'Spacecraft-derived map',
    mediaCredit:
      '2K Jovian atmospheric map derived from NASA Voyager / Cassini mosaics (CC BY 4.0) with limb-darkening haze and illustrative Galilean moon orbits.',
    accentHex: '#D8A878',
    relativeScale: 1.0,
    orbitSpeedLabel: '13.1 km/s orbital velocity',
    sources: [
      {
        label: 'Jupiter Fact Sheet',
        institution: 'NASA NSSDCA',
        url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/jupiterfact.html',
      },
      {
        label: 'Jupiter Overview',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/jupiter/',
      },
    ],
  },
  {
    id: 'saturn',
    order: 6,
    name: 'Saturn',
    classification: 'Gas Giant',
    tagline: 'Razor-thin cathedrals of shimmering water ice arcing in equilibrium.',
    summary:
      'Distinguished by the most expansive and luminous ring system in our solar system, Saturn is a golden gas giant whose average density is lower than liquid water. Its rings span hundreds of thousands of kilometers yet average only tens of meters thick.',
    distanceAu: '9.58',
    distanceKm: '1.43B km',
    diameterKm: '116,460 km',
    dayLength: '10.7 hours',
    yearLength: '29.45 Earth years',
    temperature: '−140 °C (1 bar)',
    moons: '274',
    gravity: '10.44 m/s²',
    axialTilt: '26.7°',
    atmosphere: '96.3% H₂, 3.25% He, trace NH₃ & CH₄',
    facts: [
      { label: 'Mean distance from Sun', value: '1.434', unit: 'billion km' },
      { label: 'Equatorial diameter', value: '120,536', unit: 'km' },
      { label: 'Orbital period', value: '29.45', unit: 'Earth years' },
      { label: 'Sidereal rotation', value: '10.66', unit: 'hours' },
      { label: 'Mean bulk density', value: '0.687', unit: 'g/cm³' },
      { label: 'Confirmed moons', value: '274', unit: 'IAU (2025)' },
    ],
    characteristics: [
      'Saturn’s main rings are composed of 99% pure water ice chunks ranging from micrometer dust grains to house-sized boulders.',
      'A persistent six-sided jet stream — the north polar hexagon — measures roughly 29,000 km across.',
      'Its largest moon, Titan, maintains a dense nitrogen atmosphere alongside surface lakes and rivers of liquid methane and ethane.',
      'In March 2025, the International Astronomical Union recognized 128 additional small moons, bringing Saturn’s total to 274.',
    ],
    visualMode: 'image',
    imageUrl: assetUrl('src/assets/images/planet_saturn_orbital_1798611988408.jpg'),
    mediaType: 'Spacecraft-derived map',
    mediaCredit:
      '2K Saturn cloud map and radial ring transparency profile derived from NASA/ESA/ASI Cassini data (CC BY 4.0), with analytical planet-ring shadows and hazy Titan.',
    accentHex: '#E5CFA3',
    relativeScale: 1.0,
    orbitSpeedLabel: '9.7 km/s orbital velocity',
    hasRings: true,
    sources: [
      {
        label: 'Saturn Fact Sheet',
        institution: 'NASA NSSDCA',
        url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturnfact.html',
      },
      {
        label: 'Saturn Overview',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/saturn/',
      },
    ],
  },
  {
    id: 'uranus',
    order: 7,
    name: 'Uranus',
    classification: 'Ice Giant',
    tagline: 'A pale cyan ice giant rolling sideways along its distant orbit.',
    summary:
      'Tipped nearly onto its side with a 97.8° axial tilt, Uranus experiences the most extreme seasonal swings of any planet in our solar system. Atmospheric methane absorbs red light and lends the planet its tranquil blue-green complexion.',
    distanceAu: '19.20',
    distanceKm: '2.87B km',
    diameterKm: '50,724 km',
    dayLength: '17.2 hours',
    yearLength: '84.0 Earth years',
    temperature: '−195 °C (1 bar)',
    moons: '28',
    gravity: '8.69 m/s²',
    axialTilt: '97.8°',
    atmosphere: '82.5% H₂, 15.2% He, 2.3% CH₄',
    facts: [
      { label: 'Mean distance from Sun', value: '2.871', unit: 'billion km' },
      { label: 'Equatorial diameter', value: '51,118', unit: 'km' },
      { label: 'Orbital period', value: '84.02', unit: 'Earth years' },
      { label: 'Sidereal rotation', value: '−17.24', unit: 'hours' },
      { label: 'Axial tilt', value: '97.77', unit: 'deg' },
      { label: 'Known moons', value: '28', unit: 'NASA Fact Sheet' },
    ],
    characteristics: [
      'Each pole endures roughly 42 Earth years of continuous sunlight followed by 42 years of uninterrupted darkness.',
      'Most of its mass sits in a hot, dense mantle of supercritical water, ammonia, and methane ices above a small rocky core.',
      'Uranus carries 13 known faint rings that orbit nearly vertically relative to the plane of the solar system.',
      'Its magnetic axis is tilted 59° away from its rotational axis and offset from the planet’s geometric center.',
    ],
    visualMode: 'procedural',
    mediaType: 'Spacecraft-derived map',
    mediaCredit:
      '2K Voyager 2–derived Uranus atmospheric map (CC BY 4.0) enhanced with a subtle methane polar-hood haze shell and faint ring system.',
    accentHex: '#7DD3FC',
    relativeScale: 0.88,
    orbitSpeedLabel: '6.8 km/s orbital velocity',
    hasRings: true,
    sources: [
      {
        label: 'Uranus Fact Sheet',
        institution: 'NASA NSSDCA',
        url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/uranusfact.html',
      },
      {
        label: 'Uranus Overview',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/uranus/',
      },
    ],
  },
  {
    id: 'neptune',
    order: 8,
    name: 'Neptune',
    classification: 'Ice Giant',
    tagline: 'A cobalt frontier whipped by the fastest planetary winds ever measured.',
    summary:
      'The outermost major planet and the first predicted by mathematics before being seen through a telescope, Neptune orbits thirty times farther from the Sun than Earth. Internal heat fuels dynamic high-altitude methane storms across its cold cobalt clouds.',
    distanceAu: '30.05',
    distanceKm: '4.50B km',
    diameterKm: '49,244 km',
    dayLength: '16.1 hours',
    yearLength: '164.8 Earth years',
    temperature: '−200 °C (1 bar)',
    moons: '16',
    gravity: '11.15 m/s²',
    axialTilt: '28.3°',
    atmosphere: '80% H₂, 19% He, 1.5% CH₄',
    facts: [
      { label: 'Mean distance from Sun', value: '4.495', unit: 'billion km' },
      { label: 'Equatorial diameter', value: '49,528', unit: 'km' },
      { label: 'Orbital period', value: '164.8', unit: 'Earth years' },
      { label: 'Sidereal rotation', value: '16.11', unit: 'hours' },
      { label: 'Peak wind speeds', value: '2,100', unit: 'km/h' },
      { label: 'Known moons', value: '16', unit: 'confirmed' },
    ],
    characteristics: [
      'Neptune receives only about 0.1% of the sunlight Earth does, yet radiates roughly 2.6 times as much heat as it absorbs.',
      'Discovered in 1846 from gravitational perturbations in Uranus’s orbit calculated by Urbain Le Verrier and observed by Johann Galle.',
      'Its largest moon, Triton, orbits backward (retrograde) and erupts with nitrogen geysers — strong evidence it is a captured Kuiper Belt object.',
      'Neptune completed its very first full orbit since discovery on July 12, 2011.',
    ],
    visualMode: 'procedural',
    mediaType: 'Spacecraft-derived map',
    mediaCredit:
      '2K Voyager 2–derived Neptune atmospheric map (CC BY 4.0) with Great Dark Spot, subtle animated high-altitude cirrus haze, and limb darkening.',
    accentHex: '#4F8BFF',
    relativeScale: 0.88,
    orbitSpeedLabel: '5.4 km/s orbital velocity',
    sources: [
      {
        label: 'Neptune Fact Sheet',
        institution: 'NASA NSSDCA',
        url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptunefact.html',
      },
      {
        label: 'Neptune Overview',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/neptune/',
      },
    ],
  },
];

export const DEEP_SPACE_OBJECTS: DeepSpaceObject[] = [
  {
    id: 'andromeda',
    catalogId: 'Messier 31 · NGC 224',
    name: 'Andromeda Galaxy',
    category: 'Galaxy',
    constellation: 'Andromeda',
    distance: '2.54 million ly',
    span: '~152,000 ly disk',
    summary:
      'Our closest major spiral galaxy neighbor holds roughly one trillion stars bound by a supermassive black hole at its luminous core. Even across 2.5 million light-years of intergalactic void, Andromeda is visible to the unaided human eye under dark skies.',
    highlights: [
      'Approaching the Milky Way at approximately 110 km/s; gravitational interactions will reshape both galaxies in roughly 4–5 billion years.',
      'Flanked by prominent dwarf elliptical satellite galaxies including M32 and M110.',
      'The light seen tonight departed Andromeda when early hominins were first walking across prehistoric Earth.',
    ],
    visualMode: 'image',
    imageUrl: assetUrl('src/assets/images/discover_andromeda_galaxy_1798611989974.jpg'),
    mediaType: 'Generated artwork',
    mediaCredit:
      'Generated editorial astrophotography inspired by NASA Hubble and ground-based visible-light mosaics of M31. Not a telescope exposure.',
    observationNote: 'Visible with the naked eye from Bortle 1–4 skies in autumn (Northern Hemisphere).',
    accentHex: '#60A5FA',
    sources: [
      {
        label: 'Messier 31 (Andromeda)',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/',
      },
    ],
  },
  {
    id: 'carina-nebula',
    catalogId: 'NGC 3372',
    name: 'Carina Nebula',
    category: 'Nebula',
    constellation: 'Carina',
    distance: '7,500–8,500 ly',
    span: '~300 ly across',
    summary:
      'One of the largest and brightest star-forming emission nebulae in the Milky Way. Towering ridges of dust and molecular gas are continuously carved by fierce ultraviolet radiation from newly ignited massive stars nestled along its rim.',
    highlights: [
      'Home to Eta Carinae, an extraordinarily luminous hypergiant star system containing roughly 100 solar masses.',
      'Infrared imaging pierces the opaque dust walls to reveal embryonic protostars and energetic polar jets.',
      'Featured among the iconic first-light science images released by the James Webb Space Telescope in July 2022.',
    ],
    visualMode: 'image',
    imageUrl: assetUrl('src/assets/images/discover_carina_nebula_1798611990262.jpg'),
    mediaType: 'Generated artwork',
    mediaCredit:
      'Generated artwork inspired by NASA/ESA/CSA JWST NIRCam observations of NGC 3372 “Cosmic Cliffs.” Not a telescope exposure.',
    observationNote: 'Infrared colors translate invisible near-infrared wavelengths into human-visible hues.',
    accentHex: '#38BDF8',
    sources: [
      {
        label: 'Carina Nebula Cosmic Cliffs',
        institution: 'NASA Science / JWST',
        url: 'https://science.nasa.gov/asset/webb/carina-nebula-nirCam-image/',
      },
      {
        label: 'NGC 3372 Fact Sheet',
        institution: 'ESA / Webb',
        url: 'https://esawebb.org/images/weic2205a/',
      },
    ],
  },
  {
    id: 'sagittarius-a-star',
    catalogId: 'Sgr A*',
    name: 'Sagittarius A*',
    category: 'Black Hole',
    constellation: 'Sagittarius',
    distance: '26,670 ly',
    span: '~4.3M solar masses',
    summary:
      'The supermassive black hole anchoring the gravitational heart of the Milky Way. Although its event horizon is compact compared with the galaxy, its surrounding glowing plasma ring bends starlight and warps spacetime itself.',
    highlights: [
      'First directly imaged at radio wavelengths (1.3 mm) by the global Event Horizon Telescope Collaboration, published May 2022.',
      'The bright crescent arises from relativistic Doppler beaming of superheated gas racing near the speed of light.',
      'Tracked precisely by watching neighboring S-stars—such as S2—whip through tight elliptical orbits around dark space.',
    ],
    visualMode: 'procedural',
    proceduralType: 'sgr-a',
    mediaType: 'Artist impression',
    mediaCredit:
      'Relativistically inspired procedural illustration informed by Event Horizon Telescope GRMHD models. Not the actual 2022 radio reconstruction.',
    observationNote: 'The central dark shadow is roughly 2.6× wider than the physical event horizon due to light bending.',
    accentHex: '#F59E0B',
    sources: [
      {
        label: 'EHT Images Milky Way Black Hole',
        institution: 'Event Horizon Telescope',
        url: 'https://eventhorizontelescope.org/blog/astronomers-reveal-first-image-black-hole-heart-our-galaxy',
      },
      {
        label: 'Sagittarius A* Overview',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/asset/hubble/sagittarius-a/',
      },
    ],
  },
  {
    id: 'orion-nebula',
    catalogId: 'Messier 42 · NGC 1976',
    name: 'Orion Nebula',
    category: 'Nebula',
    constellation: 'Orion',
    distance: '1,344 ly',
    span: '~24 ly across',
    summary:
      'The nearest region of active massive star formation to Earth sits glowing in the dagger of Orion. Within its ionized hydrogen cloud, astronomers observe protoplanetary disks—newborn solar systems condensing in real time.',
    highlights: [
      'Illuminated from within by the Trapezium Cluster, a tight quartet of scorching young O- and B-type stars.',
      'Contains more than 150 documented protoplanetary disks (proplyds) sculpted by stellar ultraviolet winds.',
      'Visible as a faint fuzzy star to the naked eye even from suburban winter skies.',
    ],
    visualMode: 'procedural',
    proceduralType: 'orion',
    mediaType: 'Procedural visualization',
    mediaCredit:
      'Procedural volumetric nebula rendering inspired by NASA Hubble and JWST studies of M42. Not a telescope photograph.',
    observationNote: 'A favorite winter target for amateur binoculars and small telescopes worldwide.',
    accentHex: '#818CF8',
    sources: [
      {
        label: 'Messier 42 (Orion Nebula)',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-42/',
      },
    ],
  },
  {
    id: 'pillars-of-creation',
    catalogId: 'Messier 16 · Eagle Nebula',
    name: 'Pillars of Creation',
    category: 'Nebula',
    constellation: 'Serpens',
    distance: '6,500–7,000 ly',
    span: '4–5 ly (tallest pillar)',
    summary:
      'Sculpted columns of cool molecular hydrogen and cosmic dust rise inside the heart of the Eagle Nebula. Intense radiation from surrounding young stars slowly erodes their crests while sheltering dense knots collapsing into new suns.',
    highlights: [
      'First made world-famous by the Hubble Space Telescope in 1995 and revisited in sharp infrared detail by JWST in 2022.',
      'The tallest left-hand spire extends roughly four to five light-years from base to crown.',
      'Because light takes nearly seven millennia to arrive, these delicate towers appear to us as they stood before recorded history.',
    ],
    visualMode: 'procedural',
    proceduralType: 'pillars',
    mediaType: 'Procedural visualization',
    mediaCredit:
      'Procedural compositional study modeled after Hubble and JWST Eagle Nebula observations. Not a telescope photograph.',
    observationNote: 'Multi-wavelength views reveal young crimson jets erupting from embedded protostars.',
    accentHex: '#22D3EE',
    sources: [
      {
        label: 'Pillars of Creation (JWST)',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/asset/webb/pillars-of-creation-nirCam-image/',
      },
    ],
  },
  {
    id: 'pleiades',
    catalogId: 'Messier 45',
    name: 'Pleiades Cluster',
    category: 'Star Cluster',
    constellation: 'Taurus',
    distance: '444 ly',
    span: '~17.5 ly core',
    summary:
      'Known across cultures for millennia as the Seven Sisters, the Pleiades is a young open cluster of over a thousand hot blue stars. Its delicate sapphire haze comes from starlight scattering off an unrelated interstellar dust cloud the cluster happens to be drifting through.',
    highlights: [
      'Formed around 100 million years ago—younger than the fossil record of many late-Cretaceous dinosaurs on Earth.',
      'Its brightest members are hot, luminous B-type stars emitting hundreds to thousands of times the Sun’s energy.',
      'Gradually dispersing over the next 250 million years under the gentle tidal pull of the Milky Way.',
    ],
    visualMode: 'procedural',
    proceduralType: 'pleiades',
    mediaType: 'Procedural visualization',
    mediaCredit:
      'Procedural star-cluster visualization inspired by Palomar and Hubble reflection-nebula photography of M45. Not a telescope exposure.',
    observationNote: 'Most observers can spot six to seven bright stars cleanly with unaided vision.',
    accentHex: '#60A5FA',
    sources: [
      {
        label: 'Messier 45 (Pleiades)',
        institution: 'NASA Science',
        url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-45/',
      },
    ],
  },
];

export const DATA_SOURCES = [
  {
    name: 'NASA NSSDCA Planetary Fact Sheets',
    description: 'Primary source for planetary distances, diameters, rotation periods, axial tilts, and gravity.',
    url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/',
  },
  {
    name: 'NASA Science & Messier Catalog',
    description: 'Reference profiles for solar system worlds, Hubble Messier galaxies, clusters, and nebulae.',
    url: 'https://science.nasa.gov/',
  },
  {
    name: 'ESA / Webb Space Telescope',
    description: 'Infrared observations and public scientific descriptions of NGC 3372 and deep-space nurseries.',
    url: 'https://esawebb.org/',
  },
  {
    name: 'Event Horizon Telescope Collaboration',
    description: 'Published mass, distance, and shadow geometry measurements for Sagittarius A*.',
    url: 'https://eventhorizontelescope.org/',
  },
];

export interface CelestialDossierItem {
  id: string;
  eyebrow: string;
  name: string;
  subtitle: string;
  summary: string;
  facts: PlanetFact[];
  highlights: string[];
  visualNote: string;
  accentHex: string;
  sources: SourceReference[];
}

export const SUN_DATA: CelestialDossierItem = {
  id: 'sun',
  eyebrow: 'G2V Main-Sequence Star · Solar System Center',
  name: 'The Sun',
  subtitle: 'A magnetic plasma furnace containing 99.86% of our solar system’s mass.',
  summary:
    'The Sun is a yellow dwarf star whose gravitational anchor holds every planet, moon, asteroid, and comet in orbit. Deep inside its 15-million-degree core, nuclear fusion converts roughly 600 million metric tons of hydrogen into helium every second, radiating the light and warmth that sustain life on Earth.',
  facts: [
    { label: 'Equatorial diameter', value: '1,392,700', unit: 'km' },
    { label: 'Surface temp (photosphere)', value: '5,500', unit: '°C' },
    { label: 'Core temperature', value: '15M', unit: '°C' },
    { label: 'Age', value: '4.6', unit: 'billion yr' },
    { label: 'Rotation (equator)', value: '25.05', unit: 'days' },
    { label: 'Distance from Earth', value: '149.6', unit: 'million km' },
  ],
  highlights: [
    'Light takes approximately 8 minutes and 20 seconds to travel from the Sun’s surface to Earth.',
    'Because the Sun is plasma rather than solid rock, its equator rotates faster than its poles (differential rotation).',
    'Solar wind streams charged particles across the entire solar system, carving out a magnetic bubble called the heliosphere.',
  ],
  visualNote:
    '2K solar granulation map (CC BY 4.0, NASA-based) blended with a real-time convection, sunspot, and Eddington limb-darkening shader.',
  accentHex: '#FBBF24',
  sources: [
    {
      label: 'Sun Fact Sheet',
      institution: 'NASA NSSDCA',
      url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html',
    },
    {
      label: 'Sun Overview',
      institution: 'NASA Science',
      url: 'https://science.nasa.gov/sun/',
    },
  ],
};

export const MOON_DATA: CelestialDossierItem = {
  id: 'moon',
  eyebrow: 'Natural Satellite · Earth Orbit',
  name: 'The Moon',
  subtitle: 'Earth’s cratered companion stabilizing our climate and raising ocean tides.',
  summary:
    'Formed roughly 4.5 billion years ago from debris ejected during a giant impact between proto-Earth and a Mars-sized body, the Moon is the fifth-largest satellite in the solar system. Tidally locked to our planet, it presents the same hemisphere toward Earth while gently shaping our oceans and night skies.',
  facts: [
    { label: 'Mean distance from Earth', value: '384,400', unit: 'km' },
    { label: 'Equatorial diameter', value: '3,475', unit: 'km' },
    { label: 'Orbital period', value: '27.32', unit: 'Earth days' },
    { label: 'Surface gravity', value: '1.62', unit: 'm/s²' },
    { label: 'Surface temp range', value: '−173 to 127', unit: '°C' },
    { label: 'Axial tilt', value: '6.68', unit: 'deg' },
  ],
  highlights: [
    'The Moon is gradually receding from Earth by roughly 3.8 centimeters per year due to tidal energy exchange.',
    'Dark volcanic plains called maria formed when ancient basaltic lava flooded colossal impact basins billions of years ago.',
    'Water ice deposits have been detected inside permanently shadowed craters near the lunar south pole.',
  ],
  visualNote:
    '2K equirectangular Lunar Reconnaissance Orbiter mosaic (CC BY 4.0) paired with real-time Sobel crater normal shading for sharp terminator relief.',
  accentHex: '#CBD5E1',
  sources: [
    {
      label: 'Moon Fact Sheet',
      institution: 'NASA NSSDCA',
      url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html',
    },
    {
      label: 'Moon Overview',
      institution: 'NASA Science',
      url: 'https://science.nasa.gov/moon/',
    },
  ],
};

export const ILLUSTRATIVE_GALAXY_DATA: CelestialDossierItem = {
  id: 'spiral-galaxy',
  eyebrow: 'Illustrative Deep-Space Environment · Unnamed Spiral',
  name: 'Spiral Galaxy Environment',
  subtitle: 'An artistic representation of spiral galaxy structure — not a specific named galaxy.',
  summary:
    'Spiral galaxies are vast rotating systems containing billions to trillions of stars, glowing emission nebulae, and dark ribbons of interstellar dust organized around a dense, luminous central bulge. This environment is crafted strictly for visual atmosphere and exploration, rather than modeling the Milky Way, Andromeda, or another cataloged galaxy.',
  facts: [
    { label: 'Typical spiral diameter', value: '50k–200k', unit: 'light-years' },
    { label: 'Typical star count', value: '100B–1T', unit: 'stars' },
    { label: 'Arm color origin', value: 'Hot O/B', unit: 'blue stars' },
    { label: 'Pink nebula knots', value: 'Ionized H', unit: 'H-II regions' },
    { label: 'Central bulge hue', value: 'Older', unit: 'warm stars' },
    { label: 'Representation', value: 'Illustrative', unit: 'not named' },
  ],
  highlights: [
    'Spiral arms behave as density waves: gas compresses as it enters an arm, igniting bright blue young stars and glowing pink H-II nurseries.',
    'Dark dust lanes thread along the inner edges of spiral arms, absorbing visible light and sculpting dramatic astronomical contrast.',
    'This 3D scene combines a volumetric GLSL gas disk, dark dust lanes, soft nebula sprites, and thousands of spectrally tinted stars.',
  ],
  visualNote:
    'Artistic real-time 3D spiral galaxy environment inspired by deep-space astrophotography aesthetics. Not a scientific map of a named galaxy.',
  accentHex: '#8B5CF6',
  sources: [
    {
      label: 'How Galaxies Work',
      institution: 'NASA Science',
      url: 'https://science.nasa.gov/universe/galaxies/',
    },
    {
      label: 'Spiral Galaxy Types',
      institution: 'NASA Hubble',
      url: 'https://science.nasa.gov/mission/hubble/science/universe-uncovered/hubbles-galaxies/',
    },
  ],
};

export function planetToDossier(planet: PlanetData): CelestialDossierItem {
  return {
    id: planet.id,
    eyebrow: `0${planet.order} · ${planet.classification} · ${planet.distanceAu} AU`,
    name: planet.name,
    subtitle: planet.tagline,
    summary: planet.summary,
    facts: planet.facts,
    highlights: planet.characteristics,
    visualNote: planet.mediaCredit,
    accentHex: planet.accentHex,
    sources: planet.sources,
  };
}

export function deepSpaceToDossier(item: DeepSpaceObject): CelestialDossierItem {
  return {
    id: item.id,
    eyebrow: `${item.catalogId} · ${item.category}`,
    name: item.name,
    subtitle: `${item.constellation} constellation · ${item.distance}`,
    summary: item.summary,
    facts: [
      { label: 'Distance', value: item.distance },
      { label: 'Scale / Mass', value: item.span },
      { label: 'Classification', value: item.category },
      { label: 'Region', value: item.constellation },
    ],
    highlights: item.highlights,
    visualNote: `${item.mediaType}: ${item.mediaCredit}`,
    accentHex: item.accentHex,
    sources: item.sources,
  };
}

export function getAllUniverseDossiers(): CelestialDossierItem[] {
  const byId = new Map<string, CelestialDossierItem>();
  byId.set(ILLUSTRATIVE_GALAXY_DATA.id, ILLUSTRATIVE_GALAXY_DATA);
  byId.set(SUN_DATA.id, SUN_DATA);
  PLANETS.forEach((p) => byId.set(p.id, planetToDossier(p)));
  byId.set(MOON_DATA.id, MOON_DATA);
  DEEP_SPACE_OBJECTS.forEach((d) => byId.set(d.id, deepSpaceToDossier(d)));
  return Array.from(byId.values());
}

export function getDossierById(id: string): CelestialDossierItem | null {
  if (id === 'sun') return SUN_DATA;
  if (id === 'moon') return MOON_DATA;
  if (id === 'spiral-galaxy') return ILLUSTRATIVE_GALAXY_DATA;
  const planet = PLANETS.find((p) => p.id === id);
  if (planet) return planetToDossier(planet);
  const deep = DEEP_SPACE_OBJECTS.find((d) => d.id === id);
  if (deep) return deepSpaceToDossier(deep);
  return null;
}

