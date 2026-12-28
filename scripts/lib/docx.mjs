import { inflateRawSync } from 'node:zlib'

/** ZIP içindeki tek dosyayı açar (docx bir ZIP dosyasıdır). */
export function unzipEntry(zip, wanted) {
  let end = zip.length - 22
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) throw new Error('Bu bir .docx dosyası değil.')
  let at = zip.readUInt32LE(end + 16)
  for (let n = zip.readUInt16LE(end + 10); n > 0; n--) {
    const [method, size] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20)]
    const [nameLen, extraLen, commentLen] = [28, 30, 32].map((o) => zip.readUInt16LE(at + o))
    const name = zip.toString('utf8', at + 46, at + 46 + nameLen)
    if (name === wanted) {
      const local = zip.readUInt32LE(at + 42)
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
      const data = zip.subarray(start, start + size)
      if (method === 0) return data
      if (method === 8) return inflateRawSync(data)
      throw new Error(`Desteklenmeyen sıkıştırma: ${method}`)
    }
    at += 46 + nameLen + extraLen + commentLen
  }
  throw new Error(`Dosyada ${wanted} yok; bu bir Word belgesi değil.`)
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decode = (s) =>
  s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e) =>
    e[0] === '#'
      ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      : ENTITIES[e] ?? all,
  )

/**
 * Word belgesinin gövde metni; paragraf ve satır sonları "\n".
 * Silinmiş (değişiklik izleme) metin ve metin kutularının yinelenen eski
 * sürüm kopyası alınmaz. symbols: yazı tipine bağlı simge sayısı.
 */
export function docxText(buffer) {
  return bodyText(unzipEntry(buffer, 'word/document.xml').toString('utf8'))
}

export function bodyText(source) {
  const xml = source
    .replace(/<mc:Fallback[\s>][\s\S]*?<\/mc:Fallback>/g, '')
    .replace(/<w:(del|moveFrom)(?=[\s>])(?:[^>]*[^>/])?>[\s\S]*?<\/w:\1>/g, '')
  let text = ''
  let symbols = 0
  for (const [, body, tag] of xml.matchAll(
    /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<(w:tab|w:br|w:cr|\/w:p|w:sym)(?=[\s/>])/g,
  )) {
    if (body !== undefined) text += decode(body)
    else if (tag === 'w:sym') {
      symbols++
      text += ' '
    } else text += tag === '/w:p' || tag === 'w:br' || tag === 'w:cr' ? '\n' : ' '
  }
  return { text, symbols }
}
