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

/** #### Parse Table: CSV rows by column name. The header must be exactly `columns`, in order. */
export function parseTable<Column extends string>(
  text: string,
  columns: readonly Column[],
): Table<Column> {
  const [header = [], ...rest] = parseCsv(text)
  if (header.map((name) => name.trim()).join() !== columns.join()) {
    return {rows: [], problems: [`columns must be ${columns.join(', ')}, in that order`]}
  }
  const problems: string[] = []
  const rows = rest.flatMap((cells, index) => {
    // Spreadsheet rows, counting the header, not lines of the file.
    const line = index + 2
    if (cells.every((cell) => !cell.trim())) return []
    if (cells.length !== columns.length) {
      problems.push(`row ${line} has ${cells.length} cell(s), not ${columns.length}`)
      return []
    }
    const entries = columns.map((column, i) => [column, cells[i].trim()])
    return [{line, cells: Object.fromEntries(entries) as Record<Column, string>}]
  })
  return {rows, problems}
}
