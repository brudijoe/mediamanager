import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOnlyFormerParam } from "./member-filter-params";

/** "Filters" menu of the Members tab, built like "Only disbanded" on the artists page. */
export function MemberFilters() {
    const { onlyFormer, setOnlyFormer } = useOnlyFormerParam();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button type="button" variant="outline" size="sm">
                        <ListFilter aria-hidden="true" />
                        Filters
                    </Button>
                }
            />
            <DropdownMenuContent align="end" className="w-auto">
                <DropdownMenuCheckboxItem checked={onlyFormer} onCheckedChange={setOnlyFormer}>
                    Only former
                </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
