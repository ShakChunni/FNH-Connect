import {
  useMutation,
  useQueryClient,
  UseMutationOptions,
} from "@tanstack/react-query";
import { api } from "@/lib/axios";
import type { InfertilityTestData } from "../types";
import { useNotification } from "@/hooks/useNotification";
import axios from "axios";

/** Fields left out keep their saved value on the server. */
export type EditInfertilityTestPayload = Pick<InfertilityTestData, "id"> &
  Partial<InfertilityTestData> & {
    /** Total paid when the record was opened; the server answers 409 if it has changed since. */
    expectedPaidAmount?: number;
  };

interface EditInfertilityTestResponse {
  success: boolean;
  data: InfertilityTestData;
  message: string;
  error?: string;
}

export function useEditInfertilityTest(
  options?: Partial<
    UseMutationOptions<
      EditInfertilityTestResponse,
      Error,
      EditInfertilityTestPayload
    >
  >
) {
  const queryClient = useQueryClient();
  const { showNotification } = useNotification();

  const mutation = useMutation({
    ...options,
    mutationFn: async (
      data: EditInfertilityTestPayload
    ): Promise<EditInfertilityTestResponse> => {
      // Show loading notification
      showNotification("Updating investigation...", "loading");

      const { id, ...updateData } = data;
      const response = await api.patch<EditInfertilityTestResponse>(
        `/infertility-patients/tests/${id}`,
        updateData
      );

      if (!response.data.success) {
        throw new Error(
          response.data.error || "Failed to update investigation"
        );
      }

      return response.data;
    },
    onSuccess: (response, variables, context) => {
      // Refresh the list, and the cash views because an edit can record a payment
      for (const key of ["infertilityTestPatients", "infertility-cash-tracking-shifts", "infertility-cash-tracking-shift-details", "admin-infertility-shifts", "admin-infertility-shift-details", "cash-handover", "session-cash", "dashboard"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }

      // Show success notification
      showNotification(
        response.message || "Investigation updated successfully!",
        "success"
      );
    },
    onError: (error: Error, variables, context) => {
      let errorMessage = "Failed to update investigation";

      // Someone else changed the payment: load it so reopening shows the new total
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        void queryClient.invalidateQueries({ queryKey: ["infertilityTestPatients"] });
      }

      if (axios.isAxiosError(error) && error.response?.data) {
        const data = error.response.data as {
          error?: string;
          message?: string;
          details?: Record<string, string[] | string>;
        };

        // Prefer explicit error message from server
        if (data.error) errorMessage = data.error;
        if (data.message) errorMessage = data.message;

        // Append detailed validation errors if available
        if (data.details && typeof data.details === "object") {
          const detailsStr = Object.entries(data.details)
            .map(([field, msgs]) => {
              if (Array.isArray(msgs)) return `${field}: ${msgs.join(", ")}`;
              return `${field}: ${msgs}`;
            })
            .join("; ");

          if (detailsStr) {
            errorMessage += ` (${detailsStr})`;
          }
        }
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }

      // Show error notification
      showNotification(errorMessage, "error");
    },
  });

  return {
    editPatient: mutation.mutate,
    isLoading: mutation.isPending,
    ...mutation,
  };
}
