export const DEFAULT_PROFILE = {
  displayName: 'Titan',
  avatar: 'T',
  theme: 'default',
  xp: 0,
  gems: 0,
  coins: 300,
  ownedThemes: ['default'],
  streak: 0,
  lastActiveDate: '',
  completedQuests: [],
  onboardingCompleted: false,
  experienceLevel: '',
  trainingInterests: [],
  equipmentPreferences: []
};

export const DAILY_QUESTS = [
  { id: 'discover', title: 'Découvrir un mouvement dans la bibliothèque', reward: 15 },
  { id: 'recovery', title: 'Prévoir une pause et un moment de récupération', reward: 15 },
  { id: 'journal', title: 'Noter une activité ou une idée dans son journal', reward: 20 }
];

export const EXERCISES = [
  {
    id: 'wall-push-up', name: 'Pompes contre un mur', category: 'Haut du corps',
    focus: 'Pectoraux · épaules · bras', equipment: 'Mur dégagé', type: 'Poussée',
    detail: 'Un mouvement de poussée simple pour découvrir le travail du haut du corps.',
    steps: ['Place les mains sur un mur stable, à une hauteur confortable.', 'Garde le corps aligné et rapproche doucement le buste du mur.', 'Repousse le mur sans verrouiller les coudes.', 'Respire naturellement et arrête si le mouvement devient inconfortable.'],
    avoid: 'Évite de cambrer le dos ou de laisser les épaules remonter vers les oreilles.',
    safety: 'Choisis un mur solide et un espace dégagé. L’amplitude doit rester confortable.',
    variation: 'Rapproche ou éloigne légèrement les pieds du mur pour adapter la sensation.',
    icon: '↗', tone: 'copper'
  },
  {
    id: 'band-row', name: 'Tirage avec élastique', category: 'Dos & posture',
    focus: 'Dos · omoplates · bras', equipment: 'Élastique adapté', type: 'Tirage',
    detail: 'Un mouvement pour apprendre à accompagner les bras avec les omoplates.',
    steps: ['Installe-toi assis ou debout, avec l’élastique correctement fixé et vérifié.', 'Garde les épaules détendues et les poignets dans le prolongement des avant-bras.', 'Ramène doucement les coudes vers l’arrière.', 'Reviens lentement à la position de départ.'],
    avoid: 'Ne tire pas par à-coups et ne laisse pas les épaules partir vers les oreilles.',
    safety: 'Vérifie l’état de l’élastique et son point d’ancrage avant utilisation.',
    variation: 'Le mouvement peut être découvert sans élastique, en rapprochant simplement les omoplates.',
    icon: '⇢', tone: 'steel'
  },
  {
    id: 'band-pull-apart', name: 'Ouverture avec élastique', category: 'Dos & posture',
    focus: 'Haut du dos · épaules', equipment: 'Élastique léger adapté', type: 'Tirage',
    detail: 'Un exercice de coordination pour prendre conscience de la posture des épaules.',
    steps: ['Tiens l’élastique devant toi, bras à une hauteur confortable.', 'Écarte doucement les mains en gardant les bras souples.', 'Reviens lentement au centre sans relâcher brutalement.', 'Garde une respiration fluide.'],
    avoid: 'Ne force pas l’amplitude et ne compense pas en cambrant le dos.',
    safety: 'Utilise un élastique en bon état, sans tension excessive.',
    variation: 'Répète le geste à vide, sans élastique, pour apprendre le mouvement.',
    icon: '⇠', tone: 'steel'
  },
  {
    id: 'chair-squat', name: 'Assis-debout', category: 'Bas du corps',
    focus: 'Cuisses · hanches · fessiers', equipment: 'Chaise stable', type: 'Flexion',
    detail: 'Un mouvement fonctionnel pour découvrir la coordination des jambes et des hanches.',
    steps: ['Place une chaise stable derrière toi et les pieds confortablement au sol.', 'Penche légèrement le buste depuis les hanches.', 'Lève-toi sans élan, puis reviens t’asseoir avec contrôle.', 'Utilise les mains comme appui si cela te convient.'],
    avoid: 'Ne laisse pas les genoux s’effondrer vers l’intérieur et ne te laisse pas tomber sur la chaise.',
    safety: 'Vérifie que la chaise ne glisse pas et garde un espace libre autour de toi.',
    variation: 'Tu peux commencer par un simple transfert de poids, ou utiliser les accoudoirs.',
    icon: '⌁', tone: 'olive'
  },
  {
    id: 'calf-raise', name: 'Montée sur la pointe des pieds', category: 'Bas du corps',
    focus: 'Mollets · chevilles', equipment: 'Support stable facultatif', type: 'Extension',
    detail: 'Un mouvement simple pour explorer la mobilité et le contrôle des chevilles.',
    steps: ['Place-toi près d’un support stable, les pieds à plat.', 'Monte doucement sur l’avant des pieds.', 'Marque une courte pause si c’est confortable.', 'Redescends lentement jusqu’à retrouver les pieds au sol.'],
    avoid: 'Évite de rebondir ou de chercher une grande amplitude.',
    safety: 'Garde un support à proximité si ton équilibre le nécessite.',
    variation: 'Le mouvement peut être fait assis, en soulevant doucement les talons.',
    icon: '↑', tone: 'olive'
  },
  {
    id: 'bird-dog', name: 'Bird-dog', category: 'Centre du corps',
    focus: 'Tronc · dos · coordination', equipment: 'Tapis facultatif', type: 'Stabilité',
    detail: 'Un exercice de coordination qui apprend à stabiliser le tronc pendant un mouvement.',
    steps: ['Place-toi à quatre appuis, les mains sous les épaules.', 'Allonge doucement un bras ou une jambe, sans chercher loin.', 'Garde le bassin stable et reviens au centre.', 'Change de côté en conservant une respiration naturelle.'],
    avoid: 'Ne creuse pas le bas du dos et ne cherche pas à lever très haut le bras ou la jambe.',
    safety: 'Choisis un sol stable et réduis le mouvement si les appuis sont inconfortables.',
    variation: 'Commence par lever seulement un bras ou faire glisser un pied au sol.',
    icon: '◇', tone: 'copper'
  },
  {
    id: 'dead-bug', name: 'Dead bug simplifié', category: 'Centre du corps',
    focus: 'Tronc · coordination', equipment: 'Tapis facultatif', type: 'Stabilité',
    detail: 'Un mouvement au sol pour découvrir la coordination entre les bras, les jambes et le tronc.',
    steps: ['Allonge-toi sur le dos, genoux fléchis et pieds au sol.', 'Garde la respiration fluide et le dos dans une position confortable.', 'Fais glisser doucement un talon loin de toi puis ramène-le.', 'Alterne les côtés sans précipitation.'],
    avoid: 'Ne bloque pas la respiration et n’essaie pas de plaquer le dos au sol en forçant.',
    safety: 'Arrête si tu ressens une gêne au dos ou à la nuque.',
    variation: 'Garde les deux pieds au sol et concentre-toi sur une respiration régulière.',
    icon: '⌂', tone: 'copper'
  },
  {
    id: 'shoulder-mobility', name: 'Cercles d’épaules', category: 'Mobilité',
    focus: 'Épaules · haut du dos', equipment: 'Aucun', type: 'Mobilité',
    detail: 'Une séquence douce pour explorer le mouvement des épaules sans charge.',
    steps: ['Tiens-toi dans une position confortable.', 'Dessine de petits cercles avec les épaules.', 'Change doucement le sens du mouvement.', 'Garde la nuque détendue et respire librement.'],
    avoid: 'Ne force pas les amplitudes et ne fais pas de mouvements brusques.',
    safety: 'Le mouvement doit rester indolore et facile à contrôler.',
    variation: 'Tu peux faire les cercles assis, avec les bras relâchés.',
    icon: '◌', tone: 'steel'
  },
  {
    id: 'cat-cow', name: 'Dos rond / dos neutre', category: 'Mobilité',
    focus: 'Colonne · dos', equipment: 'Tapis facultatif', type: 'Mobilité',
    detail: 'Un mouvement lent pour prendre conscience de la mobilité du dos.',
    steps: ['Place-toi à quatre appuis, dans une position confortable.', 'Arrondis doucement le dos sans pousser sur la nuque.', 'Reviens vers une position neutre, sans exagérer le creux.', 'Répète seulement si le mouvement reste agréable.'],
    avoid: 'N’écrase pas la nuque et ne cherche pas une amplitude maximale.',
    safety: 'Utilise un support sous les genoux si le sol est inconfortable.',
    variation: 'Tu peux explorer une petite bascule du bassin assis sur une chaise.',
    icon: '≈', tone: 'steel'
  },
  {
    id: 'hip-hinge', name: 'Charnière de hanches', category: 'Bas du corps',
    focus: 'Hanches · ischio-jambiers · dos', equipment: 'Aucun', type: 'Apprentissage du geste',
    detail: 'Un exercice d’apprentissage pour différencier le mouvement des hanches de celui du dos.',
    steps: ['Place les pieds dans une position naturelle.', 'Pose les mains sur les hanches pour sentir leur mouvement.', 'Recule doucement les hanches en gardant le dos confortable.', 'Reviens debout sans élan.'],
    avoid: 'Ne transforme pas le geste en flexion forcée du dos.',
    safety: 'Découvre le mouvement sans charge et demande une démonstration qualifiée si nécessaire.',
    variation: 'Fais le geste face à un mur, en reculant légèrement les hanches vers celui-ci.',
    icon: '⌁', tone: 'olive'
  },
  {
    id: 'wall-slide', name: 'Glissé au mur', category: 'Haut du corps',
    focus: 'Épaules · mobilité thoracique', equipment: 'Mur dégagé', type: 'Mobilité',
    detail: 'Un mouvement lent pour explorer le placement des bras et des épaules.',
    steps: ['Place-toi face ou dos au mur, selon la position la plus confortable.', 'Fais glisser les bras sur une petite amplitude.', 'Garde les épaules détendues et les côtes confortables.', 'Reviens doucement au point de départ.'],
    avoid: 'Ne force pas les bras à toucher le mur si ta mobilité ne le permet pas.',
    safety: 'Garde les mouvements indolores et réduis l’amplitude dès qu’une gêne apparaît.',
    variation: 'Fais le geste un bras après l’autre.',
    icon: '↕', tone: 'copper'
  },
  {
    id: 'recovery-breathing', name: 'Respiration de récupération', category: 'Récupération',
    focus: 'Retour au calme · attention', equipment: 'Aucun', type: 'Récupération',
    detail: 'Un temps calme pour ralentir et retrouver une respiration naturelle après une activité.',
    steps: ['Installe-toi assis dans un endroit tranquille.', 'Laisse les épaules se relâcher.', 'Respire naturellement, sans chercher à retenir ou contrôler l’air.', 'Prends le temps de revenir à tes sensations habituelles.'],
    avoid: 'Ne force pas une respiration profonde et ne retiens pas ton souffle.',
    safety: 'Reprends une respiration normale si tu ressens un inconfort.',
    variation: 'Tu peux simplement marcher lentement quelques instants dans un endroit sûr.',
    icon: '○', tone: 'olive'
  }
];
