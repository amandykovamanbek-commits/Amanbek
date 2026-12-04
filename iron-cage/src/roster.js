// Fictional fighters. Any resemblance to real athletes is unintended.
// Stats are 1..10. look.morph = [african, asian, heavy, lean] morph weights.
export const ROSTER = [
  {
    id: 'arman', name: 'Арман Сеитов', nick: 'Степной Волк', country: 'KZ', flag: '🇰🇿',
    stats: {power: 8, speed: 8, chin: 7, cardio: 7, kicks: 7, defense: 7},
    look: {height: 1.80, morph: [0, 0.55, 0.15, 0.2], skin: '#c48c68', hair: '#1b1410', hairStyle: 1, beard: 1, eyes: '#3b2414',
      shorts: '#1d4fbf', shorts2: '#f2c230', cuff: '#1d4fbf'},
  },
  {
    id: 'diego', name: 'Диего Варгас', nick: 'Эль Торо', country: 'MX', flag: '🇲🇽',
    stats: {power: 9, speed: 6, chin: 9, cardio: 6, kicks: 5, defense: 6},
    look: {height: 1.76, morph: [0, 0, 0.55, 0], skin: '#a87150', hair: '#120c08', hairStyle: 2, beard: 2, eyes: '#2a1a10',
      shorts: '#0f7a3c', shorts2: '#e8e8e8', cuff: '#c8102e'},
  },
  {
    id: 'jake', name: 'Джейк Коллинз', nick: 'Молот', country: 'US', flag: '🇺🇸',
    stats: {power: 9, speed: 7, chin: 6, cardio: 6, kicks: 6, defense: 6},
    look: {height: 1.86, morph: [0, 0, 0.35, 0], skin: '#d9a385', hair: '#6b4a2b', hairStyle: 1, beard: 1, eyes: '#3c6a8f',
      shorts: '#1a1a1a', shorts2: '#c8102e', cuff: '#c8102e'},
  },
  {
    id: 'kenji', name: 'Кэндзи Мори', nick: 'Призрак', country: 'JP', flag: '🇯🇵',
    stats: {power: 6, speed: 10, chin: 6, cardio: 9, kicks: 9, defense: 8},
    look: {height: 1.74, morph: [0, 1, 0, 0.8], skin: '#d6a47f', hair: '#0d0d0f', hairStyle: 2, beard: 0, eyes: '#1d140e',
      shorts: '#f4f4f4', shorts2: '#c8102e', cuff: '#f4f4f4'},
  },
  {
    id: 'marcus', name: 'Маркус Окоро', nick: 'Титан', country: 'NG', flag: '🇳🇬',
    stats: {power: 10, speed: 6, chin: 8, cardio: 5, kicks: 6, defense: 5},
    look: {height: 1.91, morph: [1, 0, 0.7, 0], skin: '#4a2e20', hair: '#0a0705', hairStyle: 0, beard: 1, eyes: '#1a100a',
      shorts: '#e07b00', shorts2: '#111111', cuff: '#e07b00'},
  },
  {
    id: 'ivan', name: 'Иван Соколов', nick: 'Медведь', country: 'RU', flag: '🇷🇺',
    stats: {power: 9, speed: 5, chin: 10, cardio: 7, kicks: 5, defense: 6},
    look: {height: 1.88, morph: [0, 0, 0.9, 0], skin: '#dcae92', hair: '#6e4f30', hairStyle: 1, beard: 2, eyes: '#5d7a8a',
      shorts: '#7a0e12', shorts2: '#f0f0f0', cuff: '#7a0e12'},
  },
  {
    id: 'tamir', name: 'Тамир Батбаяр', nick: 'Сокол', country: 'MN', flag: '🇲🇳',
    stats: {power: 7, speed: 8, chin: 8, cardio: 9, kicks: 8, defense: 7},
    look: {height: 1.78, morph: [0, 0.8, 0.1, 0.3], skin: '#bd8763', hair: '#0e0b09', hairStyle: 1, beard: 0, eyes: '#24160d',
      shorts: '#b8141c', shorts2: '#1d4fbf', cuff: '#b8141c'},
  },
  {
    id: 'lukas', name: 'Лукас Берг', nick: 'Викинг', country: 'NO', flag: '🇳🇴',
    stats: {power: 8, speed: 7, chin: 7, cardio: 8, kicks: 7, defense: 7},
    look: {height: 1.89, morph: [0, 0, 0.25, 0.25], skin: '#e0b398', hair: '#c79a55', hairStyle: 2, beard: 2, eyes: '#4f7ea8',
      shorts: '#2a2f3a', shorts2: '#4fb3ff', cuff: '#4fb3ff'},
  },
];

export function fighterById(id) {
  return ROSTER.find(f => f.id === id) || ROSTER[0];
}
