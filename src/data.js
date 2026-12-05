export const DEFAULT_PROFILE = {
  displayName: 'Titan',
  avatar: '⚡',
  theme: 'default',
  xp: 0,
  gems: 0,
  streak: 0,
  lastActiveDate: '',
  completedQuests: []
};

export const DAILY_QUESTS = [
  { id: 'mobility', title: 'Prendre 5 minutes pour bouger doucement', reward: 20 },
  { id: 'recovery', title: 'Prévoir une vraie pause récupération', reward: 15 },
  { id: 'water', title: 'Penser à boire régulièrement dans la journée', reward: 15 }
];

export const EXERCISES = [
  {
    name: 'Mobilité des épaules',
    detail: 'Cercles lents et confortables, sans forcer l’amplitude.',
    duration: '1 à 2 min',
    focus: 'Mobilité'
  },
  {
    name: 'Assis-debout depuis une chaise',
    detail: 'Utilise une chaise stable. Fais le mouvement à une allure confortable.',
    duration: 'À adapter',
    focus: 'Renforcement doux'
  },
  {
    name: 'Pompes contre un mur',
    detail: 'Place les mains au mur et garde un mouvement contrôlé.',
    duration: 'À adapter',
    focus: 'Haut du corps'
  },
  {
    name: 'Bird-dog',
    detail: 'Depuis quatre appuis, tends bras et jambe opposés sans creuser le dos.',
    duration: 'À adapter',
    focus: 'Stabilité'
  },
  {
    name: 'Marche tranquille',
    detail: 'Choisis une allure qui permet de parler facilement.',
    duration: 'Selon l’envie',
    focus: 'Endurance douce'
  }
];