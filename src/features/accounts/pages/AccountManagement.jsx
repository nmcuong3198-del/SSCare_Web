import { useEffect, useState } from "react";
import { FaCheckCircle, FaSearch, FaShieldAlt, FaUserEdit, FaUsers } from "react-icons/fa";

import authService from "@/features/auth/services/authService";
import AuthorProfileModal from "@/features/accounts/components/AuthorProfileModal";
import accountAdminService from "@/features/accounts/services/accountAdminService";
import Pagination from "@/shared/components/ui/Pagination/Pagination";
import Select from "@/shared/components/ui/Select/Select";
import { getApiErrorMessage } from "@/shared/utils/apiError";

import "./AccountManagement.css";

const PAGE_SIZE = 10;
const AUTHOR_PROFILE_ENABLED = false;

const ROLE_OPTIONS = [
  { value: "", label: "Tất cả vai trò" },
  { value: "SUPER_ADMIN", label: "Super Admin" },
  { value: "ADMIN", label: "Admin" },
  { value: "PARENT", label: "Tài khoản app" },
  { value: "CONTENT_EDITOR", label: "Viết bài" },
  { value: "NOTIFICATION_MANAGER", label: "Quản lý thông báo" },
  { value: "SUPPORT", label: "Hỗ trợ" },
  { value: "EXPERT_APPLICANT", label: "Đăng ký chuyên gia" },
  { value: "EXPERT", label: "Chuyên gia" },
];

/**
 * @typedef {Object} AuthorProfile
 * @property {string|null} credentials
 * @property {boolean} verified
 */

/**
 * @typedef {Object} AdminAccount
 * @property {string} id
 * @property {string} fullName
 * @property {string|null} email
 * @property {string|null} phone
 * @property {string[]} roles
 * @property {boolean} canWriteArticles
 * @property {boolean} canManageNotifications
 * @property {AuthorProfile|null} authorProfile
 */

/** @param {string} role */
const roleLabel = (role) => {
  const labels = {
    SUPER_ADMIN: "Super Admin",
    ADMIN: "Admin",
    PARENT: "Tài khoản app",
    CONTENT_EDITOR: "Viết bài",
    NOTIFICATION_MANAGER: "Quản lý thông báo",
    SUPPORT: "Hỗ trợ",
    EXPERT_APPLICANT: "Đăng ký chuyên gia",
    EXPERT: "Chuyên gia",
  };
  return labels[role] || role;
};

