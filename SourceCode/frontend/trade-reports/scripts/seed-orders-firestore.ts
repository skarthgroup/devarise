/**
 * Uploads enriched per-order rows from local Excel copies to Firestore.
 *
 * Requires Firebase Admin credentials, e.g. set:
 *   set GOOGLE_APPLICATION_CREDENTIALS=C:\path\to\serviceAccount.json
 * then: pnpm run seed:firestore
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import admin from 'firebase-admin'
import { enrichedOrderToFirestoreData } from '../src/lib/orders/orderFirestorePayload.ts'
import { enrichFromBuffers, ORDER_DATA_FILES } from '../src/lib/orders/load.ts'
import type { OrderSource } from '../src/lib/orders/types.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')

function publicPath(webPath: string): string {
  return join(ROOT, 'public', webPath.replace(/^\//, ''))
}

function readWorkbookFile(webPath: string, source: OrderSource): { buf: ArrayBuffer; source: OrderSource } {
  const p = publicPath(webPath)
  const nodeBuf = readFileSync(p)
  const ab = nodeBuf.buffer.slice(nodeBuf.byteOffset, nodeBuf.byteOffset + nodeBuf.byteLength)
  return { buf: ab as ArrayBuffer, source }
}

const FIREBASE_PROJECT_ID = 'trade-reports-fbb23'

async function main(): Promise<void> {
  if (!admin.apps.length) {
    admin.initializeApp({
      projectId: process.env.GOOGLE_CLOUD_PROJECT ?? process.env.GCLOUD_PROJECT ?? FIREBASE_PROJECT_ID,
      credential: admin.credential.applicationDefault(),
    })
  }
  const db = admin.firestore()

  const loaded = [
    readWorkbookFile(ORDER_DATA_FILES.zerodha, 'zerodha'),
    readWorkbookFile(ORDER_DATA_FILES.dhan, 'dhan'),
  ]
  const orders = enrichFromBuffers(loaded)

  const BATCH = 450
  let batch = db.batch()
  let n = 0
  let total = 0

  for (const o of orders) {
    const ref = db.collection('orders').doc(o.id)
    batch.set(ref, enrichedOrderToFirestoreData(o))
    n++
    total++
    if (n >= BATCH) {
      await batch.commit()
      batch = db.batch()
      n = 0
      console.error(`Committed… ${total} docs`)
    }
  }
  if (n > 0) {
    await batch.commit()
  }
  console.error(`Done. Wrote ${total} order documents to Firestore.`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
