// Static stand-in for the Grassroots API until the agency ships it.
// Shapes match docs/API.md exactly, so the real API can replace it without code changes.

export interface MockDistrict { id: string; name: string; schools: { id: string; name: string }[] }
export interface MockClass { id: string; school_id: string; category: string; coach_name: string }
export interface MockChild { id: string; class_id: string; full_name: string; jersey_number: number; exam_passed: boolean; paid: boolean }

export const districts: MockDistrict[] = [
  { id: 'd-miners', name: 'Майнерс', schools: [
    { id: 's-1', name: 'Эрдэнэт 1-р сургууль' },
    { id: 's-10', name: 'Эрдэнэт 10-р сургууль' },
    { id: 's-18', name: 'Эрдэнэт 18-р сургууль' },
  ] },
  { id: 'd-steppe', name: 'Стэпп', schools: [
    { id: 's-3', name: 'Эрдэнэт 3-р сургууль' },
    { id: 's-21', name: 'Эрдэнэт 21-р сургууль' },
    { id: 's-45', name: 'Эрдэнэт 45-р сургууль' },
  ] },
];

const COACHES = ['Б. Батэрдэнэ', 'Д. Отгонбаяр', 'Г. Ганзориг', 'Э. Энхжин', 'М. Мөнхбат', 'С. Сугар'];
const plan: [string, string[]][] = [
  ['U13B', ['s-1', 's-10', 's-18', 's-3', 's-45']],
  ['U13G', ['s-10', 's-45', 's-21']],
  ['U11B', ['s-1', 's-18', 's-21', 's-3']],
  ['U11G', ['s-10', 's-3']],
  ['U9B', ['s-1', 's-45']],
  ['U15B', ['s-10', 's-18']],
];

export const classes: MockClass[] = plan.flatMap(([category, schools]) =>
  schools.map((sid, i) => ({ id: `c-${sid.slice(2)}-${category.toLowerCase()}`, school_id: sid, category, coach_name: COACHES[(i + category.length) % COACHES.length] })));

const BOYS = ['Бат-Очир', 'Тэмүүлэн', 'Билгүүн', 'Золбоо', 'Мөнх-Эрдэнэ', 'Тэнгис', 'Ганбаатар', 'Сүх', 'Төгөлдөр', 'Эрхэм', 'Дорж', 'Хангай', 'Оргил', 'Ачит', 'Билэгт', 'Баяр-Очир','Баяр-Эрдэнэ','Баяр-Баяр', 'Баяр-Баяр','Баяр-Баяр'];
const GIRLS = ['Анар', 'Есүй', 'Хулан', 'Наран', 'Ариун', 'Сэлэнгэ', 'Өлзий', 'Нандин', 'Мишээл', 'Гэгээ', 'Номун', 'Хүслэн', 'Энхжин', 'Сондор', 'Цэлмэг', 'Баяр-Очир','Баяр-Эрдэнэ','Баяр-Баяр','Баяр-Баяр','Баяр-Баяр'];
const JERSEYS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,17 ,18,19,20];

export const children: MockChild[] = classes.flatMap((c, ci) => {
  const names = c.category.endsWith('G') ? GIRLS : BOYS;
  const count = 9 + (ci % 3); // 9–11 kids per class
  return Array.from({ length: count }, (_, k) => ({
    id: `k-${c.id.slice(2)}-${k + 1}`,
    class_id: c.id,
    full_name: names[(k + ci * 2) % names.length],
    jersey_number: JERSEYS[k],
    exam_passed: !(ci % 4 === 1 && k === count - 1), // a few kids without the medical exam
    paid: !(k % 5 === 3),                              // some unpaid (they may still play)
  }));
});
