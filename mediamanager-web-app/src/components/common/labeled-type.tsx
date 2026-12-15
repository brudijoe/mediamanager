import { Badge } from "@/components/ui/badge";

/**
 * "Type: [Album]" for info lines (MetaLine), like "Rating: [9]": a value that
 * belongs to a filter always carries the filter's name, so it reads on its own.
 */
export function LabeledType({ label }: { label: string }) {
    return (
        <>
            Type: <Badge variant="secondary">{label}</Badge>
        </>
    );
}
