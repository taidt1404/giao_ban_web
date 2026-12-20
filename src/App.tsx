import { useEffect, useState, useCallback, useRef } from 'react';
import {
  FileText,
  Printer,
  Save,
  RotateCcw,
  Maximize2,
  Minimize2,
  FileDown,
  PanelRightClose,
  PanelRightOpen,
  Loader2,
  PlusCircle,
  Stethoscope,
  TableProperties,
  Lock,
} from 'lucide-react';
import PastDateWarningBanner from './components/PastDateWarningBanner';
import EditorPanel from './components/EditorPanel';
import EditorPanel2 from './components/EditorPanel2';
import EditorPanel3 from './components/EditorPanel3';
import EditorPanel4 from './components/EditorPanel4';
import EditorPanelFreeText from './components/EditorPanelFreeText';
import EditorPanelSoap from './components/EditorPanelSoap';
import EditorPanelMonitoring from './components/EditorPanelMonitoring';
import EditorPanelPatientCaseTable from './components/EditorPanelPatientCaseTable';
import SlidePreview from './components/SlidePreview';
import Slide2Preview from './components/Slide2Preview';
import Slide3Preview from './components/Slide3Preview';
import Slide4Preview from './components/Slide4Preview';
import FreeTextSlidePreview from './components/FreeTextSlidePreview';
import SoapSlidePreview from './components/SoapSlidePreview';
import MonitoringSlidePreview from './components/MonitoringSlidePreview';
import PatientCaseTableSlidePreview from './components/PatientCaseTableSlidePreview';
import WordExportButton from './components/WordExportButton';
import { defaultReport, type ReportData } from './data/defaultReport';
import {
  defaultOutpatientReport,
  type OutpatientReportData,
} from './data/outpatientReport';
import {
  defaultAfterHoursReport,
  type AfterHoursReportData,
} from './data/afterHoursReport';
import {
  defaultInpatientReport,
  type InpatientReportData,
} from './data/inpatientReport';
import {
  defaultFreeTextSlides,
  type FreeTextSlideData,
} from './data/freeTextReport';
import {
  defaultSoapSlides,
  type SoapSlideData,
} from './data/soapReport';
import {
  defaultMonitoringReport,
  type MonitoringReportData,
} from './data/monitoringReport';
import {
  defaultPatientCaseTableSlides,
  type PatientCaseTableSlideData,
} from './data/patientCaseTableReport';

import {
  DailyGiaoBanBundle,
  getActiveDate,
  setActiveDate,
  getSavedDateList,
  saveSavedDateList,
  loadDailyBundle,
  cacheBundleLocally,
  saveBundleBoth,
  serializeBundleContent,
  createDefaultBundle,
  cloneBundleToDate,
  findClosestPreviousDate,
  exportAllDataAsJson,
  downloadBackupFile,
  importBackupFromFile,
  importAllDataFromJson,
  formatDisplayDate,
  apiCheckServer,
  apiGetServerDates,
  apiGetServerBundle,
  apiSyncLocalToServer,
  apiImportServerBundles,
  fetchPreviousDayInpatientData,
  syncInpatientOldFromPrevious,
  ensureOutpatientClinics,
  getTodayString,
  toVietnamIsoString,
} from './utils/dailyStorage';
import DateSelectorBar from './components/DateSelectorBar';
import UninitializedDateModal from './components/UninitializedDateModal';
import SaveConflictModal from './components/SaveConflictModal';

// Nạp sẵn dữ liệu của ngày đang hoạt động (hỗ trợ auto-migration ngày đầu tiên)
const initialLoad = loadDailyBundle(getActiveDate());
ensureOutpatientClinics(initialLoad.bundle.outpatient);
const initialBundle = initialLoad.bundle;

