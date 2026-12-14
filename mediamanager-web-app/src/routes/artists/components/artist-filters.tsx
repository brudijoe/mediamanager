import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ARTIST_TYPE_ITEMS, type ArtistType } from "@/lib/artist-type";

type ArtistFiltersProps = {
  visibleTypes: ArtistType[];
  onVisibleTypesChange: (types: ArtistType[]) => void;
  showDisbanded: boolean;
  onShowDisbandedChange: (showDisbanded: boolean) => void;
};

/** "Filters" menu of the artists page. It stays open, so several filters can be set in a row. */
export function ArtistFilters({
  visibleTypes,
  onVisibleTypesChange,
  showDisbanded,
  onShowDisbandedChange,
}: ArtistFiltersProps) {
  function toggleType(type: ArtistType, visible: boolean) {
    if (visible) {
      onVisibleTypesChange([...visibleTypes, type]);
    } else {
      onVisibleTypesChange(visibleTypes.filter((visibleType) => visibleType !== type));
    }
  }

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
        <DropdownMenuGroup>
          <DropdownMenuLabel>Type</DropdownMenuLabel>
          {ARTIST_TYPE_ITEMS.map((type) => (
            <DropdownMenuCheckboxItem
              key={type.value}
              checked={visibleTypes.includes(type.value)}
              onCheckedChange={(checked) => toggleType(type.value, checked)}
            >
              {type.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={showDisbanded} onCheckedChange={onShowDisbandedChange}>
          Only disbanded
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
