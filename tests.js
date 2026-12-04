// Add a new entry here for each completed test page.
export const tests = [
  { id: '01', status: 'Getest', title: 'Webcam & positionering', category: 'Plasmabol / interactie', description: 'Kunnen we de energiestralen van de plasmabol duidelijk filmen?', href: 'tests/01-webcam/' },
  { id: '02', status: 'Getest', title: 'Brightness Detection', category: 'Plasmabol / beeldanalyse', description: 'Kunnen we aanraking herkennen aan veranderingen in helderheid?', href: 'tests/02-brightness/' },
  { id: '03', status: 'Getest', title: 'Energy Concentration', category: 'Plasmabol / beeldanalyse', description: 'Ruimtelijke energieconcentratie · validatie op locatie nog noodzakelijk.', href: 'tests/03-concentration/' },
  { id: '04', status: 'Getest', title: 'Hand Tracking', category: 'Plasmabol / handherkenning', description: 'Kunnen we een hand of vinger bij de plasmabol herkennen?', href: 'tests/04-hand-tracking/' },
  { id: '05', status: 'Getest', title: 'Interaction Trigger', category: 'Plasmabol / interactiedetectie', description: 'Kunnen we aanraken en loslaten automatisch herkennen?', href: 'tests/05-interaction-trigger/' },
  { id: '06', status: 'Getest', title: 'Plasma Transformation', category: 'Plasmabol / generatieve visuals', description: 'Hoe vormen we echte energiestralen om tot abstracte projectiebeelden?', href: 'tests/06-plasma-transformation/' },
  { id: '07', status: 'Getest', title: 'Background Removal', category: 'Plasmabol / beeldisolatie', description: 'Hoe houden we alleen de energiestralen zichtbaar?', href: 'tests/07-background-removal/' },
  { id: '08', status: 'Getest', title: 'Audio Analysis', category: 'Soundscape / audioanalyse', description: 'Hoe zetten we Breath om naar bruikbare waarden voor visuals?', href: 'tests/08-audio-analysis/' },
  { id: '09', status: 'Getest', title: 'Particles', category: 'Generatieve energie', description: 'Hoe kan ik digitale energie zichtbaar maken met particles?', href: 'tests/09-particles/' },
  { id: '10', storageId: '11', status: 'Getest', title: 'Organic Visuals', category: 'Generatieve energie', description: 'Hoe kan digitale energie een natuurlijke, levende uitstraling krijgen?', href: 'tests/10-organic-visuals/' },
  { id: '11', storageId: '12', status: 'Getest', resultsMode: 'replace', title: 'Audio-Reactive Visuals', category: 'Generatieve energie', description: 'Hoe kan ik verschillende audiowaarden gebruiken om energiebeelden aan te sturen?', href: 'tests/11-audio-reactive/' },
  { id: '12', storageId: '13', status: 'Getest', resultsMode: 'combine', title: 'Timeline', category: 'Generatieve energie', description: 'Getest · volledige looptest niet afgerond; stop na 65,2 s.', href: 'tests/12-timeline/' },
  { id: '13', storageId: '14', status: 'Getest', title: 'Interactive Visuals', category: 'Generatieve energie', description: 'Hoe kunnen aanraken, vasthouden en loslaten de energiebeelden veranderen?', href: 'tests/13-interactive-visuals/' },
  { id: '14', storageId: 'digital-14', status: 'Getest', title: 'Generative Visual Experience', category: 'Digitale ervaring', description: 'Welke vloeiende energievormen zijn visueel en technisch bruikbaar voor de installatie?', href: 'tests/14-generative-visual-experience/' },
  { id: '15', storageId: 'digital-15', status: 'Getest', title: 'Integrated Digital Experience', category: 'Digitale ervaring', description: 'Getest · eerste digitaal prototype; fysieke interactie en projecties nog niet gevalideerd.', href: 'tests/15-integrated-digital-experience/' },
  { id: '16', storageId: 'digital-16', status: 'Getest', title: 'Performance & Stability', category: 'Digitale ervaring', description: 'Blijft de digitale ervaring vloeiend en stabiel tijdens langere playback?', href: 'tests/16-performance-stability/' },
  { id: '17', storageId: 'digital-17', status: 'Getest', title: 'Visual Layering & Color', category: 'Digitale ervaring', description: 'Hoe combineren we onafhankelijke visuele lagen, kleuren, audio en interactie?', href: 'tests/17-visual-layering/' },
  { id: '2.1', physicalKey: '17', storageId: 'physical-17', title: 'Dual Projection & Projector Setup', category: 'Fysieke voorbereiding', description: 'Kunnen twee projectoren gelijktijdig een samenhangend beeld tonen?', href: 'tests/2.1-dual-projection/' },
  { id: '2.2', physicalKey: '18', storageId: 'physical-18', title: 'Projection Masking', category: 'Fysieke voorbereiding', description: 'Hoe kan het beeld binnen de projectiedoeken blijven?', href: 'tests/2.2-projection-masking/' },
  { id: '2.3', physicalKey: '20', storageId: 'physical-20', title: 'Fabrics', category: 'Fysieke voorbereiding', description: 'Welke stof geeft voldoende contrast en een passende uitstraling?', href: 'tests/2.3-fabrics/' },
  { id: '2.4', physicalKey: '21', storageId: 'physical-21', title: 'Light & Smoke', category: 'Fysieke voorbereiding', description: 'Hoe beïnvloeden licht en eventuele rook het projectiebeeld en de ruimte?', href: 'tests/2.4-light-smoke/' },
  { id: '2.5', physicalKey: '22', storageId: 'physical-22', title: 'Soundscape in Space', category: 'Fysieke voorbereiding', description: 'Hoe klinkt Breath op verschillende bezoekersposities in de ruimte?', href: 'tests/2.5-soundscape-space/' },
  { id: '2.6', physicalKey: '23', storageId: 'physical-23', title: 'Physical Integration', category: 'Fysieke voorbereiding', description: 'Werken beeld, geluid en plasmabol samen in de echte opstelling?', href: 'tests/2.6-physical-integration/' }
];

// Opstellingsonderzoek blijft als afzonderlijke subpagina en opslagrecord bij 2.1 behouden.
export const supplementalTests = [
  { id: '2.1-setup', displayNumber: '2.1 · opstelling', parentId: '2.1', physicalKey: '19', storageId: 'physical-19', title: 'Projector Setup', category: 'Fysieke voorbereiding', description: 'Waar kunnen de short-throwprojectoren veilig en scherp opgesteld worden?', href: 'tests/2.1-projector-setup/' }
];
