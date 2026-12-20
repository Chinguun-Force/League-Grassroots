import { describe, expect, it } from 'vitest';
import { matchSchool, schoolKey } from './schoolKey';

const schools = [{ name: 'Эрдэнэт 17-р сургууль' }, { name: 'Эрдэнэт 19-р сургууль' }, { name: '13-р сургууль' }, { name: 'Эрдмийн сан' }];

describe('school names', () => {
  it('sees the same numbered school however it is written', () => {
    expect(schoolKey('17 сургууль')).toBe('17');
    expect(schoolKey('Эрдэнэт 17-р сургууль')).toBe('17');
    expect(schoolKey('17-р ЕБС')).toBe('17');
    expect(matchSchool('17 сургууль', schools).match?.name).toBe('Эрдэнэт 17-р сургууль');
    expect(matchSchool('19-р сургууль', schools).match?.name).toBe('Эрдэнэт 19-р сургууль');
    expect(matchSchool(' 13-р   Сургууль ', schools).match?.name).toBe('13-р сургууль');
  });
  it('matches named schools loosely and leaves new ones new', () => {
    expect(matchSchool('эрдмийн сан', schools).match?.name).toBe('Эрдмийн сан');
    expect(matchSchool('Эрдмийн Сан сургууль', schools).match?.name).toBe('Эрдмийн сан');
    expect(matchSchool('Эрдэнэт 10-р сургууль', schools).match).toBeNull();
    expect(matchSchool('Шинэ эхлэл', schools).match).toBeNull();
  });
  it('does not guess between two schools with the same number', () => {
    const r = matchSchool('17 сургууль', [...schools, { name: '17-р сургууль' }]);
    expect(r.match).toBeNull();
    expect(r.ambiguous).toHaveLength(2);
  });
});
