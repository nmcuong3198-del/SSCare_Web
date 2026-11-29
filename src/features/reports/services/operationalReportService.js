import axiosClient from '@/shared/services/http/axiosClient';
import { queryString } from '../utils/reportUtils';
const root = '/admin/reports/operations';
export default {
  get: (filter, signal) => axiosClient.get(`${root}?${queryString(filter)}`, { signal }),
  filters: () => axiosClient.get(`${root}/filters`),
  saveNote: (date, note, version) => axiosClient.put(`${root}/notes/${date}`, { note, version }),
  support: (status, page) => axiosClient.get(`${root}/support?status=${status}&page=${page}`),
  review: (id, status, expectedStatus, note) => axiosClient.put(`${root}/support/${id}`, { status, expectedStatus, note }),
  async prepareDownload(range) {
    const ticket = await axiosClient.post(`${root}/prepare-download`, null, {
      params: range,
      responseType: 'text',
      timeout: 60000,
      withCredentials: true,
    });
    if (typeof ticket !== 'string' || !/^[a-f0-9-]{36}$/.test(ticket)) {
      throw new Error('Máy chủ chưa trả về liên kết tải Excel hợp lệ.');
    }
    const filename = `SSCare_Report_${range.from}_${range.to}.xlsx`;
    return axiosClient.getUri({ url: `${root}/files/${ticket}/${filename}` });
  },
  export: (filter) => axiosClient.get(`${root}/export?${queryString(filter)}`, { responseType: 'blob', timeout: 60000 }),
};
