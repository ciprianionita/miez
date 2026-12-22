export function downloadText(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  try {
    document.body.appendChild(link)
    link.click()
  } finally {
    link.remove()
    // Firefox/Safari pornesc descărcarea asincron; revocarea imediată ar anula-o.
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

export async function pickTextFile(accept: string): Promise<string | null> {
  const [file] = await pickFiles(accept)
  return file ? file.text() : null
}

// Promisiunea se rezolvă cu [] la anulare.
export function pickFiles(accept: string, multiple = false): Promise<File[]> {
  return new Promise(resolve => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.multiple = multiple
    input.hidden = true

    const done = (files: File[]) => {
      input.onchange = null
      input.oncancel = null
      input.remove()
      resolve(files)
    }
    input.onchange = () => done(Array.from(input.files ?? []))
    input.oncancel = () => done([])

    document.body.appendChild(input)
    input.click()
  })
}
