import {
  MutationCache,
  QueryCache,
  QueryClient,
  environmentManager,
} from "@tanstack/react-query";

const showError = async (
  error: Error,
  action?: { label: string; onClick: () => void }
) => {
  try {
    const { toast } = await import("sonner");

    toast.error(error.message, action === undefined ? undefined : { action });
  } catch {
    // A failed notification must not replace the original query error or become an unhandled rejection.
  }
};

const createQueryClient = () => {
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000 } },
    mutationCache: new MutationCache({
      onError: (error) => {
        void showError(error);
      },
    }),
    queryCache: new QueryCache({
      onError: (error) => {
        void showError(error, {
          label: "Retry",
          onClick: () => {
            void queryClient.invalidateQueries();
          },
        });
      },
    }),
  });

  return queryClient;
};

let browserQueryClient: QueryClient | undefined;

export const getQueryClient = () => {
  if (environmentManager.isServer()) {
    return createQueryClient();
  }

  browserQueryClient ??= createQueryClient();

  return browserQueryClient;
};
