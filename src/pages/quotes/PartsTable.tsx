import { money, num } from '../../lib/core/format'
import { lineValue, printRow, type Line, type Part, type Quote, type TaxLine } from '../../lib/quotes/quotes'

type Props = { lines: Part[]; priced?: undefined } | { lines: Line[]; priced: { quote: Quote; taxes: TaxLine[] } }

/** What one window is made of. With `priced` each part has its price and value; without it, quantities only. */
export default function PartsTable({ lines, priced }: Props) {
  return (
    <section className="sheet-parts">
      <h2>خامات الشباك الواحد</h2>
      <table>
        <thead>
          <tr>
            <th>م</th>
            <th>الكود</th>
            <th>الخامة</th>
            <th className="num">الكمية</th>
            {priced && (
              <>
                <th className="num">سعر الوحدة</th>
                <th className="num">القيمة</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={l.id}>
              <td>{i + 1}</td>
              <td>
                <span dir="ltr">{l.code}</span>
              </td>
              <td>
                {l.name}
                {l.color_name && ` - ${l.color_name}`}
              </td>
              <td className="num">
                {num(l.quantity)} {l.unit}
              </td>
              {priced && <PriceCells line={l as Line} {...priced} />}
            </tr>
          ))}
        </tbody>
        {priced && (
          <tfoot>
            <tr>
              <td colSpan={5}>إجمالي خامات الشباك</td>
              <td className="num">{money(printRow(priced.quote).unit)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </section>
  )
}

const PriceCells = ({ line, quote, taxes }: { line: Line; quote: Quote; taxes: TaxLine[] }) => (
  <>
    <td className="num">
      {money(line.price)}
      {line.price_includes_tax && ' (شامل ضريبة)'}
    </td>
    <td className="num">{money(lineValue(quote, line, taxes))}</td>
  </>
)
