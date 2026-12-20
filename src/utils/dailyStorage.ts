import { defaultReport, type ReportData } from '../data/defaultReport';
import {
  defaultOutpatientReport,
  type OutpatientReportData,
  type ClinicItem,
} from '../data/outpatientReport';
import {
  defaultAfterHoursReport,
  type AfterHoursReportData,
} from '../data/afterHoursReport';
import {
  defaultInpatientReport,
  type InpatientReportData,
  type InpatientDepartment,
  calculateCurrentPatients,
} from '../data/inpatientReport';
import {
  defaultFreeTextSlides,
  type FreeTextSlideData,
} from '../data/freeTextReport';
import {
  defaultSoapSlides,
  type SoapSlideData,
} from '../data/soapReport';
import {
  defaultMonitoringReport,
  type MonitoringReportData,
} from '../data/monitoringReport';
import {
  defaultPatientCaseTableSlides,
  type PatientCaseTableSlideData,
} from '../data/patientCaseTableReport';
import { repairVietnameseText } from './repairText';

export type DailyGiaoBanBundle = {
  date: string; // Định dạng "YYYY-MM-DD"
  report: ReportData; // Slide 1
  outpatient: OutpatientReportData; // Slide 2
  afterHours: AfterHoursReportData; // Slide 3
  inpatient: InpatientReportData; // Slide 4
  freeTextSlides: FreeTextSlideData[]; // Slide 5..
  soapSlides: SoapSlideData[]; // Slide 6..
  monitoring: MonitoringReportData; // Slide 8
  patientCaseTableSlides: PatientCaseTableSlideData[]; // Slide 9
  updatedAt: string; // ISO string
};

const DATES_INDEX_KEY = 'giao-ban-dates-index-v1';
const ACTIVE_DATE_KEY = 'giao-ban-active-date-v1';

// Các key lưu trữ cũ để auto-migration
const LEGACY_STORAGE_KEYS = {
  report: 'giao-ban-slide-1-v1',
  outpatient: 'giao-ban-slide-2-v1',
  afterHours: 'giao-ban-slide-3-v1',
  inpatient: 'giao-ban-slide-4-v1',
  freeText: 'giao-ban-freetext-slides-v1',
  soap: 'giao-ban-soap-slides-v1',
  monitoring: 'giao-ban-monitoring-slides-v1',
  caseTable: 'giao-ban-patient-case-tables-v1',
};

