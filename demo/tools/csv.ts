/**
 * #### CSV
 * Just enough of RFC 4180 for the taxonomies: quoted cells may hold commas, doubled quotes and
 * line breaks. A byte-order mark and CRLF line ends are read too, since spreadsheets write them.
 */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const endCell = () => {
    row.push(cell)
    cell = ''
  }
  const endRow = () => {
    endCell()
    rows.push(row)
    row = []
  }
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (quoted) {
      if (ch !== '"') cell += ch
      else if (source[i + 1] === '"') {
        cell += '"'
        i += 1
      } else quoted = false
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === ',') endCell()
    else if (ch === '\n') endRow()
    else if (ch !== '\r') cell += ch
  }
  if (quoted) throw new Error('a quoted cell never closes')
  if (cell !== '' || row.length > 0) endRow()
  return rows
}

const quote = (cell: string) => (/[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)

export const toCsv = (rows: readonly (readonly string[])[]): string =>
  rows.map((row) => row.map(quote).join(',') + '\n').join('')

export type Table<Column extends string> = {
  rows: {line: number; cells: Record<Column, string>}[]
  problems: string[]
}

/**
 * #### Parse Table
 * CSV rows by column name. The header must be `columns`, in order, then any of `optional`, in
 * order. An optional column the file leaves out reads as blank.
 */
export function parseTable<Column extends string, Optional extends string = never>(
  text: string,
  columns: readonly Column[],
  optional: readonly Optional[] = [],
): Table<Column | Optional> {
  const [header = [], ...rest] = parseCsv(text)
  const names = header.map((name) => name.trim())
  const present = [...columns, ...optional.filter((column) => names.includes(column))]
  if (names.join() !== present.join()) {
    const then = optional.length > 0 ? `, then optionally ${optional.join(', ')}` : ''
    return {rows: [], problems: [`columns must be ${columns.join(', ')}${then}, in that order`]}
  }
  const problems: string[] = []
  const rows = rest.flatMap((cells, index) => {
    // Spreadsheet rows, counting the header, not lines of the file.
    const line = index + 2
    if (cells.every((cell) => !cell.trim())) return []
    if (cells.length !== present.length) {
      problems.push(`row ${line} has ${cells.length} cell(s), not ${present.length}`)
      return []
    }
    const entries = [...columns, ...optional].map((column) => {
      const at = present.indexOf(column)
      return [column, at < 0 ? '' : cells[at].trim()]
    })
    return [{line, cells: Object.fromEntries(entries) as Record<Column | Optional, string>}]
  })
  return {rows, problems}
}
