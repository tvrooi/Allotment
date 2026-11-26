import { describe, expect, it } from 'vitest';
import { mapCombinedSettlements } from './combinedSettleUp';

// A combined household's settle-up, in the viewer's own budget's terms (gateway keys → local ids)

const people = [
  { key: 'T', name: 'Tristan', isMe: false, isPartner: true, balance: 0 },
  { key: 'E', name: 'Edward', isMe: true, isPartner: false, balance: 0 },
  { key: 'T:sam', name: 'Sam', isMe: false, isPartner: false, balance: 0 },
];

describe('mapCombinedSettlements', () => {
  it("maps the viewer's and partner's transfer onto this budget's people", () => {
    const r = mapCombinedSettlements(
      { people, settlements: [{ fromId: 'E', toId: 'T', amount: 4210 }] },
      { selfId: 'local-e', partnerPersonId: 'local-t' },
    );
    expect(r.settlements).toEqual([{ fromId: 'local-e', toId: 'local-t', amount: 4210 }]);
    expect(r.combinedDirect).toEqual({ partnerPersonId: 'local-t', owed: -4210 });
  });

  it('says the partner owes the viewer with a positive amount', () => {
    const r = mapCombinedSettlements(
      { people, settlements: [{ fromId: 'T', toId: 'E', amount: 8000 }] },
      { selfId: 'local-e', partnerPersonId: 'local-t' },
    );
    expect(r.combinedDirect).toEqual({ partnerPersonId: 'local-t', owed: 8000 });
  });

  it("leaves out a housemate's transfer that isn't in this budget's household", () => {
    const r = mapCombinedSettlements(
      {
        people,
        settlements: [
          { fromId: 'T:sam', toId: 'T', amount: 3000 },
          { fromId: 'E', toId: 'T', amount: 1000 },
        ],
      },
      { selfId: 'local-e', partnerPersonId: 'local-t' },
    );
    expect(r.settlements).toEqual([{ fromId: 'local-e', toId: 'local-t', amount: 1000 }]);
  });

  it('has nothing to settle when all square', () => {
    const r = mapCombinedSettlements(
      { people, settlements: [] },
      { selfId: 'local-e', partnerPersonId: 'local-t' },
    );
    expect(r).toEqual({ settlements: [], combinedDirect: null });
  });
});