export default function AccountManagement() {
  const viewer = authService.getCurrentUser();
  const isSuperAdmin = viewer?.roles?.includes("SUPER_ADMIN") === true;
  const columnCount = 5 + Number(isSuperAdmin) + Number(AUTHOR_PROFILE_ENABLED);
  const [listVersion, setListVersion] = useState(0);
  const [accounts, setAccounts] = useState(/** @type {AdminAccount[]} */ ([]));
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  // Giá trị đang nhập trên UI.
  const [fullNameInput, setFullNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");

  // Giá trị thực sự dùng để gọi API. Text chỉ được áp dụng khi bấm Tìm kiếm.
  const [fullNameFilter, setFullNameFilter] = useState("");
  const [emailFilter, setEmailFilter] = useState("");
  const [phoneFilter, setPhoneFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(/** @type {string|null} */ (null));
  const [authorProfileAccount, setAuthorProfileAccount] = useState(/** @type {AdminAccount|null} */ (null));
  const [savingAuthorProfile, setSavingAuthorProfile] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let movingToValidPage = false;

    accountAdminService
      .getAccounts({
        fullName: fullNameFilter,
        email: emailFilter,
        phone: phoneFilter,
        role: roleFilter,
        page,
        size: PAGE_SIZE,
      })
      .then((response) => {
        if (cancelled) return;

        const nextTotalPages = Math.max(0, Number(response?.totalPages) || 0);
        const nextTotalElements = Math.max(0, Number(response?.totalElements) || 0);

        // Nếu dữ liệu thay đổi làm trang hiện tại không còn tồn tại,
        // tự quay về trang cuối hợp lệ thay vì hiển thị bảng trống/phân trang sai.
        if (page > 0 && page >= nextTotalPages) {
          movingToValidPage = true;
          setLoading(true);
          setPage(Math.max(0, nextTotalPages - 1));
          return;
        }

        setAccounts(Array.isArray(response?.content) ? response.content : []);
        setTotalPages(nextTotalPages);
        setTotalElements(nextTotalElements);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Không thể tải danh sách tài khoản.");
        }
      })
      .finally(() => {
        if (!cancelled && !movingToValidPage) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, fullNameFilter, emailFilter, phoneFilter, roleFilter, listVersion]);

  const deleteAdmin = async (account) => {
    const name = account.email || account.fullName || account.id;
    if (!window.confirm(`Xóa tài khoản Admin ${name}? Tài khoản sẽ mất quyền đăng nhập trên web và app.`)) return;
    setSavingId(account.id);
    setError("");
    setMessage("");
    try {
      await accountAdminService.deleteAdmin(account.id);
      setMessage(`Đã xóa tài khoản Admin ${name}.`);
      setLoading(true);
      setListVersion(value => value + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Không thể xóa tài khoản Admin."));
    } finally {
      setSavingId(null);
    }
  };

  const handleSearch = () => {
    const nextFullName = fullNameInput.trim();
    const nextEmail = emailInput.trim();
    const nextPhone = phoneInput.trim();

    if (
      nextFullName === fullNameFilter &&
      nextEmail === emailFilter &&
      nextPhone === phoneFilter
    ) {
      return;
    }

    setLoading(true);
    setError("");
    setPage(0);
    setFullNameFilter(nextFullName);
    setEmailFilter(nextEmail);
    setPhoneFilter(nextPhone);
  };

  /** @param {string} nextRole */
  const handleRoleChange = (nextRole) => {
    if (nextRole === roleFilter) return;

    setLoading(true);
    setError("");
    setPage(0);
    setRoleFilter(nextRole);
  };

  /** @param {number} nextPage */
  const handlePageChange = (nextPage) => {
    if (nextPage === page) return;

    setLoading(true);
    setError("");
    setPage(nextPage);
  };

  /**
   * @param {AdminAccount} account
   * @param {"canWriteArticles"|"canManageNotifications"} field
   * @param {boolean} checked
   */
  const updatePermission = async (account, field, checked) => {
    setSavingId(account.id);
    setError("");
    setMessage("");

    const payload = {
      canWriteArticles:
        field === "canWriteArticles" ? checked : account.canWriteArticles,
      canManageNotifications:
        field === "canManageNotifications"
          ? checked
          : account.canManageNotifications,
    };

    try {
      const updated = await accountAdminService.updatePermissions(account.id, payload);
      setAccounts((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setMessage(`Đã cập nhật quyền cho ${updated.fullName}.`);
    } catch {
      setError("Cập nhật quyền thất bại. Vui lòng thử lại.");
    } finally {
      setSavingId(null);
    }
  };

  /**
   * @param {{credentials: string|null, verified: boolean}} profile
   */
  const updateAuthorProfile = async (profile) => {
    if (!authorProfileAccount) return;

    setSavingAuthorProfile(true);
    setError("");
    setMessage("");

    try {
      const updated = await accountAdminService.updateAuthorProfile(
        authorProfileAccount.id,
        profile,
      );
      setAccounts((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setMessage(`Đã cập nhật hồ sơ tác giả cho ${updated.fullName}.`);
      setAuthorProfileAccount(null);
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          "Cập nhật hồ sơ tác giả thất bại. Vui lòng thử lại.",
        ),
      );
      throw requestError;
    } finally {
      setSavingAuthorProfile(false);
    }
  };

  return (
    <div className="account-management-page">
      <div className="account-page-header">
        <div>
          <div className="account-title-row">
            <FaUsers />
            <h1>Quản lý tài khoản</h1>
          </div>
        </div>

        <div className="account-total-card">
          <FaShieldAlt />
          <div>
            <strong>{totalElements}</strong>
            <span>Tài khoản hoạt động</span>
          </div>
        </div>
      </div>

      <section className="account-filter-panel" aria-label="Bộ lọc tài khoản">
        <div className="account-filter-grid">
          <label className="account-filter-field">
            <span>Họ và Tên</span>
            <input
              value={fullNameInput}
              onChange={(event) => setFullNameInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleSearch();
              }}
              placeholder="Nhập họ và tên..."
            />
          </label>

          <label className="account-filter-field">
            <span>Email</span>
            <input
              type="email"
              value={emailInput}
              onChange={(event) => setEmailInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleSearch();
              }}
              placeholder="Nhập email..."
            />
          </label>

          <label className="account-filter-field">
            <span>Số điện thoại</span>
            <input
              value={phoneInput}
              onChange={(event) => setPhoneInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleSearch();
              }}
              placeholder="Nhập số điện thoại..."
            />
          </label>

          <div className="account-filter-field">
            <span>Vai trò</span>
            <Select
              id="account-role-filter"
              value={roleFilter}
              options={ROLE_OPTIONS}
              onChange={handleRoleChange}
              ariaLabel="Lọc theo vai trò"
            />
          </div>

          <button
            type="button"
            className="account-search-button"
            onClick={handleSearch}
            disabled={loading}
          >
            <FaSearch aria-hidden="true" />
            Tìm kiếm
          </button>
        </div>
      </section>

      {message && <div className="account-alert success">{message}</div>}
      {error && <div className="account-alert error">{error}</div>}

      <div className="account-table-wrap">
        <table className="account-table">
          <thead>
            <tr>
              <th>Họ và Tên</th>
              <th>Liên hệ</th>
              <th>Vai trò hiện tại</th>
              {AUTHOR_PROFILE_ENABLED && <th>Hồ sơ tác giả</th>}
              <th>Viết bài</th>
              <th>Quản lý thông báo</th>
              {isSuperAdmin && <th>Thao tác</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columnCount} className="account-empty">Đang tải dữ liệu...</td>
              </tr>
            ) : accounts.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="account-empty">Không có tài khoản phù hợp.</td>
              </tr>
            ) : (
              accounts.map((account) => {
                const isAdmin = account.roles?.includes("ADMIN");
                const disabled = savingId === account.id || isAdmin;

                return (
                  <tr key={account.id}>
                    <td>
                      <div className="account-name">{account.fullName || "-"}</div>
                    </td>
                    <td>
                      <div>{account.email || "-"}</div>
                      <div className="account-phone">{account.phone || "-"}</div>
                    </td>
                    <td>
                      <div className="role-list">
                        {(account.roles || []).filter(role => role !== "ADMIN" || !account.roles.includes("SUPER_ADMIN")).map((role) => (
                          <span key={role} className="role-badge">{roleLabel(role)}</span>
                        ))}
                      </div>
                    </td>
                    {AUTHOR_PROFILE_ENABLED && (
                      <td>
                        <div className="author-profile-cell">
                          <button
                            type="button"
                            className={`author-profile-button ${
                              account.authorProfile?.verified ? "verified" : ""
                            }`}
                            onClick={() => setAuthorProfileAccount(account)}
                          >
                            {account.authorProfile?.verified ? <FaCheckCircle /> : <FaUserEdit />}
                            <span>
                              <strong>
                                {account.authorProfile?.credentials
                                  ? "Cập nhật"
                                  : "Thiết lập"}
                              </strong>
                              <small>
                                {account.authorProfile?.verified
                                  ? "Đã xác minh"
                                  : account.authorProfile?.credentials || "Chưa có chuyên môn"}
                              </small>
                            </span>
                          </button>
                        </div>
                      </td>
                    )}
                    <td>
                      <label className="permission-switch">
                        <input
                          type="checkbox"
                          checked={isAdmin || account.canWriteArticles}
                          disabled={disabled}
                          onChange={(event) =>
                            updatePermission(account, "canWriteArticles", event.target.checked)
                          }
                        />
                        <span />
                      </label>
                    </td>
                    <td>
                      <label className="permission-switch">
                        <input
                          type="checkbox"
                          checked={isAdmin || account.canManageNotifications}
                          disabled={disabled}
                          onChange={(event) =>
                            updatePermission(
                              account,
                              "canManageNotifications",
                              event.target.checked,
                            )
                          }
                        />
                        <span />
                      </label>
                    </td>
                    {isSuperAdmin && <td>
                      {isAdmin && !account.roles.includes("SUPER_ADMIN") && account.id !== viewer?.id && (
                        <button type="button" className="account-delete-admin" disabled={savingId !== null}
                          onClick={() => deleteAdmin(account)}>Xóa Admin</button>
                      )}
                    </td>}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        totalElements={totalElements}
        pageSize={PAGE_SIZE}
        onPageChange={handlePageChange}
        disabled={loading}
      />

      {AUTHOR_PROFILE_ENABLED && authorProfileAccount && (
        <AuthorProfileModal
          account={authorProfileAccount}
          saving={savingAuthorProfile}
          onClose={() => {
            if (!savingAuthorProfile) setAuthorProfileAccount(null);
          }}
          onSave={updateAuthorProfile}
        />
      )}
    </div>
  );
}
