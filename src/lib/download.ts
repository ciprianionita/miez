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

export function pickTextFile(accept: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.hidden = true

    const cleanup = () => {
      input.onchange = null
      input.oncancel = null
      input.remove()
    }
    input.onchange = () => {
      const file = input.files?.[0]
      cleanup()
      if (!file) {
        resolve(null)
        return
      }
      void file.text().then(resolve, reject)
    }
    input.oncancel = () => {
      cleanup()
      resolve(null)
    }

    document.body.appendChild(input)
    input.click()
  })
}
