// Built-in Knowledge Library entries, added once on first launch. Users can edit,
// extend, favourite or delete them like their own notes.
import type { KnowledgeCategory } from '../types/models'

export const BUILTIN_KNOWLEDGE: { title: string; category: KnowledgeCategory; body: string; tags?: string[] }[] = [
  {
    title: 'P/E Ratio (Price-to-Earnings)',
    category: 'definition',
    tags: ['valuation', 'stocks'],
    body: 'Share price divided by earnings per share (EPS). It shows how much investors pay for each unit of yearly profit.\n\nExample: a share priced at 5,000 with EPS of 250 has a P/E of 20.\n\nUse it to compare similar companies in the same industry. A low P/E can mean a bargain or a business with problems; a high P/E can mean high expected growth or an expensive share. It is less useful when earnings are very small, negative or temporarily distorted.',
  },
  {
    title: 'P/B Ratio (Price-to-Book)',
    category: 'definition',
    tags: ['valuation', 'stocks'],
    body: 'Share price divided by book value per share (net assets: total assets minus total liabilities, divided by shares outstanding).\n\nA P/B below 1 means the market values the company at less than its accounting net assets. It is most meaningful for asset-heavy businesses such as banks and insurers, and less meaningful for companies whose value comes from brands, software or people.',
  },
  {
    title: 'Market Capitalization',
    category: 'definition',
    tags: ['stocks'],
    body: 'Share price multiplied by the number of shares outstanding: the market value of the whole company.\n\nCompanies are often grouped as large-cap, mid-cap and small-cap. Smaller companies can grow faster but are usually more volatile and less liquid. Market cap tells you size, not quality or value.',
  },
  {
    title: 'Dividend Yield',
    category: 'definition',
    tags: ['income', 'stocks'],
    body: 'Annual dividends per share divided by the share price, as a percentage.\n\nExample: dividends of 200 a year on a share priced at 4,000 give a 5% yield.\n\nA very high yield can be a warning sign: the price may have fallen because the market expects the dividend to be cut. Check whether the company earns enough to keep paying it (the payout ratio).',
  },
  {
    title: 'Inflation',
    category: 'economic',
    tags: ['macro'],
    body: 'The general rise in prices over time, which reduces what each unit of money can buy.\n\nIf inflation is 4% a year, something that costs 100 today costs about 104 next year. Money that earns less than inflation loses purchasing power even if its nominal amount grows. Long-term investing is partly about protecting and growing real (inflation-adjusted) wealth.',
  },
  {
    title: 'Interest Rates',
    category: 'economic',
    tags: ['macro', 'bonds'],
    body: 'The cost of borrowing money and the reward for saving it. Central banks set a policy rate that influences rates across the economy.\n\nWhen rates rise, existing bond prices usually fall, borrowing gets more expensive for companies and households, and safe savings become more attractive compared with riskier assets. When rates fall, the opposite tends to happen. The effects are general tendencies, not rules.',
  },
  {
    title: 'Asset Allocation',
    category: 'concept',
    tags: ['portfolio'],
    body: 'How your portfolio is divided among asset types such as shares, bonds, gold, cash and property.\n\nAllocation usually has a bigger effect on a portfolio\'s overall risk and behaviour than the choice of individual holdings. It should reflect your goals, time horizon and how much decline you can tolerate. Review it periodically, because market moves make allocations drift.',
  },
  {
    title: 'Liquidity',
    category: 'concept',
    tags: ['risk'],
    body: 'How quickly and cheaply an asset can be turned into cash at a fair price.\n\nCash and large listed shares are highly liquid. Property, private businesses and some bonds or small assets are less liquid: selling may take time or require a lower price. Money you might need soon belongs in liquid assets.',
  },
  {
    title: 'Volatility',
    category: 'concept',
    tags: ['risk'],
    body: 'How much and how quickly a price moves up and down.\n\nHigh volatility means larger swings in both directions. Volatility is not the same as permanent loss: a volatile asset can recover, while a steady-looking one can fail. But volatility tests your emotions, and selling during a swing can turn a temporary decline into a permanent loss.',
  },
  {
    title: 'Risk-Reward Ratio',
    category: 'concept',
    tags: ['risk'],
    body: 'A comparison of the potential loss of an investment with its potential gain.\n\nIf you could reasonably lose 10 and gain 30, the ratio is 1:3. Estimates are uncertain, so the value of the exercise is in thinking through both sides honestly before you invest, and in writing down your downside case next to your upside case.',
  },
  {
    title: 'Dollar-Cost Averaging (DCA)',
    category: 'strategy',
    tags: ['habits'],
    body: 'Investing a fixed amount at regular intervals regardless of price.\n\nYou buy more units when prices are low and fewer when prices are high, and you avoid trying to time the market. It does not guarantee a profit or prevent losses in a falling market, but it builds a consistent habit and reduces the regret of investing everything at a bad moment.',
  },
  {
    title: 'Compound Interest',
    category: 'principle',
    tags: ['growth'],
    body: 'Earning returns on previous returns, not just on the original amount.\n\nFuture value = present value × (1 + rate)^years. Over long periods, time does much of the work. The rule of 72 gives a quick estimate of doubling time: 72 ÷ annual rate. Compounding also works against you through fees, debt interest and inflation.',
  },
  {
    title: 'Intrinsic Value',
    category: 'concept',
    tags: ['valuation'],
    body: 'An estimate of what an asset is really worth based on the cash it can produce over its life, independent of its current market price.\n\nDifferent investors will estimate different intrinsic values because they make different assumptions. The idea is useful as a discipline: decide what something is worth to you before you look at what the market asks for it.',
  },
  {
    title: 'Margin of Safety',
    category: 'principle',
    tags: ['valuation', 'risk'],
    body: 'The difference between your estimate of an asset\'s value and the price you pay.\n\nBuying well below your estimate leaves room for errors in your analysis and for bad luck. The concept is widely associated with value investing. It is a way of admitting that your estimates could be wrong.',
  },
]
