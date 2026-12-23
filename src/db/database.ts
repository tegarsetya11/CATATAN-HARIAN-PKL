import Dexie, { type Table } from 'dexie'
import {
  DEVICE_OBJECTS,
  JOB_TYPES,
  type ActivityItem,
  type DailyReport,
  type DeviceObject,
} from '../types/report'
import { generateUuid, isValidDateString, isValidTimeString } from '../utils/formatters'

class PKLDatabase extends Dexie {
  reports!: Table<DailyReport, number>

  constructor() {
    super('PKLDailyReportDB')
    this.version(1).stores({
      reports: '++id, uuid, date, createdAt, updatedAt',
    })
  }
}

export const db = new PKLDatabase()

export async function createReport(
  data: Omit<DailyReport, 'id' | 'uuid' | 'createdAt' | 'updatedAt'> & { uuid?: string }
): Promise<number> {
  const now = Date.now()
  const record: DailyReport = {
    uuid: data.uuid || generateUuid(),
    date: data.date,
    arrivalTime: data.arrivalTime,
    departureTime: data.departureTime,
    activities: data.activities,
    createdAt: now,
    updatedAt: now,
  }
  return db.reports.add(record)
}

export async function updateReport(
  id: number,
  data: Pick<DailyReport, 'date' | 'arrivalTime' | 'departureTime' | 'activities'>
): Promise<number> {
  return db.reports.update(id, {
    ...data,
    updatedAt: Date.now(),
  })
}

export async function deleteReport(id: number): Promise<void> {
  await db.reports.delete(id)
}

export async function getAllReports(): Promise<DailyReport[]> {
  return db.reports.orderBy('date').reverse().toArray()
}

export interface BackupFileSchema {
  app: 'PKL Daily Report'
  version: number
  exportedAt: string
  records: DailyReport[]
}

export async function exportDatabaseJson(): Promise<string> {
  const records = await db.reports.toArray()
  const payload: BackupFileSchema = {
    app: 'PKL Daily Report',
    version: 1,
    exportedAt: new Date().toISOString(),
    records,
  }
  return JSON.stringify(payload, null, 2)
}

function isValidActivity(item: unknown): item is ActivityItem {
  if (!item || typeof item !== 'object') return false
  const act = item as Record<string, unknown>
  if (typeof act.id !== 'string' || !act.id) return false
  if (typeof act.jobType !== 'string' || !JOB_TYPES.includes(act.jobType as ActivityItem['jobType'])) {
    return false
  }
  if (typeof act.locationName !== 'string' || !act.locationName.trim()) return false
  if (act.jobType === 'Membersihkan') {
    if (typeof act.cleanedObject !== 'string' || !act.cleanedObject.trim()) return false
  } else {
    const selectedObjects = act.deviceObject
    if (typeof selectedObjects === 'string') {
      if (!DEVICE_OBJECTS.includes(selectedObjects as DeviceObject)) return false
    } else if (
      !Array.isArray(selectedObjects) ||
      selectedObjects.length === 0 ||
      !selectedObjects.every(
        (item) => typeof item === 'string' && DEVICE_OBJECTS.includes(item as DeviceObject)
      )
    ) {
      return false
    }
  }
  return true
}

export interface BackupValidationResult {
  valid: boolean
  error?: string
  records: DailyReport[]
  duplicateCount: number
}

export async function validateBackupJson(rawText: string): Promise<BackupValidationResult> {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return { valid: false, error: 'File bukan format JSON yang valid.', records: [], duplicateCount: 0 }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Struktur file backup tidak dikenali.', records: [], duplicateCount: 0 }
  }

  const obj = parsed as Record<string, unknown>
  if (obj.app !== 'PKL Daily Report' || !Array.isArray(obj.records)) {
    return {
      valid: false,
      error: 'File bukan backup resmi aplikasi PKL Daily Report.',
      records: [],
      duplicateCount: 0,
    }
  }

  const validRecords: DailyReport[] = []
  for (const item of obj.records) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Terdapat data catatan yang rusak.', records: [], duplicateCount: 0 }
    }
    const rec = item as Record<string, unknown>
    if (
      typeof rec.date !== 'string' ||
      !isValidDateString(rec.date) ||
      typeof rec.arrivalTime !== 'string' ||
      !isValidTimeString(rec.arrivalTime) ||
      (typeof rec.departureTime !== 'string' ||
        (rec.departureTime !== '' && !isValidTimeString(rec.departureTime))) ||
      !Array.isArray(rec.activities) ||
      rec.activities.length === 0 ||
      !rec.activities.every(isValidActivity)
    ) {
      return {
        valid: false,
        error: 'Validasi gagal: terdapat tanggal, jam, atau kegiatan yang tidak valid.',
        records: [],
        duplicateCount: 0,
      }
    }

    validRecords.push({
      uuid: typeof rec.uuid === 'string' && rec.uuid ? rec.uuid : generateUuid(),
      date: rec.date,
      arrivalTime: rec.arrivalTime,
      departureTime: rec.departureTime,
      activities: rec.activities,
      createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : Date.now(),
      updatedAt: typeof rec.updatedAt === 'number' ? rec.updatedAt : Date.now(),
    })
  }

  if (validRecords.length === 0) {
    return { valid: false, error: 'File backup tidak memiliki catatan.', records: [], duplicateCount: 0 }
  }

  const existing = await db.reports.toArray()
  const existingUuids = new Set(existing.map((r) => r.uuid))
  const existingKeys = new Set(existing.map((r) => `${r.date}|${r.arrivalTime}|${r.activities.length}`))

  let duplicateCount = 0
  for (const rec of validRecords) {
    if (existingUuids.has(rec.uuid) || existingKeys.has(`${rec.date}|${rec.arrivalTime}|${rec.activities.length}`)) {
      duplicateCount++
    }
  }

  return {
    valid: true,
    records: validRecords,
    duplicateCount,
  }
}

export async function restoreBackupRecords(
  records: DailyReport[],
  mode: 'skip-duplicates' | 'import-all'
): Promise<{ imported: number; skipped: number }> {
  const existing = await db.reports.toArray()
  const existingUuids = new Set(existing.map((r) => r.uuid))
  const existingKeys = new Set(existing.map((r) => `${r.date}|${r.arrivalTime}|${r.activities.length}`))

  let imported = 0
  let skipped = 0

  for (const rec of records) {
    const isDup =
      existingUuids.has(rec.uuid) ||
      existingKeys.has(`${rec.date}|${rec.arrivalTime}|${rec.activities.length}`)

    if (isDup && mode === 'skip-duplicates') {
      skipped++
      continue
    }

    await db.reports.add({
      uuid: isDup ? generateUuid() : rec.uuid,
      date: rec.date,
      arrivalTime: rec.arrivalTime,
      departureTime: rec.departureTime,
      activities: rec.activities,
      createdAt: rec.createdAt,
      updatedAt: Date.now(),
    })
    imported++
  }

  return { imported, skipped }
}
