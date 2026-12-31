/** A Markdown file's text, as Vite gives it to a test (`core/autoTag/docs.test.ts`). */
declare module '*.md?raw' {
  const text: string
  export default text
}
