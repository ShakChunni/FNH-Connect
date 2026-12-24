/**
 * Edit Admission Data Hook
 * React Query mutation for updating admissions
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "@/lib/axios";
import { useNotification } from "@/hooks/useNotification";
import { AdmissionPatientData, UpdateAdmissionPayload } from "../types";
import { useAdmissionFormStore } from "../stores/formStore";

interface EditAdmissionResponse {
  success: boolean;
  data: AdmissionPatientData;
  message?: string;
  error?: string;
}

interface UseEditAdmissionDataOptions {
  onSuccess?: (admission: AdmissionPatientData) => void;
  onError?: (error: Error) => void;
}

export function useEditAdmissionData(options?: UseEditAdmissionDataOptions) {
  const queryClient = useQueryClient();
  const { showNotification } = useNotification();
  const resetForm = useAdmissionFormStore((state) => state.resetForm);

  const mutation = useMutation({
    mutationFn: async (
      payload: UpdateAdmissionPayload
    ): Promise<EditAdmissionResponse> => {
      const { id, ...data } = payload;
      const response = await api.patch<EditAdmissionResponse>(
        `/admissions/${id}`,
        data
      );
      return response.data;
    },
    onSuccess: (response) => {
      // Invalidate admissions and dashboard queries so counts update immediately
      queryClient.invalidateQueries({ queryKey: ["admissions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });

      // Reset form
      resetForm();

      // Show success notification
      showNotification(
        response.message || "Admission updated successfully!",
        "success"
      );

      // Call custom onSuccess
      options?.onSuccess?.(response.data);
    },
    onError: (error: Error) => {
      // Someone else changed this admission: refresh the list so reopening it
      // shows the current payment.
      if (isAxiosError(error) && error.response?.status === 409) {
        queryClient.invalidateQueries({ queryKey: ["admissions"] });
      }
      showNotification(
        error.message || "Failed to update admission. Please try again.",
        "error"
      );
      options?.onError?.(error);
    },
  });

  return {
    editAdmission: mutation.mutate,
    editAdmissionAsync: mutation.mutateAsync,
    isLoading: mutation.isPending,
    isSuccess: mutation.isSuccess,
    isError: mutation.isError,
    error: mutation.error,
    data: mutation.data,
  };
}
