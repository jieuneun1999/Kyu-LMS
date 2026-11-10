import test from 'node:test';
import assert from 'node:assert/strict';
import {manilaDay,manilaWeek,manilaCalendarDate,calendarDay,academicDate} from '../../src/features/academic-items/schedule.ts';
test('Manila calendar day and Monday-Sunday week agree at UTC and year boundaries',()=>{
 const now=new Date('2026-11-10T16:00:00Z');assert.equal(manilaDay(now),'2026-11-11');assert.equal(calendarDay(manilaCalendarDate(now)),'2026-11-11');
 assert.deepEqual(manilaWeek(now),['2026-11-09','2026-11-10','2026-11-11','2026-11-12','2026-11-13','2026-11-14','2026-11-15']);
 assert.equal(manilaWeek(new Date('2027-01-01T00:00:00Z'))[0],'2026-12-28');
 assert.match(academicDate(new Date('2026-11-10T15:59:59Z'),{hour:'numeric',minute:'2-digit'}),/11:59/);
});
