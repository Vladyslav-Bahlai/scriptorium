// Демо-заметки только для веб-скриншотов при разработке (на телефоне не используются).
import type { Store } from './store';
export function seedDemo(s: Store) {
  if (s.all().length) return;
  const sk = s.addCategory('Покупки', '#B7C79A');
  const id = s.addCategory('Идеи', '#C3B5D3');
  const fa = s.addCategory('Сказки', '#E0B993');
  const day = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
  const mk = (p: Parameters<Store['create']>[0], ago: number) => {
    const n = s.create(p);
    s.update(n.id, { updated: day(ago) }, { touch: false, immediate: true });
  };
  mk({ title: 'Тренировка', body: '- [x] Эспандер 3×15\n- [x] Планка 1 мин\n- [ ] Растяжка', color: 'sage' }, 4);
  mk({ title: 'Закат во Львове', body: 'Небо над Ратушей было цвета абрикоса, а потом стало лиловым.', color: 'sky' }, 5);
  mk({ title: 'Словарик', body: 'Оный, чета, кутить, степенный, светоч, рьяный, внемли, кроткий, окстись…', color: 'ivory', category: id.id }, 6);
  mk({ title: 'Личное', body: 'секрет', color: 'rose', locked: true }, 9);
  mk({ title: 'Хлеб и сыр', body: '- [ ] хлеб\n- [ ] сыр\n- [x] яблоки', color: 'peach', category: sk.id }, 2);
  mk({ title: 'Идея для сказки', body: 'Снеговик, который боится весны, ищет волшебника, чтобы остаться до лета…', color: 'lavender', pinned: true, category: fa.id }, 1);
  mk({ title: 'К Новому году', body: '- [x] Гирлянда на окно\n- [ ] Мандарины, 2 кг\n- [ ] Подарок маме\n- [ ] Открытки', color: 'parchment', pinned: true }, 0);
}
