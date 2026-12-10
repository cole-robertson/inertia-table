import { Table, type TableResource, type TranslationsMap } from "inertia-table-react"
import { useState } from "react"
import { DemoLayout } from "@/layouts/DemoLayout"
import type { DemoUser } from "@/types"

const LOCALES: Record<
  string,
  { label: string; dir: "ltr" | "rtl"; strings: TranslationsMap }
> = {
  en: {
    label: "English (LTR)",
    dir: "ltr",
    strings: {},
  },
  nl: {
    label: "Nederlands (LTR)",
    dir: "ltr",
    strings: {
      search_placeholder: "Zoeken...",
      filters: "Filters",
      columns: "Kolommen",
      actions: "Acties",
      reset: "Herstellen",
      reset_filters: "Filters wissen",
      rows_per_page: "Rijen per pagina",
      showing_results: ":from tot :to van :total resultaten",
      page_of: "Pagina :current van :last",
      selected_rows_of_total: ":count van :total rijen geselecteerd",
      select_all_rows: "Selecteer alle :total rijen",
      clear_selection: "Selectie wissen",
      clause_in: "is een van",
      clause_contains: "bevat",
      yes: "Ja",
      no: "Nee",
    },
  },
  es: {
    label: "Español (LTR)",
    dir: "ltr",
    strings: {
      search_placeholder: "Buscar...",
      filters: "Filtros",
      columns: "Columnas",
      actions: "Acciones",
      reset: "Restablecer",
      reset_filters: "Limpiar filtros",
      rows_per_page: "Filas por página",
      showing_results: "Mostrando :from a :to de :total resultados",
      page_of: "Página :current de :last",
      selected_rows_of_total: ":count de :total filas seleccionadas",
      select_all_rows: "Seleccionar las :total filas",
      clear_selection: "Limpiar selección",
      clause_in: "es cualquiera de",
      clause_contains: "contiene",
      yes: "Sí",
      no: "No",
    },
  },
  ar: {
    label: "العربية (RTL)",
    dir: "rtl",
    strings: {
      search_placeholder: "بحث...",
      filters: "تصفية",
      columns: "الأعمدة",
      actions: "إجراءات",
      reset: "إعادة تعيين",
      reset_filters: "مسح الفلاتر",
      rows_per_page: "صفوف لكل صفحة",
      showing_results: "عرض :from إلى :to من أصل :total نتيجة",
      page_of: "صفحة :current من :last",
      selected_rows_of_total: "تم تحديد :count من :total صف",
      select_all_rows: "تحديد الكل (:total)",
      clear_selection: "إلغاء التحديد",
      clause_in: "أحد القيم",
      clause_contains: "يحتوي على",
      yes: "نعم",
      no: "لا",
    },
  },
}

export default function Translations({ users }: { users: TableResource<DemoUser> }) {
  const [locale, setLocale] = useState<string>("nl")
  const active = LOCALES[locale] ?? LOCALES.en!

  return (
    <DemoLayout
      title="Translations & RTL Support"
      description="Override any built-in copy globally via setTranslations(...) or per-table via the translations prop, with logical CSS properties for automatic RTL mirroring."
      badges={["i18n Placeholders", "Logical CSS RTL"]}
      code={{
        react: `import { Table, setTranslations } from "inertia-table-react"

setTranslations({
  showing_results: ":from tot :to van :total resultaten",
  selected_rows: ({ count }) => \`\${count} rijen geselecteerd\`,
})

<div dir="rtl">
  <Table resource={users} translations={arabicStrings} />
</div>`,
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-zinc-500">Language:</span>
        {Object.entries(LOCALES).map(([key, cfg]) => (
          <button
            key={key}
            type="button"
            onClick={() => setLocale(key)}
            className={`it-btn it-btn-sm ${locale === key ? "it-btn-primary" : ""}`}
          >
            {cfg.label}
          </button>
        ))}
      </div>

      <div dir={active.dir}>
        <Table resource={users} translations={active.strings} />
      </div>
    </DemoLayout>
  )
}
