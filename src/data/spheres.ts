/**
 * The ten spheres of life from the "Goals 2027" page. Each event and task gets one automatically,
 * from the calendar it was imported from or the words and emoji in its title; picking one in the sheet wins.
 */
export const SPHERES = [
  { id: 'growth', name: 'Growth' },
  { id: 'health', name: 'Health & Body' },
  { id: 'family', name: 'Family' },
  { id: 'social', name: 'Socializing' },
  { id: 'love', name: 'Love' },
  { id: 'self', name: 'Live for myself' },
  { id: 'money', name: 'Finances' },
  { id: 'travel', name: 'Travel' },
  { id: 'home', name: 'Home' },
  { id: 'work', name: 'Work' },
] as const

export type SphereId = (typeof SPHERES)[number]['id']
/** What's stored: a sphere picked by hand, or 'none' to keep one off. Nothing stored means automatic. */
export type SphereChoice = SphereId | 'none'

export const sphereName = (id: SphereId | null) => SPHERES.find((s) => s.id === id)?.name ?? 'None'

/** Whole words, or Russian word stems (written with \p{L}* for the endings). */
const words = (src: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${src})(?![\\p{L}])`, 'iu')

/** Checked in this order; the first that matches wins, so the more particular spheres come first. */
const RULES: [SphereId, RegExp, string][] = [
  [
    'health',
    words(
      'gym|workouts?|training|run|running|jogging|yoga|pilates|swim(?:ming)?|stretch(?:ing)?|fitness|sports?|tennis|football|doctor|dentist|hospital|clinic|check[- ]?up|therapy|physio|meal prep|' +
        'спорт\\p{L}*|зал|трениров\\p{L}*|бег|пробежк\\p{L}*|йог\\p{L}*|пилатес\\p{L}*|плавани\\p{L}*|бассейн\\p{L}*|растяжк\\p{L}*|врач\\p{L}*|стоматолог\\p{L}*|зубн\\p{L}*|больниц\\p{L}*|клиник\\p{L}*|анализ\\p{L}*|мед ?осмотр\\p{L}*',
    ),
    '💪🏋🏃🧘🚴🏊🩺💊🦷🥗⚽🎾',
  ],
  [
    'self',
    words(
      'lashes|nails?|manicure|pedicure|haircut|hair|salon|beauty|spa|massage|self[- ]care|bath(?:ing)?|skincare|routine|' +
        'ресниц\\p{L}*|ногт\\p{L}*|маникюр\\p{L}*|педикюр\\p{L}*|стрижк\\p{L}*|салон\\p{L}*|массаж\\p{L}*|спа|ванн\\p{L}*',
    ),
    '💅✨🛁💈💆🧖🌸',
  ],
  [
    'money',
    words(
      'budget|bank|pay|payment|bills?|rent|tax(?:es)?|invest(?:ing|ment)?|salary|money|loan|insurance|' +
        'бюджет\\p{L}*|банк\\p{L}*|оплат\\p{L}*|плат[её]ж\\p{L}*|налог\\p{L}*|аренд\\p{L}*|кредит\\p{L}*|зарплат\\p{L}*|деньг\\p{L}*|денег|ипотек\\p{L}*|страховк\\p{L}*',
    ),
    '💰💸💳🏦📈',
  ],
  [
    'travel',
    words(
      'flights?|trip|travel|vacation|holiday|hotel|airport|visa|passport|' +
        'рейс\\p{L}*|отпуск\\p{L}*|путешестви\\p{L}*|отел\\p{L}*|аэропорт\\p{L}*|виз[аыуе]|перел[её]т\\p{L}*|паспорт\\p{L}*',
    ),
    '✈🧳🏖🏝🗺',
  ],
  [
    'family',
    words(
      'mom|mum|mother|dad|father|parents|sister|brother|grandma|grandpa|granny|family|kids?|' +
        'мам\\p{L}*|пап[аеуы]|папой|родител\\p{L}*|сестр\\p{L}*|брат[аеуы]?|братом|бабушк\\p{L}*|дедушк\\p{L}*|семь[яиюе]|семейн\\p{L}*',
    ),
    '👪👨‍👩',
  ],
  ['love', words('date night|date with|anniversary|valentine\\p{L}*|romantic|свидани\\p{L}*|годовщин\\p{L}*'), '❤💕💑💘🌹💍'],
  [
    'social',
    words(
      'party|birthday|b-?day|bd|dinner with|lunch with|drinks|friends?|meetup|hangout|catch[- ]up|wedding|' +
        'вечеринк\\p{L}*|день рождени\\p{L}*|днюх\\p{L}*|др|друз\\p{L}*|друг\\p{L}*|подруг\\p{L}*|свадьб\\p{L}*|тусовк\\p{L}*',
    ),
    '🎉🥳🥂🍻🎂🎁',
  ],
  [
    'growth',
    words(
      'ielts|toefl|english|course|class|lessons?|study|studying|workshop|webinar|lecture|read|reading|book club|journal(?:ing)?|reflection|recap|learn(?:ing)?|' +
        'курс\\p{L}*|урок\\p{L}*|вебинар\\p{L}*|уч[её]б\\p{L}*|английск\\p{L}*|лекци\\p{L}*|чтени\\p{L}*|рефлекси\\p{L}*|дневник\\p{L}*|книг\\p{L}*',
    ),
    '📚📖🎓✍🧠📝',
  ],
  [
    'home',
    words(
      'clean|cleaning|laundry|groceries|grocery|vacuum|dishes|repair|plumber|declutter|tidy|ironing|plants?|' +
        'уборк\\p{L}*|убрат\\p{L}*|стирк\\p{L}*|постират\\p{L}*|продукт\\p{L}*|ремонт\\p{L}*|пылесос\\p{L}*|посуд\\p{L}*|химчистк\\p{L}*|глажк\\p{L}*',
    ),
    '🏠🏡🧹🧺🧽🪴🛒',
  ],
  [
    'work',
    words(
      'work|meetings?|standup|stand-up|interview|zoom|deadline|office|clients?|project|presentation|' +
        'работ\\p{L}*|созвон\\p{L}*|совещани\\p{L}*|митинг\\p{L}*|офис\\p{L}*|дедлайн\\p{L}*|клиент\\p{L}*|проект\\p{L}*|презентаци\\p{L}*|собеседовани\\p{L}*',
    ),
    '💼💻🖥📊',
  ],
]

/** Calendar names from Apple Calendar, and the sphere names themselves. "Personal" is a mix, so its titles decide. */
const CALENDARS: [SphereId | 'personal', RegExp][] = [
  ['health', /^(sports?|fitness|health( & body)?|спорт|здоровье)$/],
  ['money', /^(finances?|money|финансы|деньги)$/],
  ['work', /^(work|job|работа)$/],
  ['social', /^(social|socializing|friends|друзья|общение)$/],
  ['home', /^(home|house|cleaning|chores|дом|уборка|быт)$/],
  ['family', /^(family|семья)$/],
  ['travel', /^(travel|trips|путешествия)$/],
  ['love', /^(love|любовь)$/],
  ['growth', /^(growth|study|learning|education|рост|учеба|учёба|развитие)$/],
  ['self', /^(live for myself|self|me time|для себя)$/],
  ['personal', /^(personal|личное)$/],
]

function fromCalendar(name: string): SphereId | 'personal' | undefined {
  const n = name.replace(/[^\p{L}\p{N} &]/gu, '').trim().toLowerCase()
  return CALENDARS.find(([, re]) => re.test(n))?.[0]
}

export function fromTitle(title: string): SphereId | null {
  for (const [id, re, emoji] of RULES) {
    if (re.test(title) || [...emoji].some((e) => /\p{Extended_Pictographic}/u.test(e) && title.includes(e))) return id
  }
  return null
}

/** The sphere Hearth would pick on its own. */
export function autoSphere(title: string, calendar?: string): SphereId | null {
  const cal = calendar ? fromCalendar(calendar) : undefined
  if (cal && cal !== 'personal') return cal
  return fromTitle(title) ?? (cal === 'personal' ? 'self' : null)
}

const isSphere = (v: unknown): v is SphereId => SPHERES.some((s) => s.id === v)

/** The sphere to show: the one picked by hand, else the automatic one. */
export function sphereOf(item: { title: string; calendar?: string; sphere?: SphereChoice }): SphereId | null {
  if (item.sphere === 'none') return null
  if (isSphere(item.sphere)) return item.sphere
  return autoSphere(item.title, item.calendar)
}
