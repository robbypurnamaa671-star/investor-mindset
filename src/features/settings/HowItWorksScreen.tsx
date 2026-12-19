import { Card, Page, Section } from '../../components/ui'

const ITEMS: [string, string][] = [
  ['Prices', 'Every price is one you entered. The current estimated price of an asset is used to value all units you hold; the label under it shows when you last updated it. Nothing is fetched from the internet.'],
  ['Average purchase price', 'Average cost method: cost basis ÷ quantity held. Cost basis is the total you paid for the units you still hold, purchase fees included. A sale does not change the average price of the remaining units.'],
  ['Buy and deposit', 'Add units. Their cost (quantity × price + fee) is added to the cost basis and counted as money put in. A deposit is a transfer in, such as adding cash to an account.'],
  ['Sell', 'Removes units and the matching share of cost basis (cost basis × units sold ÷ units held). Realized gain or loss = units × sale price − sale fee − that cost.'],
  ['Withdrawal', 'Moves units out at their average cost, such as taking cash out or transferring shares to another account. It is not a gain or loss. A withdrawal fee counts as an expense.'],
  ['Dividends and interest', 'Investment income, recorded gross. Tax or fees withheld are entered separately and counted as expenses.'],
  ['Fees', 'Fees on purchases are part of the cost basis; fees on sales reduce what you receive; other fees (custody, admin, platform) are standalone expenses. "All fees paid" adds every kind together.'],
  ['Adjustments', 'Change the number of units without money, for splits, bonus units or corrections. The cost basis stays the same, so the average price changes. If units reach zero, the remaining cost is written off as a realized loss.'],
  ['Unrealized vs realized', 'Unrealized = estimated value − cost basis of what you still hold (on paper). Realized = gains or losses locked in by sales. They are always shown separately.'],
  ['Net result and overall return', 'Net result = unrealized + realized + income − standalone fees. Overall return = net result ÷ money put in (buys and deposits). This is a simple return. It is not time-weighted or money-weighted, so it does not account for when money was added or taken out.'],
  ['Order of transactions', 'Transactions are applied by date, then in the order you recorded them. A change that would leave negative units on any date is refused, including deleting a purchase that a later sale depends on.'],
  ['Decimal precision', 'Amounts, prices and quantities are stored as exact decimals (up to 12 decimal places) and calculated with decimal arithmetic, so 0.1 + 0.2 is exactly 0.3. Display rounds to the currency (Rupiah without decimals, most others to 2).'],
  ['Currencies', 'Each asset keeps its own currency. Totals never mix currencies unless you enter a manual exchange rate in Settings, and converted totals say so.'],
  ['Snapshots', 'Once a day the app saves your totals per currency as a snapshot. Past snapshots are never re-priced, so the value chart shows what you knew at the time.'],
]

export default function HowItWorksScreen() {
  return (
    <Page title="How calculations work" back>
      <Section>
        <div className="space-y-2">
          {ITEMS.map(([t, b]) => (
            <Card key={t}>
              <h2 className="font-semibold">{t}</h2>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink/85">{b}</p>
            </Card>
          ))}
        </div>
      </Section>
    </Page>
  )
}
