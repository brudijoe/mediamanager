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
import { ARTIST_GENDER_ITEMS, type ArtistGender } from "@/lib/artist-gender";
import { toggleItem } from "@/lib/toggle-item";

type ArtistFiltersProps = {
  visibleGenders: ArtistGender[];
  onVisibleGendersChange: (genders: ArtistGender[]) => void;
  visibleTypes: ArtistType[];
  onVisibleTypesChange: (types: ArtistType[]) => void;
  showDisbanded: boolean;
  onShowDisbandedChange: (showDisbanded: boolean) => void;
  showMusicOnly: boolean;
  onShowMusicOnlyChange: (showMusicOnly: boolean) => void;
};

/** "Filters" menu of the artists page. It stays open, so several filters can be set in a row. */
export function ArtistFilters({
  visibleGenders,
  onVisibleGendersChange,
  visibleTypes,
  onVisibleTypesChange,
  showDisbanded,
  onShowDisbandedChange,
  showMusicOnly,
  onShowMusicOnlyChange,
}: ArtistFiltersProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button type="button" variant="outline">
            <ListFilter aria-hidden="true" />
            Filters
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Gender</DropdownMenuLabel>
          {ARTIST_GENDER_ITEMS.map((gender) => (
            <DropdownMenuCheckboxItem
              key={gender.value}
              checked={visibleGenders.includes(gender.value)}
              onCheckedChange={() => onVisibleGendersChange(toggleItem(visibleGenders, gender.value))}
            >
              {gender.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Type</DropdownMenuLabel>
          {ARTIST_TYPE_ITEMS.map((type) => (
            <DropdownMenuCheckboxItem
              key={type.value}
              checked={visibleTypes.includes(type.value)}
              onCheckedChange={() => onVisibleTypesChange(toggleItem(visibleTypes, type.value))}
            >
              {type.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={showDisbanded} onCheckedChange={onShowDisbandedChange}>
          Only disbanded
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked={showMusicOnly} onCheckedChange={onShowMusicOnlyChange}>
          Music only
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
