import { useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import {
  aiManagementService,
  AiSystemStatusResponse,
  AiKeyResponse,
  AiModelCreateRequest,
  AiKeyCreateRequest,
  AiKeyUpdateRequest,
} from '@/services/aiManagementService';

/** Suggested fast preset models for Google Gemini. */
export const SUGGESTED_MODELS = [
  { name: 'gemini-2.5-flash-lite', rpm: 15, tpm: 1000000 },
  { name: 'gemini-2.0-flash-lite', rpm: 15, tpm: 1000000 },
  { name: 'gemini-1.5-flash', rpm: 15, tpm: 1000000 },
];

export interface AiKeyFormData {
  name: string;
  apiKey: string;
  provider: string;
  isActive: boolean;
  orderIndex: number;
  models: AiModelCreateRequest[];
}

/**
 * Custom hook encapsulating live metrics polling, key CRUD, and background job actions
 * for the Admin AI Dashboard page.
 */
export function useAdminAiPool() {
  const [activeTab, setActiveTab] = useState<'metrics' | 'keys'>('metrics');
  const [status, setStatus] = useState<AiSystemStatusResponse | null>(null);
  const [keysList, setKeysList] = useState<AiKeyResponse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isReloadingPool, setIsReloadingPool] = useState<boolean>(false);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  // Key Modal States
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingKey, setEditingKey] = useState<AiKeyResponse | null>(null);
  const [keyFormData, setKeyFormData] = useState<AiKeyFormData>({
    name: '',
    apiKey: '',
    provider: 'GEMINI',
    isActive: true,
    orderIndex: 0,
    models: [
      { modelName: 'gemini-2.5-flash-lite', rpm: 15, tpm: 1000000, isActive: true, orderIndex: 0 },
      { modelName: 'gemini-2.0-flash-lite', rpm: 15, tpm: 1000000, isActive: true, orderIndex: 1 },
    ],
  });
  const [showRawKey, setShowRawKey] = useState<boolean>(false);

  // Delete Confirm & Job Cancellation States
  const [deletingKeyId, setDeletingKeyId] = useState<string | null>(null);
  const [isCancellingJob, setIsCancellingJob] = useState<string | null>(null);

  const isMountedRef = useRef<boolean>(true);

  const fetchStatus = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const statusRes = await aiManagementService.getSystemStatus(silent);
      if (isMountedRef.current) {
        setStatus(statusRes);
      }
    } catch (err) {
      console.error('Failed to fetch AI system status', err);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  const fetchKeys = useCallback(async () => {
    try {
      const keysRes = await aiManagementService.getAllKeys();
      if (isMountedRef.current) {
        setKeysList(keysRes);
      }
    } catch (err) {
      console.error('Failed to fetch AI keys list', err);
    }
  }, []);

  const fetchAll = useCallback(
    async (silent = false) => {
      await Promise.all([fetchStatus(silent), fetchKeys()]);
    },
    [fetchStatus, fetchKeys]
  );

  // Initial load and 10-second polling for live metrics
  useEffect(() => {
    isMountedRef.current = true;
    fetchAll(false);

    const intervalId = setInterval(() => {
      fetchStatus(true);
    }, 10000);

    return () => {
      isMountedRef.current = false;
      clearInterval(intervalId);
    };
  }, [fetchAll, fetchStatus]);

  useEffect(() => {
    if (activeTab === 'keys') {
      fetchKeys();
    }
  }, [activeTab, fetchKeys]);

  const handleReloadPool = async () => {
    try {
      setIsReloadingPool(true);
      await aiManagementService.reloadPool();
      toast.success('Đã đồng bộ lại bộ nhớ đệm AI!');
      await fetchAll(true);
    } catch {
      // Error handled by global Axios interceptor
    } finally {
      setIsReloadingPool(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingKey(null);
    setKeyFormData({
      name: `Khóa Gemini #${keysList.length + 1}`,
      apiKey: '',
      provider: 'GEMINI',
      isActive: true,
      orderIndex: keysList.length,
      models: [
        { modelName: 'gemini-2.5-flash-lite', rpm: 15, tpm: 1000000, isActive: true, orderIndex: 0 },
        { modelName: 'gemini-2.0-flash-lite', rpm: 15, tpm: 1000000, isActive: true, orderIndex: 1 },
      ],
    });
    setShowRawKey(false);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (key: AiKeyResponse) => {
    setEditingKey(key);
    setKeyFormData({
      name: key.name,
      apiKey: '',
      provider: key.provider,
      isActive: key.isActive,
      orderIndex: key.orderIndex,
      models: key.models.map((m, idx) => ({
        modelName: m.modelName,
        rpm: m.rpm,
        tpm: m.tpm,
        isActive: m.isActive,
        orderIndex: m.orderIndex ?? idx,
      })),
    });
    setShowRawKey(false);
    setIsModalOpen(true);
  };

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyFormData.name.trim()) {
      toast.error('Vui lòng nhập tên cho Khóa!');
      return;
    }
    if (!editingKey && !keyFormData.apiKey.trim()) {
      toast.error('Vui lòng nhập mã Google Gemini API Key!');
      return;
    }
    if (keyFormData.models.length === 0) {
      toast.error('Cần ít nhất một mô hình cho Khóa này!');
      return;
    }

    for (const m of keyFormData.models) {
      if (!m.modelName || !m.modelName.trim()) {
        toast.error('Tên mô hình không được để trống!');
        return;
      }
      if (!m.rpm || m.rpm <= 0) {
        toast.error(`Hạn mức RPM của mô hình '${m.modelName}' phải lớn hơn 0!`);
        return;
      }
      if (!m.tpm || m.tpm <= 0) {
        toast.error(`Hạn mức TPM của mô hình '${m.modelName}' phải lớn hơn 0!`);
        return;
      }
    }

    try {
      if (editingKey) {
        const updatePayload: AiKeyUpdateRequest = {
          name: keyFormData.name.trim(),
          apiKey: keyFormData.apiKey.trim() || undefined,
          isActive: keyFormData.isActive,
          orderIndex: keyFormData.orderIndex,
          models: keyFormData.models,
        };
        await aiManagementService.updateKey(editingKey.id, updatePayload);
        toast.success('Đã cập nhật Khóa thành công!');
      } else {
        const createPayload: AiKeyCreateRequest = {
          name: keyFormData.name.trim(),
          apiKey: keyFormData.apiKey.trim(),
          provider: keyFormData.provider,
          isActive: keyFormData.isActive,
          orderIndex: keyFormData.orderIndex,
          models: keyFormData.models,
        };
        await aiManagementService.createKey(createPayload);
        toast.success('Đã thêm Khóa mới thành công!');
      }
      setIsModalOpen(false);
      await fetchAll(true);
    } catch {
      // Error notifications handled by Axios interceptor
    }
  };

  const handleToggleKey = async (keyId: string) => {
    try {
      await aiManagementService.toggleKeyActive(keyId);
      await fetchAll(true);
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleToggleModel = async (modelId: string) => {
    try {
      await aiManagementService.toggleModelActive(modelId);
      await fetchAll(true);
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleDeleteKey = async () => {
    if (!deletingKeyId) return;
    try {
      await aiManagementService.deleteKey(deletingKeyId);
      toast.success('Đã xóa Khóa thành công!');
      setDeletingKeyId(null);
      await fetchAll(true);
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleCancelJob = async (jobId: string) => {
    if (!confirm('Bạn có chắc muốn hủy tiến trình này không?')) return;
    setIsCancellingJob(jobId);
    try {
      await aiManagementService.cancelJob(jobId);
      toast.success('Đã hủy tiến trình!');
      await fetchStatus(true);
    } catch {
      // Error handled by global Axios interceptor
    } finally {
      setIsCancellingJob(null);
    }
  };

  const handleClearAllJobs = async () => {
    if (!confirm('Bạn có chắc muốn dừng tất cả các tiến trình chấm bài và tạo đề không?')) return;
    try {
      await aiManagementService.clearAllJobs();
      toast.success('Đã dừng tất cả các tiến trình!');
      await fetchStatus(true);
    } catch {
      // Error handled by global Axios interceptor
    }
  };

  const handleCopyKey = (keyText: string, keyId: string) => {
    navigator.clipboard.writeText(keyText);
    setCopiedKeyId(keyId);
    toast.success('Đã sao chép!');
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const handleAddModelToForm = (preset?: { name: string; rpm: number; tpm: number }) => {
    const newModel: AiModelCreateRequest = preset
      ? {
          modelName: preset.name,
          rpm: preset.rpm,
          tpm: preset.tpm,
          isActive: true,
          orderIndex: keyFormData.models.length,
        }
      : {
          modelName: 'gemini-2.5-flash-lite',
          rpm: 15,
          tpm: 1000000,
          isActive: true,
          orderIndex: keyFormData.models.length,
        };

    setKeyFormData({
      ...keyFormData,
      models: [...keyFormData.models, newModel],
    });
  };

  const handleRemoveModelFromForm = (idx: number) => {
    const updated = [...keyFormData.models];
    updated.splice(idx, 1);
    setKeyFormData({ ...keyFormData, models: updated });
  };

  const handleUpdateModelInForm = (
    idx: number,
    field: keyof AiModelCreateRequest,
    val: string | number | boolean
  ) => {
    const updated = [...keyFormData.models];
    updated[idx] = { ...updated[idx], [field]: val };
    setKeyFormData({ ...keyFormData, models: updated });
  };

  return {
    activeTab,
    setActiveTab,
    status,
    keysList,
    isLoading,
    isRefreshing,
    isReloadingPool,
    copiedKeyId,
    isModalOpen,
    setIsModalOpen,
    editingKey,
    keyFormData,
    setKeyFormData,
    showRawKey,
    setShowRawKey,
    deletingKeyId,
    setDeletingKeyId,
    isCancellingJob,
    fetchAll,
    handleReloadPool,
    handleOpenCreateModal,
    handleOpenEditModal,
    handleSaveKey,
    handleToggleKey,
    handleToggleModel,
    handleDeleteKey,
    handleCancelJob,
    handleClearAllJobs,
    handleCopyKey,
    handleAddModelToForm,
    handleRemoveModelFromForm,
    handleUpdateModelInForm,
  };
}
