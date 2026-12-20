import { AlertTriangle, DownloadCloud, UploadCloud, X } from 'lucide-react';
import { formatDisplayDate } from '../utils/dailyStorage';

type Props = {
  targetDate: string;
  serverUpdatedAt: string | null;
  onLoadServerLatest: () => void;
  onForceOverwrite: () => void;
  onCancel: () => void;
};

export default function SaveConflictModal({
  targetDate,
  serverUpdatedAt,
  onLoadServerLatest,
  onForceOverwrite,
  onCancel,
}: Props) {
  const displayDate = formatDisplayDate(targetDate);
  const formattedServerTime = serverUpdatedAt
    ? new Date(serverUpdatedAt).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : 'vừa mới đây';

  return (
    <div className="clone-prompt-overlay" onClick={onCancel}>
      <div className="uninit-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="uninit-modal-header">
          <div>
            <span className="uninit-eyebrow" style={{ color: '#d97706' }}>
              CẢNH BÁO XUNG ĐỘT DỮ LIỆU
            </span>
            <h2>Ngày {displayDate}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            title="Đóng hộp thoại"
            onClick={onCancel}
          >
            <X size={18} />
          </button>
        </div>

        <p className="uninit-intro-text">
          Dữ liệu ngày <strong>{displayDate}</strong> trên máy chủ LAN đã được{' '}
          <strong>một máy tính khác cập nhật lúc {formattedServerTime}</strong> (sau thời điểm bạn mở trang).
          <br />
          Vui lòng chọn cách xử lý để tránh mất dữ liệu:
        </p>

        <div className="uninit-options-stack">
          <button
            type="button"
            className="uninit-option-card recommend-card"
            onClick={onLoadServerLatest}
          >
            <div className="option-icon-box">
              <DownloadCloud size={22} />
            </div>
            <div className="option-text-content">
              <div className="option-title-row">
                <strong>Tải bản mới nhất từ máy chủ</strong>
                <span className="rec-badge">Khuyên dùng</span>
              </div>
              <p>
                Lấy dữ liệu mới nhất máy khác vừa lưu về màn hình (tránh ghi đè mất phần việc của khoa phòng khác).
              </p>
            </div>
          </button>

          <button
            type="button"
            className="uninit-option-card default-card"
            onClick={onForceOverwrite}
          >
            <div className="option-icon-box" style={{ background: '#d97706' }}>
              <UploadCloud size={22} />
            </div>
            <div className="option-text-content">
              <div className="option-title-row">
                <strong>Vẫn ghi đè bằng bản của tôi</strong>
                <AlertTriangle size={15} color="#d97706" />
              </div>
              <p>
                Lưu nội dung hiện tại trên máy bạn lên máy chủ (bản cũ vẫn được sao lưu tự động trên máy chủ).
              </p>
            </div>
          </button>
        </div>

        <div className="uninit-footer">
          <button type="button" className="secondary-button" onClick={onCancel}>
            Đóng (Giữ nguyên màn hình để kiểm tra)
          </button>
        </div>
      </div>
    </div>
  );
}
