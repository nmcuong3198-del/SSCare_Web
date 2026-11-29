import { useEffect, useRef, useState } from 'react';
import service from '../services/operationalReportService';
import { localDate } from '../utils/reportUtils';
import { reportRange } from '../utils/reportPeriod';
import './OperationalReport.css';

const periods = { day: 'Ngày', month: 'Tháng', year: 'Năm' };

export default function OperationalReport() {
  const today = localDate();
  const [period, setPeriod] = useState('day');
  const [dates, setDates] = useState(() => ({
    day: today, month: today.slice(0, 7), year: today.slice(0, 4),
  }));
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function download(event) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setExporting(true);
    setError('');
    try {
      const range = reportRange(period, dates[period], localDate());
      const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (appleMobile) {
        const url = await service.prepareDownload(range);
        if (mounted.current) window.location.assign(url);
        return;
      }
      const file = await service.export(range);
      const signature = file instanceof Blob ? await file.slice(0, 4).arrayBuffer() : new ArrayBuffer(0);
      if (signature.byteLength !== 4 || new DataView(signature).getUint32(0) !== 0x504b0304) {
        setError('File Excel trả về không hợp lệ. Vui lòng thử lại.');
        return;
      }
      const filename = 'SSCare_Report_' + range.from + '_' + range.to + '.xlsx';
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = filename;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      }
    } catch (err) {
      setError(err.isAxiosError ? 'Xuất file chưa thành công. Vui lòng thử lại.' : err.message);
    } finally {
      pending.current = false;
      setExporting(false);
    }
  }

  return <main className="op-report op-export">
    <header className="op-heading"><h1>Báo cáo vận hành</h1></header>
    <form onSubmit={download} onChange={() => setError('')}>
      <fieldset className="op-filters" disabled={exporting}>
        <label>Loại báo cáo<select defaultValue="operations"><option value="operations">Báo cáo vận hành hệ thống</option></select></label>
        <label>Kỳ báo cáo<select value={period} onChange={e => setPeriod(e.target.value)}>
          {Object.entries(periods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>{periods[period]} báo cáo<input key={period} required type={{day:'date', month:'month', year:'number'}[period]}
          min={{day:'1900-01-01', month:'1900-01', year:'1900'}[period]}
          max={{day:today, month:today.slice(0, 7), year:today.slice(0, 4)}[period]}
          value={dates[period]} onChange={e => setDates({ ...dates, [period]: e.target.value })} /></label>
        <button type="submit" className="op-primary">{exporting ? 'Đang xuất…' : 'Xuất Excel'}</button>
      </fieldset>
      {error && <p role="alert" className="op-error">{error}</p>}
    </form>
  </main>;
}
