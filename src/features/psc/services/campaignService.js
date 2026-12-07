import client from "@/shared/services/http/axiosClient";

const base = "/admin/psc/campaigns";
export default {
  list: () => client.get(base),
  forms: () => client.get(base + "/forms"),
  save: (code, data) => code ? client.put(base + "/" + code, data) : client.post(base, data),
  status: (code, data) => client.put(base + "/" + code + "/status", data),
  results: code => client.get(base + "/" + code + "/results"),
  students: code => client.get(base + "/" + code + "/students"),
  add: (code, codes) => client.post(base + "/" + code + "/students", { codes }),
  availability: (code, data) => client.put(base + "/" + code + "/students/availability", data),
  unlink: (code, data) => client.post(base + "/" + code + "/students/unlink", data),
};
