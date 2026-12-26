import PageHead from '../../components/PageHead'
import { LIST_TITLE, type ListName } from '../../lib/lists/lists'
import WasteSettings from './WasteSettings'
import Variables from './Variables'
import CompanyDetails from './CompanyDetails'
import CompanySettings from './CompanySettings'
import ListEditor from './ListEditor'
import ShareSettings from './ShareSettings'
import TaxEditor from './TaxEditor'

const LISTS = Object.keys(LIST_TITLE) as ListName[]

/** The simple lists a factory edits: material types, item categories and units. */
export default function Settings() {
  return (
    <div className="page-stack">
      <PageHead
        title="الإعدادات"
        note="القوائم دي بتتختار منها في القطاعات والأصناف والموديلات. تضيف وتعدّل وتمسح براحتك، واللي اتستخدم بيتوقف بدل ما يتمسح."
      />
      <CompanyDetails />
      <CompanySettings />
      <WasteSettings />
      <ShareSettings />
      <TaxEditor />
      <Variables />
      {LISTS.map((l) => (
        <ListEditor key={l} list={l} />
      ))}
    </div>
  )
}
