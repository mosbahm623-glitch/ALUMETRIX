import { money, num } from '../../lib/core/format'
import { lineValue, printRow, type Line, type Quote, type TaxLine } from '../../lib/quotes/quotes'

/** What one window is made of, with its quantities and prices. Only for the factory's own copy, never the customer's. */
export default function PartsTable({ quote, lines, taxes }: { quote: Quote; lines: Line[]; taxes: TaxLine[] }) {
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
            <th className="num">سعر الوحدة</th>
            <th className="num">القيمة</th>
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
              <td className="num">
                {money(l.price)}
                {l.price_includes_tax && ' (شامل ضريبة)'}
              </td>
              <td className="num">{money(lineValue(quote, l, taxes))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={5}>إجمالي خامات الشباك</td>
            <td className="num">{money(printRow(quote).unit)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  )
}
