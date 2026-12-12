import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import { useHealth } from "@/hooks/useHealth"
import { queryKeys } from "@/hooks/query-keys"

/**
 * Reloads all data once the backend and database are back online.
 * Without this, pages that failed while e.g. Docker was stopped keep showing
 * their error until the user reloads the page.
 */
export function useReloadWhenBackOnline() {
    const queryClient = useQueryClient()
    const { isOperational, isPending } = useHealth()
    const wasOffline = useRef(false)

    useEffect(() => {
        if (isPending) {
            return
        }

        if (!isOperational) {
            wasOffline.current = true
            return
        }

        if (wasOffline.current) {
            wasOffline.current = false
            // Health itself is already fresh; reload everything else.
            void queryClient.invalidateQueries({
                predicate: (query) => query.queryKey[0] !== queryKeys.health[0],
            })
        }
    }, [isOperational, isPending, queryClient])
}
