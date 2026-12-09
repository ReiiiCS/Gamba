# PLAYROOM

PLAYROOM is a free-to-play, browser-based game discovery and play space built with React, TypeScript, and Vite. It recreates the anticipation and style of familiar game experiences—opening a case, spinning a wheel, dropping a ball, or drawing a hand—without asking visitors to wager real money.

Choose from seven live games, each designed for quick, low-pressure play. Chips are only a game mechanic, progress stays in the current browser profile, and every round can be enjoyed for the thrill of the reveal or the satisfaction of learning how the odds work. Some visual effects and coming-soon cards round out the experience, but only the live games are playable.

## A clear for-fun notice

PLAYROOM is an entertainment project, not a gambling service. It is built for fun and has **no monetary value**:

- There are no purchases, deposits, subscriptions, withdrawals, or cash-outs.
- There are no accounts or real-money prizes.
- Virtual chips, badges, keys, inventory items, and case prizes cannot be sold or exchanged for money or anything of monetary value.
- Browser balances and records are local demo data and can be reset or edited by the visitor.
- All outcomes are simulations; any money, payout, or currency shown is pretend game currency.

The percentages in this README describe theoretical return or probability over many rounds. They are educational and are not a guarantee of what any individual player will receive.

## Games in the Playroom

### Neon Vault

Neon Vault is a case-opening experience with Starter, Neon, and Royal cases costing 100, 250, and 500 virtual chips. Each prize has a fixed weight, so the probability of receiving it is its weight divided by the prize pool's total weight. Chip-prize RTP is 76.0% for Starter, 75.6% for Neon, and 84.0% for Royal; Epic badges and Legendary keys are included for collection or display and pay no chips. The exact odds for every item are shown in the prize pool before opening a case.

### Roulette Wheel

Roulette Wheel is a single-zero European roulette table with 37 pockets: 0–36. Every pocket has a 1-in-37 chance, or 2.70%; red and black each cover 18 pockets and therefore have an 18-in-37 chance, or 48.65%, to win on an even-money bet. Standard payouts apply, including 35:1 net profit on straight-up numbers and 1:1 on even-money bets. Across even-money and standard single-zero bets, the house edge is 2.70% and the RTP is 97.30%.

### Lucky Wheel

Lucky Wheel has twelve weighted prize segments with values from 0 to 250 chips at the 25-chip default stake. The weights sum to 100, so a segment marked 20% has a 20-in-100 chance in a theoretical draw. Spins can use 10, 25, 50, or 100 chips, and prizes scale with the selected stake. The prize engine returns 90.4% of wagered chips on average, giving the game a 9.6% house edge at every supported stake.

### Lucky Reels

Lucky Reels is a three-reel slot machine. It uses five equally likely symbols on each reel, and each exact three-of-a-kind combination has a 1-in-125 chance, or 0.80%. The displayed payouts range from 20 to 500 chips for a 10-chip spin. With payouts for each possible winning triple, the theoretical RTP is 56.0%—an average of 5.6 chips returned per 10-chip spin—with a 44.0% house edge. No combination other than three matching symbols pays.

### Gold Drop

Gold Drop is a Plinko-style peg board with 8, 12, or 16 rows and low, medium, or high risk. Each peg chooses an equally likely left or right path, so each 16-row slot is part of a binomial distribution with 2¹⁶, or 65,536, possible paths. The center slot is the most likely landing position, while edge slots are intentionally rare and offer the largest multipliers. The implementation's combinations return approximately 95.1% to 97.9% theoretical RTP, depending on rows and risk, with a corresponding house edge of roughly 2.1% to 4.9%.

### Neon Mines

Neon Mines is a 5×5 grid with 1–24 mines, a virtual stake, and a cash-out decision after each safe reveal. The first tile of a 3-mine round has a 22/25, or 88.0%, chance to be safe; as mines or reveals increase, the remaining hit chance is recalculated. The multiplier after a safe pick is the inverse probability of surviving every reveal so far, so this implementation is a 100% RTP fair-odds model with no built-in house edge. Hitting a mine ends the round and loses the stake.

### Neon Blackjack

Neon Blackjack follows familiar 21 rules: natural blackjack pays 3:2, an ordinary win pays 1:1, and a push returns the stake. The dealer hits on 16 or less and stands on all 17 or higher, including soft 17; the player can hit, stand, double on the first two cards, or split a pair. With basic strategy and 3:2 blackjack payouts, a normal blackjack set of rules is typically around 99.5% RTP and 0.5% house edge, but the exact percentage varies with deck and split rules. This project has no surrender or insurance and does not re-split an already split pair, so the README treats blackjack's percentage as a common-rule estimate rather than an exact measurement of the implementation.

### Dice Chip Bonus

The Dice Chip Bonus is a separate bonus table rather than one of the seven games. Choose one die or two, then roll: a 6 with one die doubles the chip balance of a randomly chosen game, and double six with two dice multiplies a randomly chosen game's balance by x5. Rolls are free and have no stake. The award is written to that game's own virtual balance, so it is waiting there the next time the game is opened. Like every other number in the playroom, these chips are pretend currency with no monetary value.

## What is stored in the browser

Guest balances and game records are stored separately for each game in the visitor's browser profile and the current site origin. Browsers and devices do not share these values, and production and Vercel preview domains also have separate data. Progress can be cleared or edited by the visitor and is not authoritative, synchronized, or redeemable.

The Lucky Wheel, for example, starts a new browser profile with 1,000 virtual chips and an empty history. It stores the balance and spin log in local storage when available.
