// Veri kaynaklarını .cache/kaynak altına indirir ve özetlerini doğrular.
import { readSource, SOURCES } from './lib/sources.mjs'

await Promise.all(
  Object.keys(SOURCES).map(async (name) => {
    await readSource(name)
    console.log(`${name}: doğru`)
  }),
)
