import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

type SystemCardProps = {
    title: string;
    children: ReactNode;
};

/** One titled card of facts on a System page, e.g. "Disk" or "Pictures". */
export function SystemCard({ title, children }: SystemCardProps) {
    return (
        <Card>
            <CardContent className="space-y-3">
                <h2 className="text-xl font-semibold">{title}</h2>
                {children}
            </CardContent>
        </Card>
    );
}

/** The label/value rows of a `SystemCard`, built from `DetailRow`s. */
export function SystemFacts({ children }: { children: ReactNode }) {
    return <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">{children}</dl>;
}