export default function App() {
  const [currentDate, setCurrentDate] = useState<string>(initialBundle.date);
  const [isDateLocked, setIsDateLocked] = useState<boolean>(
    () => initialBundle.date < getTodayString(),
  );
  const isPastDate = currentDate < getTodayString();
  const [savedDates, setSavedDates] = useState<string[]>(getSavedDateList);
  const [uninitModal, setUninitModal] = useState<{
    isOpen: boolean;
    targetDate: string;
    closestDate?: string;
  } | null>(null);
  const [conflictModal, setConflictModal] = useState<{
    isOpen: boolean;
    targetDate: string;
    serverUpdatedAt: string | null;
    pendingBundle: DailyGiaoBanBundle;
  } | null>(null);

  const [report, setReport] = useState<ReportData>(initialBundle.report);
  const [outpatient, setOutpatient] = useState<OutpatientReportData>(initialBundle.outpatient);
  const [afterHours, setAfterHours] = useState<AfterHoursReportData>(initialBundle.afterHours);
  const [inpatient, setInpatient] = useState<InpatientReportData>(initialBundle.inpatient);
  const [freeTextSlides, setFreeTextSlides] = useState<FreeTextSlideData[]>(initialBundle.freeTextSlides);
  const [soapSlides, setSoapSlides] = useState<SoapSlideData[]>(initialBundle.soapSlides);
  const [monitoring, setMonitoring] = useState<MonitoringReportData>(initialBundle.monitoring);
  const [patientCaseTableSlides, setPatientCaseTableSlides] = useState<PatientCaseTableSlideData[]>(
    initialBundle.patientCaseTableSlides,
  );

  const totalSlideCount =
    4 + freeTextSlides.length + soapSlides.length + 1 + patientCaseTableSlides.length;

  // Mặc định khi vào trang mở Slide 1 (Thông tin kíp trực)
  const [activeSlide, setActiveSlide] = useState<number>(1);

  const [savedAt, setSavedAt] = useState<string>(
    initialLoad.isExisting
      ? `Bản lưu ngày ${formatDisplayDate(initialBundle.date)}`
      : `Ngày mới (${formatDisplayDate(initialBundle.date)}) - Chưa lưu`,
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isEditorCollapsed, setIsEditorCollapsed] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const applyBundleToStates = useCallback((bundle: DailyGiaoBanBundle) => {
    ensureOutpatientClinics(bundle.outpatient);
    setReport(bundle.report);
    setOutpatient(bundle.outpatient);
    setAfterHours(bundle.afterHours);
    setInpatient(bundle.inpatient);
    setFreeTextSlides(bundle.freeTextSlides);
    setSoapSlides(bundle.soapSlides);
    setMonitoring(bundle.monitoring);
    setPatientCaseTableSlides(bundle.patientCaseTableSlides);
  }, []);

  const getCurrentBundle = useCallback((): DailyGiaoBanBundle => {
    return {
      date: currentDate,
      report,
      outpatient,
      afterHours,
      inpatient,
      freeTextSlides,
      soapSlides,
      monitoring,
      patientCaseTableSlides,
      updatedAt: toVietnamIsoString(),
    };
  }, [
    currentDate,
    report,
    outpatient,
    afterHours,
    inpatient,
    freeTextSlides,
    soapSlides,
    monitoring,
    patientCaseTableSlides,
  ]);

  useEffect(() => {
    setSavedDates(getSavedDateList());
  }, []);

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const enterPresentation = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      setIsFullscreen(true);
    } catch {
      setIsFullscreen(true);
    }
  }, []);

  const exitPresentation = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
    setIsFullscreen(false);
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'F5') {
        e.preventDefault();
        if (isFullscreen) {
          exitPresentation();
        } else {
          enterPresentation();
        }
      } else if (e.key === 'Escape' && isFullscreen) {
        exitPresentation();
      } else if (isFullscreen) {
        if (
          e.key === 'ArrowRight' ||
          e.key === 'ArrowDown' ||
          e.key === 'PageDown' ||
          e.key === ' ' ||
          e.key === 'Enter'
        ) {
          setActiveSlide((prev) => (prev < totalSlideCount ? prev + 1 : 1));
        } else if (
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowUp' ||
          e.key === 'PageUp' ||
          e.key === 'Backspace'
        ) {
          setActiveSlide((prev) => (prev > 1 ? prev - 1 : totalSlideCount));
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen, totalSlideCount, enterPresentation, exitPresentation]);

  // Điều hướng chuyển slide bằng chuột khi đang trình chiếu: Chuột trái = Next, Chuột phải = Lùi
  useEffect(() => {
    if (!isFullscreen) return;

    function handleMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      // Bỏ qua nếu click vào nút thoát trình chiếu
      if (target.closest('.exit-presentation-btn')) {
        return;
      }
      // Bỏ qua nếu click lên thanh cuộn (ngoài slide) để còn kéo cuộn đọc tiếp
      if (!target.closest('.slide-wrap')) {
        return;
      }

      if (e.button === 0) {
        // Chuột trái: Chuyển tiếp (Next slide)
        setActiveSlide((prev) => (prev < totalSlideCount ? prev + 1 : 1));
      } else if (e.button === 2) {
        // Chuột phải: Lùi lại (Previous slide)
        e.preventDefault();
        setActiveSlide((prev) => (prev > 1 ? prev - 1 : totalSlideCount));
      }
    }

    function handleContextMenu(e: MouseEvent) {
      // Chặn hiển thị menu ngữ cảnh chuột phải của trình duyệt khi đang trình chiếu
      e.preventDefault();
    }

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [isFullscreen, totalSlideCount]);

  const [isServerMode, setIsServerMode] = useState<boolean>(false);
  const [previousDayInpatient, setPreviousDayInpatient] = useState<{
    date: string;
    inpatient: InpatientReportData;
  } | null>(null);

  // Theo dõi phiên bản dữ liệu đã tải từ máy chủ và snapshot cuối để biết người dùng có thực sự sửa hay không
  const lastLoadedUpdatedAtRef = useRef<string | null>(
    initialLoad.isExisting ? initialBundle.updatedAt || null : null,
  );
  const lastSavedSnapshotRef = useRef<string>(serializeBundleContent(initialBundle));
  const currentDateRef = useRef<string>(currentDate);
  currentDateRef.current = currentDate;

  const markSyncedState = useCallback(
    (bundle: DailyGiaoBanBundle, updatedAtOverride?: string | null) => {
      lastLoadedUpdatedAtRef.current =
        updatedAtOverride !== undefined ? updatedAtOverride : bundle.updatedAt || null;
      lastSavedSnapshotRef.current = serializeBundleContent(bundle);
    },
    [],
  );

  const hasUnsavedChanges = useCallback(() => {
    return serializeBundleContent(getCurrentBundle()) !== lastSavedSnapshotRef.current;
  }, [getCurrentBundle]);

  const mergeDateIntoList = useCallback((dateStr: string) => {
    setSavedDates((prev) => {
      const merged = Array.from(new Set([...prev, ...getSavedDateList(), dateStr]))
        .sort()
        .reverse();
      return merged;
    });
  }, []);

  // Lưu lên cả máy chủ và local có kiểm tra xung đột (409 Conflict)
  const saveWithConflictCheck = useCallback(
    async (
      bundle: DailyGiaoBanBundle,
      options?: {
        baseUpdatedAt?: string | null;
        force?: boolean;
        statusPrefix?: string;
      },
    ): Promise<boolean> => {
      const baseUpdatedAt =
        options?.baseUpdatedAt !== undefined
          ? options.baseUpdatedAt
          : lastLoadedUpdatedAtRef.current;

      const res = await saveBundleBoth(bundle, {
        baseUpdatedAt,
        force: options?.force,
      });

      if (res.conflict) {
        setConflictModal({
          isOpen: true,
          targetDate: bundle.date,
          serverUpdatedAt: res.serverUpdatedAt ?? null,
          pendingBundle: bundle,
        });
        return false;
      }

      if (res.ok) {
        markSyncedState(bundle, res.updatedAt || bundle.updatedAt);
        mergeDateIntoList(bundle.date);
        const now = new Date();
        const timeStr = now.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setSavedAt(
          options?.statusPrefix ||
            `Đã lưu máy chủ ${timeStr} (${formatDisplayDate(bundle.date)})`,
        );
        return true;
      }

      // Ngoại tuyến / không kết nối được máy chủ -> đã được cacheBundleLocally lưu tạm
      mergeDateIntoList(bundle.date);
      setSavedAt(`Đã lưu cục bộ (chưa kết nối máy chủ) - ${formatDisplayDate(bundle.date)}`);
      return true;
    },
    [markSyncedState, mergeDateIntoList],
  );

  // Đồng bộ dữ liệu nội trú ngày trước đó từ Server LAN (cho Slide 4 đối soát Cũ vs. Hiện có)
  useEffect(() => {
    let active = true;
    fetchPreviousDayInpatientData(currentDate, savedDates).then((prevData) => {
      if (active) {
        setPreviousDayInpatient(prevData);
      }
    });
    return () => {
      active = false;
    };
  }, [currentDate, savedDates]);

  // Đồng bộ với máy chủ lưu trữ tập trung khi khởi động (chạy 1 lần khi mở trang)
  useEffect(() => {
    let isMounted = true;
    let serverReady = false;

    async function refreshActiveFromServerIfNewer() {
      if (!serverReady || !isMounted || document.hidden) return;
      const activeDate = currentDateRef.current;

      // Nếu tab để qua nửa đêm và chưa chỉnh sửa gì -> tự bật khóa bảo vệ ngày cũ
      if (activeDate < getTodayString() && !hasUnsavedChanges()) {
        setIsDateLocked(true);
      }

      const serverRes = await apiGetServerBundle(activeDate);
      if (!isMounted || currentDateRef.current !== activeDate) return;

      if (serverRes?.isExisting && serverRes.bundle) {
        const serverTime = serverRes.bundle.updatedAt
          ? new Date(serverRes.bundle.updatedAt).getTime()
          : 0;
        const baseTime = lastLoadedUpdatedAtRef.current
          ? new Date(lastLoadedUpdatedAtRef.current).getTime()
          : 0;

        if (serverTime > baseTime) {
          if (!hasUnsavedChanges()) {
            applyBundleToStates(serverRes.bundle);
            cacheBundleLocally(serverRes.bundle);
            markSyncedState(serverRes.bundle);
            const nowStr = new Date().toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });
            setSavedAt(
              `Đã cập nhật bản mới từ máy chủ (${nowStr}) - ${formatDisplayDate(activeDate)}`,
            );
          } else {
            setSavedAt(
              `⚠️ Máy khác vừa lưu bản mới (${formatDisplayDate(activeDate)}) — bấm Lưu để xử lý`,
            );
          }
        }
      }
    }

    async function initServer() {
      const isAvailable = await apiCheckServer();
      if (!isAvailable || !isMounted) return;
      serverReady = true;
      setIsServerMode(true);

      // Bước 1: Chỉ bổ sung lên Server các ngày CHƯA TỒN TẠI trên Server (tuyệt đối không ghi đè)
      await apiSyncLocalToServer();

      // Bước 2: Lấy danh sách ngày chuẩn nhất từ Server
      const serverDates = await apiGetServerDates();
      if (serverDates && serverDates.length > 0 && isMounted) {
        setSavedDates(serverDates);
        saveSavedDateList(serverDates);
      }

      // Bước 3: Tải bản chuẩn của ngày đang mở từ Server (CHỈ cache cục bộ, KHÔNG đẩy ngược lên Server)
      const activeDateAtStart = currentDateRef.current;
      const serverBundleRes = await apiGetServerBundle(activeDateAtStart);
      if (!isMounted || currentDateRef.current !== activeDateAtStart) return;

      if (serverBundleRes && serverBundleRes.isExisting && serverBundleRes.bundle) {
        if (!hasUnsavedChanges()) {
          applyBundleToStates(serverBundleRes.bundle);
          cacheBundleLocally(serverBundleRes.bundle);
          markSyncedState(serverBundleRes.bundle);
          setSavedAt(`Máy chủ LAN - Bản lưu ngày ${formatDisplayDate(activeDateAtStart)}`);
        }
      } else {
        lastLoadedUpdatedAtRef.current = null;
      }
    }

    initServer();

    function handleVisibilityChange() {
      if (!document.hidden && serverReady) {
        apiGetServerDates().then((dates) => {
          if (dates && dates.length > 0 && isMounted) {
            setSavedDates(dates);
            saveSavedDateList(dates);
          }
        });
        refreshActiveFromServerIfNewer();
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Định kỳ 20s cập nhật danh sách ngày từ máy chủ nếu các khoa phòng khác có thêm ngày mới
    const interval = setInterval(async () => {
      if (!document.hidden && serverReady) {
        const dates = await apiGetServerDates();
        if (dates && dates.length > 0 && isMounted) {
          setSavedDates(dates);
          saveSavedDateList(dates);
        }
      }
    }, 20000);

    return () => {
      isMounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(interval);
    };
  }, [applyBundleToStates, hasUnsavedChanges, markSyncedState]);

  async function handleSave() {
    if (isSaving) return;
    if (isDateLocked) {
      alert(
        'Báo cáo của ngày cũ đang ở chế độ khóa bảo vệ.\n\nVui lòng bấm "Mở khóa chỉnh sửa" ở thanh cảnh báo phía trên trước khi lưu!',
      );
      return;
    }
    try {
      setIsSaving(true);
      const bundle = getCurrentBundle();
      await saveWithConflictCheck(bundle);
    } finally {
      setIsSaving(false);
    }
  }

  // Xử lý chọn ngày từ DateSelectorBar
  const handleSelectDate = useCallback(
    async (newDateStr: string) => {
      // Chỉ tự động lưu trước khi chuyển nếu ngày đang mở KHÔNG bị khóa, KHÔNG phải ngày cũ theo thời gian thực, VÀ thực sự có chỉnh sửa
      const isCurrentPast = currentDate < getTodayString();
      if (!isDateLocked && !isCurrentPast && hasUnsavedChanges()) {
        const currentBundle = getCurrentBundle();
        const savedOk = await saveWithConflictCheck(currentBundle);
        if (!savedOk) {
          // Đang có xung đột dữ liệu -> giữ lại ở ngày hiện tại để người dùng xử lý hộp thoại
          return;
        }
      }

      // Đặt lại trạng thái khóa cho ngày mới
      const newIsPast = newDateStr < getTodayString();
      setIsDateLocked(newIsPast);

      // 1. Ưu tiên tải dữ liệu từ Máy chủ LAN trước (CHỈ hiển thị & cache, KHÔNG ghi đè ngược lên Server)
      let loadedBundle: DailyGiaoBanBundle | null = null;
      let isExisting = false;
      let loadedFromServer = false;

      try {
        const serverRes = await apiGetServerBundle(newDateStr);
        if (serverRes && serverRes.isExisting && serverRes.bundle) {
          loadedBundle = serverRes.bundle;
          isExisting = true;
          loadedFromServer = true;
        }
      } catch {
        // fallback to local
      }

      // 2. Nếu server chưa có, fallback tìm trong LocalStorage
      if (!isExisting) {
        const localLoaded = loadDailyBundle(newDateStr);
        loadedBundle = localLoaded.bundle;
        isExisting = localLoaded.isExisting;
      }

      if (isExisting && loadedBundle) {
        applyBundleToStates(loadedBundle);
        cacheBundleLocally(loadedBundle);
        markSyncedState(loadedBundle, loadedFromServer ? loadedBundle.updatedAt || null : null);
        setCurrentDate(newDateStr);
        setActiveDate(newDateStr);
        mergeDateIntoList(newDateStr);
        setSavedAt(
          `${loadedFromServer ? 'Máy chủ LAN - ' : ''}Bản lưu ngày ${formatDisplayDate(newDateStr)}`,
        );
      } else {
        // Ngày chưa từng tạo -> mở modal hỏi người dùng
        const dates = savedDates.length > 0 ? savedDates : getSavedDateList();
        const closest = findClosestPreviousDate(newDateStr, dates);
        setUninitModal({
          isOpen: true,
          targetDate: newDateStr,
          closestDate: closest,
        });
      }
    },
    [
      currentDate,
      isDateLocked,
      savedDates,
      hasUnsavedChanges,
      getCurrentBundle,
      saveWithConflictCheck,
      applyBundleToStates,
      markSyncedState,
      mergeDateIntoList,
    ],
  );

  // Modal: Xác nhận sao chép từ ngày cũ (lấy nguồn chuẩn từ Server trước)
  const handleConfirmClone = useCallback(
    async (sourceDate: string) => {
      if (!uninitModal) return;
      const targetDate = uninitModal.targetDate;

      let sourceBundle: DailyGiaoBanBundle | null = null;
      try {
        const serverSource = await apiGetServerBundle(sourceDate);
        if (serverSource?.isExisting && serverSource.bundle) {
          sourceBundle = serverSource.bundle;
        }
      } catch {
        // fallback to local
      }
      if (!sourceBundle) {
        sourceBundle = loadDailyBundle(sourceDate).bundle;
      }

      const cloned = cloneBundleToDate(sourceBundle, targetDate);
      applyBundleToStates(cloned);
      setCurrentDate(targetDate);
      setActiveDate(targetDate);
      setIsDateLocked(targetDate < getTodayString());
      setUninitModal(null);

      await saveWithConflictCheck(cloned, {
        baseUpdatedAt: null,
        statusPrefix: `Đã kế thừa từ ngày ${formatDisplayDate(sourceDate)}`,
      });
    },
    [uninitModal, applyBundleToStates, saveWithConflictCheck],
  );

  // Modal: Tạo ngày mới trắng / mặc định (tự kế thừa số Cũ từ Server ngày trước nếu có)
  const handleConfirmDefault = useCallback(async () => {
    if (!uninitModal) return;
    const targetDate = uninitModal.targetDate;
    const defaultBundle = createDefaultBundle(targetDate);

    const prevData = await fetchPreviousDayInpatientData(targetDate, savedDates);
    if (prevData?.inpatient) {
      defaultBundle.inpatient = syncInpatientOldFromPrevious(
        defaultBundle.inpatient,
        prevData.inpatient,
      );
    }

    applyBundleToStates(defaultBundle);
    setCurrentDate(targetDate);
    setActiveDate(targetDate);
    setIsDateLocked(targetDate < getTodayString());
    setUninitModal(null);

    await saveWithConflictCheck(defaultBundle, {
      baseUpdatedAt: null,
      statusPrefix: `Ngày mới (${formatDisplayDate(targetDate)}) - Mặc định`,
    });
  }, [uninitModal, savedDates, applyBundleToStates, saveWithConflictCheck]);

  // Sao chép nhanh ngày hiện tại sang một ngày cụ thể
  const handleCloneCurrentToDate = useCallback(
    async (targetDate: string) => {
      const currentBundle = getCurrentBundle();
      const isCurrentPast = currentDate < getTodayString();
      if (!isDateLocked && !isCurrentPast && hasUnsavedChanges()) {
        const savedOk = await saveWithConflictCheck(currentBundle);
        if (!savedOk) return;
      }

      const cloned = cloneBundleToDate(currentBundle, targetDate);
      applyBundleToStates(cloned);
      setCurrentDate(targetDate);
      setActiveDate(targetDate);
      setIsDateLocked(targetDate < getTodayString());

      await saveWithConflictCheck(cloned, {
        baseUpdatedAt: null,
        statusPrefix: `Đã sao chép sang ngày ${formatDisplayDate(targetDate)}`,
      });
    },
    [
      currentDate,
      isDateLocked,
      hasUnsavedChanges,
      getCurrentBundle,
      applyBundleToStates,
      saveWithConflictCheck,
    ],
  );

  // Sao lưu toàn bộ JSON
  const handleExportBackup = useCallback(() => {
    if (!isDateLocked && currentDate >= getTodayString() && hasUnsavedChanges()) {
      cacheBundleLocally(getCurrentBundle());
    }
    downloadBackupFile();
  }, [isDateLocked, currentDate, hasUnsavedChanges, getCurrentBundle]);

  // Nhập dữ liệu sao lưu JSON (hỗ trợ đẩy lên Server LAN nếu đang kết nối máy chủ)
  const handleImportBackup = useCallback(
    async (file: File) => {
      try {
        const result = await importBackupFromFile(file);
        if (result.success) {
          let syncedToServer = false;
          if (result.importedBundles && Object.keys(result.importedBundles).length > 0) {
            const serverOn = isServerMode || (await apiCheckServer());
            if (serverOn) {
              const confirmPush = window.confirm(
                `Đã đọc thành công ${result.importedCount} ngày từ tệp sao lưu.\n\nBạn có muốn ĐỒNG BỘ LÊN MÁY CHỦ LAN luôn không?\n(Bản cũ trên máy chủ sẽ được sao lưu tự động trước khi cập nhật)`,
              );
              if (confirmPush) {
                const pushRes = await apiImportServerBundles(result.importedBundles);
                if (pushRes?.success) {
                  syncedToServer = true;
                  if (pushRes.dates) {
                    setSavedDates(pushRes.dates);
                    saveSavedDateList(pushRes.dates);
                  }
                } else {
                  alert('Không thể đẩy dữ liệu lên máy chủ LAN, dữ liệu tạm thời chỉ lưu ở máy này.');
                }
              }
            }
          }

          const reloaded = loadDailyBundle(currentDate);
          applyBundleToStates(reloaded.bundle);
          markSyncedState(reloaded.bundle, syncedToServer ? reloaded.bundle.updatedAt || null : null);
          if (!syncedToServer) {
            setSavedDates(getSavedDateList());
          }
          setSavedAt(
            syncedToServer
              ? `Đã khôi phục & đồng bộ máy chủ (${result.importedCount} ngày)`
              : `Đã nhập dữ liệu cục bộ (${result.importedCount} ngày)`,
          );
          if (!syncedToServer) {
            alert(result.message);
          } else {
            alert(`Đã khôi phục và đồng bộ lên máy chủ LAN thành công ${result.importedCount} ngày!`);
          }
        } else {
          alert(result.message);
        }
      } catch (err) {
        console.error(err);
        alert('Tệp dữ liệu sao lưu không đúng định dạng!');
      }
    },
    [currentDate, isServerMode, applyBundleToStates, markSyncedState],
  );

  // Xử lý hộp thoại xung đột dữ liệu
  const handleConflictLoadServer = useCallback(async () => {
    if (!conflictModal) return;
    const targetDate = conflictModal.targetDate;
    const serverRes = await apiGetServerBundle(targetDate);
    if (serverRes?.isExisting && serverRes.bundle) {
      applyBundleToStates(serverRes.bundle);
      cacheBundleLocally(serverRes.bundle);
      markSyncedState(serverRes.bundle);
      setSavedAt(`Đã tải bản mới nhất từ máy chủ (${formatDisplayDate(targetDate)})`);
      setConflictModal(null);
    } else {
      alert('Không thể tải dữ liệu mới từ máy chủ. Vui lòng thử lại!');
    }
  }, [conflictModal, applyBundleToStates, markSyncedState]);

  const handleConflictForceOverwrite = useCallback(async () => {
    if (!conflictModal) return;
    const pending = conflictModal.pendingBundle;
    setConflictModal(null);
    await saveWithConflictCheck(pending, { force: true });
  }, [conflictModal, saveWithConflictCheck]);

  function handleReset() {
    if (isDateLocked) {
      alert(
        'Báo cáo của ngày cũ đang ở chế độ khóa bảo vệ.\n\nVui lòng bấm "Mở khóa chỉnh sửa" ở thanh cảnh báo phía trên nếu bạn muốn khôi phục mẫu!',
      );
      return;
    }
    if (window.confirm('Bạn có chắc muốn khôi phục về dữ liệu mẫu mặc định của trang này?')) {
      if (activeSlide === 1) {
        setReport({ ...defaultReport, reportDate: currentDate });
      } else if (activeSlide === 2) {
        setOutpatient(defaultOutpatientReport);
      } else if (activeSlide === 3) {
        setAfterHours(defaultAfterHoursReport);
      } else if (activeSlide === 4) {
        setInpatient(defaultInpatientReport);
      } else if (activeSlide >= 5 && activeSlide < 5 + freeTextSlides.length) {
        const freeIndex = activeSlide - 5;
        if (freeIndex >= defaultFreeTextSlides.length) {
          alert('Slide văn bản thêm mới không có mẫu mặc định riêng.');
          return;
        }
        const list = [...freeTextSlides];
        list[freeIndex] = defaultFreeTextSlides[freeIndex];
        setFreeTextSlides(list);
      } else if (activeSlide < 5 + freeTextSlides.length + soapSlides.length) {
        const soapIndex = activeSlide - 5 - freeTextSlides.length;
        if (soapIndex >= defaultSoapSlides.length) {
          alert('Slide ca bệnh SOAP thêm mới không có mẫu mặc định riêng.');
          return;
        }
        const list = [...soapSlides];
        list[soapIndex] = defaultSoapSlides[soapIndex];
        setSoapSlides(list);
      } else if (activeSlide === 5 + freeTextSlides.length + soapSlides.length) {
        setMonitoring(defaultMonitoringReport);
      } else {
        const caseIndex = activeSlide - (6 + freeTextSlides.length + soapSlides.length);
        if (caseIndex >= defaultPatientCaseTableSlides.length) {
          alert('Slide bảng ca bệnh thêm mới không có mẫu mặc định riêng.');
          return;
        }
        const list = [...patientCaseTableSlides];
        list[caseIndex] = defaultPatientCaseTableSlides[caseIndex];
        setPatientCaseTableSlides(list);
      }
      setSavedAt(`Đã khôi phục mẫu Slide ${activeSlide}`);
    }
  }

  // Thêm Slide văn bản tự do
  function handleAddFreeTextSlide() {
    const newSlideNumber = 5 + freeTextSlides.length;
    const newSlide: FreeTextSlideData = {
      id: `slide-freetext-${Date.now()}`,
      title: `V. TIÊU ĐỀ NỘI DUNG SLIDE ${newSlideNumber}`,
      items: [
        {
          id: `item-${Date.now()}-1`,
          content: '',
        },
      ],
    };
    setFreeTextSlides([...freeTextSlides, newSlide]);
    setActiveSlide(newSlideNumber);
  }

  // Xóa Slide văn bản tự do
  function handleDeleteFreeTextSlide(freeIndex: number) {
    if (window.confirm('Bạn có chắc muốn xóa slide văn bản này?')) {
      const nextList = freeTextSlides.filter((_, i) => i !== freeIndex);
      setFreeTextSlides(nextList);
      setActiveSlide((prev) => (prev > 1 ? prev - 1 : 1));
    }
  }

  function handleUpdateFreeTextSlide(freeIndex: number, nextData: FreeTextSlideData) {
    const list = [...freeTextSlides];
    list[freeIndex] = nextData;
    setFreeTextSlides(list);
  }

  // Thêm Slide ca bệnh SOAP mới
  function handleAddSoapSlide() {
    const newSoapNumber = soapSlides.length + 1;
    const newSoap: SoapSlideData = {
      id: `soap-slide-${Date.now()}`,
      patientHeader: `${newSoapNumber}, TÊN BỆNH NHÂN   ... tuổi`,
      rows: [
        {
          id: `row-${Date.now()}-1`,
          timeText: '22/08/2026\n20:00',
          progression: '',
          orders: '',
        },
      ],
    };
    const nextSoap = [...soapSlides, newSoap];
    setSoapSlides(nextSoap);
    setActiveSlide(4 + freeTextSlides.length + nextSoap.length);
  }

  // Xóa Slide ca bệnh SOAP
  function handleDeleteSoapSlide(soapIndex: number) {
    if (window.confirm('Bạn có chắc muốn xóa slide ca bệnh này?')) {
      const nextSoap = soapSlides.filter((_, i) => i !== soapIndex);
      setSoapSlides(nextSoap);
      setActiveSlide((prev) => (prev > 1 ? prev - 1 : 1));
    }
  }

  function handleUpdateSoapSlide(soapIndex: number, nextData: SoapSlideData) {
    const list = [...soapSlides];
    list[soapIndex] = nextData;
    setSoapSlides(list);
  }

  // Thêm Slide ca bệnh dạng bảng 6 cột
  function handleAddCaseTableSlide() {
    const newSlide: PatientCaseTableSlideData = {
      id: `case-table-${Date.now()}`,
      title: 'IX. BỆNH NHÂN NGOẠI TRÚ / KHÁM BỆNH ĐẶC BIỆT',
      rows: [
        {
          id: `row-${Date.now()}-1`,
          stt: '1',
          patientInfo: 'HỌ VÀ TÊN ... TUỔI\nĐịa chỉ: ...\n...H...',
          reasonAndExam: 'LDK: ...\n- Khám: ...',
          subclinical: 'CLS: ...',
          diagnosis: 'CĐ: ...',
          treatment: 'Xử trí: ...',
        },
      ],
    };
    const nextList = [...patientCaseTableSlides, newSlide];
    setPatientCaseTableSlides(nextList);
    setActiveSlide(5 + freeTextSlides.length + soapSlides.length + nextList.length);
  }

  // Xóa Slide ca bệnh dạng bảng
  function handleDeleteCaseTableSlide(index: number) {
    if (window.confirm('Bạn có chắc muốn xóa slide ca bệnh dạng bảng này?')) {
      const nextList = patientCaseTableSlides.filter((_, i) => i !== index);
      setPatientCaseTableSlides(nextList);
      setActiveSlide((prev) => (prev > 1 ? prev - 1 : 1));
    }
  }

  function handleUpdateCaseTableSlide(index: number, nextData: PatientCaseTableSlideData) {
    const list = [...patientCaseTableSlides];
    list[index] = nextData;
    setPatientCaseTableSlides(list);
  }

  async function handleExportWord(continuous: boolean = true) {
    try {
      setIsExporting(true);
      const { downloadGiaoBanWord } = await import('./utils/exportWord');
      await downloadGiaoBanWord(
        report,
        outpatient,
        afterHours,
        inpatient,
        freeTextSlides,
        soapSlides,
        monitoring,
        patientCaseTableSlides,
        { continuous },
      );
    } catch (err) {
      console.error('Lỗi xuất file Word:', err);
      alert('Có lỗi xảy ra khi tạo file Word. Vui lòng thử lại!');
    } finally {
      setIsExporting(false);
    }
  }

  // Phân loại slide hiện tại
  const isFreeTextSlide = activeSlide >= 5 && activeSlide < 5 + freeTextSlides.length;
  const freeTextIndex = isFreeTextSlide ? activeSlide - 5 : 0;
  const currentFreeSlide = isFreeTextSlide ? freeTextSlides[freeTextIndex] : null;

  const isSoapSlide =
    activeSlide >= 5 + freeTextSlides.length &&
    activeSlide < 5 + freeTextSlides.length + soapSlides.length;
  const soapIndex = isSoapSlide ? activeSlide - 5 - freeTextSlides.length : 0;
  const currentSoapSlide = isSoapSlide ? soapSlides[soapIndex] : null;

  const isMonitoringSlide = activeSlide === 5 + freeTextSlides.length + soapSlides.length;

  const isCaseTableSlide = activeSlide > 5 + freeTextSlides.length + soapSlides.length;
  const caseTableIndex = isCaseTableSlide
    ? activeSlide - (6 + freeTextSlides.length + soapSlides.length)
    : 0;
  const currentCaseTableSlide = isCaseTableSlide
    ? patientCaseTableSlides[caseTableIndex]
    : null;

  function getToolbarTitle(): string {
    if (activeSlide === 1) return 'Slide 1 — Thông tin trực';
    if (activeSlide === 2) return 'Slide 2 — Tình hình người bệnh ngoại trú';
    if (activeSlide === 3) return 'Slide 3 — Khám ngoài giờ';
    if (activeSlide === 4) return 'Slide 4 — Tình hình người bệnh nội trú';
    if (isFreeTextSlide) return `Slide ${activeSlide} — ${currentFreeSlide?.title || 'Văn bản tự do'}`;
    if (isSoapSlide) return `Slide ${activeSlide} — Ca bệnh: ${currentSoapSlide?.patientHeader || 'SOAP'}`;
    if (isMonitoringSlide) return `Slide ${activeSlide} — ${monitoring.title || 'Bệnh nhân theo dõi'}`;
    if (isCaseTableSlide) return `Slide ${activeSlide} — ${currentCaseTableSlide?.title || 'Bệnh nhân khám / xử trí'}`;
    return `Slide ${activeSlide}`;
  }

  return (
    <div className={`app-shell ${isFullscreen ? 'presentation-mode' : ''}`}>
      {/* Nút nổi thoát chế độ trình chiếu */}
      {isFullscreen && (
        <button
          type="button"
          className="exit-presentation-btn"
          onClick={exitPresentation}
          title="Thoát trình chiếu (Esc) • Chuột trái: Tới slide • Chuột phải: Lùi slide"
        >
          <Minimize2 size={16} />
          <span>Thoát trình chiếu (Trang {activeSlide}/{totalSlideCount})</span>
          <kbd>Esc</kbd>
        </button>
      )}

      <header className="topbar">
        <div className="brand-block">
          <div className="brand-icon">
            <FileText size={20} />
          </div>
          <div>
            <div className="brand-title">Báo cáo giao ban</div>
            <div className="brand-subtitle">Bệnh viện đa khoa Hùng Cường</div>
          </div>
        </div>

        <DateSelectorBar
          currentDate={currentDate}
          savedDates={savedDates}
          onSelectDate={handleSelectDate}
          onCloneCurrentToDate={handleCloneCurrentToDate}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
        />

        <div className="top-actions">
          <span className="save-status">{savedAt}</span>
          <button
            className="secondary-button presentation-btn"
            onClick={enterPresentation}
            title="Bật chế độ trình chiếu toàn màn hình (F5)"
          >
            <Maximize2 size={16} />
            Trình chiếu (F5)
          </button>
          <WordExportButton
            onExport={handleExportWord}
            isExporting={isExporting}
            totalSlideCount={totalSlideCount}
          />
          <button
            className="secondary-button"
            onClick={handleReset}
            disabled={isDateLocked}
            title={
              isDateLocked
                ? 'Báo cáo ngày cũ đang khóa, hãy mở khóa nếu muốn khôi phục mẫu'
                : 'Khôi phục về dữ liệu mẫu'
            }
          >
            <RotateCcw size={16} />
            Khôi phục mẫu
          </button>
          <button
            className="primary-button"
            onClick={handleSave}
            disabled={isDateLocked || isSaving}
            title={
              isDateLocked
                ? 'Báo cáo ngày cũ đang khóa, hãy bấm Mở khóa ở trên để lưu'
                : 'Lưu báo cáo vào máy chủ'
            }
          >
            {isSaving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            {isSaving ? 'Đang lưu...' : 'Lưu báo cáo'}
          </button>
        </div>
      </header>

      {isPastDate && (
        <PastDateWarningBanner
          currentDate={currentDate}
          isLocked={isDateLocked}
          onUnlock={() => setIsDateLocked(false)}
          onLock={() => setIsDateLocked(true)}
        />
      )}

      <main className={`workspace ${isEditorCollapsed ? 'editor-collapsed' : ''}`}>
        <aside className="slide-sidebar">
          <div className="sidebar-heading">
            <span>TRANG</span>
            <strong>{activeSlide} / {totalSlideCount}</strong>
          </div>

          {/* Slide 1 */}
          <button
            className={`thumbnail ${activeSlide === 1 ? 'active' : ''}`}
            type="button"
            onClick={() => setActiveSlide(1)}
            title="Slide 1: Thông tin trực"
          >
            <div className="thumbnail-number">1</div>
            <div className="thumbnail-canvas">
              <div className="thumbnail-line title-line" />
              <div className="thumbnail-red" />
              <div className="thumbnail-line" />
              <div className="thumbnail-line" />
              <div className="thumbnail-line short" />
              <div className="thumbnail-line" />
            </div>
          </button>

          {/* Slide 2 */}
          <button
            className={`thumbnail ${activeSlide === 2 ? 'active' : ''}`}
            type="button"
            onClick={() => setActiveSlide(2)}
            title="Slide 2: Tình hình người bệnh ngoại trú"
          >
            <div className="thumbnail-number">2</div>
            <div className="thumbnail-canvas" style={{ padding: '4px' }}>
              <div style={{ height: '3px', background: '#ea1b1b', borderRadius: '2px', marginBottom: '3px', width: '80%' }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '2px', height: 'calc(100% - 7px)' }}>
                <div style={{ background: '#e2e8f0', borderRadius: '1px', border: '1px solid #cbd5e1' }} />
                <div style={{ background: '#dbeafe', borderRadius: '1px', border: '1px solid #93c5fd' }} />
              </div>
            </div>
          </button>

          {/* Slide 3 */}
          <button
            className={`thumbnail ${activeSlide === 3 ? 'active' : ''}`}
            type="button"
            onClick={() => setActiveSlide(3)}
            title="Slide 3: Khám ngoài giờ"
          >
            <div className="thumbnail-number">3</div>
            <div className="thumbnail-canvas" style={{ padding: '4px' }}>
              <div style={{ height: '3px', background: '#ea1b1b', borderRadius: '2px', marginBottom: '3px', width: '70%', margin: '0 auto' }} />
              <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', height: 'calc(100% - 7px)', borderRadius: '1px', display: 'flex', flexDirection: 'column', justifyContent: 'space-around', padding: '2px' }}>
                <div style={{ height: '2px', background: '#94a3b8', width: '90%', margin: '0 auto' }} />
                <div style={{ height: '2px', background: '#94a3b8', width: '90%', margin: '0 auto' }} />
                <div style={{ height: '2px', background: '#94a3b8', width: '90%', margin: '0 auto' }} />
              </div>
            </div>
          </button>

          {/* Slide 4 */}
          <button
            className={`thumbnail ${activeSlide === 4 ? 'active' : ''}`}
            type="button"
            onClick={() => setActiveSlide(4)}
            title="Slide 4: Tình hình người bệnh nội trú"
          >
            <div className="thumbnail-number">4</div>
            <div className="thumbnail-canvas" style={{ padding: '3px' }}>
              <div style={{ height: '3px', background: '#ea1b1b', borderRadius: '2px', marginBottom: '3px', width: '85%', margin: '0 auto' }} />
              <div style={{ background: '#fff', border: '1px solid #94a3b8', height: 'calc(100% - 6px)', display: 'grid', gridTemplateRows: 'repeat(5, 1fr)', gap: '1px' }}>
                <div style={{ background: '#f1f5f9' }} />
                <div style={{ background: '#fff' }} />
                <div style={{ background: '#f8fafc' }} />
                <div style={{ background: '#fff' }} />
                <div style={{ background: '#f8fafc' }} />
              </div>
            </div>
          </button>

          {/* Các slide FreeText từ 5.. */}
          {freeTextSlides.map((slide, fIndex) => {
            const slideNum = 5 + fIndex;
            return (
              <button
                key={slide.id}
                className={`thumbnail ${activeSlide === slideNum ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveSlide(slideNum)}
                title={`Slide ${slideNum}: ${slide.title}`}
              >
                <div className="thumbnail-number">{slideNum}</div>
                <div className="thumbnail-canvas" style={{ padding: '4px' }}>
                  <div style={{ height: '3px', background: '#ea1b1b', borderRadius: '2px', marginBottom: '4px', width: '75%' }} />
                  <div style={{ height: '2px', background: '#cbd5e1', width: '85%', marginBottom: '3px' }} />
                  <div style={{ height: '2px', background: '#cbd5e1', width: '65%', marginBottom: '3px' }} />
                  <div style={{ height: '2px', background: '#cbd5e1', width: '80%' }} />
                </div>
              </button>
            );
          })}

          {/* Các slide Ca bệnh SOAP */}
          {soapSlides.map((soap, sIndex) => {
            const slideNum = 5 + freeTextSlides.length + sIndex;
            return (
              <button
                key={soap.id}
                className={`thumbnail ${activeSlide === slideNum ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveSlide(slideNum)}
                title={`Slide ${slideNum}: Ca bệnh ${soap.patientHeader}`}
              >
                <div className="thumbnail-number">{slideNum}</div>
                <div className="thumbnail-canvas" style={{ padding: '3px' }}>
                  <div style={{ height: '2px', background: '#0f172a', borderRadius: '1px', marginBottom: '2px', width: '90%', margin: '0 auto' }} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2.5fr 2.5fr', gap: '1px', height: 'calc(100% - 5px)', border: '1px solid #94a3b8' }}>
                    <div style={{ background: '#f1f5f9' }} />
                    <div style={{ background: '#fff' }} />
                    <div style={{ background: '#fff' }} />
                  </div>
                </div>
              </button>
            );
          })}

          {/* Slide Bệnh nhân theo dõi */}
          {(() => {
            const monitoringSlideNum = 5 + freeTextSlides.length + soapSlides.length;
            return (
              <button
                className={`thumbnail ${activeSlide === monitoringSlideNum ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveSlide(monitoringSlideNum)}
                title={`Slide ${monitoringSlideNum}: ${monitoring.title || 'Bệnh nhân theo dõi'}`}
              >
                <div className="thumbnail-number">{monitoringSlideNum}</div>
                <div className="thumbnail-canvas" style={{ padding: '3px' }}>
                  <div
                    style={{
                      height: '2.5px',
                      background: '#ea1b1b',
                      borderRadius: '1px',
                      marginBottom: '3px',
                      width: '80%',
                      margin: '0 auto 3px',
                    }}
                  />
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '1px',
                      height: 'calc(100% - 6px)',
                      background: '#3866b1',
                      padding: '1px',
                      borderRadius: '1px',
                    }}
                  >
                    <div style={{ background: '#c9d2e7' }} />
                    <div style={{ background: '#c9d2e7' }} />
                    <div style={{ background: '#ebedf6' }} />
                    <div style={{ background: '#ebedf6' }} />
                    <div style={{ background: '#c9d2e7' }} />
                    <div style={{ background: '#c9d2e7' }} />
                  </div>
                </div>
              </button>
            );
          })()}

          {/* Các slide Ca bệnh dạng bảng 6 cột */}
          {patientCaseTableSlides.map((slide, cIndex) => {
            const slideNum = 6 + freeTextSlides.length + soapSlides.length + cIndex;
            return (
              <button
                key={slide.id}
                className={`thumbnail ${activeSlide === slideNum ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveSlide(slideNum)}
                title={`Slide ${slideNum}: ${slide.title || 'Ca bệnh dạng bảng'}`}
              >
                <div className="thumbnail-number">{slideNum}</div>
                <div className="thumbnail-canvas" style={{ padding: '3px' }}>
                  <div
                    style={{
                      height: '2.5px',
                      background: '#ea1b1b',
                      borderRadius: '1px',
                      marginBottom: '2px',
                      width: '85%',
                      margin: '0 auto 2px',
                    }}
                  />
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(6, 1fr)',
                      gap: '1px',
                      height: 'calc(100% - 5px)',
                      border: '1px solid #000000',
                      background: '#fff',
                    }}
                  >
                    <div style={{ background: '#e2e8f0' }} />
                    <div style={{ background: '#f8fafc' }} />
                    <div style={{ background: '#f8fafc' }} />
                    <div style={{ background: '#f8fafc' }} />
                    <div style={{ background: '#f8fafc' }} />
                    <div style={{ background: '#f8fafc' }} />
                  </div>
                </div>
              </button>
            );
          })}

          {/* Nhóm nút thêm slide ở sidebar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
            <button
              type="button"
              className="add-slide-sidebar-btn"
              onClick={handleAddFreeTextSlide}
              title="Tạo thêm 1 slide văn bản tự do mới"
            >
              <PlusCircle size={14} />
              + Thêm slide văn bản
            </button>
            <button
              type="button"
              className="add-slide-sidebar-btn"
              style={{ color: '#059669', borderColor: '#a7f3d0' }}
              onClick={handleAddSoapSlide}
              title="Tạo thêm 1 slide ca bệnh SOAP mới"
            >
              <Stethoscope size={14} />
              + Thêm slide ca bệnh (SOAP)
            </button>
            <button
              type="button"
              className="add-slide-sidebar-btn"
              style={{ color: '#0284c7', borderColor: '#bae6fd' }}
              onClick={handleAddCaseTableSlide}
              title="Tạo thêm 1 slide ca bệnh dạng bảng 6 cột mới"
            >
              <TableProperties size={14} />
              + Thêm slide ca bệnh (bảng)
            </button>
          </div>
        </aside>

        <section className="canvas-area">
          <div className="canvas-toolbar">
            <div>
              <span className="toolbar-title">{getToolbarTitle()}</span>
              <span className="toolbar-note">Màn hình thử nghiệm</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                className="secondary-button"
                onClick={() => setIsEditorCollapsed(!isEditorCollapsed)}
                title={isEditorCollapsed ? 'Mở bảng nhập liệu' : 'Ẩn bảng nhập liệu'}
              >
                {isEditorCollapsed ? <PanelRightOpen size={16} /> : <PanelRightClose size={16} />}
                {isEditorCollapsed ? 'Hiện nhập liệu' : 'Ẩn nhập liệu'}
              </button>
              <button
                className="secondary-button presentation-btn"
                onClick={enterPresentation}
                title="Bật chế độ trình chiếu toàn màn hình (F5)"
              >
                <Maximize2 size={16} />
                Trình chiếu
              </button>
              <WordExportButton
                onExport={handleExportWord}
                isExporting={isExporting}
                totalSlideCount={totalSlideCount}
              />
              <button className="secondary-button" onClick={() => window.print()}>
                <Printer size={16} />
                In / PDF
              </button>
            </div>
          </div>

          <div className="canvas-scroll">
            {activeSlide === 1 && <SlidePreview report={report} />}
            {activeSlide === 2 && <Slide2Preview data={outpatient} />}
            {activeSlide === 3 && <Slide3Preview data={afterHours} />}
            {activeSlide === 4 && (
              <Slide4Preview
                data={inpatient}
                currentDate={currentDate}
                previousInpatientData={previousDayInpatient}
                onChange={isFullscreen || isDateLocked ? undefined : setInpatient}
              />
            )}
            {isFreeTextSlide && currentFreeSlide && (
              <FreeTextSlidePreview data={currentFreeSlide} />
            )}
            {isSoapSlide && currentSoapSlide && (
              <SoapSlidePreview
                data={currentSoapSlide}
                onChange={
                  isFullscreen || isDateLocked
                    ? undefined
                    : (next) => handleUpdateSoapSlide(soapIndex, next)
                }
              />
            )}
            {isMonitoringSlide && (
              <MonitoringSlidePreview data={monitoring} />
            )}
            {isCaseTableSlide && currentCaseTableSlide && (
              <PatientCaseTableSlidePreview
                data={currentCaseTableSlide}
                onChange={
                  isFullscreen || isDateLocked
                    ? undefined
                    : (next) => handleUpdateCaseTableSlide(caseTableIndex, next)
                }
              />
            )}
          </div>
        </section>

        <aside className={`right-panel ${isDateLocked ? 'is-locked' : ''}`}>
          {isDateLocked && (
            <div className="panel-lock-notice">
              <Lock size={14} />
              <span>Đang khóa chỉnh sửa — Bấm &ldquo;Mở khóa chỉnh sửa&rdquo; ở thanh trên để sửa</span>
            </div>
          )}
          {activeSlide === 1 && <EditorPanel report={report} onChange={setReport} />}
          {activeSlide === 2 && <EditorPanel2 data={outpatient} onChange={setOutpatient} />}
          {activeSlide === 3 && <EditorPanel3 data={afterHours} onChange={setAfterHours} />}
          {activeSlide === 4 && (
            <EditorPanel4
              data={inpatient}
              currentDate={currentDate}
              previousInpatientData={previousDayInpatient}
              onChange={setInpatient}
            />
          )}
          {isFreeTextSlide && currentFreeSlide && (
            <EditorPanelFreeText
              data={currentFreeSlide}
              slideNumber={activeSlide}
              totalSlides={totalSlideCount}
              canDeleteSlide={freeTextSlides.length > 1}
              onChange={(next) => handleUpdateFreeTextSlide(freeTextIndex, next)}
              onAddNewSlide={handleAddFreeTextSlide}
              onDeleteSlide={() => handleDeleteFreeTextSlide(freeTextIndex)}
            />
          )}
          {isSoapSlide && currentSoapSlide && (
            <EditorPanelSoap
              data={currentSoapSlide}
              slideNumber={activeSlide}
              canDeleteSlide={soapSlides.length > 1}
              onChange={(next) => handleUpdateSoapSlide(soapIndex, next)}
              onAddNewSlide={handleAddSoapSlide}
              onDeleteSlide={() => handleDeleteSoapSlide(soapIndex)}
            />
          )}
          {isMonitoringSlide && (
            <EditorPanelMonitoring
              data={monitoring}
              slideNumber={activeSlide}
              onChange={setMonitoring}
            />
          )}
          {isCaseTableSlide && currentCaseTableSlide && (
            <EditorPanelPatientCaseTable
              data={currentCaseTableSlide}
              slideNumber={activeSlide}
              totalSlides={totalSlideCount}
              canDeleteSlide={patientCaseTableSlides.length > 1}
              onChange={(next) => handleUpdateCaseTableSlide(caseTableIndex, next)}
              onAddNewSlide={handleAddCaseTableSlide}
              onDeleteSlide={() => handleDeleteCaseTableSlide(caseTableIndex)}
            />
          )}
        </aside>
      </main>

      {uninitModal?.isOpen && (
        <UninitializedDateModal
          targetDate={uninitModal.targetDate}
          closestDate={uninitModal.closestDate}
          savedDates={savedDates}
          onConfirmClone={handleConfirmClone}
          onConfirmDefault={handleConfirmDefault}
          onCancel={() => setUninitModal(null)}
        />
      )}

      {conflictModal?.isOpen && (
        <SaveConflictModal
          targetDate={conflictModal.targetDate}
          serverUpdatedAt={conflictModal.serverUpdatedAt}
          onLoadServerLatest={handleConflictLoadServer}
          onForceOverwrite={handleConflictForceOverwrite}
          onCancel={() => setConflictModal(null)}
        />
      )}
    </div>
  );
}