export function toVietnamIsoString(date: Date = new Date()): string {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  const hh = String(vn.getUTCHours()).padStart(2, '0');
  const mm = String(vn.getUTCMinutes()).padStart(2, '0');
  const ss = String(vn.getUTCSeconds()).padStart(2, '0');
  const ms = String(vn.getUTCMilliseconds()).padStart(3, '0');
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}.${ms}+07:00`;
}

export function getTodayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr || !dateStr.includes('-')) return dateStr || '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function getSavedDateList(): string[] {
  try {
    const raw = localStorage.getItem(DATES_INDEX_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as string[];
    return Array.isArray(list) ? list.sort().reverse() : [];
  } catch {
    return [];
  }
}

export function saveSavedDateList(dates: string[]): void {
  try {
    const uniqueSorted = Array.from(new Set(dates)).sort().reverse();
    localStorage.setItem(DATES_INDEX_KEY, JSON.stringify(uniqueSorted));
  } catch {
    // ignore
  }
}

export function serializeBundleContent(
  bundle: Pick<
    DailyGiaoBanBundle,
    | 'date'
    | 'report'
    | 'outpatient'
    | 'afterHours'
    | 'inpatient'
    | 'freeTextSlides'
    | 'soapSlides'
    | 'monitoring'
    | 'patientCaseTableSlides'
  >,
): string {
  return JSON.stringify({
    date: bundle.date,
    report: bundle.report,
    outpatient: bundle.outpatient,
    afterHours: bundle.afterHours,
    inpatient: bundle.inpatient,
    freeTextSlides: bundle.freeTextSlides,
    soapSlides: bundle.soapSlides,
    monitoring: bundle.monitoring,
    patientCaseTableSlides: bundle.patientCaseTableSlides,
  });
}

export function getActiveDate(): string {
  try {
    const saved = localStorage.getItem(ACTIVE_DATE_KEY);
    if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) {
      return saved;
    }
    return getTodayString();
  } catch {
    return getTodayString();
  }
}

export function setActiveDate(dateStr: string): void {
  try {
    localStorage.setItem(ACTIVE_DATE_KEY, dateStr);
  } catch {
    // ignore
  }
}

export function getBundleStorageKey(dateStr: string): string {
  return `giao-ban-bundle-${dateStr}`;
}

/**
 * Kiểm tra và gom dữ liệu legacy (nếu có) thành bundle đầu tiên
 */
function tryMigrateLegacyData(targetDate: string): DailyGiaoBanBundle | null {
  try {
    const rawReport = localStorage.getItem(LEGACY_STORAGE_KEYS.report);
    const rawOutpatient = localStorage.getItem(LEGACY_STORAGE_KEYS.outpatient);
    const rawInpatient = localStorage.getItem(LEGACY_STORAGE_KEYS.inpatient);

    if (!rawReport && !rawOutpatient && !rawInpatient) {
      return null;
    }

    const report = rawReport ? JSON.parse(rawReport) : defaultReport;
    const outpatient = rawOutpatient ? JSON.parse(rawOutpatient) : defaultOutpatientReport;
    const rawAfter = localStorage.getItem(LEGACY_STORAGE_KEYS.afterHours);
    const afterHours = rawAfter ? JSON.parse(rawAfter) : defaultAfterHoursReport;
    const inpatient = rawInpatient ? JSON.parse(rawInpatient) : defaultInpatientReport;

    const rawFree = localStorage.getItem(LEGACY_STORAGE_KEYS.freeText);
    const freeTextSlides = rawFree ? JSON.parse(rawFree) : defaultFreeTextSlides;

    const rawSoap = localStorage.getItem(LEGACY_STORAGE_KEYS.soap);
    const soapSlides = rawSoap ? JSON.parse(rawSoap) : defaultSoapSlides;

    const rawMon = localStorage.getItem(LEGACY_STORAGE_KEYS.monitoring);
    const monitoring = rawMon ? JSON.parse(rawMon) : defaultMonitoringReport;

    const rawCase = localStorage.getItem(LEGACY_STORAGE_KEYS.caseTable);
    const patientCaseTableSlides = rawCase ? JSON.parse(rawCase) : defaultPatientCaseTableSlides;

    const bundleDate = targetDate || report.reportDate || getTodayString();

    const migratedBundle: DailyGiaoBanBundle = {
      date: bundleDate,
      report: {
        ...report,
        reportDate: bundleDate,
      },
      outpatient,
      afterHours,
      inpatient,
      freeTextSlides,
      soapSlides,
      monitoring,
      patientCaseTableSlides,
      updatedAt: toVietnamIsoString(),
    };

    saveDailyBundle(migratedBundle);
    return migratedBundle;
  } catch (err) {
    console.error('Lỗi khi migrate dữ liệu legacy:', err);
    return null;
  }
}

/**
 * Tạo một bundle mặc định trắng cho một ngày cụ thể (tự động kế thừa Cũ = Hiện có của ngày trước nếu có)
 */
export function createDefaultBundle(dateStr: string): DailyGiaoBanBundle {
  let initInpatient = defaultInpatientReport;
  const closestPrevDate = findClosestPreviousDate(dateStr, undefined, true);
  if (closestPrevDate) {
    try {
      const prevLoaded = loadDailyBundle(closestPrevDate);
      if (prevLoaded.bundle?.inpatient) {
        initInpatient = syncInpatientOldFromPrevious(
          defaultInpatientReport,
          prevLoaded.bundle.inpatient,
        );
      }
    } catch {
      // fallback to default
    }
  }

  return {
    date: dateStr,
    report: {
      ...defaultReport,
      reportDate: dateStr,
    },
    outpatient: defaultOutpatientReport,
    afterHours: defaultAfterHoursReport,
    inpatient: initInpatient,
    freeTextSlides: defaultFreeTextSlides,
    soapSlides: defaultSoapSlides,
    monitoring: defaultMonitoringReport,
    patientCaseTableSlides: defaultPatientCaseTableSlides,
    updatedAt: toVietnamIsoString(),
  };
}

export function ensureDefaultFreeTextSlides(bundle: DailyGiaoBanBundle): void {
  if (!bundle) return;
  if (!Array.isArray(bundle.freeTextSlides) || bundle.freeTextSlides.length === 0) {
    bundle.freeTextSlides = [...defaultFreeTextSlides];
    return;
  }

  const titlesLower = bundle.freeTextSlides.map((s) => (s.title || '').toLowerCase());

  // Kiểm tra slide 2: Chuyển viện ngoài giờ
  const hasNgoaiGio = titlesLower.some((t) => t.includes('ngoài giờ'));
  if (!hasNgoaiGio && defaultFreeTextSlides[1]) {
    bundle.freeTextSlides.push({
      ...defaultFreeTextSlides[1],
      id: `slide-freetext-ngoaigio-${Date.now()}`,
    });
  }

  // Kiểm tra slide 3: Chuyển viện nội trú
  const hasNoiTru = titlesLower.some((t) => t.includes('nội trú') && t.includes('chuyển viện'));
  if (!hasNoiTru && defaultFreeTextSlides[2]) {
    bundle.freeTextSlides.push({
      ...defaultFreeTextSlides[2],
      id: `slide-freetext-noitru-${Date.now()}`,
    });
  }
}

export function ensureOutpatientClinics(outpatient: OutpatientReportData): void {
  if (!outpatient) return;

  if (!outpatient.general) {
    outpatient.general = { ...defaultOutpatientReport.general };
  } else {
    if (outpatient.general.hepatitisB === undefined) {
      outpatient.general.hepatitisB = 0;
    }
    if (!Array.isArray(outpatient.general.customStats)) {
      outpatient.general.customStats = [];
    }
  }

  if (!Array.isArray(outpatient.specialtyClinics)) {
    outpatient.specialtyClinics = [...defaultOutpatientReport.specialtyClinics];
  }

  if (!Array.isArray(outpatient.internalClinics)) return;

  // Danh sách chuẩn thứ tự các phòng khám Nội theo yêu cầu
  const standardOrder = [
    { id: 'pk201', name: 'PK 201' },
    { id: 'pk202', name: 'PK 202' },
    { id: 'pk204', name: 'PK 204' },
    { id: 'pk205', name: 'PK 205' },
    { id: 'pk210', name: 'PK 210' },
    { id: 'pk307', name: 'PK 307' },
    { id: 'pk308', name: 'PK 308' },
    { id: 'pk309', name: 'PK 309' },
  ];

  const existingMap = new Map<string, ClinicItem>();
  for (const c of outpatient.internalClinics) {
    const key = (c.id || c.name).toLowerCase().replace(/\s+/g, '');
    existingMap.set(key, c);
  }

  const reordered: ClinicItem[] = standardOrder.map((std) => {
    const key = std.id.toLowerCase().replace(/\s+/g, '');
    const found = existingMap.get(key) || existingMap.get(std.name.toLowerCase().replace(/\s+/g, ''));
    if (found) {
      return {
        ...found,
        name: std.name, // Chuẩn hóa tên hiển thị đúng
      };
    }
    return {
      id: std.id,
      name: std.name,
      total: 0,
      admitted: 0,
    };
  });

  // Giữ lại các phòng khám phụ khác nếu có
  for (const c of outpatient.internalClinics) {
    const key = (c.id || c.name).toLowerCase().replace(/\s+/g, '');
    const isStandard = standardOrder.some(
      (s) =>
        s.id.toLowerCase().replace(/\s+/g, '') === key ||
        s.name.toLowerCase().replace(/\s+/g, '') === key,
    );
    if (!isStandard) {
      reordered.push(c);
    }
  }

  outpatient.internalClinics = reordered;
}

/**
 * Tải bundle của một ngày trực
 */
export function loadDailyBundle(dateStr: string): {
  bundle: DailyGiaoBanBundle;
  isExisting: boolean;
} {
  try {
    const key = getBundleStorageKey(dateStr);
    let raw = localStorage.getItem(key);

    if (raw) {
      if (raw.includes('\ufffd')) {
        raw = repairVietnameseText(raw);
        try {
          localStorage.setItem(key, raw);
        } catch {}
      }
      const parsed = JSON.parse(raw) as DailyGiaoBanBundle;
      ensureDefaultFreeTextSlides(parsed);
      ensureOutpatientClinics(parsed.outpatient);
      return { bundle: parsed, isExisting: true };
    }

    // Nếu chưa có bundle cho ngày này, thử migrate dữ liệu cũ nếu là ngày hôm nay
    const today = getTodayString();
    if (dateStr === today || getSavedDateList().length === 0) {
      const migrated = tryMigrateLegacyData(dateStr);
      if (migrated) {
        ensureOutpatientClinics(migrated.outpatient);
        return { bundle: migrated, isExisting: true };
      }
    }

    // Chưa có dữ liệu cho ngày này
    return {
      bundle: createDefaultBundle(dateStr),
      isExisting: false,
    };
  } catch (err) {
    console.error(`Lỗi khi load bundle ngày ${dateStr}:`, err);
    return {
      bundle: createDefaultBundle(dateStr),
      isExisting: false,
    };
  }
}

/**
 * Chỉ lưu bản sao vào bộ nhớ trình duyệt (LocalStorage), KHÔNG đẩy lên Server.
 * Dùng khi mới tải dữ liệu từ Server về để xem.
 */
export function cacheBundleLocally(bundle: DailyGiaoBanBundle): void {
  try {
    const key = getBundleStorageKey(bundle.date);
    localStorage.setItem(key, JSON.stringify(bundle));

    const dates = getSavedDateList();
    if (!dates.includes(bundle.date)) {
      dates.push(bundle.date);
      saveSavedDateList(dates);
    }
  } catch (err) {
    console.error(`Lỗi khi cache bundle ngày ${bundle.date}:`, err);
  }
}

/**
 * Lưu bundle của một ngày trực vào LocalStorage và đồng bộ ngầm lên Server
 */
export function saveDailyBundle(bundle: DailyGiaoBanBundle): void {
  try {
    const updatedBundle: DailyGiaoBanBundle = {
      ...bundle,
      updatedAt: toVietnamIsoString(),
    };

    cacheBundleLocally(updatedBundle);

    // Tự động đồng bộ ngầm lên Server lưu trữ chung
    apiSaveServerBundle(updatedBundle).catch((err) => {
      console.warn('Không thể kết nối máy chủ LAN để lưu, đã lưu tạm vào bộ nhớ máy:', err);
    });
  } catch (err) {
    console.error(`Lỗi khi lưu bundle ngày ${bundle.date}:`, err);
  }
}

/**
 * Lưu bundle đồng thời vào LocalStorage và Server, có kiểm tra xung đột (409 Conflict)
 */
export async function saveBundleBoth(
  bundle: DailyGiaoBanBundle,
  options?: { baseUpdatedAt?: string | null; force?: boolean },
): Promise<SaveServerResult> {
  const localCopy: DailyGiaoBanBundle = {
    ...bundle,
    updatedAt: toVietnamIsoString(),
  };
  cacheBundleLocally(localCopy);

  const serverRes = await apiSaveServerBundle(localCopy, options);
  if (serverRes.ok && serverRes.updatedAt) {
    cacheBundleLocally({
      ...localCopy,
      updatedAt: serverRes.updatedAt,
    });
  }
  return serverRes;
}

/**
 * Xóa báo cáo của một ngày
 */
export function deleteDailyBundle(dateStr: string): void {
  try {
    localStorage.removeItem(getBundleStorageKey(dateStr));
    const dates = getSavedDateList().filter((d) => d !== dateStr);
    localStorage.setItem(DATES_INDEX_KEY, JSON.stringify(dates));

    // Tự động xóa trên Server lưu trữ chung
    apiDeleteServerBundle(dateStr).catch((err) => {
      console.warn('Không thể kết nối máy chủ LAN để xóa:', err);
    });
  } catch (err) {
    console.error(`Lỗi khi xóa bundle ngày ${dateStr}:`, err);
  }
}

// ============================================================
// KẾT NỐI VÀ ĐỒNG BỘ MÁY CHỦ LƯU TRỮ CHUNG (SERVER LAN API)
// ============================================================

export async function apiCheckServer(): Promise<boolean> {
  try {
    const res = await fetch('/api/status');
    if (!res.ok) return false;
    const json = await res.json();
    return json?.ok === true;
  } catch {
    return false;
  }
}

export async function apiGetServerDates(): Promise<string[]> {
  try {
    const res = await fetch('/api/dates');
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json?.dates) ? json.dates : [];
  } catch {
    return [];
  }
}

export async function apiGetServerBundle(
  dateStr: string,
): Promise<{ bundle: DailyGiaoBanBundle | null; isExisting: boolean }> {
  try {
    const res = await fetch(`/api/bundle/${dateStr}`);
    if (!res.ok) return { bundle: null, isExisting: false };
    const json = await res.json();
    if (json?.bundle) {
      let bundleStr = JSON.stringify(json.bundle);
      if (bundleStr.includes('\ufffd')) {
        bundleStr = repairVietnameseText(bundleStr);
        json.bundle = JSON.parse(bundleStr);
      }
      ensureDefaultFreeTextSlides(json.bundle);
      ensureOutpatientClinics(json.bundle.outpatient);
    }
    return json;
  } catch {
    return { bundle: null, isExisting: false };
  }
}

export type SaveServerResult = {
  ok: boolean;
  conflict?: boolean;
  serverUpdatedAt?: string | null;
  updatedAt?: string;
  error?: string;
};

export async function apiSaveServerBundle(
  bundle: DailyGiaoBanBundle,
  options?: { baseUpdatedAt?: string | null; force?: boolean },
): Promise<SaveServerResult> {
  try {
    const res = await fetch('/api/bundle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bundle,
        baseUpdatedAt: options?.baseUpdatedAt,
        force: options?.force ?? false,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 409 || json?.conflict) {
      return {
        ok: false,
        conflict: true,
        serverUpdatedAt: json?.serverUpdatedAt ?? null,
        error: json?.error,
      };
    }
    if (!res.ok) {
      return { ok: false, error: json?.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      updatedAt: json?.updatedAt || bundle.updatedAt,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function apiDeleteServerBundle(dateStr: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/bundle/${dateStr}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Đồng bộ toàn bộ dữ liệu đang có trong LocalStorage của máy client lên Server
 * (Đảm bảo dữ liệu máy chủ cũ của bạn không bị mất khi chuyển sang lưu trên server)
 */
export async function apiSyncLocalToServer(): Promise<{ success: boolean; syncedCount: number } | null> {
  try {
    const localDates = getSavedDateList();
    if (localDates.length === 0) return null;

    const allData: Record<string, DailyGiaoBanBundle> = {};
    for (const d of localDates) {
      const raw = localStorage.getItem(getBundleStorageKey(d));
      if (raw) {
        try {
          allData[d] = JSON.parse(raw);
        } catch {}
      }
    }

    if (Object.keys(allData).length === 0) return null;

    const res = await fetch('/api/sync-legacy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allData, dates: localDates }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function apiImportServerBundles(
  bundles: Record<string, DailyGiaoBanBundle>,
): Promise<{ success: boolean; importedCount: number; dates?: string[] } | null> {
  try {
    const res = await fetch('/api/import-bundles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bundles }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Lấy dữ liệu nội trú ngày gần nhất trước targetDate, ưu tiên đọc từ Server LAN trước
 */
export async function fetchPreviousDayInpatientData(
  targetDate: string,
  knownDates?: string[],
): Promise<{ date: string; inpatient: InpatientReportData } | null> {
  const mergedDates = Array.from(
    new Set([...(knownDates || []), ...getSavedDateList()]),
  );
  const closest = findClosestPreviousDate(targetDate, mergedDates, true);
  if (!closest) return null;

  try {
    const serverRes = await apiGetServerBundle(closest);
    if (serverRes?.isExisting && serverRes.bundle?.inpatient) {
      cacheBundleLocally(serverRes.bundle);
      return {
        date: closest,
        inpatient: serverRes.bundle.inpatient,
      };
    }
  } catch {
    // fallback to local
  }

  const localLoaded = loadDailyBundle(closest);
  if (!localLoaded.isExisting || !localLoaded.bundle?.inpatient) return null;
  return {
    date: closest,
    inpatient: localLoaded.bundle.inpatient,
  };
}

/**
 * Kế thừa thông minh khi sao chép từ ngày cũ sang ngày mới:
 * - Slide 1: Đổi ngày sang targetDateStr
 * - Slide 2 (Ngoại trú): Reset lượt khám về 0
 * - Slide 3 (Khám ngoài giờ): Reset số liệu về 0
 * - Slide 4 (Nội trú): LẤY "HIỆN CÓ" CỦA NGÀY CŨ CHUYỂN THÀNH "CŨ" CỦA NGÀY MỚI!
 *   Vào / Ra / Chuyển / Tử vong reset về 0.
 * - Slide 5, 6, 8, 9: Kế thừa danh sách theo dõi & ca bệnh.
 */
export function cloneBundleToDate(
  sourceBundle: DailyGiaoBanBundle,
  targetDateStr: string,
): DailyGiaoBanBundle {
  const cloned: DailyGiaoBanBundle = JSON.parse(JSON.stringify(sourceBundle));

  cloned.date = targetDateStr;
  cloned.report.reportDate = targetDateStr;
  cloned.updatedAt = toVietnamIsoString();

  // 1. Reset ngoại trú
  cloned.outpatient.internalClinics = cloned.outpatient.internalClinics.map((c) => ({
    ...c,
    total: 0,
    admitted: 0,
  }));
  cloned.outpatient.specialtyClinics = cloned.outpatient.specialtyClinics.map((c) => ({
    ...c,
    total: 0,
    admitted: 0,
  }));
  if (Array.isArray(cloned.outpatient.general?.customStats)) {
    cloned.outpatient.general.customStats = cloned.outpatient.general.customStats.map((s) => ({
      ...s,
      value: 0,
    }));
  }

  // 2. Reset khám ngoài giờ
  cloned.afterHours = {
    totalExams: 0,
    admitted: 0,
    transferred: 0,
    prescriptions: 0,
    details: {
      digestiveAndUrinary: 0,
      respiratoryAndFever: 0,
      trauma: 0,
      obstetricsExam: 0,
      obstetricsAdmitted: 0,
      pediatricsExam: 0,
      pediatricsAdmitted: 0,
      otherExam: 0,
    },
  };

  // 3. Kế thừa nội trú: "Hiện có" hôm qua -> "Cũ" hôm nay
  cloned.inpatient.departments = cloned.inpatient.departments.map((dept) => {
    const currentPatients =
      (Number(dept.oldPatients) || 0) +
      (Number(dept.admitted) || 0) -
      (Number(dept.discharged) || 0) -
      (Number(dept.transferred) || 0) -
      (Number(dept.deceased) || 0);

    return {
      ...dept,
      oldPatients: currentPatients > 0 ? currentPatients : 0,
      admitted: 0,
      discharged: 0,
      transferred: 0,
      deceased: 0,
    };
  });

  return cloned;
}

/**
 * Tìm ngày có dữ liệu gần nhất trước một ngày cụ thể
 */
export function findClosestPreviousDate(
  targetDate: string,
  dateList?: string[],
  strictPastOnly = false,
): string | undefined {
  const savedDates = (dateList || getSavedDateList()).slice().sort().reverse();
  const pastDates = savedDates.filter((d) => d < targetDate);
  if (pastDates.length > 0) {
    return pastDates[0]; // Vì list đã được sắp xếp giảm dần nên phần tử đầu tiên là ngày gần nhất
  }
  if (strictPastOnly) return undefined;
  // Nếu không có ngày trước đó, lấy ngày bất kỳ gần nhất
  return savedDates[0];
}

/**
 * Lấy dữ liệu nội trú của ngày gần nhất trước ngày chỉ định
 */
export function getPreviousDayInpatientData(targetDate: string): {
  date: string;
  inpatient: InpatientReportData;
} | null {
  const closest = findClosestPreviousDate(targetDate, undefined, true);
  if (!closest) return null;
  const loaded = loadDailyBundle(closest);
  if (!loaded.bundle?.inpatient) return null;
  return {
    date: closest,
    inpatient: loaded.bundle.inpatient,
  };
}

/**
 * Đồng bộ cột "Cũ" của hôm nay từ cột "Hiện có" của ngày hôm trước
 */
export function syncInpatientOldFromPrevious(
  currentInpatient: InpatientReportData,
  previousInpatient: InpatientReportData,
): InpatientReportData {
  const prevMap = new Map<string, InpatientDepartment>();
  previousInpatient.departments.forEach((dept) => {
    const key = (dept.id || dept.name).trim().toLowerCase();
    prevMap.set(key, dept);
  });

  const updatedDepts = currentInpatient.departments.map((dept) => {
    const key = (dept.id || dept.name).trim().toLowerCase();
    const prev = prevMap.get(key);
    if (prev) {
      const cur = calculateCurrentPatients(prev);
      return {
        ...dept,
        oldPatients: Math.max(0, cur),
        // Kế thừa định mức giường thực kê nếu hôm nay chưa có
        actualBeds: dept.actualBeds || prev.actualBeds,
      };
    }
    return dept;
  });

  return {
    ...currentInpatient,
    departments: updatedDepts,
  };
}

/**
 * Kiểm tra trạng thái đồng bộ giữa số "Cũ" hôm nay và số "Hiện có" ngày trước
 */
export function checkInpatientSyncStatus(
  currentInpatient: InpatientReportData,
  previousInpatient: InpatientReportData,
): {
  isSynced: boolean;
  diffCount: number;
  expectedTotal: number;
  currentTotal: number;
} {
  const prevMap = new Map<string, InpatientDepartment>();
  let expectedTotal = 0;
  let currentTotal = 0;
  let diffCount = 0;

  previousInpatient.departments.forEach((dept) => {
    const key = (dept.id || dept.name).trim().toLowerCase();
    prevMap.set(key, dept);
    expectedTotal += calculateCurrentPatients(dept);
  });

  currentInpatient.departments.forEach((dept) => {
    currentTotal += Number(dept.oldPatients) || 0;
    const key = (dept.id || dept.name).trim().toLowerCase();
    const prev = prevMap.get(key);
    if (prev) {
      const expected = Math.max(0, calculateCurrentPatients(prev));
      const curOld = Number(dept.oldPatients) || 0;
      if (curOld !== expected) {
        diffCount += Math.abs(curOld - expected);
      }
    }
  });

  return {
    isSynced: diffCount === 0,
    diffCount,
    expectedTotal,
    currentTotal,
  };
}

/**
 * Tải file sao lưu JSON về máy tính
 */
export function downloadBackupFile(): void {
  const jsonStr = exportAllDataAsJson();
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `BaoCaoGiaoBan_Backup_${getTodayString()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Đọc file sao lưu JSON và nhập dữ liệu
 */
export async function importBackupFromFile(file: File): Promise<{
  success: boolean;
  message: string;
  importedCount: number;
  latestDate?: string;
  importedBundles?: Record<string, DailyGiaoBanBundle>;
}> {
  const text = await file.text();
  return importAllDataFromJson(text);
}

/**
 * Xuất toàn bộ dữ liệu ra chuỗi JSON để sao lưu file
 */
export function exportAllDataAsJson(): string {
  const savedDates = getSavedDateList();
  const allBundles: Record<string, DailyGiaoBanBundle> = {};

  savedDates.forEach((dateStr) => {
    const raw = localStorage.getItem(getBundleStorageKey(dateStr));
    if (raw) {
      try {
        allBundles[dateStr] = JSON.parse(raw);
      } catch {
        // ignore
      }
    }
  });

  const payload = {
    appName: 'giao-ban-web',
    appTitle: 'Báo cáo giao ban Bệnh viện Hùng Cường',
    exportVersion: '1.0',
    exportedAt: toVietnamIsoString(),
    dates: savedDates,
    bundles: allBundles,
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Nhập dữ liệu từ file sao lưu JSON
 */
export function importAllDataFromJson(jsonStr: string): {
  success: boolean;
  message: string;
  importedCount: number;
  latestDate?: string;
  importedBundles?: Record<string, DailyGiaoBanBundle>;
} {
  try {
    const normalizedText = jsonStr.includes('\ufffd') ? repairVietnameseText(jsonStr) : jsonStr;
    const data = JSON.parse(normalizedText);
    if (!data || !data.bundles || typeof data.bundles !== 'object') {
      return {
        success: false,
        message: 'Tệp sao lưu không đúng định dạng của Báo cáo giao ban!',
        importedCount: 0,
      };
    }

    const bundleEntries = Object.entries(data.bundles) as [string, DailyGiaoBanBundle][];
    let count = 0;
    const allDates = new Set<string>(getSavedDateList());
    const importedBundles: Record<string, DailyGiaoBanBundle> = {};

    bundleEntries.forEach(([dateStr, bundle]) => {
      if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && bundle && bundle.report) {
        ensureDefaultFreeTextSlides(bundle);
        ensureOutpatientClinics(bundle.outpatient);
        localStorage.setItem(getBundleStorageKey(dateStr), JSON.stringify(bundle));
        importedBundles[dateStr] = bundle;
        allDates.add(dateStr);
        count++;
      }
    });

    const sortedDates = Array.from(allDates).sort().reverse();
    localStorage.setItem(DATES_INDEX_KEY, JSON.stringify(sortedDates));

    const latestDate = sortedDates[0] || getTodayString();
    setActiveDate(latestDate);

    return {
      success: true,
      message: `Đã khôi phục thành công ${count} ngày báo cáo giao ban!`,
      importedCount: count,
      latestDate,
      importedBundles,
    };
  } catch (err) {
    return {
      success: false,
      message: `Lỗi đọc tệp sao lưu: ${err instanceof Error ? err.message : String(err)}`,
      importedCount: 0,
    };
  }
}
