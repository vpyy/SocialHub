import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { X, Plus } from "lucide-react";
import Avatar from "../ui/Avatar";
import Modal from "../ui/Modal";
import { cn } from "../../utils/cn";

export default function SwitchAccountModal({ open, onClose, user }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [savedAccounts, setSavedAccounts] = useState([]);

  useEffect(() => {
    const accounts = JSON.parse(localStorage.getItem("savedAccounts") || "[]");
    setSavedAccounts(accounts);
  }, [open]);

  useEffect(() => {
    if (!user?.id) return;
    const accounts = JSON.parse(localStorage.getItem("savedAccounts") || "[]");
    const existingIndex = accounts.findIndex((acc) => acc.id === user.id);

    const currentAccountData = {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      token: localStorage.getItem("token"),
      lastUsed: Date.now(),
    };

    if (existingIndex >= 0) {
      accounts[existingIndex] = currentAccountData;
    } else {
      accounts.push(currentAccountData);
    }

    localStorage.setItem("savedAccounts", JSON.stringify(accounts));
    setSavedAccounts(accounts);
  }, [user]);

  const handleSelectAccount = (account) => {
    localStorage.setItem("token", account.token);
    localStorage.setItem(
      "user",
      JSON.stringify({
        id: account.id,
        username: account.username,
        displayName: account.displayName,
        avatarUrl: account.avatarUrl,
      }),
    );

    const accounts = JSON.parse(localStorage.getItem("savedAccounts") || "[]");
    const updatedAccounts = accounts.map((acc) =>
      acc.id === account.id ? { ...acc, lastUsed: Date.now() } : acc,
    );
    localStorage.setItem("savedAccounts", JSON.stringify(updatedAccounts));

    window.location.href = "/";
  };

  const handleRemoveAccount = (accountId, e) => {
    e.stopPropagation();

    if (accountId === user?.id) {
      alert("Không thể xóa tài khoản đang sử dụng");
      return;
    }

    if (!confirm("Bạn có chắc muốn xóa tài khoản này khỏi danh sách?")) {
      return;
    }

    const accounts = JSON.parse(localStorage.getItem("savedAccounts") || "[]");
    const updatedAccounts = accounts.filter((acc) => acc.id !== accountId);
    localStorage.setItem("savedAccounts", JSON.stringify(updatedAccounts));
    setSavedAccounts(updatedAccounts);
  };

  const handleAddNewAccount = () => {
    onClose?.();
    navigate("/login?add=true");
  };

  return (
    <Modal open={open} onClose={onClose} title={t("auth.switchAccount")}>
      <div className="space-y-2">
        {[...savedAccounts]
          .sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0))
          .map((account) => (
            <div
              key={account.id}
              onClick={() => handleSelectAccount(account)}
              className={cn(
                "flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all",
                account.id === user?.id
                  ? "bg-emerald-500/15 border-2 border-emerald-500"
                  : "hover:bg-white/50 dark:hover:bg-white/10 border-2 border-transparent",
              )}
            >
              <Avatar
                src={account.avatarUrl}
                name={account.displayName}
                size="lg"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {account.displayName}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  @{account.username}
                </p>
              </div>
              {account.id === user?.id && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-2 py-1 rounded-md shrink-0">
                  {t("auth.currentlyUsing")}
                </span>
              )}
              {account.id !== user?.id && (
                <button
                  onClick={(e) => handleRemoveAccount(account.id, e)}
                  className="p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-500/10 rounded-full transition-colors shrink-0"
                  title={t("common.delete")}
                >
                  <X size={18} />
                </button>
              )}
            </div>
          ))}

        <button
          onClick={handleAddNewAccount}
          className="w-full mt-4 flex items-center justify-center gap-2 p-3 border-2 border-dashed border-zinc-300/60 dark:border-white/20 rounded-xl hover:border-emerald-500 hover:bg-emerald-500/10 transition-all text-zinc-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400"
        >
          <Plus size={18} />
          <span className="font-medium">{t("auth.addNewAccount")}</span>
        </button>
      </div>
    </Modal>
  );
}
