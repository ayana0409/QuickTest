'use client';

import React from 'react';
import {
  Plus,
  Key,
  AlertTriangle,
  Trash2,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import type { AiKeyResponse, AiModelCreateRequest } from '@/services/aiManagementService';
import { SUGGESTED_MODELS, type AiKeyFormData } from '@/hooks/useAdminAiPool';

interface AdminAiKeyModalProps {
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
  editingKey: AiKeyResponse | null;
  keyFormData: AiKeyFormData;
  setKeyFormData: React.Dispatch<React.SetStateAction<AiKeyFormData>>;
  showRawKey: boolean;
  setShowRawKey: (show: boolean) => void;
  handleSaveKey: (e: React.FormEvent) => Promise<void>;
  handleAddModelToForm: (preset?: { name: string; rpm: number; tpm: number }) => void;
  handleRemoveModelFromForm: (idx: number) => void;
  handleUpdateModelInForm: (
    idx: number,
    field: keyof AiModelCreateRequest,
    val: string | number | boolean
  ) => void;
  deletingKeyId: string | null;
  setDeletingKeyId: (id: string | null) => void;
  handleDeleteKey: () => Promise<void>;
}

/**
 * Create/Edit API key modal and Delete confirmation modal for Admin AI Dashboard.
 */
export function AdminAiKeyModal({
  isModalOpen,
  setIsModalOpen,
  editingKey,
  keyFormData,
  setKeyFormData,
  showRawKey,
  setShowRawKey,
  handleSaveKey,
  handleAddModelToForm,
  handleRemoveModelFromForm,
  handleUpdateModelInForm,
  deletingKeyId,
  setDeletingKeyId,
  handleDeleteKey,
}: AdminAiKeyModalProps) {
  return (
    <>
      {/* CREATE / EDIT KEY MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs">
          <div className="relative w-full max-w-lg bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Key className="w-4 h-4 text-indigo-600" />
                {editingKey ? 'Chỉnh sửa Khóa' : 'Thêm Google Gemini Key'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveKey} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Tên khóa <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Tài khoản chính, Dự phòng..."
                  value={keyFormData.name}
                  onChange={(e) => setKeyFormData({ ...keyFormData, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  API Key {editingKey ? '' : <span className="text-rose-500">*</span>}
                </label>
                <div className="relative">
                  <input
                    type={showRawKey ? 'text' : 'password'}
                    required={!editingKey}
                    placeholder={editingKey ? 'Để trống nếu không đổi khóa...' : 'Nhập mã API Key (AIzaSy...)'}
                    value={keyFormData.apiKey}
                    onChange={(e) => setKeyFormData({ ...keyFormData, apiKey: e.target.value })}
                    className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-xs sm:text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRawKey(!showRawKey)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 p-1"
                    title={showRawKey ? 'Ẩn mã' : 'Hiện mã'}
                  >
                    {showRawKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Mô hình hỗ trợ ({keyFormData.models.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => handleAddModelToForm()}
                    className="text-xs font-medium text-indigo-600 flex items-center gap-1 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm model
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-zinc-400">Gợi ý:</span>
                  {SUGGESTED_MODELS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => handleAddModelToForm(preset)}
                      className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-zinc-700 transition-colors"
                    >
                      + {preset.name}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {keyFormData.models.map((model, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Tên mô hình"
                        value={model.modelName}
                        onChange={(e) => handleUpdateModelInForm(idx, 'modelName', e.target.value)}
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono"
                      />

                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min="1"
                          max="10000"
                          placeholder="RPM"
                          value={model.rpm}
                          onChange={(e) => handleUpdateModelInForm(idx, 'rpm', parseInt(e.target.value) || 1)}
                          className="w-16 px-1.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-center"
                          title="Hạn mức yêu cầu mỗi phút (RPM)"
                        />
                        <span className="text-[10px] text-zinc-400">RPM</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveModelFromForm(idx)}
                        disabled={keyFormData.models.length <= 1}
                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="sticky bottom-0 bg-white dark:bg-zinc-900 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/20"
                >
                  {editingKey ? 'Lưu thay đổi' : 'Kích hoạt Khóa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {deletingKeyId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xl p-5 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="text-center">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Xóa Khóa API này?
              </h3>
              <p className="text-xs text-zinc-500 mt-1">
                Các kênh xử lý thuộc khóa này sẽ ngừng hoạt động ngay lập tức.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingKeyId(null)}
                className="px-4 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleDeleteKey}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-sm"
              >
                Xóa vĩnh viễn
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
