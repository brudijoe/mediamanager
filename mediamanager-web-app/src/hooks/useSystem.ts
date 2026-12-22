import { useQuery } from "@tanstack/react-query";
import { fetchSystem } from "@/api/system";
import { queryKeys } from "@/hooks/query-keys";

// Free space, temperature and load change all the time, so every visit asks again
// (staleTime 0) instead of showing what was measured minutes ago.
// The System overview only uses it for the info lines of its cards and passes
// { throwOnError: false }, so the Status card still opens while the database is down.
export function useSystem(options: { throwOnError?: boolean } = {}) {
    return useQuery({
        ...options,
        queryKey: queryKeys.system,
        queryFn: fetchSystem,
        staleTime: 0,
    });
}
