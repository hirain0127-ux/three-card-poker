import { describe, expect, it } from 'vitest';
import { settlementSummary } from '../src/ui/settlement';
import { ThreeCardPokerSession, type BetSpot } from '../src/game/session';
import { stackedDeck } from './helpers';

function play(deck: string, spots: BetSpot[], options: { fold?: boolean; jackpot?: boolean; openJackpot?: boolean } = {}) {
  const session = new ThreeCardPokerSession({ bankroll: 10_000, seed: 1 });
  session.setNextDeck(stackedDeck(deck));
  spots.forEach((spot) => session.placeBet(spot));
  if (options.jackpot) session.toggleJackpot();
  session.start();
  if (options.fold) session.fold();
  else session.playHand();
  if (options.openJackpot) session.revealJackpot();
  return { snap: session.snapshot(), summary: settlementSummary(session.snapshot())! };
}

const DECKS = {
  win: 'Kh Kd Tc Qh 9d 7c Ts Jh',
  lose: 'Kh Ac Tc Qh 9d 9c Ts Jh',
  push: 'Kh 9d 5c Ks 9h 5d 2s 3h',
};

describe('settlement summary', () => {
  it.each([
    ['win', '贏 +'],
    ['lose', '輸 -'],
    ['push', '和 0'],
  ] as const)('says %s in the headline', (verdict, start) => {
    const { summary } = play(DECKS[verdict], ['ante']);
    expect(summary.verdict).toBe(verdict);
    expect(summary.headline.startsWith(start)).toBe(true);
  });

  it('marks a fold and what was not played', () => {
    const { summary } = play(DECKS.lose, ['ante', 'pairPlus'], { fold: true });
    expect(summary.headline).toBe('棄牌　輸 -200');
    expect(summary.bets.map(({ label, net, note }) => [label, net ?? note])).toEqual([
      ['Ante', -100],
      ['Play', '已棄牌'],
      ['Ante Bonus', '無'],
      ['Pair Plus', -100],
      ['6 Card', '未下注'],
      ['JP', '未下注'],
    ]);
  });

  it('leaves the jackpot out of the total until its cards are open', () => {
    const waiting = play(DECKS.lose, ['ante'], { jackpot: true });
    expect(waiting.summary.total).toBe(-200);
    expect(waiting.summary.caption).toContain('JP 開牌中');
    expect(waiting.summary.bets.at(-1)).toMatchObject({ net: null, note: '開牌中' });
    const open = play(DECKS.lose, ['ante'], { jackpot: true, openJackpot: true });
    expect(open.summary.total).toBe(-200 + open.snap.jackpot!.net);
    expect(open.summary.caption).toBe('本局合計');
  });

  it('adds up to the total shown', () => {
    const { summary } = play(DECKS.win, ['ante', 'pairPlus', 'sixCard'], { jackpot: true, openJackpot: true });
    expect(summary.bets.reduce((sum, { net }) => sum + (net ?? 0), 0)).toBe(summary.total);
  });

  it('lists the bonus hands when they were played, otherwise both hands', () => {
    const plain = play(DECKS.lose, ['ante']).summary.hands;
    expect(plain[0]).toMatch(/^玩家/);
    expect(plain[1]).toMatch(/^莊家　一對/);
    const bonus = play(DECKS.lose, ['ante', 'sixCard'], { jackpot: true, openJackpot: true }).summary.hands;
    expect(bonus[0]).toMatch(/^6 Card　一對/);
    expect(bonus[1]).toMatch(/^JP/);
  });
});
